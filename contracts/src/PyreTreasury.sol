// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {PyreToken} from "./PyreToken.sol";
import {PyreStaking} from "./PyreStaking.sol";

interface IWETH {
    function deposit() external payable;
    function approve(address spender, uint256 value) external returns (bool);
}

interface ISwapRouter {
    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }

    function exactInputSingle(ExactInputSingleParams calldata params) external payable returns (uint256 amountOut);
}

/// @title PyreTreasury
/// @notice Collects 10% protocol ETH fees, executes Uniswap V3 buybacks, burns 90% and shares 10% with stakers.
contract PyreTreasury is Ownable, ReentrancyGuard {
    uint256 public constant STAKER_SHARE_BPS = 1_000; // 10% to stakers, 90% burned
    uint256 public constant BPS_DENOMINATOR = 10_000;

    PyreToken public immutable pyreToken;
    PyreStaking public immutable pyreStaking;

    address public weth;
    address public swapRouter;
    uint24 public poolFee = 3000; // 0.3% Uniswap V3 pool default
    address public keeper;

    uint256 public totalEthCollected;
    uint256 public totalEthSpentOnBuyback;
    uint256 public totalPyreBurned;
    uint256 public totalPyreShared;

    event EthReceived(address indexed from, uint256 amount);
    event BuybackAndBurned(uint256 ethSpent, uint256 pyreBurned, uint256 pyreShared);
    event SwapConfigUpdated(address indexed weth, address indexed router, uint24 poolFee);
    event KeeperUpdated(address indexed keeper);

    error OnlyKeeperOrOwner();
    error SwapNotConfigured();
    error ZeroAmount();

    constructor(
        address _pyreToken,
        address _pyreStaking,
        address _owner
    ) Ownable(_owner) {
        pyreToken = PyreToken(_pyreToken);
        pyreStaking = PyreStaking(_pyreStaking);
        keeper = _owner;
    }

    receive() external payable {
        totalEthCollected += msg.value;
        emit EthReceived(msg.sender, msg.value);
    }

    modifier onlyKeeperOrOwner() {
        if (msg.sender != keeper && msg.sender != owner()) revert OnlyKeeperOrOwner();
        _;
    }

    function setKeeper(address _keeper) external onlyOwner {
        keeper = _keeper;
        emit KeeperUpdated(_keeper);
    }

    function setSwapConfig(address _weth, address _router, uint24 _poolFee) external onlyOwner {
        weth = _weth;
        swapRouter = _router;
        poolFee = _poolFee;
        emit SwapConfigUpdated(_weth, _router, _poolFee);
    }

    /// @notice Swaps accumulated ETH to $PYRE via Uniswap V3, burns 90%, sends 10% to PyreStaking.
    function executeBuyback(uint256 ethAmount, uint256 minPyreOut) external onlyKeeperOrOwner nonReentrant {
        if (weth == address(0) || swapRouter == address(0)) revert SwapNotConfigured();
        uint256 amountToSpend = ethAmount == 0 ? address(this).balance : ethAmount;
        if (amountToSpend == 0 || amountToSpend > address(this).balance) revert ZeroAmount();

        IWETH(weth).deposit{value: amountToSpend}();
        IWETH(weth).approve(swapRouter, amountToSpend);

        uint256 pyreBought = ISwapRouter(swapRouter).exactInputSingle(
            ISwapRouter.ExactInputSingleParams({
                tokenIn: weth,
                tokenOut: address(pyreToken),
                fee: poolFee,
                recipient: address(this),
                amountIn: amountToSpend,
                amountOutMinimum: minPyreOut,
                sqrtPriceLimitX96: 0
            })
        );

        totalEthSpentOnBuyback += amountToSpend;
        _burnAndDistribute(pyreBought, amountToSpend);
    }

    /// @notice Burns 90% and distributes 10% of any $PYRE currently held by this treasury.
    function burnAndDistribute(uint256 pyreAmount) external onlyKeeperOrOwner nonReentrant {
        uint256 bal = pyreToken.balanceOf(address(this));
        uint256 amount = pyreAmount == 0 ? bal : pyreAmount;
        if (amount == 0 || amount > bal) revert ZeroAmount();
        _burnAndDistribute(amount, 0);
    }

    function _burnAndDistribute(uint256 amount, uint256 ethSpent) internal {
        uint256 shared = (amount * STAKER_SHARE_BPS) / BPS_DENOMINATOR;
        uint256 burned = amount - shared;

        if (shared > 0) {
            pyreToken.approve(address(pyreStaking), shared);
            pyreStaking.distributeYield(shared);
            totalPyreShared += shared;
        }
        if (burned > 0) {
            pyreToken.burn(burned);
            totalPyreBurned += burned;
        }

        emit BuybackAndBurned(ethSpent, burned, shared);
    }
}
