"use client";

import { useRouter } from "next/navigation";
import { Navbar, type TabKey } from "@/components/Navbar";
import { LearnView } from "@/components/LearnView";

export default function LearnPage() {
  const router = useRouter();

  const handleNav = (tab: TabKey) => {
    if (tab === "learn") return;
    router.push(tab === "home" ? "/" : `/?tab=${tab}`);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar activeTab="learn" onSelectTab={handleNav} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <LearnView onNavigate={handleNav} />
      </main>
      <footer className="mt-8 border-t-2 border-[#25262b] bg-[#0b0b0c]/90 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 font-mono-num text-[11px] text-[#a9abb0] sm:px-6">
          <span>PYRE PROTOCOL · BUILT ON INK</span>
          <span className="hidden sm:inline">5M CAP · 90% BURN / 10% STAKE</span>
        </div>
      </footer>
    </div>
  );
}
