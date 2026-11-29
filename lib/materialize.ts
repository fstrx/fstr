/**
 * "Being built in real time": inside a [data-mz-root], every block of text
 * is hidden until it scrolls (or its window switches) into view, then types
 * itself in behind a band of scrambling ascii glyphs. Frames (shards,
 * figures, rules) wipe in like they're being drawn.
 *
 * Layout never shifts: the not-yet-typed part of each text node is kept in
 * the DOM as invisible "ghost" text, so wrapping is identical throughout.
 * The original text nodes stay in place (React keeps owning them) and get
 * their exact original value back when done.
 *
 * Off under prefers-reduced-motion and when the glitch knob is at 0.
 * Crawlers / agents / no-JS see the plain server HTML.
 */

import { glitchLevel } from "./hud";

const GLYPHS = "!<>-_\\/[]{}=+*^?#01$%&@";
/** elements that own the text beneath them; each one builds as a unit */
const BLOCK = "h1,h2,h3,h4,p,li,dt,dd,figcaption,blockquote,header,pre,[data-mz-block]";
/** outlines that draw in */
const FRAME = ".chamfer,.hud-corners,figure,hr,[data-mz-frame]";
/** never touched: live / self-animating / non-text content */
const SKIP = "[data-mz-skip],script,style,svg,canvas,textarea,input,select,.sr-only";

const ZONE = 12; // width of the scramble band, in chars
const STAGGER = 70; // ms between blocks that appear together

type Piece = { node: Text; orig: string; start: number; fx: HTMLSpanElement; zone: HTMLSpanElement; ghost: HTMLSpanElement };
type Job = { owner: HTMLElement; pieces: Piece[]; total: number; t0: number; dur: number };

export function materializeEnabled() {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  return glitchLevel.get() > 0;
}


const scramble = (s: string) => {
  let out = "";
  for (const c of s) out += /\s/.test(c) ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0];
  return out;
};

/** run cb once the boot overlay is gone */
function whenBooted(cb: () => void) {
  const html = document.documentElement;
  if (!html.classList.contains("booting")) {
    cb();
    return () => {};
  }
  const mo = new MutationObserver(() => {
    if (html.classList.contains("booting")) return;
    mo.disconnect();
    cb();
  });
  mo.observe(html, { attributes: true, attributeFilter: ["class"] });
  return () => mo.disconnect();
}

/**
 * Attach to a root. Must run before first paint of the root's content
 * (useLayoutEffect) to avoid a flash. Returns a cleanup that restores
 * everything instantly.
 */
export function materialize(root: HTMLElement): () => void {
  const release = () => document.documentElement.classList.remove("mz-wait");
  if (!materializeEnabled()) {
    release();
    return () => {};
  }

  // ── group text nodes by their owning block ──
  const groups = new Map<HTMLElement, Text[]>();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      !n.nodeValue?.trim() || n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    const parent = n.parentElement!;
    const block = parent.closest<HTMLElement>(BLOCK);
    const owner = block && root.contains(block) ? block : parent;
    const list = groups.get(owner);
    if (list) list.push(n);
    else groups.set(owner, [n]);
  }

  // outermost frames only (a shard's inner chamfer rides along with the outer)
  const frames = [...root.querySelectorAll<HTMLElement>(FRAME)].filter(
    (el) => !el.closest(SKIP) && !(el.parentElement?.closest(FRAME) && root.contains(el.parentElement.closest(FRAME))),
  );

  for (const owner of groups.keys()) owner.setAttribute("data-mz", "0");
  for (const f of frames) f.setAttribute("data-mzf", "0");
  release();

  // ── animation loop (one rAF for every running job) ──
  const jobs = new Set<Job>();
  let raf = 0;
  let nextSlot = 0;

  const paint = (job: Job, now: number) => {
    const p = Math.min(1, Math.max(0, (now - job.t0) / job.dur));
    const head = p * (job.total + ZONE);
    const settled = head - ZONE;
    for (const pc of job.pieces) {
      const len = pc.orig.length;
      const a = Math.max(0, Math.min(len, Math.floor(settled - pc.start)));
      const b = Math.max(a, Math.min(len, Math.floor(head - pc.start)));
      pc.node.nodeValue = pc.orig.slice(0, a);
      pc.zone.textContent = scramble(pc.orig.slice(a, b));
      pc.ghost.textContent = pc.orig.slice(b);
    }
    return p >= 1;
  };

  const finish = (job: Job) => {
    for (const pc of job.pieces) {
      pc.node.nodeValue = pc.orig;
      pc.fx.remove();
    }
    job.owner.removeAttribute("data-mz");
    job.owner.removeAttribute("aria-busy");
    jobs.delete(job);
  };

  const tick = (now: number) => {
    raf = 0;
    for (const job of jobs) {
      if (now < job.t0) continue;
      if (job.owner.getAttribute("data-mz") === "0") job.owner.setAttribute("data-mz", "1");
      if (paint(job, now)) finish(job);
    }
    if (jobs.size) raf = requestAnimationFrame(tick);
  };

  const slot = () => {
    const now = performance.now();
    nextSlot = Math.max(now, nextSlot);
    const t = nextSlot;
    // long batches (a whole window at once) compress so the tail isn't late
    nextSlot += t - now > 600 ? 20 : STAGGER;
    return t;
  };

  const start = (owner: HTMLElement) => {
    const nodes = groups.get(owner);
    if (!nodes) return;
    groups.delete(owner);
    let total = 0;
    const pieces: Piece[] = [];
    for (const node of nodes) {
      if (!node.isConnected || node.nodeValue === null) continue;
      const fx = document.createElement("span");
      fx.setAttribute("data-mz-fx", "");
      fx.setAttribute("aria-hidden", "true");
      const zone = document.createElement("span");
      const ghost = document.createElement("span");
      zone.className = "mz-zone";
      ghost.className = "mz-ghost";
      fx.append(zone, ghost);
      node.after(fx);
      pieces.push({ node, orig: node.nodeValue, start: total, fx, zone, ghost });
      total += node.nodeValue.length;
    }
    const job: Job = { owner, pieces, total, t0: slot(), dur: Math.min(1100, Math.max(240, total * 9)) };
    owner.setAttribute("aria-busy", "true");
    paint(job, job.t0); // first frame now: all ghost, so nothing pops before its slot
    jobs.add(job);
    if (!raf) raf = requestAnimationFrame(tick);
  };

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        io.unobserve(el);
        if (el.getAttribute("data-mzf") === "0") {
          el.setAttribute("data-mzf", "1");
          el.addEventListener("animationend", () => el.removeAttribute("data-mzf"), { once: true });
        }
        if (groups.has(el)) start(el);
      }
    },
    { rootMargin: "0px 0px -6% 0px" },
  );

  const stopWaiting = whenBooted(() => {
    for (const f of frames) io.observe(f);
    for (const owner of groups.keys()) io.observe(owner);
  });

  // knob turned to 0 mid-session → finish everything immediately
  const unsub = glitchLevel.subscribe(() => {
    if (glitchLevel.get() === 0) cleanup();
  });

  function cleanup() {
    stopWaiting();
    unsub();
    io.disconnect();
    cancelAnimationFrame(raf);
    raf = 0;
    for (const job of [...jobs]) finish(job);
    for (const owner of groups.keys()) owner.removeAttribute("data-mz");
    groups.clear();
    for (const f of frames) f.removeAttribute("data-mzf");
  }

  return cleanup;
}
