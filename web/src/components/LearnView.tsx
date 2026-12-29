"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, ExternalLink, Flame, Pickaxe, Shield, Coins } from "lucide-react";
import type { TabKey } from "./Navbar";
import { ACTIVE_CHAIN, CONTRACTS, IS_DEPLOYED } from "@/lib/chains";

interface LearnViewProps {
  onNavigate: (tab: TabKey) => void;
}

interface DocTopic {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  content: React.ReactNode;
}

export function LearnView({ onNavigate }: LearnViewProps) {
  const topics: DocTopic[] = [
    // ─── BASICS ───
    {
      id: "what-is-pyre",
      category: "Basics",
      title: "What is PYRE?",
      subtitle: "Fair-launch, deflationary grid-mining store of value built natively on Ink L2.",
      content: (
        <div className="space-y-5 text-sm leading-relaxed text-[#d4d6dc]">
          <p>
            <strong className="text-[#f5f5f2]">PYRE ($PYRE)</strong> is an on-chain mining protocol
            on <strong className="text-[#f5f5f2]">Ink</strong> (OP Stack Ethereum L2). Inspired by
            ORE&apos;s fair-launch proof-of-commitment design, PYRE turns block-by-block competition
            into a fast, transparent 5×5 board game settled every 60 seconds.
          </p>
          <p>
            There are no VC allocations, no team premine, and no hidden mint keys. Every single{" "}
            <strong className="text-[#a8ff1a]">$PYRE</strong> enters circulation strictly through
            mining rounds, capped permanently at <strong className="text-[#f5f5f2]">5,000,000 PYRE</strong>.
          </p>
          <div className="grid gap-3 sm:grid-cols-3 pt-2">
            <div className="border-2 border-[#26282e] bg-[#121317] p-4">
              <div className="font-mono-num text-[11px] text-[#a8ff1a]">MAX SUPPLY</div>
              <div className="mt-1 font-head text-3xl font-black text-[#f5f5f2]">5,000,000</div>
              <div className="mt-1 text-xs text-[#8f9299]">Hard-capped ERC-20</div>
            </div>
            <div className="border-2 border-[#26282e] bg-[#121317] p-4">
              <div className="font-mono-num text-[11px] text-[#ff5a1f]">BUYBACK SPLIT</div>
              <div className="mt-1 font-head text-3xl font-black text-[#f5f5f2]">90% BURN</div>
              <div className="mt-1 text-xs text-[#8f9299]">10% streamed to stakers</div>
            </div>
            <div className="border-2 border-[#26282e] bg-[#121317] p-4">
              <div className="font-mono-num text-[11px] text-[#ff5fae]">ROUND PACE</div>
              <div className="mt-1 font-head text-3xl font-black text-[#f5f5f2]">60 SEC</div>
              <div className="mt-1 text-xs text-[#8f9299]">1s Ink L2 finality</div>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "getting-started",
      category: "Basics",
      title: "Getting started",
      subtitle: "Connect a wallet on Ink and deploy your first ETH onto the 5×5 keypad.",
      content: (
        <div className="space-y-5 text-sm leading-relaxed text-[#d4d6dc]">
          <ol className="space-y-4">
            <li className="border-2 border-[#25272d] bg-[#121317] p-4">
              <div className="font-mono-num text-xs font-bold text-[#a8ff1a]">STEP 01 · CONNECT WALLET</div>
              <p className="mt-1.5">
                Click <strong className="text-[#f5f5f2]">CONNECT</strong> in the top-right bar using
                MetaMask, Rabby, or any EVM wallet. If you&apos;re on another network, click{" "}
                <strong className="text-[#ff5a1f]">SWITCH TO {ACTIVE_CHAIN.name.toUpperCase()}</strong>{" "}
                to switch automatically (Chain ID <code className="text-[#a8ff1a]">{ACTIVE_CHAIN.id}</code>).
              </p>
            </li>
            <li className="border-2 border-[#25272d] bg-[#121317] p-4">
              <div className="font-mono-num text-xs font-bold text-[#a8ff1a]">STEP 02 · ARM KEYS &amp; DEPLOY</div>
              <p className="mt-1.5">
                Open the <strong className="text-[#f5f5f2]">MINE</strong> tab, tap 1 to 25 keys on the
                keypad (or use Quick Select: <code className="text-[#f5f5f2]">1</code>,{" "}
                <code className="text-[#f5f5f2]">5</code>, or <code className="text-[#f5f5f2]">ALL 25</code>),
                choose your ETH per key (minimum <code className="text-[#a8ff1a]">0.0001 ETH</code>),
                and submit the transaction.
              </p>
            </li>
            <li className="border-2 border-[#25272d] bg-[#121317] p-4">
              <div className="font-mono-num text-xs font-bold text-[#a8ff1a]">STEP 03 · CHECKPOINT &amp; CLAIM</div>
              <p className="mt-1.5">
                When the 60-second round settles, winning keys receive proportional ETH from losing
                tiles plus newly minted <strong className="text-[#f5f5f2]">$PYRE</strong>. Checkpoint
                your previous round (automatic on your next deploy, or via the Checkpoint button) to
                credit rewards, then claim ETH or refined PYRE anytime.
              </p>
            </li>
          </ol>
          <button
            onClick={() => onNavigate("mine")}
            className="keycap keycap-acid inline-flex items-center gap-2 px-5 py-2.5 font-head text-xl font-black uppercase text-[#0b0b0c]"
          >
            OPEN MINING BOARD <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      ),
    },
    {
      id: "tokenomics",
      category: "Basics",
      title: "Tokenomics & Supply",
      subtitle: "Stepped emission halvings with a strict 5,000,000 PYRE hard cap.",
      content: (
        <div className="space-y-5 text-sm leading-relaxed text-[#d4d6dc]">
          <p>
            PYRE emissions automatically step down as cumulative minted supply crosses milestone
            thresholds, combining early-miner incentives with long-term scarcity.
          </p>
          <div className="overflow-x-auto border-2 border-[#26282e] bg-[#121317]">
            <table className="w-full text-left font-mono-num text-xs">
              <thead className="border-b-2 border-[#26282e] bg-[#18191f] text-[#a9abb0]">
                <tr>
                  <th className="px-4 py-3">CUMULATIVE MINTED</th>
                  <th className="px-4 py-3">MAIN / ROUND</th>
                  <th className="px-4 py-3">MOTHERLODE / ROUND</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#22242a]">
                <tr>
                  <td className="px-4 py-3 text-[#f5f5f2]">0 – 1,000,000 PYRE</td>
                  <td className="px-4 py-3 text-[#a8ff1a] font-bold">1.000 PYRE</td>
                  <td className="px-4 py-3 text-[#ff5a1f] font-bold">+0.200 PYRE</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 text-[#f5f5f2]">1,000,000 – 2,500,000 PYRE</td>
                  <td className="px-4 py-3 text-[#a8ff1a] font-bold">0.500 PYRE</td>
                  <td className="px-4 py-3 text-[#ff5a1f] font-bold">+0.100 PYRE</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 text-[#f5f5f2]">2,500,000 – 4,000,000 PYRE</td>
                  <td className="px-4 py-3 text-[#a8ff1a] font-bold">0.250 PYRE</td>
                  <td className="px-4 py-3 text-[#ff5a1f] font-bold">+0.050 PYRE</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 text-[#f5f5f2]">4,000,000 – 5,000,000 PYRE</td>
                  <td className="px-4 py-3 text-[#a8ff1a] font-bold">0.125 PYRE</td>
                  <td className="px-4 py-3 text-[#ff5a1f] font-bold">+0.025 PYRE</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-[#9b9ea6]">
            Once 5,000,000 PYRE have been minted, minting halts permanently — while protocol buyback
            &amp; burn continues reducing circulating supply every round.
          </p>
        </div>
      ),
    },

    // ─── MINING ───
    {
      id: "mining-how-it-works",
      category: "Mining",
      title: "How mining works",
      subtitle: "25 keys, 60-second rounds, and verifiable commit-reveal randomness.",
      content: (
        <div className="space-y-5 text-sm leading-relaxed text-[#d4d6dc]">
          <p>
            Each PYRE round takes place on a <strong className="text-[#f5f5f2]">5×5 board (A1–E5)</strong>.
            The 60-second countdown begins as soon as the first miner deploys ETH into the round.
          </p>
          <p>
            When the timer expires, the Keeper reveals its pre-committed secret seed and combines it
            with Ink&apos;s <code className="text-[#a8ff1a]">blockhash(block.number - 1)</code>,{" "}
            <code className="text-[#a8ff1a]">block.prevrandao</code>, round ID, and total ETH
            deployed to produce unbiased entropy that picks <strong className="text-[#f5f5f2]">1 winning key</strong> out of 25.
          </p>
          <div className="border-l-4 border-[#a8ff1a] bg-[#141519] p-4">
            <div className="font-mono-num text-xs font-bold text-[#a8ff1a]">PERMISSIONLESS FALLBACK</div>
            <p className="mt-1 text-xs text-[#c5c7cd]">
              If the Keeper is ever offline for more than 120 seconds past a round&apos;s end time,
              anyone can trigger <code className="text-[#f5f5f2]">emergencyReset()</code> directly on
              <code className="text-[#f5f5f2]"> PyreBoard</code> so funds and rounds can never be stuck.
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "manual-vs-automine",
      category: "Mining",
      title: "Manual vs Auto-Mine",
      subtitle: "Precision per-round key selection or hands-free automated mining.",
      content: (
        <div className="space-y-5 text-sm leading-relaxed text-[#d4d6dc]">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="border-2 border-[#26282e] bg-[#121317] p-5">
              <div className="font-mono-num text-xs font-bold text-[#a8ff1a]">MANUAL MODE</div>
              <h4 className="mt-1 font-head text-2xl font-black uppercase text-[#f5f5f2]">
                TACTICAL DEPLOY
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-[#a9abb0]">
                Pick exact keys on the live board, watch where other miners deploy ETH, and target
                under-crowded Solo or Split tiles before the 60-second clock hits zero.
              </p>
            </div>
            <div className="border-2 border-[#26282e] bg-[#121317] p-5">
              <div className="font-mono-num text-xs font-bold text-[#ff5a1f]">AUTO-MINE VAULT</div>
              <h4 className="mt-1 font-head text-2xl font-black uppercase text-[#f5f5f2]">
                HANDS-FREE ROUNDS
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-[#a9abb0]">
                Deposit ETH into your personal on-chain Auto-Mine balance, choose a fixed key mask or
                deterministic random tile count (1–25), and let the Keeper deploy for you every round.
                Withdraw unused ETH anytime.
              </p>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "rewards-motherlode",
      category: "Mining",
      title: "Rewards & Motherlode",
      subtitle: "ETH redistribution, Solo vs Split tiles, and the 1-in-500 jackpot.",
      content: (
        <div className="space-y-5 text-sm leading-relaxed text-[#d4d6dc]">
          <p>
            Every round distributes both <strong className="text-[#f5f5f2]">ETH</strong> (from the
            24 losing keys) and newly minted <strong className="text-[#a8ff1a]">$PYRE</strong>:
          </p>
          <ul className="space-y-2.5 text-xs sm:text-sm">
            <li className="border-2 border-[#25272d] bg-[#121317] p-3.5">
              <strong className="text-[#f5f5f2]">ETH Pool (~89% returned to winners):</strong> 1%
              admin fee is deducted from total deployed ETH, and 10% of losing ETH flows to the
              Treasury for Buyback &amp; Burn. The remaining ~89% of losing ETH is split
              proportionally among miners on the winning key.
            </li>
            <li className="border-2 border-[#25272d] bg-[#121317] p-3.5">
              <strong className="text-[#ff5fae]">SOLO Tiles (10 per round):</strong> One single
              winner on the winning key — weighted by ETH deployed — takes 100% of the round&apos;s
              PYRE emission.
            </li>
            <li className="border-2 border-[#25272d] bg-[#121317] p-3.5">
              <strong className="text-[#a8ff1a]">SPLIT Tiles (15 per round):</strong> All miners on
              the winning key share the round&apos;s PYRE emission proportionally to their ETH stake.
            </li>
            <li className="border-2 border-[#ff5a1f]/50 bg-[#1a1210] p-3.5">
              <strong className="text-[#ff5a1f]">MOTHERLODE (1 : 500 odds):</strong> Every round
              adds bonus PYRE into the Motherlode pool. On a 1-in-500 roll, the winning key cracks
              the entire accumulated jackpot!
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: "refining",
      category: "Mining",
      title: "Refining",
      subtitle: "Why holding unrefined PYRE earns passive bonus rewards from early claimers.",
      content: (
        <div className="space-y-5 text-sm leading-relaxed text-[#d4d6dc]">
          <p>
            When you win <strong className="text-[#f5f5f2]">$PYRE</strong> from mining, it starts in
            your <strong className="text-[#a8ff1a]">Unrefined PYRE</strong> balance inside the
            protocol.
          </p>
          <p>
            Whenever any miner calls <code className="text-[#f5f5f2]">claimPyre()</code> to withdraw
            to their wallet, a <strong className="text-[#ff5a1f]">10% Refining Fee</strong> is
            deducted — and <strong className="text-[#a8ff1a]">100% of that fee is redistributed
            proportionally</strong> to all remaining miners who still hold unrefined PYRE.
          </p>
          <div className="border-2 border-[#26282e] bg-[#121317] p-4 font-mono-num text-xs">
            <div className="text-[#a9abb0]">NET CLAIM FORMULA</div>
            <div className="mt-2 text-[#f5f5f2]">
              You Receive = (Unrefined PYRE × 90%) + Accumulated Refining Bonus
            </div>
          </div>
          <p className="text-xs text-[#9b9ea6]">
            Patient miners who leave their PYRE unrefined automatically accumulate bonus PYRE from
            impatient claimers — zero extra gas required.
          </p>
        </div>
      ),
    },

    // ─── STAKING ───
    {
      id: "staking-how-it-works",
      category: "Staking",
      title: "How staking works",
      subtitle: "Stake $PYRE to capture 10% of all protocol buyback yield.",
      content: (
        <div className="space-y-5 text-sm leading-relaxed text-[#d4d6dc]">
          <p>
            Staking <strong className="text-[#f5f5f2]">$PYRE</strong> in{" "}
            <code className="text-[#a8ff1a]">PyreStaking</code> entitles you to a continuous share of
            protocol revenue without any lockup period.
          </p>
          <p>
            Every time <code className="text-[#f5f5f2]">PyreTreasury</code> executes an on-chain
            buyback with accumulated losing ETH, <strong className="text-[#ff5a1f]">90%</strong> of
            the purchased PYRE is permanently burned and{" "}
            <strong className="text-[#a8ff1a]">10%</strong> is streamed directly to stakers via
            reward-per-share accounting.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="border-2 border-[#26282e] bg-[#121317] p-4">
              <div className="font-mono-num text-xs font-bold text-[#a8ff1a]">NO LOCKUP</div>
              <p className="mt-1 text-xs text-[#a9abb0]">
                Stake or unstake your PYRE at any block with zero withdrawal penalties.
              </p>
            </div>
            <div className="border-2 border-[#26282e] bg-[#121317] p-4">
              <div className="font-mono-num text-xs font-bold text-[#ff5a1f]">ONE-CLICK COMPOUND</div>
              <p className="mt-1 text-xs text-[#a9abb0]">
                Call <code className="text-[#f5f5f2]">compound()</code> to roll pending PYRE yield
                straight back into your staked balance in a single transaction.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate("stake")}
            className="keycap keycap-orange inline-flex items-center gap-2 px-5 py-2.5 font-head text-xl font-black uppercase text-[#0b0b0c]"
          >
            GO TO STAKING <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      ),
    },

    // ─── TREASURY & SECURITY ───
    {
      id: "buyback-burn",
      category: "Treasury",
      title: "Buyback & Burn",
      subtitle: "Automated deflationary sink powered by every mining round.",
      content: (
        <div className="space-y-5 text-sm leading-relaxed text-[#d4d6dc]">
          <p>
            PYRE is designed so that mining activity itself drives persistent buy pressure and supply
            contraction:
          </p>
          <div className="space-y-2.5 font-mono-num text-xs">
            <div className="flex items-center justify-between border-2 border-[#26282e] bg-[#121317] px-4 py-3">
              <span className="text-[#a9abb0]">1. LOSING TILES FEE</span>
              <span className="font-bold text-[#f5f5f2]">10% ETH → PyreTreasury</span>
            </div>
            <div className="flex items-center justify-between border-2 border-[#26282e] bg-[#121317] px-4 py-3">
              <span className="text-[#a9abb0]">2. ON-CHAIN SWAP</span>
              <span className="font-bold text-[#a8ff1a]">ETH → WETH → $PYRE (Ink DEX)</span>
            </div>
            <div className="flex items-center justify-between border-2 border-[#ff5a1f]/50 bg-[#1a1210] px-4 py-3">
              <span className="text-[#ff5a1f]">3. PERMANENT BURN</span>
              <span className="font-bold text-[#ff5a1f]">90% $PYRE BURNED FOREVER</span>
            </div>
            <div className="flex items-center justify-between border-2 border-[#a8ff1a]/40 bg-[#131811] px-4 py-3">
              <span className="text-[#a8ff1a]">4. STAKER YIELD</span>
              <span className="font-bold text-[#a8ff1a]">10% $PYRE → PyreStaking</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "contracts-security",
      category: "Treasury",
      title: "Contracts & Security",
      subtitle: "Modular, non-custodial Solidity contracts deployed on Ink.",
      content: (
        <div className="space-y-5 text-sm leading-relaxed text-[#d4d6dc]">
          <p>
            All protocol logic lives on-chain across four audited-pattern OpenZeppelin Solidity
            contracts (<code className="text-[#a8ff1a]">ReentrancyGuard</code>,{" "}
            <code className="text-[#a8ff1a]">SafeERC20</code>, strict minter isolation):
          </p>
          <div className="space-y-2 font-mono-num text-xs">
            {[
              { name: "PyreToken", addr: CONTRACTS.token, desc: "Hard-capped 5M ERC-20 + burn tracking" },
              { name: "PyreBoard", addr: CONTRACTS.board, desc: "5×5 board, RNG, Motherlode, Auto-Mine" },
              { name: "PyreStaking", addr: CONTRACTS.staking, desc: "Reward-per-share staking & compounding" },
              { name: "PyreTreasury", addr: CONTRACTS.treasury, desc: "90% burn / 10% staking buyback engine" },
            ].map((c) => (
              <div
                key={c.name}
                className="flex flex-col justify-between gap-1 border-2 border-[#26282e] bg-[#121317] p-3.5 sm:flex-row sm:items-center"
              >
                <div>
                  <span className="font-bold text-[#f5f5f2]">{c.name}</span>
                  <span className="ml-2 text-[#8f9299]">{c.desc}</span>
                </div>
                <span className="text-[#a8ff1a] break-all">
                  {IS_DEPLOYED ? c.addr : "Pending Ink Sepolia deploy"}
                </span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 pt-1">
            <a
              href={ACTIVE_CHAIN.blockExplorers?.default.url || "https://explorer-sepolia.inkonchain.com"}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 border-2 border-[#2b2d34] bg-[#141518] px-3.5 py-2 font-mono-num text-xs text-[#f5f5f2] hover:border-[#a8ff1a] hover:text-[#a8ff1a] transition"
            >
              Ink Explorer <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      ),
    },
  ];

  const [activeId, setActiveId] = useState<string>(topics[0].id);
  const currentIndex = topics.findIndex((t) => t.id === activeId);
  const activeTopic = topics[currentIndex] ?? topics[0];
  const prevTopic = currentIndex > 0 ? topics[currentIndex - 1] : null;
  const nextTopic = currentIndex < topics.length - 1 ? topics[currentIndex + 1] : null;

  const categories = Array.from(new Set(topics.map((t) => t.category)));

  const categoryIcon = (cat: string) => {
    switch (cat) {
      case "Basics":
        return <BookOpen className="h-3.5 w-3.5 text-[#a8ff1a]" />;
      case "Mining":
        return <Pickaxe className="h-3.5 w-3.5 text-[#ff5a1f]" />;
      case "Staking":
        return <Coins className="h-3.5 w-3.5 text-[#ff5fae]" />;
      default:
        return <Shield className="h-3.5 w-3.5 text-[#2b4bff]" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 border-b-2 border-[#25262b] pb-6 sm:flex-row sm:items-end">
        <div>
          <span className="stamp-acid mb-2 inline-block px-2.5 py-0.5 font-mono-num text-[11px] font-bold uppercase">
            PYRE DOCS
          </span>
          <h1 className="font-head text-5xl font-black uppercase leading-none text-[#f5f5f2] sm:text-6xl">
            LEARN
          </h1>
          <p className="mt-2 text-sm text-[#a9abb0]">
            Understand how PYRE works on Ink — from 5×5 mining rounds to 90% buyback &amp; burn.
          </p>
        </div>
        <button
          onClick={() => onNavigate("mine")}
          className="keycap keycap-acid self-start px-5 py-2.5 font-head text-xl font-black uppercase text-[#0b0b0c] sm:self-auto"
        >
          START MINING
        </button>
      </div>

      {/* Mobile topic pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-2 lg:hidden">
        {topics.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveId(t.id)}
            className={`shrink-0 border-2 px-3 py-1.5 font-mono-num text-[11px] font-bold transition ${
              t.id === activeId
                ? "border-[#a8ff1a] bg-[#a8ff1a] text-[#0b0b0c]"
                : "border-[#26282e] bg-[#141518] text-[#a9abb0]"
            }`}
          >
            {t.title}
          </button>
        ))}
      </div>

      {/* Desktop 2-column layout (matches ore.com/learn structure) */}
      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        {/* Left Sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-6">
            {categories.map((cat) => (
              <div key={cat}>
                <div className="mb-2 flex items-center gap-2 font-mono-num text-[11px] font-bold uppercase tracking-wider text-[#85878c]">
                  {categoryIcon(cat)}
                  {cat}
                </div>
                <div className="space-y-1 border-l-2 border-[#23252b] pl-3">
                  {topics
                    .filter((t) => t.category === cat)
                    .map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setActiveId(t.id)}
                        className={`block w-full px-2.5 py-1.5 text-left text-sm transition ${
                          t.id === activeId
                            ? "bg-[#a8ff1a] font-bold text-[#0b0b0c]"
                            : "text-[#a9abb0] hover:bg-[#17181d] hover:text-[#f5f5f2]"
                        }`}
                      >
                        {t.title}
                      </button>
                    ))}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Right Article Panel */}
        <article className="ink-card p-6 sm:p-8">
          <div className="mb-2 flex items-center gap-2 font-mono-num text-[11px] font-bold uppercase tracking-wider text-[#ff5a1f]">
            <Flame className="h-3.5 w-3.5" />
            {activeTopic.category}
          </div>
          <h2 className="font-head text-4xl font-black uppercase leading-none text-[#f5f5f2] sm:text-5xl">
            {activeTopic.title}
          </h2>
          <p className="mt-2 text-sm text-[#a9abb0]">{activeTopic.subtitle}</p>

          <div className="my-6 h-px bg-[#25272d]" />

          {activeTopic.content}

          {/* Prev / Next Navigation */}
          <div className="mt-10 flex flex-col justify-between gap-3 border-t-2 border-[#25272d] pt-6 sm:flex-row">
            {prevTopic ? (
              <button
                onClick={() => setActiveId(prevTopic.id)}
                className="flex items-center gap-2 border-2 border-[#26282e] bg-[#121317] px-4 py-3 text-left transition hover:border-[#a8ff1a]"
              >
                <ArrowLeft className="h-4 w-4 text-[#a8ff1a]" />
                <div>
                  <div className="font-mono-num text-[10px] uppercase text-[#85878c]">Previous</div>
                  <div className="text-sm font-bold text-[#f5f5f2]">{prevTopic.title}</div>
                </div>
              </button>
            ) : (
              <div />
            )}

            {nextTopic && (
              <button
                onClick={() => setActiveId(nextTopic.id)}
                className="flex items-center justify-end gap-2 border-2 border-[#26282e] bg-[#121317] px-4 py-3 text-right transition hover:border-[#a8ff1a]"
              >
                <div>
                  <div className="font-mono-num text-[10px] uppercase text-[#85878c]">Next</div>
                  <div className="text-sm font-bold text-[#f5f5f2]">{nextTopic.title}</div>
                </div>
                <ArrowRight className="h-4 w-4 text-[#a8ff1a]" />
              </button>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
