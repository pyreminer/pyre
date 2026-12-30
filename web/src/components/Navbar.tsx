"use client";

import { useEffect, useState } from "react";
import { useAccount, useBalance, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { ACTIVE_CHAIN, CONTRACTS } from "@/lib/chains";
import { formatEther } from "viem";
import { Wallet, AlertTriangle, LogOut, Smartphone, Globe, X, User } from "lucide-react";

export type TabKey = "home" | "mine" | "trade" | "stake" | "explore" | "learn" | "profile";

interface NavbarProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
}

export function Navbar({ activeTab, onSelectTab }: NavbarProps) {
  const { address, isConnected, chainId } = useAccount();
  const { connectors, connect, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  const { data: ethBal } = useBalance({ address, chainId: ACTIVE_CHAIN.id });
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [pyrePrice, setPyrePrice] = useState<{ usd: number; change24h?: number; url?: string } | null>(null);
  const [ethUsd, setEthUsd] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const fetchPrices = async () => {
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
          const usd = Number(top?.priceUsd);
          if (Number.isFinite(usd) && usd > 0) {
            setPyrePrice({
              usd,
              change24h: typeof top?.priceChange?.h24 === "number" ? top.priceChange.h24 : undefined,
              url: top?.url || `https://dexscreener.com/ink/${CONTRACTS.token}`,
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
    fetchPrices();
    const id = setInterval(fetchPrices, 30000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const formatPyreUsd = (p: number) =>
    p >= 1 ? `$${p.toFixed(2)}` : p >= 0.01 ? `$${p.toFixed(4)}` : `$${p.toFixed(6)}`;
  const dexUrl = pyrePrice?.url || `https://dexscreener.com/ink/${CONTRACTS.token}`;

  const wrongChain = isConnected && chainId !== ACTIVE_CHAIN.id;
  const shortAddr = address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "";

  const handleConnect = () => {
    if (connectors.length > 1) {
      setShowWalletModal(true);
    } else if (connectors[0]) {
      connect({ connector: connectors[0], chainId: ACTIVE_CHAIN.id });
    }
  };

  const tabs: { key: TabKey; label: string }[] = [
    { key: "mine", label: "MINE" },
    { key: "trade", label: "TRADE" },
    { key: "stake", label: "STAKE" },
    { key: "explore", label: "EXPLORE" },
    { key: "learn", label: "LEARN" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b-2 border-[#25262b] bg-[#0b0b0c]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-6">
          <button
            onClick={() => onSelectTab("home")}
            className="flex items-center gap-3 text-left group"
          >
            <img
              src="/brand/pyre-mark-clean.svg"
              alt="PYRE"
              className="h-9 w-9 transition-transform group-hover:scale-105"
            />
            <div className="flex items-baseline gap-2.5">
              <span className="font-head text-3xl font-black leading-none tracking-tight text-[#f5f5f2]">
                PYRE
              </span>
              <span className="hidden rounded-sm bg-[#ff5a1f] px-1.5 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#0b0b0c] sm:inline-block">
                {ACTIVE_CHAIN.name}
              </span>
            </div>
          </button>

          {/* Desktop Tabs */}
          <nav className="hidden items-center gap-2 sm:flex">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => onSelectTab(t.key)}
                className={`px-3.5 py-1.5 font-head text-lg font-black tracking-wide transition ${
                  activeTab === t.key
                    ? "bg-[#a8ff1a] text-[#0b0b0c] shadow-[3px_3px_0_0_#000]"
                    : "text-[#a9abb0] hover:bg-[#1a1b1f] hover:text-[#f5f5f2]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Right Price Ticker + Wallet Controls */}
        <div className="flex items-center gap-2">
          <a
            href={dexUrl}
            target="_blank"
            rel="noreferrer"
            title="View $PYRE on DexScreener"
            className="hidden items-center gap-2 border-2 border-[#2a2c32] bg-[#141518] px-2.5 py-1.5 font-mono-num text-[11px] hover:border-[#a8ff1a] transition lg:flex"
          >
            <span className="font-bold text-[#a8ff1a]">$PYRE</span>
            <span className="font-bold text-[#f5f5f2]">
              {pyrePrice ? formatPyreUsd(pyrePrice.usd) : "PRE-LP"}
            </span>
            {pyrePrice?.change24h !== undefined && (
              <span className={pyrePrice.change24h >= 0 ? "text-[#a8ff1a]" : "text-[#ff5a1f]"}>
                {pyrePrice.change24h >= 0 ? "+" : ""}
                {pyrePrice.change24h.toFixed(1)}%
              </span>
            )}
            {ethUsd !== null && (
              <span className="border-l border-[#2a2c32] pl-2 text-[#a9abb0]">
                ETH ${ethUsd.toLocaleString("en-US", { maximumFractionDigits: 0 })}
              </span>
            )}
          </a>
          {wrongChain ? (
            <button
              onClick={() => switchChain({ chainId: ACTIVE_CHAIN.id })}
              className="keycap keycap-orange flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              SWITCH TO {ACTIVE_CHAIN.name.toUpperCase()}
            </button>
          ) : isConnected ? (
            <div className="flex items-center gap-2">
              {ethBal && (
                <span className="hidden font-mono-num border-2 border-[#2a2c32] bg-[#141518] px-2.5 py-1.5 text-xs text-[#f5f5f2] md:inline-block">
                  {Number(formatEther(ethBal.value)).toFixed(4)} ETH
                </span>
              )}
              <button
                onClick={() => onSelectTab("profile")}
                title="Miner Profile"
                className={`flex items-center gap-1.5 border-2 px-3 py-1.5 text-xs font-mono-num transition ${
                  activeTab === "profile"
                    ? "border-[#a8ff1a] bg-[#a8ff1a] font-bold text-[#0b0b0c]"
                    : "border-[#a8ff1a] bg-[#141518] text-[#a8ff1a] hover:bg-[#a8ff1a]/15"
                }`}
              >
                <User className="h-3.5 w-3.5" />
                {shortAddr}
              </button>
              <button
                onClick={() => disconnect()}
                title="Disconnect"
                className="border-2 border-[#2a2c32] bg-[#141518] p-2 text-[#a9abb0] hover:border-[#ff5a1f] hover:text-[#ff5a1f] transition"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => onSelectTab("profile")}
                title="Profile"
                className={`border-2 p-2 transition ${
                  activeTab === "profile"
                    ? "border-[#a8ff1a] bg-[#a8ff1a] text-[#0b0b0c]"
                    : "border-[#2a2c32] bg-[#141518] text-[#a9abb0] hover:border-[#a8ff1a] hover:text-[#a8ff1a]"
                }`}
              >
                <User className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={handleConnect}
                disabled={isPending}
                className="keycap keycap-acid flex items-center gap-2 px-4 py-2 font-mono-num text-xs font-bold uppercase tracking-wide disabled:opacity-50"
              >
                <Wallet className="h-3.5 w-3.5" />
                {isPending ? "CONNECTING…" : "CONNECT"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Tabs */}
      <div className="flex border-t border-[#1e1f24] px-4 py-2 gap-1.5 sm:hidden">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => onSelectTab(t.key)}
            className={`flex-1 py-1.5 font-head text-base font-black tracking-wide transition ${
              activeTab === t.key
                ? "bg-[#a8ff1a] text-[#0b0b0c]"
                : "bg-[#151619] text-[#a9abb0]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Mobile Price Strip */}
      <div className="flex items-center justify-between border-t border-[#1e1f24] bg-[#0e0f12] px-4 py-1.5 font-mono-num text-[11px] lg:hidden">
        <a
          href={dexUrl}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1.5"
        >
          <span className="font-bold text-[#a8ff1a]">$PYRE</span>
          <span className="font-bold text-[#f5f5f2]">
            {pyrePrice ? formatPyreUsd(pyrePrice.usd) : "PRE-LP"}
          </span>
          {pyrePrice?.change24h !== undefined && (
            <span className={pyrePrice.change24h >= 0 ? "text-[#a8ff1a]" : "text-[#ff5a1f]"}>
              {pyrePrice.change24h >= 0 ? "+" : ""}
              {pyrePrice.change24h.toFixed(1)}%
            </span>
          )}
        </a>
        {ethUsd !== null && (
          <span className="text-[#a9abb0]">
            ETH <span className="text-[#f5f5f2]">${ethUsd.toLocaleString("en-US", { maximumFractionDigits: 0 })}</span>
          </span>
        )}
      </div>

      {/* Multi-Wallet Picker Modal (Browser + WalletConnect Mobile) */}
      {showWalletModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm"
          onClick={() => setShowWalletModal(false)}
        >
          <div
            className="paper-card w-full max-w-sm p-6 text-[#0b0b0c]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-2 border-[#0b0b0c] pb-3">
              <div>
                <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#ff5a1f]">
                  {ACTIVE_CHAIN.name} ({ACTIVE_CHAIN.id})
                </div>
                <h3 className="font-head text-3xl font-black uppercase leading-none">
                  CONNECT WALLET
                </h3>
              </div>
              <button
                onClick={() => setShowWalletModal(false)}
                className="border-2 border-[#0b0b0c] p-1.5 hover:bg-[#0b0b0c] hover:text-[#f5f5f2] transition"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {connectors.map((c) => {
                const isWC = c.id.toLowerCase().includes("walletconnect");
                return (
                  <button
                    key={c.uid}
                    onClick={() => {
                      setShowWalletModal(false);
                      connect({ connector: c, chainId: ACTIVE_CHAIN.id });
                    }}
                    className="flex w-full items-center justify-between border-2 border-[#0b0b0c] bg-[#ffffff] px-4 py-3 text-left transition hover:bg-[#a8ff1a]"
                  >
                    <div className="flex items-center gap-3">
                      {isWC ? (
                        <Smartphone className="h-5 w-5 text-[#ff5a1f]" />
                      ) : (
                        <Globe className="h-5 w-5 text-[#0b0b0c]" />
                      )}
                      <div>
                        <div className="font-head text-xl font-black uppercase leading-none">
                          {isWC ? "WalletConnect" : "Browser Wallet"}
                        </div>
                        <div className="mt-0.5 font-mono-num text-[10px] text-[#555]">
                          {isWC
                            ? "Mobile QR · MetaMask, Trust, Rainbow, OKX"
                            : "MetaMask, Rabby, OKX, Coinbase Extension"}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
