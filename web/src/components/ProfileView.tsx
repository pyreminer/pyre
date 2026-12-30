"use client";

import { useEffect, useState } from "react";
import {
  useAccount,
  useBalance,
  useDisconnect,
  useReadContract,
  useWriteContract,
  useWaitForTransactionReceipt,
} from "wagmi";
import { formatEther } from "viem";
import { ACTIVE_CHAIN, CONTRACTS, IS_DEPLOYED } from "@/lib/chains";
import { PYRE_BOARD_ABI, PYRE_STAKING_ABI, PYRE_TOKEN_ABI } from "@/lib/abis";
import type { TabKey } from "@/components/Navbar";
import {
  User,
  Copy,
  Check,
  ExternalLink,
  LogOut,
  Coins,
  Layers,
  Bot,
  Trophy,
  CheckCircle2,
  Flame,
} from "lucide-react";

const LABELS = [
  "A1", "A2", "A3", "A4", "A5",
  "B1", "B2", "B3", "B4", "B5",
  "C1", "C2", "C3", "C4", "C5",
  "D1", "D2", "D3", "D4", "D5",
  "E1", "E2", "E3", "E4", "E5",
];

interface ProfileViewProps {
  onNavigate?: (tab: TabKey) => void;
}

export function ProfileView({ onNavigate }: ProfileViewProps) {
  const { address, isConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const { writeContractAsync, isPending } = useWriteContract();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { isSuccess: txConfirmed } = useWaitForTransactionReceipt({ hash: txHash });
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const { data: ethBal, refetch: refetchEth } = useBalance({
    address,
    chainId: ACTIVE_CHAIN.id,
    query: { enabled: !!address, refetchInterval: 5000 },
  });

  const { data: pyreBal = 0n, refetch: refetchPyre } = useReadContract({
    address: CONTRACTS.token,
    abi: PYRE_TOKEN_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: ACTIVE_CHAIN.id,
    query: { enabled: IS_DEPLOYED && !!address, refetchInterval: 5000 },
  });

  const { data: boardData } = useReadContract({
    address: CONTRACTS.board,
    abi: PYRE_BOARD_ABI,
    functionName: "getCurrentBoard",
    chainId: ACTIVE_CHAIN.id,
    query: { enabled: IS_DEPLOYED, refetchInterval: 5000 },
  });
  const currentRoundId = boardData ? boardData[0] : 0n;

  const { data: minerData, refetch: refetchMiner } = useReadContract({
    address: CONTRACTS.board,
    abi: PYRE_BOARD_ABI,
    functionName: "miners",
    args: address ? [address] : undefined,
    chainId: ACTIVE_CHAIN.id,
    query: { enabled: IS_DEPLOYED && !!address, refetchInterval: 5000 },
  });

  const { data: pendingRefined = 0n, refetch: refetchRefined } = useReadContract({
    address: CONTRACTS.board,
    abi: PYRE_BOARD_ABI,
    functionName: "pendingRefinedPyre",
    args: address ? [address] : undefined,
    chainId: ACTIVE_CHAIN.id,
    query: { enabled: IS_DEPLOYED && !!address, refetchInterval: 5000 },
  });

  const { data: autoCfg, refetch: refetchAuto } = useReadContract({
    address: CONTRACTS.board,
    abi: PYRE_BOARD_ABI,
    functionName: "autoMine",
    args: address ? [address] : undefined,
    chainId: ACTIVE_CHAIN.id,
    query: { enabled: IS_DEPLOYED && !!address, refetchInterval: 6000 },
  });

  const { data: stakeInfo, refetch: refetchStaked } = useReadContract({
    address: CONTRACTS.staking,
    abi: PYRE_STAKING_ABI,
    functionName: "stakes",
    args: address ? [address] : undefined,
    chainId: ACTIVE_CHAIN.id,
    query: { enabled: IS_DEPLOYED && !!address, refetchInterval: 6000 },
  });
  const stakedBal = stakeInfo ? stakeInfo[0] : 0n;

  const { data: totalStaked = 0n } = useReadContract({
    address: CONTRACTS.staking,
    abi: PYRE_STAKING_ABI,
    functionName: "totalStaked",
    chainId: ACTIVE_CHAIN.id,
    query: { enabled: IS_DEPLOYED, refetchInterval: 8000 },
  });

  const { data: pendingYield = 0n, refetch: refetchYield } = useReadContract({
    address: CONTRACTS.staking,
    abi: PYRE_STAKING_ABI,
    functionName: "pendingYield",
    args: address ? [address] : undefined,
    chainId: ACTIVE_CHAIN.id,
    query: { enabled: IS_DEPLOYED && !!address, refetchInterval: 6000 },
  });

  const lastDeployedRound = minerData ? minerData[4] : 0n;
  const needsCheckpoint =
    IS_DEPLOYED && lastDeployedRound > 0n && currentRoundId > 0n && lastDeployedRound < currentRoundId;

  const { data: lastRoundCheckpointed, refetch: refetchCheckpointed } = useReadContract({
    address: CONTRACTS.board,
    abi: PYRE_BOARD_ABI,
    functionName: "isCheckpointed",
    args: address && needsCheckpoint ? [lastDeployedRound, address] : undefined,
    chainId: ACTIVE_CHAIN.id,
    query: { enabled: !!address && needsCheckpoint, refetchInterval: 5000 },
  });

  const { data: recentRounds = [] } = useReadContract({
    address: CONTRACTS.board,
    abi: PYRE_BOARD_ABI,
    functionName: "getRecentRounds",
    args: [15n],
    chainId: ACTIVE_CHAIN.id,
    query: { enabled: IS_DEPLOYED, refetchInterval: 8000 },
  });

  useEffect(() => {
    if (!txConfirmed) return;
    refetchEth();
    refetchPyre();
    refetchMiner();
    refetchRefined();
    refetchAuto();
    refetchStaked();
    refetchYield();
    refetchCheckpointed();
  }, [
    txConfirmed,
    txHash,
    refetchEth,
    refetchPyre,
    refetchMiner,
    refetchRefined,
    refetchAuto,
    refetchStaked,
    refetchYield,
    refetchCheckpointed,
  ]);

  const claimableEth = minerData ? minerData[0] : 0n;
  const unrefinedPyre = minerData ? minerData[1] : 0n;
  const totalClaimablePyre = unrefinedPyre + pendingRefined;
  const showCheckpointBtn = needsCheckpoint && lastRoundCheckpointed === false;
  const autoEnabled = autoCfg ? Boolean(autoCfg[0]) : false;
  const autoBalance = autoCfg ? autoCfg[5] : 0n;
  const poolSharePct =
    totalStaked > 0n && stakedBal > 0n
      ? (Number(formatEther(stakedBal)) / Number(formatEther(totalStaked))) * 100
      : 0;

  const soloWins = address
    ? recentRounds.filter(
        (r) => !r.isSplit && r.soloWinner.toLowerCase() === address.toLowerCase()
      )
    : [];

  const handleCopy = async () => {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const runBoardTx = async (fn: "claimEth" | "claimPyre" | "withdrawAutoMine" | "checkpoint") => {
    if (!IS_DEPLOYED || !isConnected) return;
    try {
      setStatusMsg(null);
      let h: `0x${string}`;
      if (fn === "checkpoint") {
        h = await writeContractAsync({
          address: CONTRACTS.board,
          abi: PYRE_BOARD_ABI,
          functionName: "checkpoint",
          args: [lastDeployedRound],
          chainId: ACTIVE_CHAIN.id,
        });
      } else if (fn === "withdrawAutoMine") {
        h = await writeContractAsync({
          address: CONTRACTS.board,
          abi: PYRE_BOARD_ABI,
          functionName: "withdrawAutoMine",
          args: [0n],
          chainId: ACTIVE_CHAIN.id,
        });
      } else {
        h = await writeContractAsync({
          address: CONTRACTS.board,
          abi: PYRE_BOARD_ABI,
          functionName: fn,
          chainId: ACTIVE_CHAIN.id,
        });
      }
      setTxHash(h);
      setStatusMsg(`Transaction submitted (${fn}).`);
    } catch (e) {
      setStatusMsg((e as Error).message.slice(0, 140));
    }
  };

  const runStakingTx = async (fn: "claimYield" | "compound") => {
    if (!IS_DEPLOYED || !isConnected) return;
    try {
      setStatusMsg(null);
      const h = await writeContractAsync({
        address: CONTRACTS.staking,
        abi: PYRE_STAKING_ABI,
        functionName: fn,
        chainId: ACTIVE_CHAIN.id,
      });
      setTxHash(h);
      setStatusMsg(`Transaction submitted (${fn}).`);
    } catch (e) {
      setStatusMsg((e as Error).message.slice(0, 140));
    }
  };

  if (!isConnected || !address) {
    return (
      <div className="mx-auto max-w-2xl py-10">
        <div className="ink-card p-8 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center border-2 border-[#a8ff1a] bg-[#0b0b0c] text-[#a8ff1a]">
            <User className="h-7 w-7" />
          </div>
          <h1 className="font-head text-4xl font-black text-[#f5f5f2]">MINER PROFILE</h1>
          <p className="text-sm text-[#a9abb0]">
            Connect your wallet in the top-right corner to view your `$PYRE` balances, claimable mining &amp; staking rewards, Auto-Mine vault, and win history.
          </p>
          {onNavigate && (
            <button
              onClick={() => onNavigate("mine")}
              className="keycap keycap-acid px-6 py-2.5 font-head text-xl font-black text-[#0b0b0c]"
            >
              GO TO MINING BOARD
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header / Identity Card */}
      <div className="paper-card overflow-hidden">
        <div className="hazard-strip-acid" />
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center border-2 border-[#0b0b0c] bg-[#0b0b0c] text-[#a8ff1a]">
              <User className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="font-mono-num text-[10px] font-bold uppercase text-[#55565a]">
                INK MAINNET MINER · LAST ROUND #{lastDeployedRound > 0n ? lastDeployedRound.toString() : "—"}
              </div>
              <div className="truncate font-mono-num text-sm sm:text-base font-bold text-[#0b0b0c]">
                {address}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 border-2 border-[#0b0b0c] bg-white px-3 py-1.5 font-mono-num text-[11px] font-bold text-[#0b0b0c] hover:bg-[#a8ff1a] transition"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "COPIED" : "COPY"}
            </button>
            <a
              href={`https://explorer.inkonchain.com/address/${address}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 border-2 border-[#0b0b0c] bg-white px-3 py-1.5 font-mono-num text-[11px] font-bold text-[#0b0b0c] hover:bg-[#0b0b0c] hover:text-[#a8ff1a] transition"
            >
              EXPLORER <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              onClick={() => disconnect()}
              className="flex items-center gap-1.5 border-2 border-[#0b0b0c] bg-[#0b0b0c] px-3 py-1.5 font-mono-num text-[11px] font-bold text-[#ff5a1f] hover:bg-[#ff5a1f] hover:text-[#0b0b0c] transition"
            >
              <LogOut className="h-3.5 w-3.5" /> DISCONNECT
            </button>
          </div>
        </div>
      </div>

      {/* Wallet & Portfolio Balances */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <div className="ink-card p-4">
          <div className="font-mono-num text-[10px] uppercase text-[#a9abb0]">Wallet ETH</div>
          <div className="mt-1 font-head text-3xl font-black text-[#f5f5f2]">
            {ethBal ? Number(formatEther(ethBal.value)).toFixed(4) : "0.0000"}
          </div>
          <div className="mt-1 font-mono-num text-[10px] text-[#85878c]">INK MAINNET</div>
        </div>
        <div className="ink-card p-4">
          <div className="font-mono-num text-[10px] uppercase text-[#a9abb0]">Wallet $PYRE</div>
          <div className="mt-1 font-head text-3xl font-black text-[#a8ff1a]">
            {Number(formatEther(pyreBal)).toFixed(2)}
          </div>
          <div className="mt-1 font-mono-num text-[10px] text-[#85878c]">LIQUID BALANCE</div>
        </div>
        <div className="ink-card p-4">
          <div className="font-mono-num text-[10px] uppercase text-[#a9abb0]">Staked $PYRE</div>
          <div className="mt-1 font-head text-3xl font-black text-[#f5f5f2]">
            {Number(formatEther(stakedBal)).toFixed(2)}
          </div>
          <div className="mt-1 font-mono-num text-[10px] text-[#a8ff1a]">
            {poolSharePct.toFixed(2)}% POOL SHARE
          </div>
        </div>
        <div className="ink-card p-4">
          <div className="font-mono-num text-[10px] uppercase text-[#a9abb0]">Unclaimed $PYRE</div>
          <div className="mt-1 font-head text-3xl font-black text-[#ff5a1f]">
            {Number(formatEther(totalClaimablePyre + pendingYield)).toFixed(2)}
          </div>
          <div className="mt-1 font-mono-num text-[10px] text-[#85878c]">MINING + STAKING</div>
        </div>
      </div>

      {statusMsg && (
        <div className="border-2 border-[#a8ff1a] bg-[#0b0b0c] px-4 py-2.5 font-mono-num text-xs text-[#a8ff1a]">
          {statusMsg}
        </div>
      )}

      {/* Rewards Action Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Mining Rewards */}
        <div className="ink-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-head text-2xl font-black text-[#f5f5f2]">
              <Coins className="h-4 w-4 text-[#a8ff1a]" /> MINING REWARDS
            </span>
            {showCheckpointBtn && (
              <button
                onClick={() => runBoardTx("checkpoint")}
                disabled={isPending}
                className="flex items-center gap-1 bg-[#a8ff1a] px-2.5 py-1 font-mono-num text-[10px] font-bold text-[#0b0b0c] animate-pulse"
              >
                <CheckCircle2 className="h-3 w-3" /> CHECKPOINT #{lastDeployedRound.toString()}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="border-2 border-[#2a2c33] bg-[#0b0b0c] p-3.5">
              <div className="font-mono-num text-[10px] uppercase text-[#a9abb0]">Claimable ETH</div>
              <div className="mt-1 font-mono-num text-lg font-bold text-[#f5f5f2]">
                {Number(formatEther(claimableEth)).toFixed(5)}
              </div>
              <button
                onClick={() => runBoardTx("claimEth")}
                disabled={isPending || claimableEth === 0n}
                className="mt-3 w-full border-2 border-[#f5f5f2] py-1.5 font-mono-num text-[10px] font-bold uppercase text-[#f5f5f2] hover:bg-[#f5f5f2] hover:text-[#0b0b0c] transition disabled:opacity-35"
              >
                CLAIM ETH
              </button>
            </div>
            <div className="border-2 border-[#2a2c33] bg-[#0b0b0c] p-3.5">
              <div className="font-mono-num text-[10px] uppercase text-[#a9abb0]">Unrefined + Bonus</div>
              <div className="mt-1 font-mono-num text-lg font-bold text-[#a8ff1a]">
                {Number(formatEther(totalClaimablePyre)).toFixed(4)}
              </div>
              <button
                onClick={() => runBoardTx("claimPyre")}
                disabled={isPending || totalClaimablePyre === 0n}
                className="mt-3 w-full bg-[#ff5a1f] py-1.5 font-mono-num text-[10px] font-bold uppercase text-[#0b0b0c] hover:bg-[#ff7442] transition disabled:opacity-35"
              >
                CLAIM $PYRE
              </button>
            </div>
          </div>
        </div>

        {/* Staking & Auto-Mine Vault */}
        <div className="ink-card p-5 space-y-4">
          <span className="flex items-center gap-2 font-head text-2xl font-black text-[#f5f5f2]">
            <Layers className="h-4 w-4 text-[#ff5a1f]" /> STAKING &amp; AUTO-MINE
          </span>

          <div className="grid grid-cols-2 gap-3">
            <div className="border-2 border-[#2a2c33] bg-[#0b0b0c] p-3.5">
              <div className="font-mono-num text-[10px] uppercase text-[#a9abb0]">Staking Yield</div>
              <div className="mt-1 font-mono-num text-lg font-bold text-[#a8ff1a]">
                {Number(formatEther(pendingYield)).toFixed(4)} PYRE
              </div>
              <div className="mt-3 grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => runStakingTx("claimYield")}
                  disabled={isPending || pendingYield === 0n}
                  className="border border-[#f5f5f2] py-1.5 font-mono-num text-[10px] font-bold uppercase text-[#f5f5f2] hover:bg-[#f5f5f2] hover:text-[#0b0b0c] transition disabled:opacity-35"
                >
                  CLAIM
                </button>
                <button
                  onClick={() => runStakingTx("compound")}
                  disabled={isPending || pendingYield === 0n}
                  className="bg-[#a8ff1a] py-1.5 font-mono-num text-[10px] font-bold uppercase text-[#0b0b0c] hover:bg-[#bdf954] transition disabled:opacity-35"
                >
                  COMPOUND
                </button>
              </div>
            </div>

            <div className="border-2 border-[#2a2c33] bg-[#0b0b0c] p-3.5">
              <div className="flex items-center justify-between font-mono-num text-[10px] uppercase text-[#a9abb0]">
                <span className="flex items-center gap-1">
                  <Bot className="h-3 w-3 text-[#a8ff1a]" /> Auto-Mine
                </span>
                <span className={autoEnabled ? "text-[#a8ff1a] font-bold" : "text-[#85878c]"}>
                  {autoEnabled ? "ARMED" : "OFF"}
                </span>
              </div>
              <div className="mt-1 font-mono-num text-lg font-bold text-[#f5f5f2]">
                {Number(formatEther(autoBalance)).toFixed(4)} ETH
              </div>
              <button
                onClick={() => runBoardTx("withdrawAutoMine")}
                disabled={isPending || autoBalance === 0n}
                className="mt-3 w-full border border-[#2a2c33] py-1.5 font-mono-num text-[10px] font-bold uppercase text-[#f5f5f2] hover:border-[#a8ff1a] hover:text-[#a8ff1a] transition disabled:opacity-35"
              >
                WITHDRAW VAULT
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions + Recent Solo Wins */}
      <div className="ink-card p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 font-head text-2xl font-black text-[#f5f5f2]">
            <Trophy className="h-4 w-4 text-[#a8ff1a]" /> RECENT SOLO WINS (LAST 15 ROUNDS)
          </span>
          {onNavigate && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => onNavigate("mine")}
                className="flex items-center gap-1 bg-[#a8ff1a] px-3 py-1 font-mono-num text-[10px] font-bold uppercase text-[#0b0b0c]"
              >
                <Flame className="h-3 w-3" /> MINE
              </button>
              <button
                onClick={() => onNavigate("trade")}
                className="border border-[#2a2c33] px-3 py-1 font-mono-num text-[10px] font-bold uppercase text-[#f5f5f2] hover:border-[#a8ff1a] hover:text-[#a8ff1a]"
              >
                TRADE
              </button>
            </div>
          )}
        </div>

        {soloWins.length === 0 ? (
          <p className="font-mono-num text-xs text-[#85878c]">
            No SOLO wins in the last 15 rounds (SPLIT wins are credited directly to your Mining Rewards above).
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {soloWins.map((r) => (
              <div
                key={r.id.toString()}
                className="flex items-center gap-2 border-2 border-[#a8ff1a]/50 bg-[#0b0b0c] px-3 py-1.5 font-mono-num text-xs"
              >
                <span className="font-bold text-[#f5f5f2]">#{r.id.toString()}</span>
                <span className="bg-[#a8ff1a] px-1.5 py-0.5 font-bold text-[#0b0b0c]">
                  {LABELS[r.winningSquare] ?? `#${r.winningSquare + 1}`}
                </span>
                <span className="text-[#a8ff1a] font-bold">
                  +{Number(formatEther(r.mainRewardPyre + r.motherlodeRewardPyre)).toFixed(2)} PYRE
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
