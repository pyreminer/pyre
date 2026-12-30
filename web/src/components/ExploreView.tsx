"use client";

import { useBalance, useReadContract } from "wagmi";
import { formatEther } from "viem";
import { ACTIVE_CHAIN, CONTRACTS, IS_DEPLOYED } from "@/lib/chains";
import { PYRE_BOARD_ABI, PYRE_TOKEN_ABI, PYRE_TREASURY_ABI } from "@/lib/abis";
import { Flame, Activity, Trophy, Vault } from "lucide-react";

const LABELS = [
  "A1", "A2", "A3", "A4", "A5",
  "B1", "B2", "B3", "B4", "B5",
  "C1", "C2", "C3", "C4", "C5",
  "D1", "D2", "D3", "D4", "D5",
  "E1", "E2", "E3", "E4", "E5",
];

export function ExploreView() {
  const { data: totalSupply = 0n } = useReadContract({
    address: CONTRACTS.token,
    abi: PYRE_TOKEN_ABI,
    functionName: "totalSupply",
    query: { enabled: IS_DEPLOYED, refetchInterval: 8000 },
  });

  const { data: totalBurned = 0n } = useReadContract({
    address: CONTRACTS.token,
    abi: PYRE_TOKEN_ABI,
    functionName: "totalBurned",
    query: { enabled: IS_DEPLOYED, refetchInterval: 8000 },
  });

  const { data: totalVolume = 0n } = useReadContract({
    address: CONTRACTS.board,
    abi: PYRE_BOARD_ABI,
    functionName: "totalEthVolume",
    query: { enabled: IS_DEPLOYED, refetchInterval: 8000 },
  });

  const { data: totalRounds = 0n } = useReadContract({
    address: CONTRACTS.board,
    abi: PYRE_BOARD_ABI,
    functionName: "totalRoundsSettled",
    query: { enabled: IS_DEPLOYED, refetchInterval: 8000 },
  });

  const { data: treasuryEth } = useBalance({
    address: CONTRACTS.treasury,
    chainId: ACTIVE_CHAIN.id,
    query: { enabled: IS_DEPLOYED },
  });

  const { data: totalPyreShared = 0n } = useReadContract({
    address: CONTRACTS.treasury,
    abi: PYRE_TREASURY_ABI,
    functionName: "totalPyreShared",
    query: { enabled: IS_DEPLOYED, refetchInterval: 10000 },
  });

  const { data: recentRounds = [] } = useReadContract({
    address: CONTRACTS.board,
    abi: PYRE_BOARD_ABI,
    functionName: "getRecentRounds",
    args: [15n],
    query: { enabled: IS_DEPLOYED, refetchInterval: 8000 },
  });

  const maxSupply = 5_000_000;
  const supplyNum = Number(formatEther(totalSupply));
  const supplyPct = Math.min(100, (supplyNum / maxSupply) * 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <span className="stamp-blue w-fit px-3 py-0.5 text-2xl">LEDGER</span>
        <h1 className="font-head text-5xl font-black leading-none text-[#f5f5f2]">
          PROTOCOL TELEMETRY
        </h1>
        <p className="text-sm text-[#a9abb0]">
          Live on-chain supply, burn ledger, and settled rounds on {ACTIVE_CHAIN.name}.
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="ink-card p-4">
          <div className="flex items-center justify-between font-mono-num text-[11px] uppercase text-[#a9abb0]">
            <span>Circulating</span>
            <Activity className="h-3.5 w-3.5 text-[#a9abb0]" />
          </div>
          <div className="mt-1 font-head text-4xl font-black text-[#f5f5f2]">
            {supplyNum.toLocaleString(undefined, { maximumFractionDigits: 2 })}{" "}
            <span className="text-lg text-[#85878c]">/ 5M</span>
          </div>
          <div className="mt-2.5 h-2 w-full border border-[#2d2f36] bg-[#0b0b0c]">
            <div
              className="h-full bg-[#a8ff1a]"
              style={{ width: `${Math.max(supplyPct, 1)}%` }}
            />
          </div>
        </div>

        <div className="paper-card p-4 !bg-[#ff5a1f] !text-[#0b0b0c]">
          <div className="flex items-center justify-between font-mono-num text-[11px] font-bold uppercase text-[#0b0b0c]/80">
            <span>Total Burned</span>
            <Flame className="h-3.5 w-3.5 text-[#0b0b0c]" />
          </div>
          <div className="mt-1 font-head text-4xl font-black text-[#0b0b0c]">
            {Number(formatEther(totalBurned)).toLocaleString(undefined, { maximumFractionDigits: 2 })}{" "}
            <span className="text-xl">PYRE</span>
          </div>
          <div className="mt-1.5 font-mono-num text-[10px] font-bold text-[#0b0b0c]/75">
            STAKERS: {Number(formatEther(totalPyreShared)).toFixed(2)} PYRE
          </div>
        </div>

        <div className="ink-card p-4">
          <div className="flex items-center justify-between font-mono-num text-[11px] uppercase text-[#a9abb0]">
            <span>Mining Volume</span>
            <Trophy className="h-3.5 w-3.5 text-[#ff5fae]" />
          </div>
          <div className="mt-1 font-head text-4xl font-black text-[#f5f5f2]">
            {Number(formatEther(totalVolume)).toFixed(4)}{" "}
            <span className="text-xl text-[#a9abb0]">ETH</span>
          </div>
          <div className="mt-1.5 font-mono-num text-[10px] text-[#85878c]">
            {totalRounds.toString()} SETTLED ROUNDS
          </div>
        </div>

        <div className="ink-card p-4">
          <div className="flex items-center justify-between font-mono-num text-[11px] uppercase text-[#a9abb0]">
            <span>Buyback Treasury</span>
            <Vault className="h-3.5 w-3.5 text-[#a8ff1a]" />
          </div>
          <div className="mt-1 font-head text-4xl font-black text-[#a8ff1a]">
            {treasuryEth ? Number(formatEther(treasuryEth.value)).toFixed(4) : "0.0000"}{" "}
            <span className="text-xl text-[#f5f5f2]">ETH</span>
          </div>
          <div className="mt-1.5 font-mono-num text-[10px] text-[#85878c]">
            90% BURN · 10% STAKING YIELD
          </div>
        </div>
      </div>

      {/* Recent Settled Rounds Paper Ledger */}
      <div className="paper-card overflow-hidden">
        <div className="hazard-strip" />
        <div className="border-b-2 border-[#0b0b0c] px-5 py-3.5 flex items-center justify-between">
          <h2 className="font-head text-2xl font-black text-[#0b0b0c]">
            RECENT SETTLED ROUNDS
          </h2>
          <span className="font-mono-num text-[11px] font-bold uppercase text-[#55565a]">
            LATEST 15
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b-2 border-[#0b0b0c] bg-[#e4e6e9] font-mono-num uppercase text-[#0b0b0c]">
              <tr>
                <th className="px-4 py-2.5 font-bold">Round</th>
                <th className="px-4 py-2.5 font-bold">Winning Key</th>
                <th className="px-4 py-2.5 font-bold">Mode</th>
                <th className="px-4 py-2.5 font-bold">Winner</th>
                <th className="px-4 py-2.5 font-bold">Total ETH</th>
                <th className="px-4 py-2.5 font-bold">PYRE Reward</th>
                <th className="px-4 py-2.5 font-bold">Motherlode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#c3c7cc] font-mono-num text-[#0b0b0c]">
              {recentRounds.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center font-sans text-sm text-[#55565a]">
                    No settled rounds yet. Press keys &amp; deploy ETH on the Mine tab to ignite Round #1.
                  </td>
                </tr>
              ) : (
                recentRounds.map((r) => {
                  const winEth = r.squareEth[r.winningSquare] ?? 0n;
                  const winMiners = Number(r.squareMiners[r.winningSquare] ?? 0);
                  return (
                  <tr key={r.id.toString()} className="hover:bg-[#e8e8e4]">
                    <td className="px-4 py-3 font-bold">#{r.id.toString()}</td>
                    <td className="px-4 py-3 font-bold text-[#ff5a1f]">
                      {LABELS[r.winningSquare] ?? `#${r.winningSquare + 1}`}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          r.isSplit
                            ? "bg-[#0b0b0c] text-[#f5f5f2]"
                            : "bg-[#ff5fae] text-[#0b0b0c]"
                        }`}
                      >
                        {r.isSplit ? "SPLIT" : "SOLO"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[11px]">
                      {winEth === 0n ? (
                        <span className="text-[#ff5a1f] font-bold">EMPTY → POT</span>
                      ) : !r.isSplit && r.soloWinner !== "0x0000000000000000000000000000000000000000" ? (
                        <span className="font-bold">
                          {r.soloWinner.slice(0, 6)}…{r.soloWinner.slice(-4)}
                        </span>
                      ) : (
                        <span>
                          {winMiners} winner{winMiners === 1 ? "" : "s"}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {Number(formatEther(r.totalDeployed)).toFixed(4)} ETH
                    </td>
                    <td className="px-4 py-3 font-bold">
                      {Number(formatEther(r.mainRewardPyre)).toFixed(2)} PYRE
                    </td>
                    <td className="px-4 py-3">
                      {r.motherlodeRewardPyre > 0n ? (
                        <span className="bg-[#a8ff1a] px-1.5 py-0.5 font-bold text-[#0b0b0c]">
                          +{Number(formatEther(r.motherlodeRewardPyre)).toFixed(2)} PYRE
                        </span>
                      ) : (
                        <span className="text-[#85878c]">—</span>
                      )}
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
