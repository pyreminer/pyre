"use client";

import { useEffect, useState } from "react";
import { Navbar, type TabKey } from "@/components/Navbar";
import { HomeView } from "@/components/HomeView";
import { MineView } from "@/components/MineView";
import { TradeView } from "@/components/TradeView";
import { StakeView } from "@/components/StakeView";
import { ExploreView } from "@/components/ExploreView";
import { LearnView } from "@/components/LearnView";
import { ProfileView } from "@/components/ProfileView";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<TabKey>("home");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab") as TabKey | null;
    if (tab && ["home", "mine", "trade", "stake", "explore", "learn", "profile"].includes(tab)) {
      setActiveTab(tab);
    }
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar activeTab={activeTab} onSelectTab={setActiveTab} />

      {activeTab === "home" ? (
        <main className="w-full flex-1">
          <HomeView onNavigate={setActiveTab} />
        </main>
      ) : (
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {activeTab === "mine" && <MineView />}
          {activeTab === "trade" && <TradeView />}
          {activeTab === "stake" && <StakeView />}
          {activeTab === "explore" && <ExploreView />}
          {activeTab === "learn" && <LearnView onNavigate={setActiveTab} />}
          {activeTab === "profile" && <ProfileView onNavigate={setActiveTab} />}
        </main>
      )}

      <footer className="mt-8 border-t-2 border-[#25262b] bg-[#0b0b0c]/90 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 font-mono-num text-[11px] text-[#a9abb0] sm:px-6">
          <span>PYRE PROTOCOL · BUILT ON INK</span>
          <div className="flex items-center gap-4">
            <span className="hidden sm:inline">5M CAP · 90% BURN / 10% STAKE</span>
            <a
              href="https://github.com/pyreminer/pyre"
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub"
              className="text-[#a9abb0] hover:text-[#a8ff1a] transition"
            >
              <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
              </svg>
            </a>
            <a
              href="https://x.com/Pyreminer"
              target="_blank"
              rel="noreferrer"
              aria-label="X"
              className="text-[#a9abb0] hover:text-[#a8ff1a] transition"
            >
              <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
