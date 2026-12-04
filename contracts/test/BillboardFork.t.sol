// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {BillboardFeeVault} from "../src/BillboardFeeVault.sol";
import {Billboard} from "../src/Billboard.sol";

/// $ROOM's slot on a fork of Elysium, with its real creator. Skipped unless ELYSIUM_RPC_URL is set.
///   ELYSIUM_RPC_URL=https://rpc.elysium.kinetiq.xyz forge test --match-contract BillboardFork -vv
contract BillboardForkTest is Test {
    address constant ROOM = 0x431387f7f22370553B15cC561cD325CFd0b70ac1;
    address constant ROOM_CREATOR = 0xB08Abe37b9Dd68cc6916061f05b8e75C4c5B5f31;

    function setUp() public {
        string memory url = vm.envOr("ELYSIUM_RPC_URL", string(""));
        if (bytes(url).length == 0) vm.skip(true);
        vm.createSelectFork(url);
    }

    function test_roomSlot() public {
        BillboardFeeVault vault = new BillboardFeeVault(address(this), makeAddr("treasury"));
        Billboard bb = new Billboard(address(this), payable(address(vault)), 5000, 1000, 1 days, 0.1 ether);
        address a = makeAddr("first");
        address b = makeAddr("second");
        vm.deal(a, 5 ether);
        vm.deal(b, 5 ether);

        vm.prank(a);
        bb.rent{value: 0.8 ether}(ROOM, "Rooms: the first ad", "https://elysium.kinetiq.xyz");
        vm.warp(block.timestamp + 6 hours);
        (,, uint256 left, uint256 min) = bb.slot(ROOM);
        assertEq(left, 0.6 ether);
        assertEq(min, 0.66 ether);

        vm.prank(b);
        bb.rent{value: 2 ether}(ROOM, "outbid", "");
        assertEq(bb.refunds(a), 0.66 ether); // 0.6 unused + 0.06 bonus

        vm.warp(block.timestamp + 3 hours);
        uint256 before = b.balance;
        vm.prank(ROOM_CREATOR);
        bb.clear(ROOM);
        vm.prank(b);
        bb.withdraw();
        // b's ad held 1.94 HYPE for a day and ran 3 hours: 1/8 of it was rent.
        assertEq(b.balance - before, 1.94 ether - uint256(1.94 ether) / 8);

        uint256 rent = 0.2 ether + uint256(1.94 ether) / 8;
        assertEq(bb.owed(ROOM_CREATOR), rent / 2);
        bb.claim(ROOM_CREATOR);
        vm.prank(a);
        bb.withdraw();
        assertEq(address(bb).balance, 0);
        assertEq(address(vault).balance, rent - rent / 2);
    }
}
