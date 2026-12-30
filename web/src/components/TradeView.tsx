"use client";

import { useEffect, useState } from "react";
import { useAccount, useBalance, useReadContract } from "wagmi";
import { formatEther } from "viem";
import { ACTIVE_CHAIN, CONTRACTS, IS_DEPLOYED } from "@/lib/chains";
import { PYRE_TOKEN_ABI } from "@/lib/abis";
import {
  ArrowDownUp,
  ExternalLink,
  Copy,
  Check,
  PlusCircle,
  Flame,
  TrendingUp,
} from "lucide-react";

const WETH_INK = "0x4200000000000000000000000000000000000006";

interface DexPairInfo {
  priceUsd: number;
  priceNative: number;
  change24h?: number;
  liquidityUsd?: number;
  volume24h?: number;
  fdv?: number;
  pairAddress?: string;
  dexId?: string;
  url?: string;
}

export function TradeView() {
  const { address, isConnected } = useAccount();
  const [direction, setDirection] = useState<"pyreToEth" | "ethToPyre">("pyreToEth");
  const [amountIn, setAmountIn] = useState("");
  const [pair, setPair] = useState<DexPairInfo | null>(null);
  const [ethUsd, setEthUsd] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [watchMsg, setWatchMsg] = useState<string | null>(null);

  const { data: ethBal } = useBalance({
    address,
    chainId: ACTIVE_CHAIN.id,
    query: { enabled: !!address, refetchInterval: 6000 },
  });

  const { data: pyreBal = 0n } = useReadContract({
    address: CONTRACTS.token,
    abi: PYRE_TOKEN_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: IS_DEPLOYED && !!address, refetchInterval: 6000 },
  });

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [dexRes, ethRes] = await Promise.allSettled([
          fetch(`https://api.dexscreener.com/latest/dex/tokens/${CONTRACTS.token}`).then((r) => r.json()),
          fetch("https://api.coinbase.com/v2/prices/ETH-USD/spot").then((r) => r.json()),
        ]);
        if (!active) return;
        if (dexRes.status === "fulfilled" && Array.isArray(dexRes.value?.pairs) && dexRes.value.pairs.length > 0) {
          const sorted = [...dexRes.value.pairs].sort(
            (a, b) => Number(b?.liquidity?.usd || 0) - Number(a?.liquidity?.usd || 0)
          );
          const top = sorted[0];
          const priceUsd = Number(top?.priceUsd);
          const priceNative = Number(top?.priceNative);
          if (Number.isFinite(priceUsd) && priceUsd > 0) {
            setPair({
              priceUsd,
              priceNative: Number.isFinite(priceNative) && priceNative > 0 ? priceNative : 0,
              change24h: typeof top?.priceChange?.h24 === "number" ? top.priceChange.h24 : undefined,
              liquidityUsd: Number(top?.liquidity?.usd || 0),
              volume24h: Number(top?.volume?.h24 || 0),
              fdv: Number(top?.fdv || 0),
              pairAddress: top?.pairAddress,
              dexId: top?.dexId,
              url: top?.url,
            });
          }
        }
        if (ethRes.status === "fulfilled") {
          const amt = Number(ethRes.value?.data?.amount);
          if (Number.isFinite(amt) && amt > 0) setEthUsd(amt);
        }
      } catch {
        // ignore transient network errors
      }
    };
    load();
    const id = setInterval(load, 20000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const pyreBalNum = Number(formatEther(pyreBal));
  const ethBalNum = ethBal ? Number(formatEther(ethBal.value)) : 0;
  const maxIn = direction === "pyreToEth" ? pyreBalNum : ethBalNum;
  const parsedIn = Number(amountIn);
  const validIn = Number.isFinite(parsedIn) && parsedIn > 0;

  const pyrePerEth =
    pair && pair.priceNative > 0
      ? 1 / pair.priceNative
      : pair && ethUsd
      ? ethUsd / pair.priceUsd
      : null;

  const estimatedOut =
    validIn && pyrePerEth
      ? direction === "pyreToEth"
        ? parsedIn / pyrePerEth
        : parsedIn * pyrePerEth
      : null;

  const uniswapSwapUrl =
    direction === "pyreToEth"
      ? `https://app.uniswap.org/swap?chain=ink&inputCurrency=${CONTRACTS.token}&outputCurrency=ETH${
          validIn ? `&exactAmount=${encodeURIComponent(amountIn)}&exactField=input` : ""
        }`
      : `https://app.uniswap.org/swap?chain=ink&inputCurrency=ETH&outputCurrency=${CONTRACTS.token}${
          validIn ? `&exactAmount=${encodeURIComponent(amountIn)}&exactField=input` : ""
        }`;

  const velodromeSwapUrl =
    direction === "pyreToEth"
      ? `https://velodrome.finance/swap?from=${CONTRACTS.token}&to=eth&chain0=57073&chain1=57073`
      : `https://velodrome.finance/swap?from=eth&to=${CONTRACTS.token}&chain0=57073&chain1=57073`;

  const createPoolUrl = `https://app.uniswap.org/positions/create/v3?chain=ink&currencyA=${CONTRACTS.token}&currencyB=${WETH_INK}`;

  const handleSetPct = (pct: number) => {
    if (maxIn <= 0) return;
    const val = direction === "ethToPyre" && pct === 1 ? Math.max(0, maxIn - 0.0002) : maxIn * pct;
    setAmountIn(val > 0 ? val.toFixed(6).replace(/\.?0+$/, "") : "");
  };

  const handleCopyCA = async () => {
    try {
      await navigator.clipboard.writeText(CONTRACTS.token);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleAddToWallet = async () => {
    setWatchMsg(null);
    const eth = (window as unknown as { ethereum?: { request: (args: unknown) => Promise<unknown> } }).ethereum;
    if (!eth) {
      setWatchMsg("Copy the $PYRE contract address above to import manually.");
      return;
    }
    try {
      await eth.request({
        method: "wallet_watchAsset",
        params: {
          type: "ERC20",
          options: {
            address: CONTRACTS.token,
            symbol: "PYRE",
            decimals: 18,
            image: "https://pyreminer.com/brand/pyre-pfp-clean-dark.png",
          },
        },
      });
      setWatchMsg("$PYRE added to your wallet!");
    } catch {
      setWatchMsg("Import cancelled or unsupported by wallet.");
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-2">
        <span className="stamp-orange w-fit px-3 py-0.5 text-2xl">SWAP DESK</span>
        <h1 className="font-head text-5xl font-black leading-none text-[#f5f5f2]">
          TRADE $PYRE ↔ ETH ON INK
        </h1>
        <p className="text-sm text-[#a9abb0]">
          Instant liquidity routing on Ink Mainnet (`57073`) via Uniswap &amp; Velodrome.
        </p>
      </div>

      {/* Market Stats Strip */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <div className="ink-card p-4">
          <div className="font-mono-num text-[10px] uppercase text-[#a9abb0]">$PYRE Price</div>
          <div className="mt-1 font-head text-3xl font-black text-[#a8ff1a]">
            {pair
              ? pair.priceUsd >= 1
                ? `$${pair.priceUsd.toFixed(2)}`
                : `$${pair.priceUsd.toFixed(4)}`
              : "PRE-LP"}
          </div>
          {pair?.change24h !== undefined && (
            <div
              className={`mt-1 font-mono-num text-[10px] font-bold ${
                pair.change24h >= 0 ? "text-[#a8ff1a]" : "text-[#ff5a1f]"
              }`}
            >
              {pair.change24h >= 0 ? "+" : ""}
              {pair.change24h.toFixed(2)}% (24H)
            </div>
          )}
        </div>
        <div className="ink-card p-4">
          <div className="font-mono-num text-[10px] uppercase text-[#a9abb0]">FDV (5M Cap)</div>
          <div className="mt-1 font-head text-3xl font-black text-[#f5f5f2]">
            {pair?.fdv ? `$${pair.fdv.toLocaleString("en-US", { maximumFractionDigits: 0 })}` : "—"}
          </div>
        </div>
        <div className="ink-card p-4">
          <div className="font-mono-num text-[10px] uppercase text-[#a9abb0]">Liquidity</div>
          <div className="mt-1 font-head text-3xl font-black text-[#f5f5f2]">
            {pair?.liquidityUsd
              ? `$${pair.liquidityUsd.toLocaleString("en-US", { maximumFractionDigits: 0 })}`
              : "—"}
          </div>
        </div>
        <div className="ink-card p-4">
          <div className="font-mono-num text-[10px] uppercase text-[#a9abb0]">24h Volume</div>
          <div className="mt-1 font-head text-3xl font-black text-[#f5f5f2]">
            {pair?.volume24h
              ? `$${pair.volume24h.toLocaleString("en-US", { maximumFractionDigits: 0 })}`
              : "—"}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Swap Slip */}
        <div className="lg:col-span-5 paper-card overflow-hidden">
          <div className="hazard-strip" />
          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="stamp-acid px-2.5 py-0.5 text-xl leading-tight">
                {direction === "pyreToEth" ? "SELL $PYRE" : "BUY $PYRE"}
              </span>
              <span className="font-mono-num text-[10px] font-bold uppercase text-[#55565a]">
                INK MAINNET
              </span>
            </div>

            {/* Pay Box */}
            <div className="border-2 border-[#0b0b0c] bg-white p-3.5 space-y-2">
              <div className="flex items-center justify-between font-mono-num text-[10px] font-bold uppercase text-[#55565a]">
                <span>YOU PAY ({direction === "pyreToEth" ? "$PYRE" : "ETH"})</span>
                <span>
                  BAL: {isConnected ? maxIn.toFixed(direction === "pyreToEth" ? 3 : 4) : "—"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0.00"
                  value={amountIn}
                  onChange={(e) => setAmountIn(e.target.value)}
                  className="w-full bg-transparent font-mono-num text-2xl font-bold text-[#0b0b0c] outline-none"
                />
                <span className="shrink-0 bg-[#0b0b0c] px-2.5 py-1 font-head text-lg font-black text-[#a8ff1a]">
                  {direction === "pyreToEth" ? "PYRE" : "ETH"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {[
                  { label: "25%", v: 0.25 },
                  { label: "50%", v: 0.5 },
                  { label: "MAX", v: 1 },
                ].map((b) => (
                  <button
                    key={b.label}
                    onClick={() => handleSetPct(b.v)}
                    disabled={!isConnected || maxIn <= 0}
                    className="border border-[#0b0b0c] bg-[#f5f5f2] py-1 font-mono-num text-[10px] font-bold text-[#0b0b0c] hover:bg-[#a8ff1a] transition disabled:opacity-40"
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Flip Button */}
            <div className="flex justify-center -my-1">
              <button
                onClick={() => {
                  setDirection((d) => (d === "pyreToEth" ? "ethToPyre" : "pyreToEth"));
                  setAmountIn("");
                }}
                className="border-2 border-[#0b0b0c] bg-[#0b0b0c] p-2 text-[#a8ff1a] hover:bg-[#ff5a1f] hover:text-[#0b0b0c] transition"
                title="Flip pair"
              >
                <ArrowDownUp className="h-4 w-4" />
              </button>
            </div>

            {/* Receive Box */}
            <div className="border-2 border-[#0b0b0c] bg-[#e9ebe6] p-3.5 space-y-1.5">
              <div className="flex items-center justify-between font-mono-num text-[10px] font-bold uppercase text-[#55565a]">
                <span>EST. RECEIVE ({direction === "pyreToEth" ? "ETH" : "$PYRE"})</span>
                <span>
                  BAL:{" "}
                  {isConnected
                    ? (direction === "pyreToEth" ? ethBalNum : pyreBalNum).toFixed(
                        direction === "pyreToEth" ? 4 : 3
                      )
                    : "—"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-2xl font-bold text-[#0b0b0c]">
                  {estimatedOut !== null
                    ? estimatedOut.toFixed(direction === "pyreToEth" ? 5 : 2)
                    : pair
                    ? "0.00"
                    : "AWAITING LP"}
                </span>
                <span className="bg-[#0b0b0c] px-2.5 py-1 font-head text-lg font-black text-[#f5f5f2]">
                  {direction === "pyreToEth" ? "ETH" : "PYRE"}
                </span>
              </div>
            </div>

            {/* Swap Route Buttons */}
            <div className="space-y-2 pt-1">
              <a
                href={uniswapSwapUrl}
                target="_blank"
                rel="noreferrer"
                className="keycap keycap-acid flex w-full items-center justify-center gap-2 py-3 font-head text-2xl font-black text-[#0b0b0c]"
              >
                SWAP ON UNISWAP (INK) <ExternalLink className="h-4 w-4" />
              </a>
              <a
                href={velodromeSwapUrl}
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center justify-center gap-2 border-2 border-[#0b0b0c] bg-white py-2.5 font-mono-num text-xs font-bold uppercase text-[#0b0b0c] hover:bg-[#0b0b0c] hover:text-[#a8ff1a] transition"
              >
                OR SWAP ON VELODROME (INK) <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>

        {/* Right: Token Info + Chart / Create LP */}
        <div className="lg:col-span-7 space-y-5">
          {/* Token Contract Card */}
          <div className="ink-card p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-head text-2xl font-black text-[#f5f5f2]">
                <Flame className="h-4 w-4 text-[#ff5a1f]" /> $PYRE TOKEN CONTRACT
              </span>
              <button
                onClick={handleAddToWallet}
                className="flex items-center gap-1.5 bg-[#a8ff1a] px-3 py-1 font-mono-num text-[10px] font-bold uppercase text-[#0b0b0c] hover:bg-[#bdf954] transition"
              >
                <PlusCircle className="h-3.5 w-3.5" /> ADD TO WALLET
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 border-2 border-[#2a2c33] bg-[#0b0b0c] px-3 py-2.5">
              <code className="truncate font-mono-num text-xs text-[#a8ff1a]">
                {CONTRACTS.token}
              </code>
              <button
                onClick={handleCopyCA}
                className="shrink-0 flex items-center gap-1 border border-[#2a2c33] px-2 py-1 font-mono-num text-[10px] font-bold text-[#f5f5f2] hover:border-[#a8ff1a] hover:text-[#a8ff1a] transition"
              >
                {copied ? <Check className="h-3 w-3 text-[#a8ff1a]" /> : <Copy className="h-3 w-3" />}
                {copied ? "COPIED" : "COPY"}
              </button>
            </div>

            {watchMsg && (
              <p className="font-mono-num text-[11px] text-[#a8ff1a]">{watchMsg}</p>
            )}
          </div>

          {/* Live Chart or Pre-LP Pool Card */}
          {pair?.pairAddress ? (
            <div className="ink-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#25262b] px-4 py-2.5">
                <span className="flex items-center gap-2 font-mono-num text-[11px] font-bold uppercase text-[#f5f5f2]">
                  <TrendingUp className="h-3.5 w-3.5 text-[#a8ff1a]" /> LIVE DEXSCREENER CHART
                </span>
                <a
                  href={pair.url || `https://dexscreener.com/ink/${CONTRACTS.token}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono-num text-[10px] font-bold text-[#a8ff1a] hover:underline"
                >
                  OPEN FULL CHART →
                </a>
              </div>
              <iframe
                src={`https://dexscreener.com/ink/${pair.pairAddress}?embed=1&theme=dark&trades=0&info=0`}
                className="h-[380px] w-full border-0"
                title="PYRE DexScreener Chart"
              />
            </div>
          ) : (
            <div className="ink-card p-6 space-y-4">
              <div className="flex items-center gap-2 font-head text-2xl font-black text-[#f5f5f2]">
                <TrendingUp className="h-5 w-5 text-[#ff5a1f]" /> PYRE / WETH LIQUIDITY POOL
              </div>
              <p className="text-sm text-[#a9abb0] leading-relaxed">
                Live price, swap quotes, and DexScreener chart activate automatically as soon as the{" "}
                <span className="font-mono-num text-[#f5f5f2]">PYRE / WETH</span> pool is created on Ink.
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <a
                  href={createPoolUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="keycap keycap-orange flex items-center justify-center gap-2 py-2.5 font-head text-xl font-black text-[#0b0b0c]"
                >
                  CREATE LP ON UNISWAP <ExternalLink className="h-4 w-4" />
                </a>
                <a
                  href={`https://explorer.inkonchain.com/token/${CONTRACTS.token}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-2 border-2 border-[#2a2c33] bg-[#0b0b0c] py-2.5 font-mono-num text-xs font-bold uppercase text-[#f5f5f2] hover:border-[#a8ff1a] hover:text-[#a8ff1a] transition"
                >
                  INK EXPLORER <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
