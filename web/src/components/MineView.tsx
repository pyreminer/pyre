"use client";

import { useEffect, useMemo, useState } from "react";
import {
  useAccount,
  usePublicClient,
  useReadContract,
  useWriteContract,
  useWaitForTransactionReceipt,
} from "wagmi";
import { formatEther, parseAbiItem, parseEther } from "viem";
import { ACTIVE_CHAIN, CONTRACTS, IS_DEPLOYED } from "@/lib/chains";
import { PYRE_BOARD_ABI, PYRE_TOKEN_ABI } from "@/lib/abis";
import {
  Flame,
  Sparkles,
  Timer,
  Shuffle,
  Grid2x2Check,
  X,
  Bot,
  Coins,
  CheckCircle2,
  ShieldAlert,
  Trophy,
  User,
  LayoutGrid,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

const DEPLOYED_EVENT = parseAbiItem(
  "event Deployed(uint256 indexed roundId, address indexed miner, uint32 squareMask, uint256 ethPerSquare, uint256 totalEth)"
);

function popcount25(mask: number): number {
  let c = 0;
  let m = mask & 0x1ffffff;
  while (m) {
    c += m & 1;
    m >>= 1;
  }
  return c;
}

const LABELS = [
  "A1", "A2", "A3", "A4", "A5",
  "B1", "B2", "B3", "B4", "B5",
  "C1", "C2", "C3", "C4", "C5",
  "D1", "D2", "D3", "D4", "D5",
  "E1", "E2", "E3", "E4", "E5",
];

const PREVIEW_MASK = 0b0010101001010100101010011;

export function MineView() {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient({ chainId: ACTIVE_CHAIN.id });
  const [selected, setSelected] = useState<Set<number>>(() => new Set([12]));
  const [roundMiners, setRoundMiners] = useState<
    { miner: string; squares: number; totalEth: bigint }[]
  >([]);
  const [minersPage, setMinersPage] = useState(0);
  const [ethPerSquareStr, setEthPerSquareStr] = useState("0.001");
  const [panelTab, setPanelTab] = useState<"manual" | "auto">("manual");
  const [autoRandom, setAutoRandom] = useState(true);
  const [autoNumSquares, setAutoNumSquares] = useState(5);
  const [autoDepositStr, setAutoDepositStr] = useState("0.05");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    const id = setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, []);

  const { writeContractAsync, isPending } = useWriteContract();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { isSuccess: txConfirmed } = useWaitForTransactionReceipt({ hash: txHash });

  const { data: boardData, refetch: refetchBoard } = useReadContract({
    address: CONTRACTS.board,
    abi: PYRE_BOARD_ABI,
    functionName: "getCurrentBoard",
    chainId: ACTIVE_CHAIN.id,
    query: { enabled: IS_DEPLOYED, refetchInterval: 2500 },
  });

  const isBoardLoaded = Boolean(boardData);
  const roundId = boardData ? boardData[0] : 0n;
  const startTime = boardData ? Number(boardData[1]) : 0;
  const endTime = boardData ? Number(boardData[2]) : 0;
  const distributionMask = boardData ? Number(boardData[3]) : PREVIEW_MASK;
  const totalDeployed = boardData ? boardData[4] : 0n;
  const motherlode = boardData ? boardData[5] : 0n;
  const squareEth = boardData ? boardData[6] : Array(25).fill(0n);
  const squareMiners = boardData ? boardData[7] : Array(25).fill(0);

  const isSettling = IS_DEPLOYED && startTime > 0 && endTime > 0 && nowSec >= endTime;

  const { data: mySquares, refetch: refetchMySquares } = useReadContract({
    address: CONTRACTS.board,
    abi: PYRE_BOARD_ABI,
    functionName: "getMinerCurrentSquares",
    args: address ? [address, roundId] : undefined,
    query: { enabled: IS_DEPLOYED && !!address, refetchInterval: 2500 },
  });

  const { data: minerData, refetch: refetchMiner } = useReadContract({
    address: CONTRACTS.board,
    abi: PYRE_BOARD_ABI,
    functionName: "miners",
    args: address ? [address] : undefined,
    query: { enabled: IS_DEPLOYED && !!address, refetchInterval: 2500 },
  });

  const { data: pendingRefined = 0n, refetch: refetchPending } = useReadContract({
    address: CONTRACTS.board,
    abi: PYRE_BOARD_ABI,
    functionName: "pendingRefinedPyre",
    args: address ? [address] : undefined,
    query: { enabled: IS_DEPLOYED && !!address, refetchInterval: 2500 },
  });

  const { data: autoCfg } = useReadContract({
    address: CONTRACTS.board,
    abi: PYRE_BOARD_ABI,
    functionName: "autoMine",
    args: address ? [address] : undefined,
    query: { enabled: IS_DEPLOYED && !!address, refetchInterval: 5000 },
  });

  const { data: totalBurned = 0n } = useReadContract({
    address: CONTRACTS.token,
    abi: PYRE_TOKEN_ABI,
    functionName: "totalBurned",
    chainId: ACTIVE_CHAIN.id,
    query: { enabled: IS_DEPLOYED, refetchInterval: 8000 },
  });

  const { data: recentRounds, refetch: refetchRecent } = useReadContract({
    address: CONTRACTS.board,
    abi: PYRE_BOARD_ABI,
    functionName: "getRecentRounds",
    args: [1n],
    chainId: ACTIVE_CHAIN.id,
    query: { enabled: IS_DEPLOYED && roundId > 1n, refetchInterval: 3000 },
  });

  const lastRound = recentRounds && recentRounds.length > 0 && recentRounds[0].settled ? recentRounds[0] : null;

  const { data: myLastSquares } = useReadContract({
    address: CONTRACTS.board,
    abi: PYRE_BOARD_ABI,
    functionName: "getMinerCurrentSquares",
    args: address && lastRound ? [address, lastRound.id] : undefined,
    query: { enabled: IS_DEPLOYED && !!address && !!lastRound, refetchInterval: 6000 },
  });

  const lastWinIdx = lastRound ? Number(lastRound.winningSquare) : -1;
  const lastWinHadMiners = lastRound && lastWinIdx >= 0 ? (lastRound.squareEth[lastWinIdx] ?? 0n) > 0n : false;
  const youWonLastRound = Boolean(
    lastRound &&
      address &&
      lastWinHadMiners &&
      ((!lastRound.isSplit && lastRound.soloWinner.toLowerCase() === address.toLowerCase()) ||
        (lastRound.isSplit && myLastSquares && (myLastSquares[lastWinIdx] ?? 0n) > 0n))
  );

  const lastDeployedRound = minerData ? minerData[4] : 0n;
  const needsCheckpoint =
    IS_DEPLOYED && lastDeployedRound > 0n && lastDeployedRound < roundId;

  const { data: lastRoundCheckpointed, refetch: refetchCheckpointed } = useReadContract({
    address: CONTRACTS.board,
    abi: PYRE_BOARD_ABI,
    functionName: "isCheckpointed",
    args: address && needsCheckpoint ? [lastDeployedRound, address] : undefined,
    query: { enabled: !!address && needsCheckpoint, refetchInterval: 2500 },
  });

  // Pre-warm Keeper at <=2s remaining and retry every 2s while settling so rounds transition in ~1-2s
  const shouldPingKeeper = Boolean(
    IS_DEPLOYED &&
      startTime > 0n &&
      endTime > 0n &&
      (isSettling || (endTime > nowSec && endTime - nowSec <= 2n))
  );

  useEffect(() => {
    if (!shouldPingKeeper) return;
    let cancelled = false;
    const ping = async () => {
      try {
        await fetch("https://keeper.pyreminer.com/tick", { method: "POST" });
        if (!cancelled) {
          refetchBoard();
          refetchRecent();
          refetchMiner();
          refetchCheckpointed();
        }
      } catch {
        // retry on next tick
      }
    };
    ping();
    const id = setInterval(ping, 2000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [shouldPingKeeper, roundId, refetchBoard, refetchRecent, refetchMiner, refetchCheckpointed]);

  // Fetch live miners list for the active round from on-chain Deployed events
  useEffect(() => {
    if (!IS_DEPLOYED || !publicClient || roundId === 0n) return;
    if (totalDeployed === 0n) {
      setRoundMiners([]);
      setMinersPage(0);
      return;
    }
    let active = true;
    const loadMiners = async () => {
      try {
        const latest = await publicClient.getBlockNumber();
        const fromBlock = latest > 600n ? latest - 600n : 0n;
        const logs = await publicClient.getLogs({
          address: CONTRACTS.board,
          event: DEPLOYED_EVENT,
          args: { roundId },
          fromBlock,
          toBlock: latest,
        });
        if (!active) return;
        const byMiner = new Map<string, { mask: number; totalEth: bigint }>();
        for (const lg of logs) {
          const m = lg.args.miner;
          if (!m) continue;
          const key = m.toLowerCase();
          const prev = byMiner.get(key) || { mask: 0, totalEth: 0n };
          byMiner.set(key, {
            mask: prev.mask | Number(lg.args.squareMask ?? 0),
            totalEth: prev.totalEth + (lg.args.totalEth ?? 0n),
          });
        }
        const list = Array.from(byMiner.entries())
          .map(([miner, v]) => ({
            miner,
            squares: popcount25(v.mask),
            totalEth: v.totalEth,
          }))
          .sort((a, b) => (b.totalEth > a.totalEth ? 1 : b.totalEth < a.totalEth ? -1 : 0));
        setRoundMiners(list);
      } catch {
        // ignore transient RPC log errors
      }
    };
    loadMiners();
    return () => {
      active = false;
    };
  }, [publicClient, roundId, totalDeployed]);

  const MINERS_PER_PAGE = 10;
  const totalMinerPages = Math.max(1, Math.ceil(roundMiners.length / MINERS_PER_PAGE));
  const pagedMiners = roundMiners.slice(
    minersPage * MINERS_PER_PAGE,
    (minersPage + 1) * MINERS_PER_PAGE
  );

  // Instant UI refresh as soon as any user transaction confirms on-chain
  useEffect(() => {
    if (!txConfirmed) return;
    refetchBoard();
    refetchMySquares();
    refetchMiner();
    refetchPending();
    refetchRecent();
    refetchCheckpointed();
  }, [txConfirmed, txHash, refetchBoard, refetchMySquares, refetchMiner, refetchPending, refetchRecent, refetchCheckpointed]);

  const showCheckpointBtn = needsCheckpoint && lastRoundCheckpointed === false;
  const claimableEth = minerData ? minerData[0] : 0n;
  const unrefinedPyre = minerData ? minerData[1] : 0n;

  const idleTimeLeft = 60 - (nowSec % 60);
  const timeLeft = startTime === 0 ? idleTimeLeft : Math.max(0, endTime - nowSec);
  const progressPct =
    startTime === 0
      ? (idleTimeLeft / 60) * 100
      : Math.min(100, Math.max(0, (timeLeft / Math.max(1, endTime - startTime)) * 100));

  const squareMask = useMemo(() => {
    let m = 0;
    selected.forEach((idx) => {
      m |= 1 << idx;
    });
    return m;
  }, [selected]);

  const ethPerSqWei = useMemo(() => {
    try {
      return ethPerSquareStr ? parseEther(ethPerSquareStr) : 0n;
    } catch {
      return 0n;
    }
  }, [ethPerSquareStr]);

  const totalDeployCost = ethPerSqWei * BigInt(selected.size);

  const toggleSquare = (idx: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const selectRandom = (n: number) => {
    const indices = Array.from({ length: 25 }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    setSelected(new Set(indices.slice(0, n)));
  };

  const handleDeploy = async () => {
    if (!IS_DEPLOYED) {
      setStatusMsg(
        `Preview mode: ${selected.size} keys pressed (${formatEther(totalDeployCost)} ETH).`
      );
      return;
    }
    if (!isConnected) {
      setStatusMsg("Connect your wallet first to deploy.");
      return;
    }
    if (selected.size === 0 || ethPerSqWei < parseEther("0.0001")) {
      setStatusMsg("Minimum deploy is 0.0001 ETH per key.");
      return;
    }
    try {
      setStatusMsg(null);
      const h = await writeContractAsync({
        address: CONTRACTS.board,
        abi: PYRE_BOARD_ABI,
        functionName: "deploy",
        args: [squareMask],
        value: totalDeployCost,
        chainId: ACTIVE_CHAIN.id,
      });
      setTxHash(h);
      setStatusMsg(`Deployed ${formatEther(totalDeployCost)} ETH across ${selected.size} keys!`);
    } catch (e) {
      setStatusMsg((e as Error).message.slice(0, 140));
    }
  };

  const handleConfigureAuto = async (enable: boolean) => {
    if (!IS_DEPLOYED) {
      setStatusMsg("Preview mode: Auto-Mine is disabled.");
      return;
    }
    if (!isConnected) return;
    try {
      setStatusMsg(null);
      const depositWei = autoDepositStr ? parseEther(autoDepositStr) : 0n;
      const h = await writeContractAsync({
        address: CONTRACTS.board,
        abi: PYRE_BOARD_ABI,
        functionName: "configureAutoMine",
        args: [enable, autoRandom, autoNumSquares, squareMask, ethPerSqWei],
        value: enable ? depositWei : 0n,
        chainId: ACTIVE_CHAIN.id,
      });
      setTxHash(h);
      setStatusMsg(enable ? "Auto-Mine armed & funded!" : "Auto-Mine paused.");
    } catch (e) {
      setStatusMsg((e as Error).message.slice(0, 140));
    }
  };

  const handleWithdrawAuto = async () => {
    if (!IS_DEPLOYED || !isConnected) return;
    try {
      setStatusMsg(null);
      const h = await writeContractAsync({
        address: CONTRACTS.board,
        abi: PYRE_BOARD_ABI,
        functionName: "withdrawAutoMine",
        args: [0n],
        chainId: ACTIVE_CHAIN.id,
      });
      setTxHash(h);
      setStatusMsg("Auto-Mine ETH withdrawn to wallet.");
    } catch (e) {
      setStatusMsg((e as Error).message.slice(0, 140));
    }
  };

  const handleSimpleCall = async (fn: "claimEth" | "claimPyre" | "emergencyReset") => {
    if (!IS_DEPLOYED || !isConnected) return;
    try {
      setStatusMsg(null);
      const h = await writeContractAsync({
        address: CONTRACTS.board,
        abi: PYRE_BOARD_ABI,
        functionName: fn,
        chainId: ACTIVE_CHAIN.id,
      });
      setTxHash(h);
      setStatusMsg(`Transaction sent (${fn}).`);
    } catch (e) {
      setStatusMsg((e as Error).message.slice(0, 140));
    }
  };

  const handleCheckpoint = async () => {
    if (!IS_DEPLOYED || !isConnected || !needsCheckpoint) return;
    try {
      setStatusMsg(null);
      const h = await writeContractAsync({
        address: CONTRACTS.board,
        abi: PYRE_BOARD_ABI,
        functionName: "checkpoint",
        args: [lastDeployedRound],
        chainId: ACTIVE_CHAIN.id,
      });
      setTxHash(h);
      setStatusMsg(`Checkpointed Round #${lastDeployedRound.toString()}!`);
    } catch (e) {
      setStatusMsg((e as Error).message.slice(0, 140));
    }
  };

  return (
    <div className="space-y-6">
      {!IS_DEPLOYED && (
        <div className="paper-card overflow-hidden">
          <div className="hazard-strip-acid" />
          <div className="flex items-center gap-3 px-4 py-2.5 text-xs font-medium text-[#0b0b0c]">
            <ShieldAlert className="h-4 w-4 shrink-0 text-[#ff5a1f]" />
            <span>
              <strong>PREVIEW MODE</strong> — Connect to {ACTIVE_CHAIN.name} to mine live on-chain.
            </span>
          </div>
        </div>
      )}

      {/* Top Live Round Bar */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="ink-card p-4">
          <div className="flex items-center justify-between text-[11px] font-mono-num uppercase text-[#a9abb0]">
            <span>ROUND</span>
            <Timer className="h-3.5 w-3.5 text-[#a8ff1a]" />
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-head text-4xl font-black leading-none text-[#f5f5f2]">
              {isBoardLoaded ? `#${roundId.toString()}` : "#…"}
            </span>
            <span
              className={`font-mono-num text-sm font-bold ${
                isSettling ? "text-[#ff5a1f] animate-pulse" : "text-[#a8ff1a]"
              }`}
            >
              {isSettling ? "SETTLING…" : `${timeLeft}s`}
            </span>
          </div>
          <div className="mt-3 h-2 w-full border border-[#2d2f36] bg-[#0b0b0c]">
            <div
              className="h-full bg-[#a8ff1a] transition-all duration-1000"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="paper-card p-4 !bg-[#ff5a1f] !text-[#0b0b0c]">
          <div className="flex items-center justify-between text-[11px] font-mono-num font-bold uppercase text-[#0b0b0c]/80">
            <span>MOTHERLODE</span>
            <Sparkles className="h-3.5 w-3.5 text-[#0b0b0c]" />
          </div>
          <div className="mt-1 font-head text-4xl font-black leading-none text-[#0b0b0c]">
            {Number(formatEther(motherlode)).toFixed(2)}{" "}
            <span className="text-xl">PYRE</span>
          </div>
          <div className="mt-1.5 font-mono-num text-[10px] font-bold uppercase text-[#0b0b0c]/75">
            1 : 500 ODDS EVERY ROUND
          </div>
        </div>

        <div className="ink-card p-4">
          <div className="text-[11px] font-mono-num uppercase text-[#a9abb0]">
            ROUND DEPLOYED
          </div>
          <div className="mt-1 font-head text-4xl font-black leading-none text-[#f5f5f2]">
            {Number(formatEther(totalDeployed)).toFixed(4)}{" "}
            <span className="text-xl text-[#a9abb0]">ETH</span>
          </div>
          <div className="mt-1.5 font-mono-num text-[10px] text-[#85878c]">
            10% LOSING ETH → BUYBACK
          </div>
        </div>

        <div className="ink-card p-4">
          <div className="flex items-center justify-between text-[11px] font-mono-num uppercase text-[#a9abb0]">
            <span>BURNED ON PYRE</span>
            <Flame className="h-3.5 w-3.5 text-[#ff5a1f]" />
          </div>
          <div className="mt-1 font-head text-4xl font-black leading-none text-[#a8ff1a]">
            {Number(formatEther(totalBurned)).toLocaleString(undefined, {
              maximumFractionDigits: 2,
            })}{" "}
            <span className="text-xl text-[#f5f5f2]">PYRE</span>
          </div>
          <div className="mt-1.5 font-mono-num text-[10px] text-[#85878c]">
            90% BURN / 10% STAKERS
          </div>
        </div>
      </div>

      {/* Last Round Winner Banner */}
      {lastRound && lastWinIdx >= 0 && (
        <div
          className={`border-2 px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
            youWonLastRound
              ? "border-[#a8ff1a] bg-[#141910]"
              : "border-[#2a2c32] bg-[#131417]"
          }`}
        >
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <div className="flex items-center gap-1.5 font-mono-num text-[11px] font-bold uppercase text-[#a9abb0]">
              <Trophy className="h-4 w-4 text-[#a8ff1a]" />
              <span>LAST ROUND #{lastRound.id.toString()}</span>
            </div>
            <span className="bg-[#a8ff1a] px-2.5 py-0.5 font-head text-lg font-black leading-none text-[#0b0b0c]">
              WIN {LABELS[lastWinIdx]}
            </span>
            <span
              className={`px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase ${
                lastRound.isSplit
                  ? "bg-[#25262b] text-[#f5f5f2]"
                  : "bg-[#ff5fae] text-[#0b0b0c]"
              }`}
            >
              {lastRound.isSplit ? "SPLIT" : "SOLO"}
            </span>
            {youWonLastRound && (
              <span className="border border-[#a8ff1a] bg-[#a8ff1a]/15 px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase text-[#a8ff1a]">
                YOU WON
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-num text-[11px]">
            {lastWinHadMiners ? (
              <>
                <span className="text-[#a8ff1a] font-bold">
                  +{Number(formatEther(lastRound.mainRewardPyre + lastRound.motherlodeRewardPyre)).toFixed(2)} PYRE
                  {lastRound.motherlodeRewardPyre > 0n && " (MOTHERLODE!)"}
                </span>
                <span className="text-[#f5f5f2]">
                  {Number(formatEther(lastRound.totalReturnedEth)).toFixed(4)} ETH WON
                </span>
                {!lastRound.isSplit && lastRound.soloWinner !== "0x0000000000000000000000000000000000000000" ? (
                  <span className="text-[#a9abb0]">
                    BY {lastRound.soloWinner.slice(0, 6)}…{lastRound.soloWinner.slice(-4)}
                  </span>
                ) : (
                  <span className="text-[#a9abb0]">
                    {Number(lastRound.squareMiners[lastWinIdx] ?? 0)} WINNER
                    {Number(lastRound.squareMiners[lastWinIdx] ?? 0) === 1 ? "" : "S"}
                  </span>
                )}
              </>
            ) : (
              <span className="text-[#ff5a1f] font-bold">
                EMPTY KEY · +{Number(formatEther(lastRound.mainRewardPyre)).toFixed(2)} PYRE ROLLED TO MOTHERLODE
              </span>
            )}
          </div>
        </div>
      )}

      {/* Main Split: 5x5 Mechanical Keypad Board + Zine Paper Control Slip */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: 5x5 Keycap Board */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 font-mono-num text-[11px] font-semibold">
              <span className="flex items-center gap-1.5 text-[#f5f5f2]">
                <span className="h-2.5 w-2.5 bg-[#ff5fae]" /> SOLO (10)
              </span>
              <span className="flex items-center gap-1.5 text-[#a9abb0]">
                <span className="h-2.5 w-2.5 bg-[#55565a]" /> SPLIT (15)
              </span>
              <span className="flex items-center gap-1.5 text-[#a8ff1a]">
                <span className="h-2.5 w-2.5 bg-[#a8ff1a]" /> ARMED ({selected.size})
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => selectRandom(1)}
                className="flex items-center gap-1 border-2 border-[#2b2d33] bg-[#141518] px-2.5 py-1 font-mono-num text-[11px] font-bold text-[#f5f5f2] hover:border-[#a8ff1a] hover:text-[#a8ff1a] transition"
              >
                <Shuffle className="h-3 w-3" /> 1
              </button>
              <button
                onClick={() => selectRandom(5)}
                className="flex items-center gap-1 border-2 border-[#2b2d33] bg-[#141518] px-2.5 py-1 font-mono-num text-[11px] font-bold text-[#f5f5f2] hover:border-[#a8ff1a] hover:text-[#a8ff1a] transition"
              >
                <Shuffle className="h-3 w-3" /> 5
              </button>
              <button
                onClick={() =>
                  setSelected(new Set(Array.from({ length: 25 }, (_, i) => i)))
                }
                className="flex items-center gap-1 border-2 border-[#2b2d33] bg-[#141518] px-2.5 py-1 font-mono-num text-[11px] font-bold text-[#f5f5f2] hover:border-[#a8ff1a] hover:text-[#a8ff1a] transition"
              >
                <Grid2x2Check className="h-3 w-3" /> ALL 25
              </button>
              <button
                onClick={() => setSelected(new Set())}
                className="flex items-center gap-1 border-2 border-[#2b2d33] bg-[#141518] px-2 py-1 font-mono-num text-[11px] text-[#a9abb0] hover:border-[#ff5a1f] hover:text-[#ff5a1f] transition"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="keypad-chassis p-2 sm:p-4">
            <div className="grid grid-cols-5 gap-1.5 sm:gap-3 pb-1.5">
              {Array.from({ length: 25 }, (_, idx) => {
                const isSolo = (distributionMask & (1 << idx)) !== 0;
                const isSel = selected.has(idx);
                const sqVal = squareEth[idx] ?? 0n;
                const sqMiners = Number(squareMiners[idx] ?? 0);
                const mineVal = mySquares ? mySquares[idx] : 0n;

                return (
                  <button
                    key={idx}
                    onClick={() => toggleSquare(idx)}
                    className={`keycap flex flex-col justify-between p-1.5 sm:p-3 text-left min-h-[72px] sm:min-h-[98px] ${
                      isSel
                        ? "keycap-acid keycap-pressed"
                        : mineVal > 0n
                        ? "keycap-orange"
                        : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-0.5 sm:gap-1">
                      <span
                        className={`font-mono-num text-[10px] sm:text-[11px] font-bold ${
                          isSel || mineVal > 0n ? "text-[#0b0b0c]" : "text-[#a9abb0]"
                        }`}
                      >
                        {LABELS[idx]}
                      </span>
                      <span
                        className={`px-0.5 sm:px-1 py-0.5 font-mono-num text-[7px] sm:text-[9px] font-bold uppercase ${
                          isSel
                            ? "bg-[#0b0b0c] text-[#a8ff1a]"
                            : isSolo
                            ? "bg-[#ff5fae] text-[#0b0b0c]"
                            : "bg-[#0b0b0c]/60 text-[#a9abb0]"
                        }`}
                      >
                        {isSolo ? "SOLO" : "SPLIT"}
                      </span>
                    </div>

                    <div className="mt-1.5 sm:mt-2">
                      <div
                        className={`font-mono-num text-[10px] sm:text-sm font-bold tracking-tighter sm:tracking-normal ${
                          isSel || mineVal > 0n ? "text-[#0b0b0c]" : "text-[#f5f5f2]"
                        }`}
                      >
                        {sqVal > 0n ? Number(formatEther(sqVal)).toFixed(4) : "0.0000"}
                      </div>
                      <div
                        className={`flex items-center justify-between text-[10px] font-mono-num ${
                          isSel || mineVal > 0n ? "text-[#0b0b0c]/75" : "text-[#85878c]"
                        }`}
                      >
                        <span>{sqMiners}m</span>
                        {mineVal > 0n && <span className="font-bold">YOU</span>}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Zine Paper Control Slip + Rewards */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-5">
          {/* Deploy Slip (.paper-card) */}
          <div className="paper-card overflow-hidden">
            <div className="hazard-strip" />
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="stamp-orange px-2.5 py-0.5 text-xl leading-tight">
                  DEPLOY SLIP
                </span>
                <span className="font-mono-num text-[11px] font-bold text-[#55565a]">
                  {selected.size} KEYS ARMED
                </span>
              </div>

              <div className="grid grid-cols-2 border-2 border-[#0b0b0c] bg-[#e4e6e9]">
                <button
                  onClick={() => setPanelTab("manual")}
                  className={`py-2 font-mono-num text-xs font-bold uppercase transition ${
                    panelTab === "manual"
                      ? "bg-[#0b0b0c] text-[#a8ff1a]"
                      : "text-[#0b0b0c] hover:bg-[#d6d8dc]"
                  }`}
                >
                  Manual
                </button>
                <button
                  onClick={() => setPanelTab("auto")}
                  className={`flex items-center justify-center gap-1 py-2 font-mono-num text-xs font-bold uppercase transition ${
                    panelTab === "auto"
                      ? "bg-[#0b0b0c] text-[#a8ff1a]"
                      : "text-[#0b0b0c] hover:bg-[#d6d8dc]"
                  }`}
                >
                  <Bot className="h-3.5 w-3.5" /> Auto-Mine
                </button>
              </div>

              {panelTab === "manual" ? (
                <div className="space-y-4">
                  <div>
                    <div className="mb-1 flex items-center justify-between font-mono-num text-[11px] font-bold uppercase text-[#55565a]">
                      <span>ETH per key</span>
                      <span>MIN 0.0001</span>
                    </div>
                    <input
                      type="number"
                      step="0.0005"
                      min="0.0001"
                      value={ethPerSquareStr}
                      onChange={(e) => setEthPerSquareStr(e.target.value)}
                      className="w-full border-b-[3px] border-[#0b0b0c] bg-transparent px-1 py-2 font-mono-num text-xl font-bold text-[#0b0b0c] outline-none focus:border-[#ff5a1f]"
                    />
                    <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                      {["0.0005", "0.001", "0.005", "0.01"].map((v) => (
                        <button
                          key={v}
                          onClick={() => setEthPerSquareStr(v)}
                          className={`border-2 border-[#0b0b0c] py-1 font-mono-num text-[11px] font-bold transition ${
                            ethPerSquareStr === v
                              ? "bg-[#a8ff1a] text-[#0b0b0c]"
                              : "bg-white text-[#0b0b0c] hover:bg-[#e4e6e9]"
                          }`}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="border-t-2 border-b-2 border-[#0b0b0c] py-2.5 space-y-1.5 font-mono-num text-xs">
                    <div className="flex justify-between font-bold text-[#0b0b0c]">
                      <span>TOTAL COST</span>
                      <span>{Number(formatEther(totalDeployCost)).toFixed(5)} ETH</span>
                    </div>
                    <div className="flex justify-between text-[#55565a]">
                      <span>ADMIN FEE</span>
                      <span>1%</span>
                    </div>
                    <div className="flex justify-between text-[#55565a]">
                      <span>ROUND REWARD</span>
                      <span className="font-bold text-[#ff5a1f]">1.0 PYRE + 0.2 POT</span>
                    </div>
                  </div>

                  <button
                    onClick={handleDeploy}
                    disabled={
                      isPending ||
                      !isConnected ||
                      isSettling ||
                      selected.size === 0 ||
                      ethPerSqWei < parseEther("0.0001")
                    }
                    className="keycap keycap-acid w-full py-3 font-head text-2xl font-black tracking-wide disabled:opacity-40"
                  >
                    {!isConnected
                      ? "CONNECT WALLET"
                      : isSettling
                      ? "SETTLING ROUND…"
                      : isPending
                      ? "CONFIRMING…"
                      : `DEPLOY ${Number(formatEther(totalDeployCost)).toFixed(4)} ETH`}
                  </button>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between border-2 border-[#0b0b0c] bg-white px-3 py-2 font-mono-num text-xs">
                    <span className="font-bold text-[#55565a]">VAULT BALANCE</span>
                    <span className="font-bold text-[#0b0b0c]">
                      {autoCfg ? Number(formatEther(autoCfg[5])).toFixed(4) : "0.0000"} ETH
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block font-mono-num text-[10px] font-bold uppercase text-[#55565a]">
                        Deposit ETH
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={autoDepositStr}
                        onChange={(e) => setAutoDepositStr(e.target.value)}
                        className="w-full border-b-[3px] border-[#0b0b0c] bg-transparent py-1.5 font-mono-num text-sm font-bold text-[#0b0b0c] outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-mono-num text-[10px] font-bold uppercase text-[#55565a]">
                        ETH / key
                      </label>
                      <input
                        type="number"
                        step="0.0005"
                        value={ethPerSquareStr}
                        onChange={(e) => setEthPerSquareStr(e.target.value)}
                        className="w-full border-b-[3px] border-[#0b0b0c] bg-transparent py-1.5 font-mono-num text-sm font-bold text-[#0b0b0c] outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs font-semibold text-[#0b0b0c]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoRandom}
                        onChange={(e) => setAutoRandom(e.target.checked)}
                        className="h-4 w-4 accent-[#0b0b0c]"
                      />
                      Random keys per round
                    </label>
                    {autoRandom && (
                      <input
                        type="number"
                        min={1}
                        max={25}
                        value={autoNumSquares}
                        onChange={(e) =>
                          setAutoNumSquares(Math.min(25, Math.max(1, Number(e.target.value))))
                        }
                        className="w-16 border-2 border-[#0b0b0c] bg-white px-2 py-1 text-center font-mono-num text-xs font-bold text-[#0b0b0c]"
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      onClick={() => handleConfigureAuto(true)}
                      disabled={isPending}
                      className="keycap keycap-acid py-2.5 font-head text-lg font-black disabled:opacity-40"
                    >
                      ARM AUTO
                    </button>
                    <button
                      onClick={handleWithdrawAuto}
                      disabled={isPending || !autoCfg || autoCfg[5] === 0n}
                      className="keycap py-2.5 font-head text-lg font-black disabled:opacity-40"
                    >
                      WITHDRAW
                    </button>
                  </div>
                </div>
              )}

              {statusMsg && (
                <p className="border-2 border-[#0b0b0c] bg-[#0b0b0c] px-3 py-2 font-mono-num text-[11px] text-[#a8ff1a]">
                  {statusMsg}
                </p>
              )}
            </div>
          </div>

          {/* Rewards Card */}
          <div className="ink-card p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-head text-2xl font-black text-[#f5f5f2]">
                <Coins className="h-4 w-4 text-[#a8ff1a]" /> MY REWARDS
              </span>
              {showCheckpointBtn && (
                <button
                  onClick={handleCheckpoint}
                  disabled={isPending}
                  className="flex items-center gap-1 bg-[#a8ff1a] px-2.5 py-1 font-mono-num text-[10px] font-bold text-[#0b0b0c] hover:bg-[#bdf954] transition animate-pulse"
                >
                  <CheckCircle2 className="h-3 w-3" /> CHECKPOINT #{lastDeployedRound.toString()}
                </button>
              )}
            </div>

            {showCheckpointBtn && (
              <div className="border-2 border-[#a8ff1a] bg-[#a8ff1a]/10 px-3 py-2 font-mono-num text-[11px] text-[#a8ff1a]">
                Round #{lastDeployedRound.toString()} settled — tap{" "}
                <strong>CHECKPOINT #{lastDeployedRound.toString()}</strong> (or deploy next round) to credit your ETH &amp; $PYRE rewards.
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="border-2 border-[#2a2c33] bg-[#0b0b0c] p-3">
                <div className="font-mono-num text-[10px] uppercase text-[#a9abb0]">
                  Claimable ETH
                </div>
                <div className="mt-1 font-mono-num text-sm font-bold text-[#f5f5f2]">
                  {Number(formatEther(claimableEth)).toFixed(5)}
                </div>
                <button
                  onClick={() => handleSimpleCall("claimEth")}
                  disabled={isPending || claimableEth === 0n}
                  className="mt-2.5 w-full border-2 border-[#f5f5f2] py-1 font-mono-num text-[10px] font-bold uppercase text-[#f5f5f2] hover:bg-[#f5f5f2] hover:text-[#0b0b0c] transition disabled:opacity-35"
                >
                  Claim ETH
                </button>
              </div>

              <div className="border-2 border-[#2a2c33] bg-[#0b0b0c] p-3">
                <div className="font-mono-num text-[10px] uppercase text-[#a9abb0]">
                  Unrefined + Bonus
                </div>
                <div className="mt-1 font-mono-num text-sm font-bold text-[#a8ff1a]">
                  {Number(formatEther(unrefinedPyre + pendingRefined)).toFixed(4)}
                </div>
                <button
                  onClick={() => handleSimpleCall("claimPyre")}
                  disabled={isPending || unrefinedPyre + pendingRefined === 0n}
                  className="mt-2.5 w-full bg-[#ff5a1f] py-1 font-mono-num text-[10px] font-bold uppercase text-[#0b0b0c] hover:bg-[#ff7442] transition disabled:opacity-35"
                >
                  Claim $PYRE
                </button>
              </div>
            </div>

            <p className="text-[11px] text-[#a9abb0] leading-relaxed">
              Claiming unrefined <span className="text-[#f5f5f2] font-semibold">$PYRE</span> pays a{" "}
              <span className="text-[#ff5a1f] font-semibold">10% refining fee</span> redistributed to all other miners holding unrefined $PYRE.
            </p>
          </div>

          {/* Live Round Miners List */}
          <div className="ink-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono-num text-xs font-bold uppercase tracking-wider text-[#a9abb0] border-b border-dashed border-[#3a3d45] pb-0.5">
                MINERS ({roundMiners.length})
              </span>
              <span className="font-mono-num text-[10px] font-bold uppercase text-[#85878c]">
                ROUND {isBoardLoaded ? `#${roundId.toString()}` : "#…"}
              </span>
            </div>

            {roundMiners.length === 0 ? (
              <p className="py-3 text-center font-mono-num text-xs text-[#6f7278]">
                No miners in this round yet. Deploy ETH to start the countdown!
              </p>
            ) : (
              <div className="divide-y divide-[#1f2127]">
                {pagedMiners.map((m) => {
                  const isMe = address && m.miner === address.toLowerCase();
                  return (
                    <a
                      key={m.miner}
                      href={`https://explorer.inkonchain.com/address/${m.miner}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between py-2.5 hover:bg-[#16181d] px-1.5 -mx-1.5 transition"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${
                            isMe
                              ? "border-[#a8ff1a] bg-[#a8ff1a]/15 text-[#a8ff1a]"
                              : "border-[#2f323a] bg-[#1a1c22] text-[#a9abb0]"
                          }`}
                        >
                          <User className="h-3.5 w-3.5" />
                        </div>
                        <span className="truncate font-mono-num text-xs font-semibold text-[#f5f5f2]">
                          {m.miner.slice(0, 6)}…{m.miner.slice(-4)}
                        </span>
                        {isMe && (
                          <span className="bg-[#a8ff1a] px-1.5 py-0.5 font-mono-num text-[9px] font-black text-[#0b0b0c]">
                            YOU
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 shrink-0 font-mono-num text-xs">
                        <span className="flex items-center gap-1 text-[#a9abb0]">
                          <LayoutGrid className="h-3 w-3 text-[#6f7278]" />
                          {m.squares}
                        </span>
                        <span className="font-bold text-[#f5f5f2] min-w-[74px] text-right">
                          {Number(formatEther(m.totalEth)).toFixed(4)}{" "}
                          <span className="text-[10px] text-[#a8ff1a]">ETH</span>
                        </span>
                      </div>
                    </a>
                  );
                })}
              </div>
            )}

            {totalMinerPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  onClick={() => setMinersPage((p) => Math.max(0, p - 1))}
                  disabled={minersPage === 0}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[#2f323a] bg-[#141518] text-[#f5f5f2] hover:border-[#a8ff1a] disabled:opacity-30"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono-num text-[10px] text-[#a9abb0]">
                  {minersPage + 1} / {totalMinerPages}
                </span>
                <button
                  onClick={() => setMinersPage((p) => Math.min(totalMinerPages - 1, p + 1))}
                  disabled={minersPage >= totalMinerPages - 1}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[#2f323a] bg-[#141518] text-[#f5f5f2] hover:border-[#a8ff1a] disabled:opacity-30"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
