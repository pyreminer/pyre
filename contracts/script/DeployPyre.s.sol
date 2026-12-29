// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {PyreToken} from "../src/PyreToken.sol";
import {PyreStaking} from "../src/PyreStaking.sol";
import {PyreTreasury} from "../src/PyreTreasury.sol";
import {PyreBoard} from "../src/PyreBoard.sol";

contract DeployPyre is Script {
    function run() external {
        uint256 deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);
        address keeper = vm.envOr("KEEPER_ADDRESS", deployer);
        address feeCollector = vm.envOr("FEE_COLLECTOR_ADDRESS", deployer);
        bytes32 initialSeedHash = vm.envOr("INITIAL_SEED_HASH", keccak256(abi.encodePacked(keccak256("pyre-genesis-seed-1"))));

        vm.startBroadcast(deployerKey);

        PyreToken token = new PyreToken(deployer);
        PyreStaking staking = new PyreStaking(address(token));
        PyreTreasury treasury = new PyreTreasury(address(token), address(staking), deployer);
        PyreBoard board = new PyreBoard(
            address(token),
            address(treasury),
            feeCollector,
            keeper,
            initialSeedHash,
            deployer
        );

        token.setMinter(address(board));
        treasury.setKeeper(keeper);

        vm.stopBroadcast();

        console2.log("=== PYRE Protocol Deployed ===");
        console2.log("Chain ID:      ", block.chainid);
        console2.log("Deployer:      ", deployer);
        console2.log("PyreToken:     ", address(token));
        console2.log("PyreStaking:   ", address(staking));
        console2.log("PyreTreasury:  ", address(treasury));
        console2.log("PyreBoard:     ", address(board));
    }
}
