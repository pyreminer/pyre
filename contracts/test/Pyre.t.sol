// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {PyreToken} from "../src/PyreToken.sol";
import {PyreStaking} from "../src/PyreStaking.sol";
import {PyreTreasury} from "../src/PyreTreasury.sol";
import {PyreBoard} from "../src/PyreBoard.sol";

contract PyreTest is Test {
    PyreToken public token;
    PyreStaking public staking;
    PyreTreasury public treasury;
    PyreBoard public board;

    address public owner = address(0xA11CE);
    address public keeper = address(0xB07);
    address public feeCollector = address(0xFEE);
    address public miner1 = address(0x1111);
    address public miner2 = address(0x2222);
    address public miner3 = address(0x3333);

    bytes32 public seed1 = keccak256("seed-round-1");
    bytes32 public seed2 = keccak256("seed-round-2");

    function setUp() public {
        vm.startPrank(owner);
        token = new PyreToken(owner);
        staking = new PyreStaking(address(token));
        treasury = new PyreTreasury(address(token), address(staking), owner);
        board = new PyreBoard(
            address(token),
            address(treasury),
            feeCollector,
            keeper,
            keccak256(abi.encodePacked(seed1)),
            owner
        );
        token.setMinter(address(board));
        treasury.setKeeper(keeper);
        vm.stopPrank();

        vm.deal(miner1, 10 ether);
        vm.deal(miner2, 10 ether);
        vm.deal(miner3, 10 ether);
    }

    function test_FullRoundDeployResetCheckpointAndClaim() public {
        // Miner 1 deploys 0.25 ETH across all 25 squares (0.01 ETH/square)
        uint32 allMask = uint32((1 << 25) - 1);
        vm.prank(miner1);
        board.deploy{value: 0.25 ether}(allMask);

        // Miner 2 deploys 0.25 ETH across all 25 squares (0.01 ETH/square)
        vm.prank(miner2);
        board.deploy{value: 0.25 ether}(allMask);

        // Advance time past 60s round duration
        vm.warp(block.timestamp + 61);
        vm.roll(block.number + 61);

        // Wrong reveal must revert
        vm.prank(keeper);
        vm.expectRevert(PyreBoard.InvalidReveal.selector);
        board.resetRound(keccak256("wrong"), keccak256(abi.encodePacked(seed2)));

        // Valid reveal settles round 1
        uint256 feeBefore = feeCollector.balance;
        uint256 treasuryBefore = address(treasury).balance;

        vm.prank(keeper);
        board.resetRound(seed1, keccak256(abi.encodePacked(seed2)));

        assertEq(board.currentRoundId(), 2);
        PyreBoard.Round memory r1 = board.getRound(1);
        assertTrue(r1.settled);
        assertEq(r1.totalDeployed, 0.5 ether);

        // 1% admin fee = 0.005 ETH
        assertEq(feeCollector.balance - feeBefore, 0.005 ether);
        // 24 losing squares * 0.02 ETH * 99% * 10% = 0.04752 ETH
        assertEq(address(treasury).balance - treasuryBefore, 0.04752 ether);
        // Motherlode pool increased by 0.2 PYRE
        assertGe(board.motherlodePool(), 0.2 ether);

        // Both miners checkpoint round 1
        vm.prank(miner1);
        board.checkpoint(1);
        vm.prank(miner2);
        board.checkpoint(1);

        // Both miners split ETH equally (50/50 on every square)
        (uint256 eth1, uint256 unref1, , , , , , ) = board.miners(miner1);
        (uint256 eth2, uint256 unref2, , , , , , ) = board.miners(miner2);
        assertEq(eth1, eth2);
        assertEq(eth1 + eth2, r1.totalReturnedEth);
        assertEq(unref1 + unref2, r1.mainRewardPyre + r1.motherlodeRewardPyre);

        // Claim ETH
        uint256 m1BalBefore = miner1.balance;
        vm.prank(miner1);
        board.claimEth();
        assertEq(miner1.balance - m1BalBefore, eth1);
    }

    function test_RefiningFeeRedistributesToHolders() public {
        // Find a split round by deploying on all 25 squares and checking
        uint32 allMask = uint32((1 << 25) - 1);
        vm.prank(miner1);
        board.deploy{value: 0.25 ether}(allMask);
        vm.prank(miner2);
        board.deploy{value: 0.25 ether}(allMask);

        vm.warp(block.timestamp + 61);
        vm.roll(block.number + 61);
        vm.prank(keeper);
        board.resetRound(seed1, keccak256(abi.encodePacked(seed2)));

        PyreBoard.Round memory r1 = board.getRound(1);
        vm.prank(miner1);
        board.checkpoint(1);
        vm.prank(miner2);
        board.checkpoint(1);

        (, uint256 unref1, , , , , , ) = board.miners(miner1);
        (, uint256 unref2, , , , , , ) = board.miners(miner2);

        if (r1.isSplit) {
            // Both have 0.5 PYRE unrefined. Miner1 claims first -> pays 10% (0.05 PYRE) to Miner2!
            vm.prank(miner1);
            board.claimPyre();
            assertEq(token.balanceOf(miner1), (unref1 * 9000) / 10000);

            // Miner2 is now sole unrefined holder -> claims their full 0.5 + 0.05 refining bonus (0% fee since last holder)
            uint256 expectedBonus = (unref1 * 1000) / 10000;
            assertApproxEqAbs(board.pendingRefinedPyre(miner2), expectedBonus, 2);

            vm.prank(miner2);
            board.claimPyre();
            assertApproxEqAbs(token.balanceOf(miner2), unref2 + expectedBonus, 2);
        } else {
            // Solo winner claims with 0% fee since sole unrefined holder
            address winner = r1.soloWinner;
            vm.prank(winner);
            board.claimPyre();
            assertEq(token.balanceOf(winner), r1.mainRewardPyre + r1.motherlodeRewardPyre);
        }
    }

    function test_TreasuryBurnAndStakingYield() public {
        // Give miner1 and treasury some PYRE via a round
        uint32 allMask = uint32((1 << 25) - 1);
        vm.prank(miner1);
        board.deploy{value: 0.25 ether}(allMask);
        vm.warp(block.timestamp + 61);
        vm.roll(block.number + 61);
        vm.prank(keeper);
        board.resetRound(seed1, keccak256(abi.encodePacked(seed2)));

        vm.prank(miner1);
        board.checkpoint(1);
        vm.prank(miner1);
        board.claimPyre();

        uint256 m1Pyre = token.balanceOf(miner1);
        assertGt(m1Pyre, 0);

        // Miner1 stakes half, sends half to treasury to simulate buyback
        uint256 stakeAmt = m1Pyre / 2;
        uint256 buybackAmt = m1Pyre - stakeAmt;

        vm.startPrank(miner1);
        token.approve(address(staking), stakeAmt);
        staking.stake(stakeAmt);
        token.transfer(address(treasury), buybackAmt);
        vm.stopPrank();

        // Keeper triggers burnAndDistribute: 90% burned, 10% to staking
        vm.prank(keeper);
        treasury.burnAndDistribute(0);

        uint256 expectedShared = (buybackAmt * 1000) / 10000;
        uint256 expectedBurned = buybackAmt - expectedShared;

        assertEq(token.totalBurned(), expectedBurned);
        assertEq(treasury.totalPyreBurned(), expectedBurned);
        assertEq(treasury.totalPyreShared(), expectedShared);
        assertApproxEqAbs(staking.pendingYield(miner1), expectedShared, 2);

        // Compound yield into stake
        vm.prank(miner1);
        staking.compound();
        (uint256 newStaked, , ) = staking.stakes(miner1);
        assertApproxEqAbs(newStaked, stakeAmt + expectedShared, 2);
    }

    function test_AutoMineVault() public {
        // Miner3 deposits 0.1 ETH for auto-mine: 5 random squares at 0.002 ETH each (= 0.01 ETH/round)
        vm.prank(miner3);
        board.configureAutoMine{value: 0.1 ether}(true, true, 5, 0, 0.002 ether);

        address[] memory targets = new address[](1);
        targets[0] = miner3;

        // Keeper executes auto-mine for round 1
        vm.prank(keeper);
        board.executeAutoMine(targets);

        assertEq(board.minerRoundEth(1, miner3), 0.01 ether);
        (, , , , , uint256 remBal, ) = board.autoMine(miner3);
        assertEq(remBal, 0.09 ether);

        // Miner3 withdraws remaining balance
        uint256 before = miner3.balance;
        vm.prank(miner3);
        board.withdrawAutoMine(0);
        assertEq(miner3.balance - before, 0.09 ether);
    }

    function test_EmergencyResetPermissionless() public {
        vm.prank(miner1);
        board.deploy{value: 0.01 ether}(1); // square 0 only

        vm.warp(block.timestamp + 60 + 121);
        vm.roll(block.number + 181);

        // Anyone (miner2) can settle if keeper is offline past grace period
        vm.prank(miner2);
        board.emergencyReset();

        assertEq(board.currentRoundId(), 2);
        assertTrue(board.getRound(1).settled);
    }
}
