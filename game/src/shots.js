// The screenshot scenes behind ?shot=title|play|wave|over. Each one plays the
// real rules forward from a fresh world, steered by a simple autopilot (chase the
// nearest mote, keep clear of ink), so the frame is what a short game really
// looks like and the same seed always gives the same frame.
//
// v3 staging (H1+H2+H3): each scene plays forward while a tracker remembers
// the liveliest real frame — most on screen, best spread, a fresh "SURGE +N"
// payoff when one happened — and that frame is the one captured. Every
// candidate is a frame the game actually produced; this only picks the best
// moment, it stages nothing that did not happen. The title scene plays a
// real game forward first, so the title sits over live gameplay instead of
// an empty attract sea. No rule changes: only this staging file changed.

import { FIELD, STEP } from './config.js';
import { EVENT_OVER, EVENT_SURGE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 40;
const PLAY_SECONDS = 40;
const HUNT_LIMIT_SECONDS = 60;
const WAVE_EXTRA_SECONDS = 20;
const END_LIMIT_SECONDS = 600;

/** Steer toward the nearest mote and away from close hazards; `reckless` ignores hazards. */
function autopilot(state, reckless) {
  const p = state.player;
  let mx = 0;
  let my = 0;
  let nearest = null;
  let nearestD = Infinity;
  for (const m of state.motes) {
    const d = Math.hypot(m.x - p.x, m.y - p.y);
    if (d < nearestD) {
      nearestD = d;
      nearest = m;
    }
  }
  if (nearest) {
    mx += (nearest.x - p.x) / Math.max(1, nearestD);
    my += (nearest.y - p.y) / Math.max(1, nearestD);
  }
  if (state.surge) {
    const d = Math.hypot(state.surge.x - p.x, state.surge.y - p.y);
    mx += ((state.surge.x - p.x) / Math.max(1, d)) * 1.6;
    my += ((state.surge.y - p.y) / Math.max(1, d)) * 1.6;
  }
  if (!reckless) {
    for (const h of state.hazards) {
      const dx = p.x - h.x;
      const dy = p.y - h.y;
      const d = Math.hypot(dx, dy);
      if (d < 170 && d > 1) {
        const push = (170 - d) / 170 * 2.4;
        mx += (dx / d) * push;
        my += (dy / d) * push;
      }
    }
  }
  const len = Math.hypot(mx, my);
  if (len < 0.05) return { x: 0, y: 0 };
  return { x: mx / len, y: my / len };
}

/** Dash when a hazard is about to touch the lantern and the dash is ready. */
function wantDash(state) {
  const p = state.player;
  if (p.dashCooldown > 0) return false;
  for (const h of state.hazards) {
    if (Math.hypot(h.x - p.x, h.y - p.y) < p.radius + h.radius + 26) return true;
  }
  return false;
}

/** Dash for a nearby golden surge: the risk move, staged. */
function wantSurgeDash(state) {
  const p = state.player;
  if (p.dashCooldown > 0 || !state.surge) return false;
  return Math.hypot(state.surge.x - p.x, state.surge.y - p.y) < 260;
}

/**
 * How lively a frame is: bodies on screen, a live golden surge, a fresh
 * payoff popup, a high combo, and how much of the field is covered. Also
 * reports whether a "SURGE +N" popup is on screen right now.
 */
function frameScore(state) {
  let score = state.motes.length + state.hazards.length;
  if (state.surge) score += 4;
  let surgeFloater = false;
  for (const f of state.floaters) {
    if (f.text.startsWith('SURGE')) {
      surgeFloater = true;
      // A fresh popup reads; a nearly faded one does not: weight by life left.
      score += 2 + 6 * (f.life / f.maxLife);
    } else score += 1;
  }
  if (state.combo >= 4) score += 3;
  else if (state.combo >= 2) score += 1;
  // Spread: how many of a 4x3 grid of cells hold something.
  const seen = new Set();
  const mark = (x, y) => seen.add(`${Math.min(3, Math.floor(x / 320))},${Math.min(2, Math.floor(y / 240))}`);
  for (const m of state.motes) mark(m.x, m.y);
  for (const h of state.hazards) mark(h.x, h.y);
  mark(state.player.x, state.player.y);
  if (state.surge) mark(state.surge.x, state.surge.y);
  score += seen.size;
  // The lantern near the middle of the frame reads better than at an edge.
  const dx = (state.player.x - 640) / 640;
  const dy = (state.player.y - 360) / 360;
  score -= (dx * dx + dy * dy) * 2;
  return { score, surgeFloater };
}

/**
 * Remembers the liveliest frame seen so far (and the liveliest one with a
 * fresh surge payoff). Frames where the lantern is dead or blinking
 * invisible after a hit are never candidates. `minWave` keeps the wave
 * scene honest: its frame must come from the late wave, not an early one
 * that happened to score higher.
 */
function createTracker(minWave = 1) {
  let best = null;
  let bestSurge = null;
  function observe(state) {
    if (state.lives <= 0 || state.wave < minWave) return;
    if (state.player.invulnerable > 0 && Math.floor(state.time * 14) % 2 === 0) return;
    // The lantern must sit inside the frame with room around it: a grab at
    // the edge would put the lantern and its "SURGE +N" popup half off
    // screen (and into the HUD), however lively the rest of the field is.
    const p = state.player;
    if (p.x < 110 || p.x > 1170 || p.y < 130 || p.y > 620) return;
    const { score, surgeFloater } = frameScore(state);
    if (!best || score > best.score) best = { score, snapshot: structuredClone(state) };
    if (surgeFloater && (!bestSurge || score > bestSurge.score)) {
      bestSurge = { score, snapshot: structuredClone(state) };
    }
  }
  function restore(world, preferSurge) {
    const pick = (preferSurge && bestSurge) || best;
    if (!pick) return;
    for (const k of Object.keys(pick.snapshot)) world.state[k] = pick.snapshot[k];
  }
  return { observe, restore };
}

/** One safe autopilot step: steer, dash only to escape a close hazard. */
function safeStep(world) {
  return world.step(STEP, autopilot(world.state, false), null, wantDash(world.state), false);
}

/**
 * Hunt a golden-surge grab: keep playing, dashing for a nearby surge, until
 * the autopilot collects one (the fresh "SURGE +N" popup is then on screen)
 * or the limit runs out. The tracker watches every step, so the grab frame
 * is remembered even if the lantern dies right after it.
 */
function surgeHunt(world, tracker) {
  const limit = HUNT_LIMIT_SECONDS / STEP;
  for (let i = 0; i < limit; i += 1) {
    const dash = wantSurgeDash(world.state) || wantDash(world.state);
    const events = world.step(STEP, autopilot(world.state, false), null, dash, false);
    tracker.observe(world.state);
    if (events & EVENT_SURGE) {
      for (let j = 0; j < 6; j += 1) {
        safeStep(world);
        tracker.observe(world.state);
      }
      return true;
    }
    if (world.state.lives <= 0) return false;
  }
  return false;
}

/**
 * Set `world` to the named scene (title, play, wave or over; any other name is
 * title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'over') {
    // Title over live gameplay: a real game played forward first, so the
    // sea behind the title is busy, not the empty attract drift.
    const tracker = createTracker();
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) {
      safeStep(world);
      tracker.observe(world.state);
      if (world.state.lives <= 0) break;
    }
    tracker.restore(world, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    const tracker = createTracker();
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      safeStep(world);
      tracker.observe(world.state);
      if (world.state.lives <= 0) break;
    }
    if (world.state.lives > 0) surgeHunt(world, tracker);
    tracker.restore(world, true);
    return { screen: world.state.lives <= 0 ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'wave') {
    // Play until wave 4, then a little longer so the frame is thick with ink.
    // Only wave-4 frames count: the shot must show the escalation.
    const tracker = createTracker(4);
    let i = 0;
    while (world.state.wave < 4 && i < 600 / STEP) {
      safeStep(world);
      tracker.observe(world.state);
      if (world.state.lives <= 0) break;
      i += 1;
    }
    for (let j = 0; j < WAVE_EXTRA_SECONDS / STEP && world.state.lives > 0; j += 1) {
      safeStep(world);
      tracker.observe(world.state);
    }
    if (world.state.lives > 0) surgeHunt(world, tracker);
    tracker.restore(world, true);
    return { screen: world.state.lives <= 0 ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // over: a hurried player who chases every mote and never dodges.
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    const events = world.step(STEP, autopilot(world.state, true), null, false, false);
    if (events & EVENT_OVER) break;
  }
  // The restart prompt blinks with state.time, and time freezes at death:
  // the staged frame can land in a blink-off phase with the prompt invisible
  // (v4). Nudge time forward to the next blink-on peak so the prompt reads.
  // Staging only — the game itself is untouched.
  const phase = world.state.time * 3.4;
  const peak = Math.PI / 2 + Math.ceil((phase - Math.PI / 2) / (2 * Math.PI)) * 2 * Math.PI;
  world.state.time = peak / 3.4;
  return { screen: SCREEN_OVER, best: world.state.score };
}

// Keep FIELD referenced for the bundler's sake: the field size shapes every scene.
void FIELD;
