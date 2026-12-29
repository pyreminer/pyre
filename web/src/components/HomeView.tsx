"use client";

import { useEffect, useRef } from "react";
import { Flame, Grid2x2, Sparkles, ArrowRight } from "lucide-react";
import type { TabKey } from "./Navbar";

interface HomeViewProps {
  onNavigate: (tab: TabKey) => void;
}

function PyreOrbCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;

    // Smooth pointer parallax
    let targetTiltX = 0;
    let targetTiltY = 0;
    let tiltX = 0;
    let tiltY = 0;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      targetTiltY = nx * 0.28;
      targetTiltX = -ny * 0.22;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    // Pre-generate floating ember particles
    const embers = Array.from({ length: 42 }, (_, i) => ({
      angle: (i / 42) * Math.PI * 2 + Math.random() * 0.5,
      radiusMul: 0.42 + Math.random() * 0.55,
      speed: 0.12 + Math.random() * 0.22,
      size: 1 + Math.random() * 2.1,
      phase: Math.random() * Math.PI * 2,
      isAcid: i % 6 === 0,
    }));

    // 3D rotation helper
    const project = (
      x: number,
      y: number,
      z: number,
      rx: number,
      ry: number,
      rz: number,
      cx: number,
      cy: number,
      fov: number
    ) => {
      // Rotate Z
      const cz = Math.cos(rz);
      const sz = Math.sin(rz);
      const x1 = x * cz - y * sz;
      const y1 = x * sz + y * cz;
      const z1 = z;

      // Rotate X
      const cxr = Math.cos(rx);
      const sxr = Math.sin(rx);
      const y2 = y1 * cxr - z1 * sxr;
      const z2 = y1 * sxr + z1 * cxr;

      // Rotate Y
      const cyr = Math.cos(ry);
      const syr = Math.sin(ry);
      const x3 = x1 * cyr + z2 * syr;
      const z3 = -x1 * syr + z2 * cyr;

      const scale = fov / (fov + z3 + 220);
      return {
        px: cx + x3 * scale,
        py: cy + y2 * scale,
        z: z3,
        scale,
      };
    };

    // Draw woven toroidal wireframe mesh (inspired by ore.com)
    const drawWovenRing = (
      R: number,
      r: number,
      uSteps: number,
      vSteps: number,
      rx: number,
      ry: number,
      rz: number,
      cx: number,
      cy: number,
      fov: number,
      colorFn: (depth: number, uNorm: number, t: number) => string,
      lineWidth: number,
      t: number,
      twist: number
    ) => {
      ctx.lineWidth = lineWidth;

      // Diagonal spiral strands (gives the iconic braided ORE mesh look)
      const strands = uSteps;
      for (let s = 0; s < strands; s++) {
        const uOffset = (s / strands) * Math.PI * 2;
        ctx.beginPath();
        let depthSum = 0;
        const segs = vSteps;
        for (let i = 0; i <= segs; i++) {
          const frac = i / segs;
          const u = uOffset + frac * Math.PI * 2 * twist;
          const v = frac * Math.PI * 2;
          const wobble = Math.sin(u * 3 + t * 1.4) * (r * 0.06);
          const rr = r + wobble;
          const x = (R + rr * Math.cos(v)) * Math.cos(u);
          const y = (R + rr * Math.cos(v)) * Math.sin(u);
          const z = rr * Math.sin(v);
          const p = project(x, y, z, rx, ry, rz, cx, cy, fov);
          depthSum += p.z;
          if (i === 0) ctx.moveTo(p.px, p.py);
          else ctx.lineTo(p.px, p.py);
        }
        const avgDepth = depthSum / (segs + 1);
        ctx.strokeStyle = colorFn(avgDepth, s / strands, t);
        ctx.stroke();
      }
    };

    // Draw diagonal lattice wings protruding from the inner core (signature ORE silhouette)
    const drawWing = (
      side: 1 | -1,
      innerR: number,
      outerR: number,
      rx: number,
      ry: number,
      rz: number,
      cx: number,
      cy: number,
      fov: number,
      t: number
    ) => {
      const baseAngle = side === 1 ? -0.34 : Math.PI - 0.34;
      const halfSpan = 0.24;
      const cols = 14;
      const rows = 8;

      ctx.lineWidth = 0.8;
      for (let c = 0; c <= cols; c++) {
        const cf = c / cols;
        const ang = baseAngle - halfSpan + cf * halfSpan * 2;
        ctx.beginPath();
        for (let r = 0; r <= rows; r++) {
          const rf = r / rows;
          const rad = innerR + rf * (outerR - innerR);
          const zCurve = Math.sin(rf * Math.PI) * 18 * side + Math.sin(t * 1.5 + cf * 4) * 5;
          const x = rad * Math.cos(ang);
          const y = rad * Math.sin(ang);
          const p = project(x, y, zCurve, rx, ry, rz, cx, cy, fov);
          if (r === 0) ctx.moveTo(p.px, p.py);
          else ctx.lineTo(p.px, p.py);
        }
        const alpha = 0.16 + 0.24 * Math.sin(cf * Math.PI);
        ctx.strokeStyle = `rgba(255, 118, 45, ${alpha.toFixed(3)})`;
        ctx.stroke();
      }

      for (let r = 0; r <= rows; r++) {
        const rf = r / rows;
        const rad = innerR + rf * (outerR - innerR);
        ctx.beginPath();
        for (let c = 0; c <= cols; c++) {
          const cf = c / cols;
          const ang = baseAngle - halfSpan + cf * halfSpan * 2;
          const zCurve = Math.sin(rf * Math.PI) * 18 * side + Math.sin(t * 1.5 + cf * 4) * 5;
          const x = rad * Math.cos(ang);
          const y = rad * Math.sin(ang);
          const p = project(x, y, zCurve, rx, ry, rz, cx, cy, fov);
          if (c === 0) ctx.moveTo(p.px, p.py);
          else ctx.lineTo(p.px, p.py);
        }
        const fade = 1 - rf * 0.65;
        ctx.strokeStyle = `rgba(255, 138, 60, ${(0.28 * fade).toFixed(3)})`;
        ctx.stroke();
      }
    };

    const startTime = performance.now();

    const render = (now: number) => {
      const t = (now - startTime) * 0.001;
      tiltX += (targetTiltX - tiltX) * 0.05;
      tiltY += (targetTiltY - tiltY) * 0.05;

      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const isMobile = width < 640;
      const cy = height * (isMobile ? 0.37 : 0.43);
      const base = Math.min(width, height);
      const scaleR = base * (isMobile ? 0.56 : 0.41);
      const fov = base * 1.35;

      // Ambient fiery core radial glow
      const glow = ctx.createRadialGradient(cx, cy, scaleR * 0.18, cx, cy, scaleR * 1.18);
      glow.addColorStop(0, "rgba(11, 11, 12, 0.95)");
      glow.addColorStop(0.28, "rgba(11, 11, 12, 0.85)");
      glow.addColorStop(0.46, "rgba(255, 90, 31, 0.24)");
      glow.addColorStop(0.62, "rgba(255, 140, 48, 0.10)");
      glow.addColorStop(0.84, "rgba(168, 255, 26, 0.04)");
      glow.addColorStop(1, "rgba(11, 11, 12, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      const autoRx = Math.sin(t * 0.45) * 0.16 + tiltX;
      const autoRy = Math.cos(t * 0.38) * 0.18 + tiltY;

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      // 1. Outer grand woven wireframe halo (counter-rotating)
      drawWovenRing(
        scaleR * 0.96,
        scaleR * 0.19,
        44,
        28,
        autoRx * 0.7,
        autoRy * 0.7,
        -t * 0.11,
        cx,
        cy,
        fov,
        (depth, uNorm, time) => {
          const pulse = 0.5 + 0.5 * Math.sin(uNorm * Math.PI * 4 - time * 1.2);
          const alpha = Math.max(0.05, Math.min(0.28, 0.14 - depth * 0.0008 + pulse * 0.08));
          return `rgba(218, 126, 56, ${alpha.toFixed(3)})`;
        },
        0.75,
        t,
        0.25
      );

      // 2. Diagonal protruding lattice wings
      drawWing(1, scaleR * 0.54, scaleR * 0.92, autoRx, autoRy, Math.sin(t * 0.25) * 0.06, cx, cy, fov, t);
      drawWing(-1, scaleR * 0.54, scaleR * 0.92, autoRx, autoRy, Math.sin(t * 0.25) * 0.06, cx, cy, fov, t);

      // 3. Inner bright molten PYRE core torus (clockwise)
      drawWovenRing(
        scaleR * 0.48,
        scaleR * 0.15,
        52,
        26,
        autoRx,
        autoRy,
        t * 0.22,
        cx,
        cy,
        fov,
        (depth, uNorm, time) => {
          const flare = Math.pow(0.5 + 0.5 * Math.sin(uNorm * Math.PI * 2 + time * 1.8), 2);
          const alpha = Math.max(0.12, Math.min(0.62, 0.30 - depth * 0.0014 + flare * 0.24));
          const g = Math.round(110 + flare * 80);
          const b = Math.round(42 + flare * 38);
          return `rgba(255, ${g}, ${b}, ${alpha.toFixed(3)})`;
        },
        0.95,
        t,
        0.35
      );

      // 4. Secondary counter-braid with subtle acid-lime PYRE energy spark
      drawWovenRing(
        scaleR * 0.47,
        scaleR * 0.13,
        24,
        22,
        autoRx * 1.15,
        autoRy * 1.15,
        -t * 0.16,
        cx,
        cy,
        fov,
        (depth, uNorm, time) => {
          const spark = Math.pow(0.5 + 0.5 * Math.sin(uNorm * Math.PI * 6 - time * 2.1), 4);
          const alpha = Math.max(0.04, Math.min(0.35, 0.08 + spark * 0.22 - depth * 0.0007));
          return spark > 0.72
            ? `rgba(168, 255, 26, ${(alpha * 0.85).toFixed(3)})`
            : `rgba(255, 166, 82, ${alpha.toFixed(3)})`;
        },
        0.85,
        t,
        -0.3
      );

      // 5. Crisp luminous inner rim ring (like the bright gold-amber bevel in ORE)
      ctx.beginPath();
      const rimSteps = 96;
      for (let i = 0; i <= rimSteps; i++) {
        const a = (i / rimSteps) * Math.PI * 2;
        const p = project(
          scaleR * 0.36 * Math.cos(a),
          scaleR * 0.36 * Math.sin(a),
          0,
          autoRx,
          autoRy,
          t * 0.1,
          cx,
          cy,
          fov
        );
        if (i === 0) ctx.moveTo(p.px, p.py);
        else ctx.lineTo(p.px, p.py);
      }
      ctx.strokeStyle = "rgba(255, 168, 92, 0.55)";
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // 6. Floating ember sparks
      for (const e of embers) {
        const a = e.angle + t * e.speed;
        const rad = scaleR * (e.radiusMul + Math.sin(t * 1.4 + e.phase) * 0.05);
        const z = Math.cos(t * 1.2 + e.phase) * 45;
        const p = project(rad * Math.cos(a), rad * Math.sin(a), z, autoRx, autoRy, 0, cx, cy, fov);
        const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.5 + e.phase));
        ctx.fillStyle = e.isAcid
          ? `rgba(168, 255, 26, ${(alpha * 0.8).toFixed(3)})`
          : `rgba(255, 130, 52, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.px, p.py, e.size * p.scale, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Deep dark center void mask so the core hole stays crisp and dramatic
      const voidR = scaleR * 0.31;
      const voidGrad = ctx.createRadialGradient(cx, cy, voidR * 0.5, cx, cy, voidR * 1.05);
      voidGrad.addColorStop(0, "rgba(11, 11, 12, 0.96)");
      voidGrad.addColorStop(0.75, "rgba(11, 11, 12, 0.88)");
      voidGrad.addColorStop(1, "rgba(11, 11, 12, 0)");
      ctx.fillStyle = voidGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, voidR * 1.05, 0, Math.PI * 2);
      ctx.fill();

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}

export function HomeView({ onNavigate }: HomeViewProps) {
  return (
    <div className="w-full">
      {/* FULL-BLEED ANIMATED HERO (ORE-inspired) */}
      <section className="relative flex min-h-[calc(100svh-76px)] w-full flex-col items-center justify-end overflow-hidden px-4 pb-16 pt-10 sm:pb-20">
        <PyreOrbCanvas />

        {/* Headline & CTAs overlapping lower arc of the glowing ring */}
        <div className="relative z-10 mx-auto flex max-w-2xl flex-col items-center text-center">
          <div className="mb-4 inline-flex items-center gap-2 border border-[#2c2e35] bg-[#0b0b0c]/80 px-3 py-1 font-mono-num text-[11px] uppercase tracking-widest text-[#a8ff1a] backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-[#a8ff1a] animate-pulse" />
            5M HARD CAP · BUILT ON INK
          </div>

          <h1 className="font-head text-5xl font-black uppercase leading-[0.9] tracking-tight text-[#f5f5f2] drop-shadow-[0_6px_28px_rgba(0,0,0,0.95)] sm:text-8xl">
            Future-proof
            <br />
            store of value.
          </h1>

          <p className="mt-4 max-w-md text-sm text-[#c6c8ce] sm:text-base">
            Fair-launch 5×5 grid mining on Ink. Every round fuels automated buyback,{" "}
            <span className="font-bold text-[#ff5a1f]">90% burn</span>, and staking yield.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
            <button
              onClick={() => onNavigate("mine")}
              className="group inline-flex items-center gap-2 rounded-full bg-[#f5f5f2] px-7 py-3.5 text-sm font-bold text-[#0b0b0c] shadow-[0_0_32px_rgba(255,90,31,0.35)] transition hover:bg-[#a8ff1a] hover:scale-[1.02] active:scale-[0.99]"
            >
              Start mining
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>

            <button
              onClick={() => {
                onNavigate("learn");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="inline-flex items-center gap-1.5 rounded-full px-5 py-3.5 text-sm font-semibold text-[#a9abb0] transition hover:text-[#f5f5f2]"
            >
              Learn more
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* BELOW-THE-FOLD PROTOCOL OVERVIEW */}
      <section
        id="how-pyre-works"
        className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24"
      >
        <div className="hazard-strip mb-10 h-2.5 w-full" />

        <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="stamp-orange mb-3 inline-block px-2.5 py-0.5 font-mono-num text-[11px] font-bold uppercase">
              PROTOCOL MECHANICS
            </span>
            <h2 className="font-head text-5xl font-black uppercase leading-none text-[#f5f5f2] sm:text-6xl">
              MINE. BURN. HOLD.
            </h2>
          </div>
          <p className="max-w-md font-mono-num text-xs text-[#a9abb0]">
            100% fair-launch emissions with commit-reveal randomness, 60-second rounds, and
            non-stop deflationary buybacks on Ink L2.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <div className="ink-card p-6">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-mono-num text-xs font-bold text-[#a8ff1a]">01 / GRID</span>
              <Grid2x2 className="h-5 w-5 text-[#a8ff1a]" />
            </div>
            <h3 className="font-head text-3xl font-black uppercase text-[#f5f5f2]">
              5×5 KEYPAD MINING
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-[#a9abb0]">
              Deploy ETH across 25 keys every 60 seconds. Choose manual precision or arm{" "}
              <span className="text-[#f5f5f2] font-semibold">Auto-Mine</span> for hands-free
              rounds across Solo &amp; Split tiles.
            </p>
          </div>

          <div className="ink-card p-6">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-mono-num text-xs font-bold text-[#ff5a1f]">02 / PYRE</span>
              <Flame className="h-5 w-5 text-[#ff5a1f]" />
            </div>
            <h3 className="font-head text-3xl font-black uppercase text-[#f5f5f2]">
              90% BUYBACK &amp; BURN
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-[#a9abb0]">
              10% of losing ETH flows straight to the on-chain Treasury to buy{" "}
              <span className="text-[#f5f5f2] font-semibold">$PYRE</span> — 90% burned forever,
              10% streamed to stakers.
            </p>
          </div>

          <div className="ink-card p-6">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-mono-num text-xs font-bold text-[#ff5fae]">03 / JACKPOT</span>
              <Sparkles className="h-5 w-5 text-[#ff5fae]" />
            </div>
            <h3 className="font-head text-3xl font-black uppercase text-[#f5f5f2]">
              MOTHERLODE 1 : 500
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-[#a9abb0]">
              Every round mints bonus <span className="text-[#f5f5f2] font-semibold">$PYRE</span>{" "}
              into the Motherlode pot. Every settle rolls 1-in-500 odds to crack the entire jackpot.
            </p>
          </div>
        </div>

        {/* Bottom paper CTA strip */}
        <div className="paper-card mt-10 flex flex-col items-start justify-between gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <div className="font-mono-num text-xs font-bold uppercase tracking-wider text-[#ff5a1f]">
              INK MAINNET · LIVE
            </div>
            <div className="mt-1 font-head text-4xl font-black uppercase leading-none text-[#0b0b0c] sm:text-5xl">
              ENTER THE 5×5 MINING BOARD
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => onNavigate("mine")}
              className="keycap keycap-acid px-6 py-3 font-head text-xl font-black uppercase tracking-wide text-[#0b0b0c]"
            >
              START MINING
            </button>
            <button
              onClick={() => onNavigate("stake")}
              className="border-2 border-[#0b0b0c] bg-[#0b0b0c] px-5 py-3 font-head text-xl font-black uppercase tracking-wide text-[#f5f5f2] transition hover:bg-[#ff5a1f] hover:border-[#ff5a1f] hover:text-[#0b0b0c]"
            >
              STAKE PYRE
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
