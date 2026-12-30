// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {PyreToken} from "./PyreToken.sol";

/// @title PyreBoard
/// @notice Fair-launch 5x5 grid mining game on Ink with commit-reveal RNG, Solo/Split tiles,
///         Motherlode jackpot, 10% Refining Fee, and built-in Auto-Mine vault.
contract PyreBoard is Ownable, ReentrancyGuard {
    uint256 public constant NUM_SQUARES = 25;
    uint256 public constant SOLO_SQUARES_COUNT = 10; // 10 Solo, 15 Split per round
    uint256 public constant ADMIN_FEE_BPS = 100; // 1%
    uint256 public constant PROTOCOL_FEE_BPS = 1_000; // 10% of losing squares (post-admin)
    uint256 public constant REFINING_FEE_BPS = 1_000; // 10% claim tax distributed to unrefined holders
    uint256 public constant BPS_DENOMINATOR = 10_000;
    uint256 public constant MOTHERLODE_ODDS = 500; // 1 in 500 per round
    uint256 public constant MIN_DEPLOY = 0.0001 ether;
    uint256 public constant EMERGENCY_GRACE = 120; // seconds after endTime anyone can reset
    uint256 private constant PRECISION = 1e18;

    PyreToken public immutable pyreToken;
    address public treasury;
    address public feeCollector;
    address public keeper;

    uint256 public roundDuration = 60; // 60 seconds per round
    uint256 public currentRoundId = 1;
    uint256 public motherlodePool;

    // Commit-reveal seed hash for the current round
    bytes32 public currentSeedHash;

    // Refining fee accumulator (10% early-claim redistribution mechanism)
    uint256 public totalUnrefinedPyre;
    uint256 public accRefiningPerPyre;

    struct Round {
        uint256 id;
        uint64 startTime;
        uint64 endTime;
        uint32 distributionMask; // bit i = 1 => Solo, bit i = 0 => Split
        bool settled;
        uint8 winningSquare;
        bool isSplit;
        address soloWinner;
        uint256 totalDeployed;
        uint256 totalReturnedEth;
        uint256 protocolFeeEth;
        uint256 adminFeeEth;
        uint256 mainRewardPyre;
        uint256 motherlodeRewardPyre;
        bytes32 entropy;
        uint256[25] squareEth;
        uint32[25] squareMiners;
    }

    struct SquareDeployEntry {
        address miner;
        uint256 cumulativeEnd; // cumulative ETH on winning square up to & including this deploy
    }

    struct MinerData {
        uint256 claimableEth;
        uint256 unrefinedPyre;
        uint256 refinedPyre;
        uint256 refiningDebt;
        uint256 lastDeployedRound;
        uint256 lastCheckpointedRound;
        uint256 totalEthDeployed;
        uint256 totalPyreEarned;
    }

    struct AutoMineConfig {
        bool enabled;
        bool randomMode;
        uint8 numSquares; // used if randomMode == true (1..25)
        uint32 squareMask; // used if randomMode == false
        uint256 ethPerSquare;
        uint256 balance;
        uint256 lastExecutedRound;
    }

    mapping(uint256 => Round) internal _rounds;
    // roundId => miner => square => ETH deployed
    mapping(uint256 => mapping(address => mapping(uint8 => uint256))) public minerSquareEth;
    // roundId => miner => total ETH deployed in round
    mapping(uint256 => mapping(address => uint256)) public minerRoundEth;
    // roundId => miner => whether checkpointed
    mapping(uint256 => mapping(address => bool)) public isCheckpointed;
    // roundId => square => entries for weighted solo winner selection
    mapping(uint256 => mapping(uint8 => SquareDeployEntry[])) internal _squareEntries;

    mapping(address => MinerData) public miners;
    mapping(address => AutoMineConfig) public autoMine;

    // Protocol stats
    uint256 public totalEthVolume;
    uint256 public totalProtocolFeesEth;
    uint256 public totalRoundsSettled;

    event Deployed(
        uint256 indexed roundId,
        address indexed miner,
        uint32 squareMask,
        uint256 ethPerSquare,
        uint256 totalEth
    );
    event RoundSettled(
        uint256 indexed roundId,
        uint8 winningSquare,
        bool isSplit,
        address soloWinner,
        uint256 totalDeployed,
        uint256 mainRewardPyre,
        uint256 motherlodeRewardPyre,
        uint256 protocolFeeEth
    );
    event Checkpointed(uint256 indexed roundId, address indexed miner, uint256 ethWon, uint256 pyreWon);
    event EthClaimed(address indexed miner, uint256 amount);
    event PyreClaimed(address indexed miner, uint256 netAmount, uint256 refiningFee);
    event AutoMineConfigured(
        address indexed miner,
        bool enabled,
        bool randomMode,
        uint8 numSquares,
        uint32 squareMask,
        uint256 ethPerSquare,
        uint256 newBalance
    );
    event AutoMineWithdrawn(address indexed miner, uint256 amount);

    error InvalidSquareMask();
    error InsufficientDeployAmount();
    error RoundEnded();
    error RoundNotEnded();
    error RoundAlreadySettled();
    error OnlyKeeper();
    error InvalidReveal();
    error AlreadyCheckpointed();
    error NothingToClaim();
    error InsufficientAutoMineBalance();
    error TransferFailed();

    constructor(
        address _pyreToken,
        address _treasury,
        address _feeCollector,
        address _keeper,
        bytes32 _initialSeedHash,
        address _owner
    ) Ownable(_owner) {
        pyreToken = PyreToken(_pyreToken);
        treasury = _treasury;
        feeCollector = _feeCollector;
        keeper = _keeper;
        currentSeedHash = _initialSeedHash;
        _initRound(1);
    }

    // ─── Admin ────────────────────────────────────────────────────────────────

    function setKeeper(address _keeper) external onlyOwner {
        keeper = _keeper;
    }

    function setTreasury(address _treasury) external onlyOwner {
        treasury = _treasury;
    }

    function setFeeCollector(address _feeCollector) external onlyOwner {
        feeCollector = _feeCollector;
    }

    function setRoundDuration(uint256 _seconds) external onlyOwner {
        require(_seconds >= 15 && _seconds <= 600, "duration out of range");
        roundDuration = _seconds;
    }

    // ─── Mining: Deploy ───────────────────────────────────────────────────────

    /// @notice Deploy ETH equally across all squares selected in `squareMask` (bits 0..24).
    function deploy(uint32 squareMask) external payable nonReentrant {
        _deployFor(msg.sender, squareMask, msg.value);
    }

    function _deployFor(address miner, uint32 squareMask, uint256 totalValue) internal {
        uint32 validMask = squareMask & uint32((1 << NUM_SQUARES) - 1);
        uint256 count = _popcount(validMask);
        if (count == 0) revert InvalidSquareMask();

        uint256 ethPerSquare = totalValue / count;
        if (ethPerSquare < MIN_DEPLOY) revert InsufficientDeployAmount();
        // Refund dust if totalValue not evenly divisible? Keep exact division by requiring remainder == 0 or adding to first square.
        uint256 remainder = totalValue - (ethPerSquare * count);

        Round storage r = _rounds[currentRoundId];
        if (r.settled) revert RoundAlreadySettled();

        // Start timer on first deploy of the round
        if (r.startTime == 0) {
            r.startTime = uint64(block.timestamp);
            r.endTime = uint64(block.timestamp + roundDuration);
        } else if (block.timestamp >= r.endTime) {
            revert RoundEnded();
        }

        // Auto-checkpoint miner's previous round if settled and not yet checkpointed
        MinerData storage m = miners[miner];
        if (
            m.lastDeployedRound > 0 &&
            m.lastDeployedRound < currentRoundId &&
            !isCheckpointed[m.lastDeployedRound][miner] &&
            _rounds[m.lastDeployedRound].settled
        ) {
            _checkpoint(miner, m.lastDeployedRound);
        }

        bool firstSquare = true;
        for (uint8 i = 0; i < NUM_SQUARES; i++) {
            if ((validMask & (uint32(1) << i)) != 0) {
                uint256 amount = firstSquare ? ethPerSquare + remainder : ethPerSquare;
                firstSquare = false;

                if (minerSquareEth[currentRoundId][miner][i] == 0) {
                    r.squareMiners[i] += 1;
                }
                minerSquareEth[currentRoundId][miner][i] += amount;
                r.squareEth[i] += amount;

                _squareEntries[currentRoundId][i].push(
                    SquareDeployEntry({miner: miner, cumulativeEnd: r.squareEth[i]})
                );
            }
        }

        minerRoundEth[currentRoundId][miner] += totalValue;
        r.totalDeployed += totalValue;
        m.lastDeployedRound = currentRoundId;
        m.totalEthDeployed += totalValue;
        totalEthVolume += totalValue;

        emit Deployed(currentRoundId, miner, validMask, ethPerSquare, totalValue);
    }

    // ─── Round Settlement (Commit-Reveal + Permissionless Fallback) ──────────

    /// @notice Keeper reveals seed for current round, settles winners, and commits next seed hash.
    function resetRound(bytes32 revealedSeed, bytes32 nextSeedHash) external nonReentrant {
        if (msg.sender != keeper && msg.sender != owner()) revert OnlyKeeper();
        if (currentSeedHash != bytes32(0)) {
            if (keccak256(abi.encodePacked(revealedSeed)) != currentSeedHash) {
                revert InvalidReveal();
            }
        }
        Round storage r = _rounds[currentRoundId];
        if (r.settled) revert RoundAlreadySettled();
        if (r.startTime == 0 || block.timestamp < r.endTime) revert RoundNotEnded();

        bytes32 entropy = keccak256(
            abi.encodePacked(revealedSeed, blockhash(block.number - 1), block.prevrandao, r.id, r.totalDeployed)
        );
        currentSeedHash = nextSeedHash;
        _settleRound(r, entropy);
    }

    /// @notice Permissionless fallback if keeper is offline for > EMERGENCY_GRACE seconds past endTime.
    function emergencyReset() external nonReentrant {
        Round storage r = _rounds[currentRoundId];
        if (r.settled) revert RoundAlreadySettled();
        if (r.startTime == 0 || block.timestamp < r.endTime + EMERGENCY_GRACE) revert RoundNotEnded();

        bytes32 entropy = keccak256(
            abi.encodePacked(blockhash(block.number - 1), block.prevrandao, block.timestamp, r.id, r.totalDeployed)
        );
        currentSeedHash = bytes32(0);
        _settleRound(r, entropy);
    }

    function _settleRound(Round storage r, bytes32 entropy) internal {
        r.settled = true;
        r.entropy = entropy;

        uint8 winSq = uint8(uint256(entropy) % NUM_SQUARES);
        r.winningSquare = winSq;
        r.isSplit = (r.distributionMask & (uint32(1) << winSq)) == 0;

        // Calculate fees
        uint256 adminFee = 0;
        uint256 protocolFee = 0;
        for (uint8 i = 0; i < NUM_SQUARES; i++) {
            uint256 dep = r.squareEth[i];
            if (dep > 0) {
                uint256 sqAdmin = (dep * ADMIN_FEE_BPS) / BPS_DENOMINATOR;
                adminFee += sqAdmin;
                if (i != winSq) {
                    protocolFee += ((dep - sqAdmin) * PROTOCOL_FEE_BPS) / BPS_DENOMINATOR;
                }
            }
        }

        r.adminFeeEth = adminFee;
        r.protocolFeeEth = protocolFee;

        // If nobody deployed on winning square, all non-fee ETH goes to treasury buyback
        uint256 winningSquareEth = r.squareEth[winSq];
        if (winningSquareEth == 0) {
            uint256 sweepToTreasury = r.totalDeployed - adminFee;
            r.protocolFeeEth = sweepToTreasury;
            r.totalReturnedEth = 0;
        } else {
            r.totalReturnedEth = r.totalDeployed - adminFee - protocolFee;
        }

        // Emissions
        (uint256 mainEmit, uint256 motherlodeEmit) = currentEmissions();
        uint256 totalToMint = mainEmit + motherlodeEmit;
        uint256 actualMinted = pyreToken.mint(address(this), totalToMint);

        uint256 actualMain = actualMinted >= mainEmit ? mainEmit : actualMinted;
        uint256 actualMl = actualMinted > actualMain ? actualMinted - actualMain : 0;

        // Motherlode check (1 in 500)
        bool hitMotherlode = (uint256(keccak256(abi.encodePacked(entropy, "MOTHERLODE"))) % MOTHERLODE_ODDS) == 0;
        if (winningSquareEth > 0) {
            r.mainRewardPyre = actualMain;
            if (hitMotherlode && motherlodePool > 0) {
                r.motherlodeRewardPyre = motherlodePool;
                motherlodePool = 0;
            }
        } else {
            // Nobody won this round -> add main emission to motherlode pool so nothing is lost
            motherlodePool += actualMain;
        }
        motherlodePool += actualMl;

        // Solo winner selection if Solo tile and occupied
        if (!r.isSplit && winningSquareEth > 0) {
            uint256 sample = uint256(keccak256(abi.encodePacked(entropy, "SOLO"))) % winningSquareEth;
            r.soloWinner = _findWeightedWinner(r.id, winSq, sample);
        }

        totalProtocolFeesEth += r.protocolFeeEth;
        totalRoundsSettled += 1;

        // Advance to next round
        uint256 nextId = currentRoundId + 1;
        currentRoundId = nextId;
        _initRound(nextId);

        // Transfer fees out
        if (adminFee > 0 && feeCollector != address(0)) {
            (bool ok1, ) = feeCollector.call{value: adminFee}("");
            if (!ok1) revert TransferFailed();
        }
        if (r.protocolFeeEth > 0 && treasury != address(0)) {
            (bool ok2, ) = treasury.call{value: r.protocolFeeEth}("");
            if (!ok2) revert TransferFailed();
        }

        emit RoundSettled(
            r.id,
            winSq,
            r.isSplit,
            r.soloWinner,
            r.totalDeployed,
            r.mainRewardPyre,
            r.motherlodeRewardPyre,
            r.protocolFeeEth
        );
    }

    // ─── Checkpoint & Claim ───────────────────────────────────────────────────

    function checkpoint(uint256 roundId) external nonReentrant {
        _checkpoint(msg.sender, roundId);
    }

    function checkpointBatch(uint256[] calldata roundIds) external nonReentrant {
        for (uint256 i = 0; i < roundIds.length; i++) {
            if (_rounds[roundIds[i]].settled && !isCheckpointed[roundIds[i]][msg.sender]) {
                _checkpoint(msg.sender, roundIds[i]);
            }
        }
    }

    function _checkpoint(address miner, uint256 roundId) internal {
        Round storage r = _rounds[roundId];
        if (!r.settled) revert RoundNotEnded();
        if (isCheckpointed[roundId][miner]) revert AlreadyCheckpointed();

        isCheckpointed[roundId][miner] = true;

        uint256 userWinEth = minerSquareEth[roundId][miner][r.winningSquare];
        uint256 totalWinEth = r.squareEth[r.winningSquare];

        uint256 ethWon = 0;
        uint256 pyreWon = 0;

        if (userWinEth > 0 && totalWinEth > 0) {
            ethWon = (r.totalReturnedEth * userWinEth) / totalWinEth;

            if (r.isSplit) {
                pyreWon += (r.mainRewardPyre * userWinEth) / totalWinEth;
            } else if (r.soloWinner == miner) {
                pyreWon += r.mainRewardPyre;
            }

            if (r.motherlodeRewardPyre > 0) {
                pyreWon += (r.motherlodeRewardPyre * userWinEth) / totalWinEth;
            }
        }

        MinerData storage m = miners[miner];
        _syncRefining(m);

        if (ethWon > 0) {
            m.claimableEth += ethWon;
        }
        if (pyreWon > 0) {
            m.unrefinedPyre += pyreWon;
            totalUnrefinedPyre += pyreWon;
            m.totalPyreEarned += pyreWon;
        }
        m.refiningDebt = (m.unrefinedPyre * accRefiningPerPyre) / PRECISION;
        if (roundId > m.lastCheckpointedRound) {
            m.lastCheckpointedRound = roundId;
        }

        emit Checkpointed(roundId, miner, ethWon, pyreWon);
    }

    function claimEth() external nonReentrant {
        MinerData storage m = miners[msg.sender];
        uint256 amount = m.claimableEth;
        if (amount == 0) revert NothingToClaim();
        m.claimableEth = 0;

        (bool ok, ) = msg.sender.call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit EthClaimed(msg.sender, amount);
    }

    /// @notice Claims all unrefined + refined $PYRE. 10% refining fee on unrefined PYRE is distributed
    ///         to all other miners holding unrefined PYRE.
    function claimPyre() external nonReentrant {
        MinerData storage m = miners[msg.sender];
        _syncRefining(m);

        uint256 unrefined = m.unrefinedPyre;
        uint256 refined = m.refinedPyre;
        if (unrefined == 0 && refined == 0) revert NothingToClaim();

        m.unrefinedPyre = 0;
        m.refinedPyre = 0;
        m.refiningDebt = 0;
        totalUnrefinedPyre -= unrefined;

        uint256 refiningFee = 0;
        if (unrefined > 0 && totalUnrefinedPyre > 0) {
            refiningFee = (unrefined * REFINING_FEE_BPS) / BPS_DENOMINATOR;
            accRefiningPerPyre += (refiningFee * PRECISION) / totalUnrefinedPyre;
        }

        uint256 netPayout = (unrefined - refiningFee) + refined;
        require(pyreToken.transfer(msg.sender, netPayout), "PYRE transfer failed");

        emit PyreClaimed(msg.sender, netPayout, refiningFee);
    }

    function _syncRefining(MinerData storage m) internal {
        if (m.unrefinedPyre > 0) {
            uint256 accrued = (m.unrefinedPyre * accRefiningPerPyre) / PRECISION;
            if (accrued > m.refiningDebt) {
                m.refinedPyre += accrued - m.refiningDebt;
            }
        }
    }

    // ─── Auto-Mine Vault ──────────────────────────────────────────────────────

    function configureAutoMine(
        bool enabled,
        bool randomMode,
        uint8 numSquares,
        uint32 squareMask,
        uint256 ethPerSquare
    ) external payable nonReentrant {
        if (enabled) {
            if (ethPerSquare < MIN_DEPLOY) revert InsufficientDeployAmount();
            if (randomMode) {
                if (numSquares == 0 || numSquares > NUM_SQUARES) revert InvalidSquareMask();
            } else {
                if (_popcount(squareMask & uint32((1 << NUM_SQUARES) - 1)) == 0) revert InvalidSquareMask();
            }
        }

        AutoMineConfig storage cfg = autoMine[msg.sender];
        cfg.enabled = enabled;
        cfg.randomMode = randomMode;
        cfg.numSquares = numSquares;
        cfg.squareMask = squareMask & uint32((1 << NUM_SQUARES) - 1);
        cfg.ethPerSquare = ethPerSquare;
        cfg.balance += msg.value;

        emit AutoMineConfigured(
            msg.sender,
            enabled,
            randomMode,
            numSquares,
            cfg.squareMask,
            ethPerSquare,
            cfg.balance
        );
    }

    function withdrawAutoMine(uint256 amount) external nonReentrant {
        AutoMineConfig storage cfg = autoMine[msg.sender];
        uint256 toWithdraw = amount == 0 ? cfg.balance : amount;
        if (toWithdraw == 0 || toWithdraw > cfg.balance) revert InsufficientAutoMineBalance();
        cfg.balance -= toWithdraw;
        if (cfg.balance == 0) cfg.enabled = false;

        (bool ok, ) = msg.sender.call{value: toWithdraw}("");
        if (!ok) revert TransferFailed();
        emit AutoMineWithdrawn(msg.sender, toWithdraw);
    }

    /// @notice Permissionlessly executes Auto-Mine for configured miners in the current round.
    function executeAutoMine(address[] calldata targetMiners) external nonReentrant {
        Round storage r = _rounds[currentRoundId];
        if (r.settled) revert RoundAlreadySettled();
        if (r.startTime != 0 && block.timestamp >= r.endTime) revert RoundEnded();

        for (uint256 i = 0; i < targetMiners.length; i++) {
            address miner = targetMiners[i];
            AutoMineConfig storage cfg = autoMine[miner];
            if (!cfg.enabled || cfg.lastExecutedRound == currentRoundId) continue;

            uint32 mask = cfg.randomMode
                ? _randomMask(currentRoundId, miner, cfg.numSquares)
                : cfg.squareMask;
            uint256 count = _popcount(mask);
            uint256 cost = cfg.ethPerSquare * count;
            if (count == 0 || cfg.balance < cost) {
                cfg.enabled = false;
                continue;
            }

            cfg.balance -= cost;
            cfg.lastExecutedRound = currentRoundId;
            _deployFor(miner, mask, cost);
        }
    }

    // ─── View Helpers ─────────────────────────────────────────────────────────

    function currentEmissions() public view returns (uint256 mainEmit, uint256 motherlodeEmit) {
        uint256 minted = pyreToken.totalMinted();
        if (minted < 1_000_000 ether) {
            return (1 ether, 0.2 ether);
        } else if (minted < 2_500_000 ether) {
            return (0.5 ether, 0.1 ether);
        } else if (minted < 4_000_000 ether) {
            return (0.25 ether, 0.05 ether);
        } else {
            return (0.125 ether, 0.025 ether);
        }
    }

    function getRound(uint256 roundId) external view returns (Round memory) {
        return _rounds[roundId];
    }

    function getCurrentBoard()
        external
        view
        returns (
            uint256 roundId,
            uint64 startTime,
            uint64 endTime,
            uint32 distributionMask,
            uint256 totalDeployed,
            uint256 motherlode,
            uint256[25] memory squareEth,
            uint32[25] memory squareMiners
        )
    {
        Round storage r = _rounds[currentRoundId];
        return (
            r.id,
            r.startTime,
            r.endTime,
            r.distributionMask,
            r.totalDeployed,
            motherlodePool,
            r.squareEth,
            r.squareMiners
        );
    }

    function getMinerCurrentSquares(address miner, uint256 roundId) external view returns (uint256[25] memory deployed) {
        for (uint8 i = 0; i < NUM_SQUARES; i++) {
            deployed[i] = minerSquareEth[roundId][miner][i];
        }
    }

    function pendingRefinedPyre(address miner) external view returns (uint256) {
        MinerData memory m = miners[miner];
        uint256 accrued = (m.unrefinedPyre * accRefiningPerPyre) / PRECISION;
        uint256 extra = accrued > m.refiningDebt ? accrued - m.refiningDebt : 0;
        return m.refinedPyre + extra;
    }

    function getRecentRounds(uint256 count) external view returns (Round[] memory list) {
        uint256 settled = currentRoundId > 1 ? currentRoundId - 1 : 0;
        uint256 n = count > settled ? settled : count;
        list = new Round[](n);
        for (uint256 i = 0; i < n; i++) {
            list[i] = _rounds[settled - i];
        }
    }

    // ─── Internal Helpers ─────────────────────────────────────────────────────

    function _initRound(uint256 roundId) internal {
        Round storage r = _rounds[roundId];
        r.id = roundId;
        r.distributionMask = _computeDistributionMask(roundId);
    }

    function _computeDistributionMask(uint256 roundId) internal pure returns (uint32 mask) {
        uint8[25] memory idx;
        for (uint8 i = 0; i < 25; i++) idx[i] = i;

        bytes32 h = keccak256(abi.encodePacked("PYRE_DIST_MASK", roundId));
        for (uint256 i = 24; i > 0; i--) {
            uint256 j = uint256(keccak256(abi.encodePacked(h, i))) % (i + 1);
            uint8 tmp = idx[i];
            idx[i] = idx[j];
            idx[j] = tmp;
        }
        for (uint256 k = 0; k < SOLO_SQUARES_COUNT; k++) {
            mask |= uint32(1) << idx[k];
        }
    }

    function _randomMask(uint256 roundId, address miner, uint8 numSquares) internal pure returns (uint32 mask) {
        uint8[25] memory idx;
        for (uint8 i = 0; i < 25; i++) idx[i] = i;
        bytes32 h = keccak256(abi.encodePacked("PYRE_AUTOMINE", roundId, miner));
        for (uint256 i = 24; i > 0; i--) {
            uint256 j = uint256(keccak256(abi.encodePacked(h, i))) % (i + 1);
            uint8 tmp = idx[i];
            idx[i] = idx[j];
            idx[j] = tmp;
        }
        for (uint256 k = 0; k < numSquares; k++) {
            mask |= uint32(1) << idx[k];
        }
    }

    function _findWeightedWinner(uint256 roundId, uint8 square, uint256 sample) internal view returns (address) {
        SquareDeployEntry[] storage entries = _squareEntries[roundId][square];
        uint256 low = 0;
        uint256 high = entries.length - 1;
        while (low < high) {
            uint256 mid = (low + high) / 2;
            if (sample < entries[mid].cumulativeEnd) {
                high = mid;
            } else {
                low = mid + 1;
            }
        }
        return entries[low].miner;
    }

    function _popcount(uint32 x) internal pure returns (uint256 count) {
        while (x != 0) {
            x &= x - 1;
            count++;
        }
    }
}
