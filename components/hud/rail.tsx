"use client";

import { CRT_MODES, setCrt, useCrt } from "@/lib/crt";
import { applyNeon, glitchLevel, hudOpen, neonLevel, setSkin, skin as skinStore, type Skin } from "@/lib/hud";
import { setSplit, SPLIT_DEFAULT, SPLIT_MAX, SPLIT_MIN, useSplit } from "@/lib/split";
import { Knob } from "./knob";
import { BuildLoader, Consensus, IdCard, Panel, Radar, Scope, SyncMeter, Telemetry } from "./widgets";

function Controls() {
  const glitch = glitchLevel.use();
  const neon = neonLevel.use();
  const split = useSplit();
  const crt = useCrt();

  return (
    <Panel title="controls" code="knobs">
      <div className="grid grid-cols-2 gap-x-2 gap-y-4">
        <Knob
          label="glitch"
          value={glitch}
          min={0}
          max={3}
          defaultValue={2}
          labels={["off", "low", "med", "high"]}
          onChange={(v) => glitchLevel.set(v)}
        />
        <Knob
          label="neon"
          value={neon}
          min={0}
          max={3}
          defaultValue={2}
          labels={["off", "soft", "std", "hot"]}
          onChange={(v) => {
            neonLevel.set(v);
            applyNeon(v);
          }}
        />
        <Knob
          label="split"
          value={Math.round(split)}
          min={SPLIT_MIN}
          max={SPLIT_MAX}
          defaultValue={SPLIT_DEFAULT}
          format={(v) => `${v}%`}
          onChange={(v) => setSplit(v)}
        />
        <Knob
          label="crt"
          value={CRT_MODES.indexOf(crt)}
          min={0}
          max={3}
          defaultValue={0}
          labels={["off", "on", "grn", "amb"]}
          onChange={(v) => setCrt(CRT_MODES[v])}
        />
      </div>
      <p className="mt-3 text-center text-[10px] text-faint">drag · scroll · arrows · dbl-click resets</p>
    </Panel>
  );
}

const SKIN_OPTIONS: { id: Skin; hint: string }[] = [
  { id: "cyber", hint: "neon" },
  { id: "sync", hint: "fused" },
  { id: "eva", hint: "hazard" },
];

/** three-position skin selector: cyber · sync (both) · eva */
function SkinSwitch() {
  const current = skinStore.use();
  return (
    <Panel title="skin" code="ui.theme">
      <div role="radiogroup" aria-label="interface skin" className="grid grid-cols-3 gap-1.5">
        {SKIN_OPTIONS.map((s) => {
          const on = s.id === current;
          return (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setSkin(s.id)}
              className={`chamfer-sm hud-label relative border px-1.5 py-2 text-left transition-colors ${
                on
                  ? "neon-box border-accent bg-accent text-bg"
                  : "border-line-strong text-muted hover:border-accent/60 hover:text-fg"
              }`}
            >
              <span className="flex items-center gap-1.5">
                <span aria-hidden className={`size-1.5 ${on ? "animate-blink bg-bg" : "bg-line-strong"}`} />
                {s.id}
              </span>
              <span className={`mt-1 block text-[8.5px] tracking-[0.08em] ${on ? "text-bg/75" : "text-faint"}`}>
                {s.hint}
              </span>
            </button>
          );
        })}
      </div>
      <div aria-hidden className="hatch mt-2.5 h-1.5" />
    </Panel>
  );
}

/** right-hand HUD rail. wide screens only; toggled from the header or `:hud`. */
export function HudRail() {
  const open = hudOpen.use();
  const current = skinStore.use();
  if (!open) return null;

  return (
    <aside
      aria-label="hud"
      className="scroll-quiet hidden w-[280px] shrink-0 flex-col gap-3 overflow-y-auto border-l border-line bg-surface/40 p-3 xl:flex"
    >
      <div className="flex items-center gap-2">
        <span className="hud-label text-accent neon-text">hud</span>
        <span aria-hidden className="hatch h-2.5 flex-1" />
        <span className="hud-label text-faint">sys v2.0</span>
      </div>
      <IdCard />
      <Controls />
      <SkinSwitch />
      {current === "sync" && <SyncMeter />}
      {current !== "cyber" && <Consensus />}
      <Telemetry />
      <Scope />
      <Radar />
      <BuildLoader />
      <p className="hud-label pb-1 text-center text-faint">{"// end of feed"}</p>
    </aside>
  );
}
