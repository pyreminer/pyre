// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title PyreStaking
/// @notice Single-sided $PYRE staking vault receiving 10% of Buyback & Burn yield.
contract PyreStaking is ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 private constant PRECISION = 1e18;

    IERC20 public immutable pyreToken;

    uint256 public totalStaked;
    uint256 public accRewardPerShare;
    uint256 public unallocatedYield;
    uint256 public totalYieldDistributed;

    struct StakeInfo {
        uint256 amount;
        uint256 rewardDebt;
        uint256 pendingRewards;
    }

    mapping(address => StakeInfo) public stakes;

    event Staked(address indexed user, uint256 amount);
    event Unstaked(address indexed user, uint256 amount);
    event YieldClaimed(address indexed user, uint256 amount);
    event YieldCompounded(address indexed user, uint256 amount);
    event YieldDistributed(address indexed sender, uint256 amount);

    error ZeroAmount();
    error InsufficientStake();

    constructor(address _pyreToken) {
        pyreToken = IERC20(_pyreToken);
    }

    function pendingYield(address user) public view returns (uint256) {
        StakeInfo memory info = stakes[user];
        uint256 acc = accRewardPerShare;
        if (totalStaked > 0 && unallocatedYield > 0) {
            acc += (unallocatedYield * PRECISION) / totalStaked;
        }
        uint256 accrued = (info.amount * acc) / PRECISION;
        return info.pendingRewards + (accrued > info.rewardDebt ? accrued - info.rewardDebt : 0);
    }

    function _flushUnallocated() internal {
        if (totalStaked > 0 && unallocatedYield > 0) {
            accRewardPerShare += (unallocatedYield * PRECISION) / totalStaked;
            unallocatedYield = 0;
        }
    }

    function _harvest(address user) internal {
        _flushUnallocated();
        StakeInfo storage info = stakes[user];
        if (info.amount > 0) {
            uint256 accrued = (info.amount * accRewardPerShare) / PRECISION;
            if (accrued > info.rewardDebt) {
                info.pendingRewards += accrued - info.rewardDebt;
            }
        }
    }

    function stake(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        _harvest(msg.sender);

        pyreToken.safeTransferFrom(msg.sender, address(this), amount);

        StakeInfo storage info = stakes[msg.sender];
        info.amount += amount;
        totalStaked += amount;
        _flushUnallocated();
        info.rewardDebt = (info.amount * accRewardPerShare) / PRECISION;

        emit Staked(msg.sender, amount);
    }

    function unstake(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        StakeInfo storage info = stakes[msg.sender];
        if (info.amount < amount) revert InsufficientStake();

        _harvest(msg.sender);
        info.amount -= amount;
        totalStaked -= amount;
        info.rewardDebt = (info.amount * accRewardPerShare) / PRECISION;

        pyreToken.safeTransfer(msg.sender, amount);
        emit Unstaked(msg.sender, amount);
    }

    function claimYield() external nonReentrant {
        _harvest(msg.sender);
        StakeInfo storage info = stakes[msg.sender];
        uint256 reward = info.pendingRewards;
        if (reward == 0) revert ZeroAmount();

        info.pendingRewards = 0;
        info.rewardDebt = (info.amount * accRewardPerShare) / PRECISION;

        pyreToken.safeTransfer(msg.sender, reward);
        emit YieldClaimed(msg.sender, reward);
    }

    function compound() external nonReentrant {
        _harvest(msg.sender);
        StakeInfo storage info = stakes[msg.sender];
        uint256 reward = info.pendingRewards;
        if (reward == 0) revert ZeroAmount();

        info.pendingRewards = 0;
        info.amount += reward;
        totalStaked += reward;
        info.rewardDebt = (info.amount * accRewardPerShare) / PRECISION;

        emit YieldCompounded(msg.sender, reward);
    }

    /// @notice Permissionlessly distributes $PYRE yield to all stakers.
    function distributeYield(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        pyreToken.safeTransferFrom(msg.sender, address(this), amount);

        totalYieldDistributed += amount;
        if (totalStaked == 0) {
            unallocatedYield += amount;
        } else {
            _flushUnallocated();
            accRewardPerShare += (amount * PRECISION) / totalStaked;
        }

        emit YieldDistributed(msg.sender, amount);
    }
}
