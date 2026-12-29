"use client";

import { useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { formatEther, parseEther } from "viem";
import { CONTRACTS, IS_DEPLOYED, ACTIVE_CHAIN } from "@/lib/chains";
import { PYRE_STAKING_ABI, PYRE_TOKEN_ABI } from "@/lib/abis";
import { Flame, Layers, RefreshCw, ArrowUpRight, ArrowDownLeft } from "lucide-react";

export function StakeView() {
  const { address, isConnected } = useAccount();
  const [mode, setMode] = useState<"stake" | "unstake">("stake");
  const [amountInput, setAmountInput] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const { writeContractAsync, isPending } = useWriteContract();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  useWaitForTransactionReceipt({ hash: txHash });

  const { data: totalStaked = 0n } = useReadContract({
    address: CONTRACTS.staking,
    abi: PYRE_STAKING_ABI,
    functionName: "totalStaked",
    query: { enabled: IS_DEPLOYED, refetchInterval: 6000 },
  });

  const { data: totalYieldDistributed = 0n } = useReadContract({
    address: CONTRACTS.staking,
    abi: PYRE_STAKING_ABI,
    functionName: "totalYieldDistributed",
    query: { enabled: IS_DEPLOYED, refetchInterval: 6000 },
  });

  const { data: walletPyre = 0n } = useReadContract({
    address: CONTRACTS.token,
    abi: PYRE_TOKEN_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: IS_DEPLOYED && !!address, refetchInterval: 6000 },
  });

  const { data: allowance = 0n } = useReadContract({
    address: CONTRACTS.token,
    abi: PYRE_TOKEN_ABI,
    functionName: "allowance",
    args: address ? [address, CONTRACTS.staking] : undefined,
    query: { enabled: IS_DEPLOYED && !!address, refetchInterval: 6000 },
  });

  const { data: stakeInfo } = useReadContract({
    address: CONTRACTS.staking,
    abi: PYRE_STAKING_ABI,
    functionName: "stakes",
    args: address ? [address] : undefined,
    query: { enabled: IS_DEPLOYED && !!address, refetchInterval: 6000 },
  });

  const { data: pendingYield = 0n } = useReadContract({
    address: CONTRACTS.staking,
    abi: PYRE_STAKING_ABI,
    functionName: "pendingYield",
    args: address ? [address] : undefined,
    query: { enabled: IS_DEPLOYED && !!address, refetchInterval: 6000 },
  });

  const userStaked = stakeInfo ? stakeInfo[0] : 0n;
  const parsedAmount = (() => {
    try {
      return amountInput ? parseEther(amountInput) : 0n;
    } catch {
      return 0n;
    }
  })();

  const needsApproval = mode === "stake" && parsedAmount > 0n && allowance < parsedAmount;

  const handleAction = async () => {
    if (!IS_DEPLOYED) {
      setStatusMsg("Contracts are ready — deploy to Ink Sepolia to execute live staking.");
      return;
    }
    if (!isConnected || parsedAmount <= 0n) return;
    try {
      setStatusMsg(null);
      if (needsApproval) {
        const h = await writeContractAsync({
          address: CONTRACTS.token,
          abi: PYRE_TOKEN_ABI,
          functionName: "approve",
          args: [CONTRACTS.staking, parsedAmount],
          chainId: ACTIVE_CHAIN.id,
        });
        setTxHash(h);
        setStatusMsg("Approval submitted. Click Stake again once confirmed.");
        return;
      }
      const h = await writeContractAsync({
        address: CONTRACTS.staking,
        abi: PYRE_STAKING_ABI,
        functionName: mode === "stake" ? "stake" : "unstake",
        args: [parsedAmount],
        chainId: ACTIVE_CHAIN.id,
      });
      setTxHash(h);
      setAmountInput("");
      setStatusMsg(mode === "stake" ? "Staked $PYRE successfully." : "Unstaked $PYRE successfully.");
    } catch (e) {
      setStatusMsg((e as Error).message.slice(0, 120));
    }
  };

  const handleClaimOrCompound = async (fn: "claimYield" | "compound") => {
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
      setStatusMsg(fn === "compound" ? "Yield compounded into stake." : "Yield claimed to wallet.");
    } catch (e) {
      setStatusMsg((e as Error).message.slice(0, 120));
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-2">
        <span className="stamp-acid w-fit px-3 py-0.5 text-2xl">STAKING VAULT</span>
        <h1 className="font-head text-5xl font-black leading-none text-[#f5f5f2]">
          STAKE $PYRE · EARN BUYBACK YIELD
        </h1>
        <p className="text-sm text-[#a9abb0]">
          Every Buyback &amp; Burn event destroys 90% of bought $PYRE and streams 10% directly to stakers.
        </p>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="ink-card p-4">
          <div className="font-mono-num text-[11px] uppercase text-[#a9abb0]">Total Staked</div>
          <div className="mt-1 font-head text-4xl font-black text-[#f5f5f2]">
            {Number(formatEther(totalStaked)).toLocaleString(undefined, { maximumFractionDigits: 2 })}{" "}
            <span className="text-xl text-[#a8ff1a]">PYRE</span>
          </div>
        </div>
        <div className="paper-card p-4 !bg-[#2b4bff] !text-[#f5f5f2]">
          <div className="font-mono-num text-[11px] uppercase text-[#f5f5f2]/80">Yield Distributed</div>
          <div className="mt-1 font-head text-4xl font-black text-[#f5f5f2]">
            {Number(formatEther(totalYieldDistributed)).toLocaleString(undefined, { maximumFractionDigits: 3 })}{" "}
            <span className="text-xl">PYRE</span>
          </div>
        </div>
        <div className="ink-card p-4">
          <div className="font-mono-num text-[11px] uppercase text-[#a9abb0]">Your Stake</div>
          <div className="mt-1 font-head text-4xl font-black text-[#f5f5f2]">
            {Number(formatEther(userStaked)).toLocaleString(undefined, { maximumFractionDigits: 3 })}{" "}
            <span className="text-xl text-[#a9abb0]">PYRE</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Stake / Unstake Paper Slip */}
        <div className="paper-card overflow-hidden">
          <div className="hazard-strip" />
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 border-2 border-[#0b0b0c] bg-[#e4e6e9]">
              <button
                onClick={() => setMode("stake")}
                className={`flex items-center justify-center gap-1.5 py-2 font-mono-num text-xs font-bold uppercase transition ${
                  mode === "stake" ? "bg-[#0b0b0c] text-[#a8ff1a]" : "text-[#0b0b0c]"
                }`}
              >
                <ArrowUpRight className="h-3.5 w-3.5" /> Stake
              </button>
              <button
                onClick={() => setMode("unstake")}
                className={`flex items-center justify-center gap-1.5 py-2 font-mono-num text-xs font-bold uppercase transition ${
                  mode === "unstake" ? "bg-[#0b0b0c] text-[#ff5a1f]" : "text-[#0b0b0c]"
                }`}
              >
                <ArrowDownLeft className="h-3.5 w-3.5" /> Unstake
              </button>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between font-mono-num text-[11px] font-bold uppercase text-[#55565a]">
                <span>Amount ($PYRE)</span>
                <button
                  onClick={() =>
                    setAmountInput(formatEther(mode === "stake" ? walletPyre : userStaked))
                  }
                  className="text-[#0b0b0c] underline decoration-[#ff5a1f] decoration-2"
                >
                  MAX: {Number(formatEther(mode === "stake" ? walletPyre : userStaked)).toFixed(4)}
                </button>
              </div>
              <input
                type="number"
                min="0"
                step="any"
                placeholder="0.00"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full border-b-[3px] border-[#0b0b0c] bg-transparent px-1 py-2 font-mono-num text-xl font-bold text-[#0b0b0c] outline-none focus:border-[#ff5a1f]"
              />
            </div>

            <button
              onClick={handleAction}
              disabled={isPending || parsedAmount <= 0n || !isConnected}
              className="keycap keycap-acid w-full py-3 font-head text-2xl font-black disabled:opacity-40"
            >
              {!isConnected
                ? "CONNECT WALLET"
                : needsApproval
                ? "APPROVE $PYRE"
                : mode === "stake"
                ? "STAKE $PYRE"
                : "UNSTAKE $PYRE"}
            </button>

            {statusMsg && (
              <p className="border-2 border-[#0b0b0c] bg-[#0b0b0c] px-3 py-2 font-mono-num text-[11px] text-[#a8ff1a]">
                {statusMsg}
              </p>
            )}
          </div>
        </div>

        {/* Yield Card */}
        <div className="ink-card p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-head text-2xl font-black text-[#f5f5f2]">
                <Layers className="h-4 w-4 text-[#a8ff1a]" /> PENDING YIELD
              </span>
              <span className="bg-[#ff5a1f] px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase text-[#0b0b0c]">
                10% BUYBACK
              </span>
            </div>
            <div className="border-2 border-[#2a2c33] bg-[#0b0b0c] p-4">
              <div className="font-mono-num text-2xl font-bold text-[#a8ff1a]">
                {Number(formatEther(pendingYield)).toFixed(6)}{" "}
                <span className="text-sm text-[#a9abb0]">PYRE</span>
              </div>
              <p className="mt-1.5 text-xs text-[#85878c]">
                No lockup. Compound directly into your stake or claim to wallet anytime.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => handleClaimOrCompound("compound")}
              disabled={isPending || pendingYield === 0n || !IS_DEPLOYED}
              className="keycap keycap-acid flex items-center justify-center gap-1.5 py-2.5 font-head text-xl font-black disabled:opacity-40"
            >
              <RefreshCw className="h-4 w-4" /> COMPOUND
            </button>
            <button
              onClick={() => handleClaimOrCompound("claimYield")}
              disabled={isPending || pendingYield === 0n || !IS_DEPLOYED}
              className="keycap keycap-orange flex items-center justify-center gap-1.5 py-2.5 font-head text-xl font-black disabled:opacity-40"
            >
              <Flame className="h-4 w-4" /> CLAIM
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
