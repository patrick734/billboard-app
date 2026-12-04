// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Script, console2} from "forge-std/Script.sol";
import {BillboardFeeVault} from "../src/BillboardFeeVault.sol";
import {Billboard} from "../src/Billboard.sol";

/**
 * Deploys Billboard on Elysium mainnet: the fee vault and the ad slots. Rent is split CREATOR_SHARE_BPS (half) to the
 * coin's creator and the rest to the vault. Taking a slot costs the unused value left plus RAISE_BPS (10%); ads run
 * HOLD_FOR (1 day); an empty slot starts at FLOOR (0.1 HYPE).
 *
 *   forge script script/Deploy.s.sol --rpc-url <elysium rpc> --broadcast --account <keystore>
 */
contract Deploy is Script {
    function run() external returns (BillboardFeeVault vault, Billboard billboard) {
        if (block.chainid != 99901 && !vm.envOr("ALLOW_OTHER_CHAIN", false)) {
            revert("Not Elysium mainnet (chain 99901)");
        }
        vm.startBroadcast();
        address owner = vm.envOr("OWNER", msg.sender);
        address treasury = vm.envOr("TREASURY", owner);
        vault = new BillboardFeeVault(owner, treasury);
        billboard = new Billboard(
            owner,
            payable(address(vault)),
            uint16(vm.envOr("CREATOR_SHARE_BPS", uint256(5000))),
            uint16(vm.envOr("RAISE_BPS", uint256(1000))),
            vm.envOr("HOLD_FOR", uint256(1 days)),
            vm.envOr("FLOOR", uint256(0.1 ether))
        );
        vm.stopBroadcast();
        console2.log("BillboardFeeVault:", address(vault));
        console2.log("Billboard:        ", address(billboard));
        console2.log("Owner:", owner, "Treasury:", treasury);
        console2.log("Deployed at block (approx):", block.number);
    }
}
