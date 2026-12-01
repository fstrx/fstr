"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { listening } from "@/content/listening";
import { site } from "@/content/site";
import { useActiveWindow, WINDOW_IDS } from "@/lib/active-file";
import { useTokens } from "@/lib/hud";
import { useLocalTime } from "@/lib/local-time";
import { useCanvasLoop } from "./use-canvas-loop";

/* ── panel chrome ─────────────────────────────────────────── */

export function Panel({
  title,
  code,
  children,
  className = "",
}: {
  title: string;
  code?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`hud-corners relative px-3 pt-2.5 pb-3 ${className}`} aria-label={title}>
      <header className="mb-2.5 flex items-center gap-2">
        <span aria-hidden className="cp-notch h-2.5 w-1 bg-accent" />
        <h3 className="hud-label text-fg">{title}</h3>
        <span aria-hidden className="hatch-faint h-2 flex-1" />
        {code && <span className="hud-label text-faint">{code}</span>}
      </header>
      {children}
    </section>
  );
}

/* ── id card ──────────────────────────────────────────────── */

export function IdCard() {
  const { time } = useLocalTime();
  return (
    <Panel title="ident" code="0xF5">
      <div className="flex gap-3">
        <div
          aria-hidden
          className="chamfer-sm hatch relative grid size-14 shrink-0 place-items-center border border-accent/60 bg-raised"
        >
          <span className="neon-text font-display text-[22px] font-semibold text-fg">
            f<span className="text-accent">/</span>
          </span>
        </div>
        <dl className="min-w-0 flex-1 space-y-0.5 text-[11px]">
          {[
            ["handle", site.alias],
            ["class", "sys // sec"],
            ["origin", site.location.split(",")[0].toLowerCase()],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2">
              <dt className="hud-label text-faint">{k}</dt>
              <dd className="truncate text-fg">{v}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-2">
            <dt className="hud-label text-faint">status</dt>
            <dd className="flex items-center gap-1.5 text-green">
              <span aria-hidden className="size-1.5 animate-blink bg-green" />
              awake
            </dd>
          </div>
        </dl>
      </div>
      <div className="mt-3 flex items-baseline justify-between border-t border-line pt-2">
        <span className="hud-label text-faint">local · {site.timezoneLabel}</span>
        <span suppressHydrationWarning className="neon-text font-display text-[20px] font-semibold text-yellow tabular-nums">
          {time}
        </span>
      </div>
    </Panel>
  );
}

/* ── telemetry (real numbers) ─────────────────────────────── */

const viewportSub = (cb: () => void) => {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
};
const viewport = () => `${window.innerWidth}×${window.innerHeight}`;

export function Telemetry() {
  const [fps, setFps] = useState<number[]>([]);
  const [uptime, setUptime] = useState(0);
  const vp = useSyncExternalStore(viewportSub, viewport, () => "—");
  const active = useActiveWindow();

  // fps sampler: counts rAF ticks, reports twice a second
  useEffect(() => {
    let raf = 0;
    let frames = 0;
    let since = performance.now();
    const tick = (now: number) => {
      frames++;
      if (now - since >= 500) {
        const v = Math.round((frames * 1000) / (now - since));
        frames = 0;
        since = now;
        setFps((s) => [...s.slice(-29), v]);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const started = Date.now();
    const id = window.setInterval(() => setUptime(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(id);
    };
  }, []);

  const current = fps.at(-1);
  const lo = Math.min(...fps, 60) - 8;
  const hi = Math.max(...fps, 60) + 4;
  const points = fps.map((v, i) => `${100 - ((fps.length - 1 - i) / 29) * 100},${22 - ((v - lo) / (hi - lo)) * 20}`).join(" ");
  const mm = String(Math.floor(uptime / 60)).padStart(2, "0");
  const ss = String(uptime % 60).padStart(2, "0");
  const idx = WINDOW_IDS.indexOf(active) + 1;

  return (
    <Panel title="telemetry" code="live">
      <div className="flex items-end justify-between">
        <div>
          <p className="hud-label text-faint">frame rate</p>
          <p className="font-display text-[22px] leading-none font-semibold text-fg tabular-nums">
            {current ?? "--"}
            <span className="ml-1 text-[11px] text-muted">fps</span>
          </p>
        </div>
        <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="h-7 w-28" aria-hidden>
          <line x1="0" y1="23" x2="100" y2="23" stroke="var(--line-strong)" strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />
          {fps.length > 1 && (
            <polyline points={points} fill="none" stroke="var(--blue)" strokeWidth={1.4} vectorEffect="non-scaling-stroke" />
          )}
        </svg>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-2 text-[11px]">
        {[
          ["uptime", `${mm}:${ss}`],
          ["view", vp],
          ["win", `0x${idx.toString(16).padStart(2, "0")}`],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="hud-label text-faint">{k}</dt>
            <dd suppressHydrationWarning className="truncate text-fg tabular-nums">
              {v}
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

/* ── oscilloscope (decorative) ────────────────────────────── */

export function Scope() {
  const tk = useTokens();
  const ref = useCanvasLoop((ctx, w, h, t) => {
    ctx.clearRect(0, 0, w, h);
    // grid
    ctx.strokeStyle = tk.line;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 8; i++) {
      const x = Math.round((i / 8) * w) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, h / 2 + 0.5);
    ctx.lineTo(w, h / 2 + 0.5);
    ctx.stroke();
    // two traces
    const trace = (color: string, amp: number, f1: number, f2: number, phase: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.shadowColor = color;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const p = x / w;
        const env = 0.55 + 0.45 * Math.sin(t * 1.3 + p * 3);
        const y =
          h / 2 +
          (Math.sin(p * f1 + t * 4 + phase) * 0.6 + Math.sin(p * f2 - t * 7) * 0.3 + Math.sin(p * 61 + t * 13) * 0.08) *
            amp *
            env;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    };
    trace(tk.blue, h * 0.32, 18, 41, 0);
    trace(tk.accent, h * 0.22, 27, 9, 1.4);
  }, 30);

  return (
    <Panel title="audio // in" code="ch1·ch2">
      <canvas ref={ref} aria-hidden className="block h-16 w-full" />
      <p className="mt-2 flex items-center justify-between text-[11px]">
        <span className="truncate text-muted">
          ♪ {listening[0].artist.toLowerCase()} — {listening[0].album.toLowerCase()}
        </span>
        <span className="hud-label text-accent">rec</span>
      </p>
    </Panel>
  );
}

/* ── radar sweep (decorative) ─────────────────────────────── */

const BLIPS = [
  [0.62, 0.8],
  [0.35, 2.4],
  [0.8, 3.7],
  [0.5, 5.1],
] as const;

export function Radar() {
  const tk = useTokens();
  const ref = useCanvasLoop((ctx, w, h, t) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    const r = Math.min(w, h) / 2 - 4;
    ctx.strokeStyle = tk.line;
    ctx.lineWidth = 1;
    for (const k of [1, 0.66, 0.33]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * k, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r);
    ctx.stroke();

    const sweep = (t * 1.6) % (Math.PI * 2);
    // fading wedge behind the beam
    for (let i = 0; i < 24; i++) {
      const a = sweep - i * 0.04;
      ctx.strokeStyle = tk.green;
      ctx.globalAlpha = 0.5 * (1 - i / 24);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // blips light up as the beam passes, then fade
    for (const [dist, ang] of BLIPS) {
      const since = (sweep - ang + Math.PI * 2) % (Math.PI * 2);
      const a = Math.max(0, 1 - since / 3);
      if (a <= 0) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = tk.accent;
      ctx.shadowColor = tk.accent;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * r * dist, cy + Math.sin(ang) * r * dist, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
  }, 30);

  return (
    <Panel title="net scan" code="bhopal.node">
      <div className="flex items-center gap-3">
        <canvas ref={ref} aria-hidden className="block size-24 shrink-0" />
        <dl className="min-w-0 flex-1 space-y-1 text-[11px]">
          {[
            ["ports", "0 open"],
            ["ice", "nominal"],
            ["trace", "none"],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2">
              <dt className="hud-label text-faint">{k}</dt>
              <dd className="text-fg">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Panel>
  );
}

/* ── build loader (indeterminate) ─────────────────────────── */

export function BuildLoader() {
  return (
    <Panel title="building" code="aedura">
      <div className="seg run" aria-hidden>
        {Array.from({ length: 16 }, (_, i) => (
          <i key={i} style={{ animationDelay: `${i * 0.1}s` }} />
        ))}
      </div>
      <p className="mt-2 flex justify-between text-[11px]">
        <span className="text-muted">co-founder &amp; cto</span>
        <span className="hud-label text-yellow">in progress</span>
      </p>
    </Panel>
  );
}

/* ── consensus: three cores vote (eva skin) ───────────────── */

const CORES = [
  { id: "sys-1", name: "systems" },
  { id: "sec-2", name: "security" },
  { id: "ai-3", name: "ai" },
] as const;

/** [systems, security, ai] — majority wins */
const QUERIES: [string, [boolean, boolean, boolean]][] = [
  ["ship to prod?", [true, true, true]],
  ["rewrite it in rust?", [true, true, false]],
  ["deploy on a friday?", [true, false, false]],
  ["trust user input?", [false, false, false]],
  ["start another side project?", [true, false, true]],
  ["read the docs first?", [false, true, true]],
  ["go to sleep?", [false, false, false]],
];

const STEP_MS = 650;
const HOLD_MS = 3200;

function useConsensus() {
  const [q, setQ] = useState(0);
  const [shown, setShown] = useState(0); // cores that have voted

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let t: number;
    if (reduced) {
      // no staged reveal: show the full vote, change query slowly
      t = window.setTimeout(() => {
        setShown(3);
        if (shown === 3) setQ((i) => (i + 1) % QUERIES.length);
      }, shown === 3 ? 6000 : 0);
    } else if (shown < 3) {
      t = window.setTimeout(() => setShown((n) => n + 1), shown === 0 ? 900 : STEP_MS);
    } else {
      t = window.setTimeout(() => {
        setShown(0);
        setQ((i) => (i + 1) % QUERIES.length);
      }, HOLD_MS);
    }
    return () => window.clearTimeout(t);
  }, [shown, q]);

  return { query: QUERIES[q], shown };
}

/** hexagonal node; outer layer is the border, inner is inset 1px */
function Core({ id, vote, className }: { id: string; vote: boolean | null; className: string }) {
  const tone = vote === null ? "bg-line-strong" : vote ? "bg-green" : "bg-accent";
  const fill =
    vote === null
      ? "bg-raised"
      : vote
        ? "bg-[color-mix(in_srgb,var(--green)_15%,var(--surface))]"
        : "bg-[color-mix(in_srgb,var(--accent)_15%,var(--surface))]";
  const text = vote === null ? "text-faint" : vote ? "text-green neon-text" : "text-accent neon-text";
  return (
    <div className={`hex absolute h-[46px] w-[92px] p-px transition-colors ${tone} ${className}`}>
      <div className={`hex flex h-full flex-col items-center justify-center ${fill}`}>
        <span className="hud-label text-[9.5px] text-fg">{id}</span>
        <span className={`hud-label text-[9px] ${text}`}>
          {vote === null ? <span className="animate-blink">· · ·</span> : vote ? "approve" : "deny"}
        </span>
      </div>
    </div>
  );
}

export function Consensus() {
  const { query, shown } = useConsensus();
  const [text, votes] = query;
  const done = shown === 3;
  const yes = votes.filter(Boolean).length;
  const passed = yes >= 2;

  return (
    <Panel title="consensus" code="3 cores">
      <div className="relative mx-auto h-[112px] w-[232px] max-w-full" role="img" aria-label={`three cores voting on: ${text}`}>
        <svg aria-hidden viewBox="0 0 232 112" className="absolute inset-0 size-full">
          <g stroke="var(--line-strong)" strokeWidth="1" strokeDasharray="3 3" fill="none">
            <path d="M116 46 L46 66 M116 46 L186 66 M92 89 L140 89" />
          </g>
        </svg>
        <Core id={CORES[0].id} vote={shown > 0 ? votes[0] : null} className="top-0 left-[70px]" />
        <Core id={CORES[1].id} vote={shown > 1 ? votes[1] : null} className="bottom-0 left-0" />
        <Core id={CORES[2].id} vote={shown > 2 ? votes[2] : null} className="right-0 bottom-0" />
      </div>
      <div className="mt-3 border-t border-line pt-2" aria-live="polite">
        <p className="flex gap-1.5 text-[11px]">
          <span className="hud-label text-faint">query</span>
          <span className="truncate text-fg">{text}</span>
        </p>
        <p className="mt-1.5 flex items-center justify-between">
          <span className="hud-label text-faint tabular-nums">{done ? `${yes}/3 in favour` : `deliberating ${shown}/3`}</span>
          <span
            className={`hud-label slant-r py-[1px] pr-3 pl-2.5 text-[9.5px] ${
              !done ? "bg-line-strong text-muted" : passed ? "bg-green text-bg" : "bg-accent text-bg"
            }`}
          >
            {!done ? "pending" : passed ? "accepted" : "rejected"}
          </span>
        </p>
      </div>
    </Panel>
  );
}

/* ── sync ratio (sync skin): how engaged the visitor is ───── */

const SYNC_FLOOR = 24;

/** rises with real interaction (scroll, keys, clicks, window switches), decays when idle */
function useSyncRatio() {
  const [ratio, setRatio] = useState(SYNC_FLOOR + 12);
  useEffect(() => {
    let value = SYNC_FLOOR + 12;
    let lastScroll = 0;
    const bump = (n: number) => {
      value = Math.min(100, value + n);
    };
    const onScroll = () => {
      const now = performance.now();
      if (now - lastScroll < 120) return;
      lastScroll = now;
      bump(1.5);
    };
    const onKey = () => bump(3);
    const onPointer = () => bump(4);
    const onHash = () => bump(8);
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("hashchange", onHash);
    window.addEventListener("popstate", onHash);
    const id = window.setInterval(() => {
      value = Math.max(SYNC_FLOOR, value - 0.35);
      setRatio(value);
    }, 250);
    return () => {
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("popstate", onHash);
      window.clearInterval(id);
    };
  }, []);
  return ratio;
}

export function SyncMeter() {
  const ratio = useSyncRatio();
  const lit = Math.round((ratio / 100) * 20);
  const [label, tone] =
    ratio >= 90 ? ["overdrive", "text-accent"] : ratio >= 65 ? ["synced", "text-green"] : ratio >= 40 ? ["nominal", "text-blue"] : ["unstable", "text-amber"];

  return (
    <Panel title="sync ratio" code="visitor">
      <div className="flex items-end justify-between">
        <p className="neon-text font-display text-[26px] leading-none font-semibold text-yellow tabular-nums">
          {ratio.toFixed(1)}
          <span className="ml-0.5 text-[13px]">%</span>
        </p>
        <span className={`hud-label ${tone} ${ratio >= 90 ? "animate-blink" : ""}`}>{label}</span>
      </div>
      <div className="mt-2.5 flex gap-[2px]" aria-hidden>
        {Array.from({ length: 20 }, (_, i) => (
          <span
            key={i}
            className={`h-2.5 flex-1 ${
              i < lit ? (i >= 18 ? "bg-accent" : i >= 13 ? "bg-green" : i >= 8 ? "bg-blue" : "bg-amber") : "bg-line"
            }`}
          />
        ))}
      </div>
      <p className="mt-2 text-[10px] text-faint">scroll, click, type, switch windows. idle and it drifts.</p>
    </Panel>
  );
}
