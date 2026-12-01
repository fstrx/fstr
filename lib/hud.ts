/**
 * HUD settings the knobs control, plus a hook that exposes the live theme
 * colours to canvas widgets. Each setting is a tiny external store,
 * remembered per visitor in localStorage (a convenience; safe to lose).
 */

import { useSyncExternalStore } from "react";

function createStore<T extends number | boolean | string>(key: string, fallback: T, valid: (v: unknown) => v is T) {
  const listeners = new Set<() => void>();
  let value: T | null = null;

  const read = (): T => {
    if (value === null) {
      let stored: unknown = null;
      try {
        const raw = localStorage.getItem(key);
        stored = raw === null ? null : JSON.parse(raw);
      } catch {}
      value = valid(stored) ? stored : fallback;
    }
    return value;
  };

  const subscribe = (cb: () => void) => {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  };

  return {
    get: read,
    set(next: T) {
      value = next;
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {}
      listeners.forEach((l) => l());
    },
    subscribe,
    /** React hook */
    use: () => useSyncExternalStore(subscribe, read, () => fallback),
  };
}

const isLevel = (max: number) => (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max;

/** 0 off · 1 low · 2 med (default) · 3 high */
export const glitchLevel = createStore<number>("hud:glitch", 2, isLevel(3));

/** 0 off · 1 soft · 2 default · 3 hot — scales every neon glow via --glow */
export const neonLevel = createStore<number>("hud:neon", 2, isLevel(3));
export const NEON_SCALE = [0, 0.5, 1, 1.9];

export function applyNeon(level = neonLevel.get()) {
  document.documentElement.style.setProperty("--glow", String(NEON_SCALE[level] ?? 1));
}

/**
 * UI skin, applied as html[data-skin]; the head script in lib/theme.ts sets
 * it pre-paint.
 *   sync   the two fused: cyber's night + neon, eva's hex + hazard + mincho (default)
 *   cyber  neon pink/cyan, chamfers, glitch (the base tokens in globals.css)
 *   eva    orange/purple/lime on warm black, hex frames, mincho title cards
 */
export const SKINS = ["cyber", "sync", "eva"] as const;
export type Skin = (typeof SKINS)[number];
const isSkin = (v: unknown): v is Skin => typeof v === "string" && (SKINS as readonly string[]).includes(v);

export const DEFAULT_SKIN: Skin = "sync";
export const skin = createStore<Skin>("hud:skin", DEFAULT_SKIN, isSkin);

export function setSkin(next: Skin) {
  skin.set(next);
  // cyber is the base palette, so data-skin="cyber" matches no overrides
  document.documentElement.setAttribute("data-skin", next);
}

/** `skin` command: no arg cycles, otherwise validates */
export function skinCommand(arg: string): { text: string; error?: boolean } {
  if (arg && !isSkin(arg)) return { text: `unknown skin: ${arg} (${SKINS.join(" · ")})`, error: true };
  const next = arg ? (arg as Skin) : SKINS[(SKINS.indexOf(skin.get()) + 1) % SKINS.length];
  setSkin(next);
  return { text: `skin: ${next}` };
}

/** the right-hand HUD rail (wide screens only). closed until the visitor opens it */
export const hudOpen = createStore<boolean>("hud:open", false, (v): v is boolean => typeof v === "boolean");

/* ── live theme colours for canvases ─────────────────────── */

export type Tokens = { bg: string; fg: string; muted: string; faint: string; line: string; accent: string; blue: string; yellow: string; green: string };

const TOKEN_NAMES = ["bg", "fg", "muted", "faint", "line", "accent", "blue", "yellow", "green"] as const;
const FALLBACK: Tokens = {
  bg: "#0a0a0d", fg: "#e6e3dc", muted: "#8a8893", faint: "#52505c", line: "#2a1c22",
  accent: "#ff3e6c", blue: "#5ad1ff", yellow: "#f3e600", green: "#5ff2c4",
};

let cached: Tokens | null = null;
let cachedKey = "";

function readTokens(): Tokens {
  const root = document.documentElement;
  // theme + crt classes fully determine the palette
  const key = `${root.dataset.theme}|${root.dataset.skin}|${root.className}`;
  if (cached && key === cachedKey) return cached;
  const css = getComputedStyle(root);
  const t = { ...FALLBACK };
  for (const n of TOKEN_NAMES) t[n] = css.getPropertyValue(`--${n}`).trim() || FALLBACK[n];
  cached = t;
  cachedKey = key;
  return t;
}

function subscribeTokens(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "data-skin"] });
  return () => mo.disconnect();
}

export function useTokens(): Tokens {
  return useSyncExternalStore(subscribeTokens, readTokens, () => FALLBACK);
}
