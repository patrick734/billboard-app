// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {BillboardFeeVault} from "../src/BillboardFeeVault.sol";
import {Billboard} from "../src/Billboard.sol";

contract MockCoin {
    address public creator;

    constructor(address creator_) {
        creator = creator_;
    }
}

contract BillboardTest is Test {
    BillboardFeeVault vault;
    Billboard bb;
    address coin;
    address creator = makeAddr("creator");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address carol = makeAddr("carol");

    function setUp() public {
        vault = new BillboardFeeVault(address(this), makeAddr("treasury"));
        bb = new Billboard(address(this), payable(address(vault)), 5000, 1000, 1 days, 0.1 ether);
        coin = address(new MockCoin(creator));
        vm.deal(alice, 100 ether);
        vm.deal(bob, 100 ether);
        vm.deal(carol, 100 ether);
    }

    function _rent(address who, uint256 value) internal returns (uint256) {
        vm.prank(who);
        return bb.rent{value: value}(coin, "gm from the slot", "https://example.com/x?a=1");
    }

    function test_outbidPaysBackTheRestPlusTenPercent() public {
        _rent(alice, 1 ether);
        vm.warp(block.timestamp + 12 hours);
        (bool live,, uint256 left, uint256 min) = bb.slot(coin);
        assertTrue(live);
        assertEq(left, 0.5 ether);
        assertEq(min, 0.55 ether);

        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(Billboard.TooLow.selector, 0.55 ether));
        bb.rent{value: 0.54 ether}(coin, "mine now", "");
        uint256 id = _rent(bob, 0.55 ether);

        // Alice used half a day (0.5 rent: 0.25 to the creator, 0.25 to the vault) and gets 0.5 + 0.05 back.
        assertEq(bb.refunds(alice), 0.55 ether);
        assertEq(bb.owed(creator), 0.25 ether);
        assertEq(address(vault).balance, 0.25 ether);
        assertEq(bb.getAd(id).paid, 0.5 ether);
        assertEq(uint256(bb.getAd(0).closedAt), block.timestamp);

        vm.prank(alice);
        bb.withdraw();
        assertEq(alice.balance, 99.55 ether);
        vm.prank(alice);
        vm.expectRevert(Billboard.NothingOwed.selector);
        bb.withdraw();

        // Bob's ad runs out after a day: all of it is rent, and the slot is back at the floor.
        vm.warp(block.timestamp + 1 days);
        (live,, left, min) = bb.slot(coin);
        assertFalse(live);
        assertEq(left, 0);
        assertEq(min, 0.1 ether);
        assertEq(bb.unsettled(coin), 0.5 ether);
        bb.settle(coin);
        assertEq(bb.owed(creator), 0.5 ether);
        bb.claim(creator);
        assertEq(creator.balance, 0.5 ether);
        assertEq(address(bb).balance, 0);
    }

    function test_floorAndText() public {
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(Billboard.TooLow.selector, 0.1 ether));
        bb.rent{value: 0.09 ether}(coin, "hi", "");
        string[6] memory bad = ["http://x.com", "https://a b.com", "https://x.com/\"", "javascript:alert(1)", "https://", "https://x.com/<b>"];
        for (uint256 i; i < bad.length; ++i) {
            vm.prank(alice);
            vm.expectRevert(Billboard.BadAd.selector);
            bb.rent{value: 0.1 ether}(coin, "hi", bad[i]);
        }
        vm.prank(alice);
        vm.expectRevert(Billboard.BadAd.selector);
        bb.rent{value: 0.1 ether}(coin, "", "");
        vm.prank(alice);
        vm.expectRevert(Billboard.BadAd.selector);
        bb.rent{value: 0.1 ether}(coin, "123456789012345678901234567890123456789012345678901234567890123456789012345678901", "");
        vm.prank(alice);
        vm.expectRevert(Billboard.BadAd.selector);
        bb.rent{value: 0.1 ether}(alice, "hi", "");
        vm.prank(alice);
        bb.rent{value: 0.1 ether}(coin, "hi", "");
    }

    function test_creatorClears() public {
        _rent(alice, 2 ether);
        vm.warp(block.timestamp + 6 hours);
        vm.prank(bob);
        vm.expectRevert(Billboard.NotCreator.selector);
        bb.clear(coin);
        vm.prank(creator);
        bb.clear(coin);
        assertEq(bb.refunds(alice), 1.5 ether);
        assertEq(bb.owed(creator), 0.25 ether);
        (,,, uint256 min) = bb.slot(coin);
        assertEq(min, 0.1 ether);
        assertTrue(bb.getAd(0).cleared);
        vm.prank(creator);
        vm.expectRevert(Billboard.NoAd.selector);
        bb.clear(coin);
        // A new ad after a clear pays no bonus to anyone.
        _rent(bob, 0.1 ether);
        assertEq(bb.refunds(alice), 1.5 ether);
    }

    function test_ownerSettingsOnlyTouchNewAds() public {
        _rent(alice, 1 ether);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        bb.setSettings(0, 0, 1 hours, 1);
        vm.expectRevert(Billboard.InvalidConfig.selector);
        bb.setSettings(10_001, 0, 1 hours, 1);
        vm.expectRevert(Billboard.InvalidConfig.selector);
        bb.setSettings(0, 5001, 1 hours, 1);
        vm.expectRevert(Billboard.InvalidConfig.selector);
        bb.setSettings(0, 0, 59 minutes, 1);
        vm.expectRevert(Billboard.InvalidConfig.selector);
        bb.setSettings(0, 0, 1 hours, 0);
        vm.expectRevert(Billboard.InvalidConfig.selector);
        bb.setSettings(0, 0, 1 hours, 10 ether + 1);
        bb.setSettings(0, 0, 1 hours, 0.01 ether);
        vm.warp(block.timestamp + 2 hours);
        (bool live,, uint256 left,) = bb.slot(coin);
        assertTrue(live); // Alice's ad keeps its day-long run
        assertEq(left, 1 ether - (uint256(1 ether) * 2) / 24); // used rent rounds down
    }

    /// Whatever the prices and timing, every wei paid ends up as rent (creator or vault) or a refund.
    function testFuzz_everyWeiAccounted(uint96[4] memory extra, uint32[4] memory waits) public {
        address[3] memory ws = [alice, bob, carol];
        for (uint256 i; i < 4; ++i) {
            vm.warp(block.timestamp + bound(waits[i], 0, 2 days));
            (,,, uint256 min) = bb.slot(coin);
            _rent(ws[i % 3], min + bound(extra[i], 0, 5 ether));
        }
        vm.warp(block.timestamp + 1 days);
        bb.settle(coin);
        uint256 refunds = bb.refunds(alice) + bb.refunds(bob) + bb.refunds(carol);
        assertEq(address(bb).balance, refunds + bb.owed(creator));
        assertEq(bb.totalPaid(), refunds + bb.owed(creator) + address(vault).balance);
        assertEq(bb.unsettled(coin), 0);
    }
}
