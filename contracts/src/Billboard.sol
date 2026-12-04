// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @notice Montra coins expose the wallet that launched them.
interface ICreatorToken {
    function creator() external view returns (address);
}

/**
 * @title Billboard
 * @notice One ad slot per Montra coin: a line of text and a link, shown at the top of the coin's page. Renting it costs
 *         HYPE, which is used up evenly over the ad's run (`holdFor`, a day by default); the used part is the rent, split
 *         between the coin's creator and the fee vault.
 *
 *         Anyone can take a slot that's in use by paying at least the unused value left in it plus `raiseBps` (10%). The
 *         ad they replace gets back its unused value plus that 10% as a bonus, from the new payment. So holding a slot
 *         costs only the time it ran, and being outbid pays.
 *
 *         The coin's creator can clear an ad (the holder gets its unused value back). The owner can change only the
 *         creator's share, the raise, the run length and the floor price, within bounds; running ads keep their run.
 *         Refunds are credited and withdrawn with `withdraw`, so no one can block a takeover by refusing HYPE.
 */
contract Billboard is Ownable2Step, ReentrancyGuard {
    uint16 public constant BPS = 10_000;
    uint16 public constant MAX_RAISE_BPS = 5000;
    uint256 public constant MIN_HOLD = 1 hours;
    uint256 public constant MAX_HOLD = 7 days;
    uint256 public constant MAX_FLOOR = 10 ether;
    uint256 public constant MAX_TEXT = 80;
    uint256 public constant MAX_LINK = 120;

    struct Ad {
        address coin;
        address holder;
        uint40 startsAt;
        uint40 endsAt;
        uint40 closedAt; // when it was outbid or cleared; 0 while it's the coin's current ad
        bool cleared;
        uint256 paid; // value that runs down over [startsAt, endsAt]
        uint256 settled; // how much of it has been paid out as rent
        string text;
        string link;
    }

    address payable public immutable feeVault;
    uint16 public creatorShareBps;
    uint16 public raiseBps;
    uint256 public holdFor;
    uint256 public floor;

    Ad[] private _ads;
    mapping(address coin => uint256) private _current; // ad id + 1; 0 = none
    mapping(address coin => uint256[]) private _byCoin;
    mapping(address holder => uint256[]) private _byHolder;
    uint256 public totalPaid;

    mapping(address wallet => uint256) public refunds;
    mapping(address wallet => uint256) public owed;
    mapping(address wallet => uint256) public earned;

    event Rented(uint256 indexed id, address indexed coin, address indexed holder, uint256 price, uint256 bonus, uint40 endsAt, string text, string link);
    event Outbid(uint256 indexed id, address indexed holder, uint256 refund, uint256 bonus);
    event Cleared(uint256 indexed id, address indexed by, uint256 refund);
    event Settled(address indexed coin, uint256 toCreator, uint256 toVault);
    event Withdrawn(address indexed wallet, uint256 amount);
    event Claimed(address indexed wallet, uint256 amount);
    event SettingsSet(uint16 creatorShareBps, uint16 raiseBps, uint256 holdFor, uint256 floor);

    error InvalidConfig();
    error BadAd();
    error TooLow(uint256 minPrice);
    error NotCreator();
    error NoAd();
    error NothingOwed();
    error TransferFailed();

    constructor(address owner_, address payable feeVault_, uint16 creatorShareBps_, uint16 raiseBps_, uint256 holdFor_, uint256 floor_) Ownable(owner_) {
        if (feeVault_ == address(0)) revert InvalidConfig();
        feeVault = feeVault_;
        _set(creatorShareBps_, raiseBps_, holdFor_, floor_);
    }

    // ------------------------------------------------------------------- ads

    /// @notice Puts your ad on `coin`'s slot. Send at least `minPrice(coin)`; more makes it cost more to take from you.
    function rent(address coin, string calldata text, string calldata link) external payable nonReentrant returns (uint256 id) {
        if (coin.code.length == 0) revert BadAd();
        _checkText(text, link);
        uint256 bonus = _takeOver(coin);
        id = _ads.length;
        Ad storage a = _ads.push();
        a.coin = coin;
        a.holder = msg.sender;
        a.startsAt = uint40(block.timestamp);
        a.endsAt = uint40(block.timestamp + holdFor);
        a.paid = msg.value - bonus;
        a.text = text;
        a.link = link;
        _current[coin] = id + 1;
        _byCoin[coin].push(id);
        _byHolder[msg.sender].push(id);
        totalPaid += msg.value;
        emit Rented(id, coin, msg.sender, msg.value, bonus, a.endsAt, text, link);
    }

    /// @notice The coin's creator takes the current ad down. Its holder gets the unused value back.
    function clear(address coin) external nonReentrant {
        if (msg.sender != _creatorOf(coin)) revert NotCreator();
        uint256 cur = _current[coin];
        if (cur == 0) revert NoAd();
        uint256 left = _settle(coin);
        Ad storage a = _ads[cur - 1];
        a.settled += left;
        a.cleared = true;
        a.closedAt = uint40(block.timestamp);
        _current[coin] = 0;
        if (left != 0) refunds[a.holder] += left;
        emit Cleared(cur - 1, msg.sender, left);
    }

    /// @notice Pays out the rent `coin`'s current ad has used so far. Anyone can call it.
    function settle(address coin) external nonReentrant {
        _settle(coin);
    }

    /// @notice Sends you your refunds and bonuses from ads that were outbid or cleared.
    function withdraw() external nonReentrant returns (uint256 amount) {
        amount = refunds[msg.sender];
        if (amount == 0) revert NothingOwed();
        refunds[msg.sender] = 0;
        emit Withdrawn(msg.sender, amount);
        _sendHype(msg.sender, amount);
    }

    /// @notice Sends a coin creator its share of the rent. Anyone can call it; the HYPE only goes to `wallet`.
    function claim(address wallet) external nonReentrant returns (uint256 amount) {
        amount = owed[wallet];
        if (amount == 0) revert NothingOwed();
        owed[wallet] = 0;
        emit Claimed(wallet, amount);
        _sendHype(wallet, amount);
    }

    // ------------------------------------------------------------------ views

    /// @notice `coin`'s current ad id (if `live`), the value still unused in it, and the least it takes to rent the slot now.
    function slot(address coin) external view returns (bool live, uint256 id, uint256 valueLeft, uint256 minPrice) {
        uint256 cur = _current[coin];
        if (cur != 0) {
            Ad storage a = _ads[cur - 1];
            live = block.timestamp < a.endsAt;
            id = cur - 1;
            valueLeft = a.paid - _used(a);
        }
        minPrice = _minPrice(valueLeft);
    }

    /// @notice Rent `coin`'s current ad has used but that hasn't been paid out yet.
    function unsettled(address coin) external view returns (uint256) {
        uint256 cur = _current[coin];
        if (cur == 0) return 0;
        Ad storage a = _ads[cur - 1];
        return _used(a) - a.settled;
    }

    function adCount() external view returns (uint256) {
        return _ads.length;
    }

    function getAd(uint256 id) external view returns (Ad memory) {
        if (id >= _ads.length) revert NoAd();
        return _ads[id];
    }

    function getAds(uint256[] calldata ids) external view returns (Ad[] memory out) {
        out = new Ad[](ids.length);
        for (uint256 i; i < ids.length; ++i) {
            if (ids[i] >= _ads.length) revert NoAd();
            out[i] = _ads[ids[i]];
        }
    }

    function adsForCoin(address coin) external view returns (uint256[] memory) {
        return _byCoin[coin];
    }

    function adsBy(address holder) external view returns (uint256[] memory) {
        return _byHolder[holder];
    }

    // ------------------------------------------------------------------ owner

    /// @notice Changes the creator's share of rent, the outbid raise, the run of new ads and the floor price.
    function setSettings(uint16 creatorShareBps_, uint16 raiseBps_, uint256 holdFor_, uint256 floor_) external onlyOwner {
        _set(creatorShareBps_, raiseBps_, holdFor_, floor_);
    }

    // --------------------------------------------------------------- internal

    function _set(uint16 creatorShareBps_, uint16 raiseBps_, uint256 holdFor_, uint256 floor_) private {
        if (creatorShareBps_ > BPS || raiseBps_ > MAX_RAISE_BPS || holdFor_ < MIN_HOLD || holdFor_ > MAX_HOLD || floor_ == 0 || floor_ > MAX_FLOOR) {
            revert InvalidConfig();
        }
        creatorShareBps = creatorShareBps_;
        raiseBps = raiseBps_;
        holdFor = holdFor_;
        floor = floor_;
        emit SettingsSet(creatorShareBps_, raiseBps_, holdFor_, floor_);
    }

    /// Checks the payment against the slot's price and closes the current ad: its unused value plus the bonus is refunded.
    function _takeOver(address coin) private returns (uint256 bonus) {
        uint256 left = _settle(coin);
        uint256 min = _minPrice(left);
        if (msg.value < min) revert TooLow(min);
        uint256 cur = _current[coin];
        if (cur == 0) return 0;
        Ad storage old = _ads[cur - 1];
        if (left != 0) {
            bonus = (left * raiseBps) / BPS;
            old.settled += left; // the rest of its value leaves the slot as a refund, not rent
            refunds[old.holder] += left + bonus;
        }
        old.closedAt = uint40(block.timestamp);
        emit Outbid(cur - 1, old.holder, left, bonus);
    }

    function _minPrice(uint256 left) private view returns (uint256) {
        uint256 raised = (left * (BPS + raiseBps) + BPS - 1) / BPS;
        return raised > floor ? raised : floor;
    }

    /// Value of `a` used up by now: it runs down evenly from startsAt to endsAt.
    function _used(Ad storage a) private view returns (uint256) {
        if (block.timestamp >= a.endsAt) return a.paid;
        return (a.paid * (block.timestamp - a.startsAt)) / (a.endsAt - a.startsAt);
    }

    /// Pays out the current ad's used rent and returns its unused value.
    function _settle(address coin) private returns (uint256 left) {
        uint256 cur = _current[coin];
        if (cur == 0) return 0;
        Ad storage a = _ads[cur - 1];
        uint256 used = _used(a);
        uint256 due = used - a.settled;
        left = a.paid - used;
        if (due == 0) return left;
        a.settled = used;
        address creator = _creatorOf(coin);
        uint256 cut;
        if (creator != address(0)) {
            cut = (due * creatorShareBps) / BPS;
            owed[creator] += cut;
            earned[creator] += cut;
        }
        emit Settled(coin, cut, due - cut);
        if (due - cut != 0) _sendHype(feeVault, due - cut);
    }

    function _checkText(string calldata text, string calldata link) private pure {
        bytes memory t = bytes(text);
        bytes memory l = bytes(link);
        if (t.length == 0 || t.length > MAX_TEXT || l.length > MAX_LINK) revert BadAd();
        if (l.length != 0) {
            if (l.length < 9) revert BadAd();
            bytes8 head;
            assembly {
                head := mload(add(l, 32))
            }
            if (head != "https://") revert BadAd();
            for (uint256 i; i < l.length; ++i) {
                bytes1 c = l[i];
                // printable ASCII without space, quotes, angle brackets, backslash or backtick
                if (c <= 0x20 || c >= 0x7f || c == '"' || c == "'" || c == "<" || c == ">" || c == "\\" || c == "`") revert BadAd();
            }
        }
    }

    function _creatorOf(address coin) private view returns (address) {
        try ICreatorToken(coin).creator() returns (address c) {
            return c;
        } catch {
            return address(0);
        }
    }

    function _sendHype(address to, uint256 amount) private {
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }
}
