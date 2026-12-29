"use client";

import { useEffect, useState } from "react";
import { Navbar, type TabKey } from "@/components/Navbar";
import { HomeView } from "@/components/HomeView";
import { MineView } from "@/components/MineView";
import { StakeView } from "@/components/StakeView";
import { ExploreView } from "@/components/ExploreView";
import { LearnView } from "@/components/LearnView";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<TabKey>("home");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab") as TabKey | null;
    if (tab && ["home", "mine", "stake", "explore", "learn"].includes(tab)) {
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
          {activeTab === "stake" && <StakeView />}
          {activeTab === "explore" && <ExploreView />}
          {activeTab === "learn" && <LearnView onNavigate={setActiveTab} />}
        </main>
      )}

      <footer className="mt-8 border-t-2 border-[#25262b] bg-[#0b0b0c]/90 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 font-mono-num text-[11px] text-[#a9abb0] sm:px-6">
          <span>PYRE PROTOCOL · BUILT ON INK</span>
          <div className="flex items-center gap-4">
            <span className="hidden sm:inline">5M CAP · 90% BURN / 10% STAKE</span>
            <a
              href="https://x.com"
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
