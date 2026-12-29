import { parseAbi } from "viem";

export const PYRE_BOARD_ABI = parseAbi([
  "function currentRoundId() view returns (uint256)",
  "function roundDuration() view returns (uint256)",
  "function motherlodePool() view returns (uint256)",
  "function totalEthVolume() view returns (uint256)",
  "function totalProtocolFeesEth() view returns (uint256)",
  "function totalRoundsSettled() view returns (uint256)",
  "function totalUnrefinedPyre() view returns (uint256)",
  "function currentEmissions() view returns (uint256 mainEmit, uint256 motherlodeEmit)",
  "function getCurrentBoard() view returns (uint256 roundId, uint64 startTime, uint64 endTime, uint32 distributionMask, uint256 totalDeployed, uint256 motherlode, uint256[25] squareEth, uint32[25] squareMiners)",
  "function getMinerCurrentSquares(address miner, uint256 roundId) view returns (uint256[25] deployed)",
  "function miners(address miner) view returns (uint256 claimableEth, uint256 unrefinedPyre, uint256 refinedPyre, uint256 refiningDebt, uint256 lastDeployedRound, uint256 lastCheckpointedRound, uint256 totalEthDeployed, uint256 totalPyreEarned)",
  "function pendingRefinedPyre(address miner) view returns (uint256)",
  "function isCheckpointed(uint256 roundId, address miner) view returns (bool)",
  "function autoMine(address miner) view returns (bool enabled, bool randomMode, uint8 numSquares, uint32 squareMask, uint256 ethPerSquare, uint256 balance, uint256 lastExecutedRound)",
  "function getRecentRounds(uint256 count) view returns ((uint256 id, uint64 startTime, uint64 endTime, uint32 distributionMask, bool settled, uint8 winningSquare, bool isSplit, address soloWinner, uint256 totalDeployed, uint256 totalReturnedEth, uint256 protocolFeeEth, uint256 adminFeeEth, uint256 mainRewardPyre, uint256 motherlodeRewardPyre, bytes32 entropy, uint256[25] squareEth, uint32[25] squareMiners)[])",
  "function deploy(uint32 squareMask) payable",
  "function checkpoint(uint256 roundId)",
  "function claimEth()",
  "function claimPyre()",
  "function configureAutoMine(bool enabled, bool randomMode, uint8 numSquares, uint32 squareMask, uint256 ethPerSquare) payable",
  "function withdrawAutoMine(uint256 amount)",
  "function emergencyReset()",
]);

export const PYRE_TOKEN_ABI = parseAbi([
  "function balanceOf(address account) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "function totalMinted() view returns (uint256)",
  "function totalBurned() view returns (uint256)",
  "function MAX_SUPPLY() view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
]);

export const PYRE_STAKING_ABI = parseAbi([
  "function totalStaked() view returns (uint256)",
  "function totalYieldDistributed() view returns (uint256)",
  "function stakes(address user) view returns (uint256 amount, uint256 rewardDebt, uint256 pendingRewards)",
  "function pendingYield(address user) view returns (uint256)",
  "function stake(uint256 amount)",
  "function unstake(uint256 amount)",
  "function claimYield()",
  "function compound()",
]);

export const PYRE_TREASURY_ABI = parseAbi([
  "function totalEthCollected() view returns (uint256)",
  "function totalPyreBurned() view returns (uint256)",
  "function totalPyreShared() view returns (uint256)",
]);
