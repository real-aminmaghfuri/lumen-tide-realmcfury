// The screenshot scenes behind ?shot=title|play|wave|over. Each one plays the
// real rules forward from a fresh world, steered by a simple autopilot (chase the
// nearest mote, keep clear of ink), so the frame is what a short game really
// looks like and the same seed always gives the same frame.

import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 5;
const PLAY_SECONDS = 26;
const WAVE_EXTRA_SECONDS = 8;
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

/**
 * Set `world` to the named scene (title, play, wave or over; any other name is
 * title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'over') {
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) world.step(STEP, null, null, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      world.step(STEP, autopilot(world.state, false), null, wantDash(world.state), false);
      if (world.state.lives <= 0) break;
    }
    return { screen: world.state.lives <= 0 ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'wave') {
    // Play until wave 4, then a little longer so the frame is thick with ink.
    let i = 0;
    while (world.state.wave < 4 && i < 600 / STEP) {
      world.step(STEP, autopilot(world.state, false), null, wantDash(world.state), false);
      if (world.state.lives <= 0) break;
      i += 1;
    }
    for (let j = 0; j < WAVE_EXTRA_SECONDS / STEP && world.state.lives > 0; j += 1) {
      world.step(STEP, autopilot(world.state, false), null, wantDash(world.state), false);
    }
    return { screen: world.state.lives <= 0 ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // over: a hurried player who chases every mote and never dodges.
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    const events = world.step(STEP, autopilot(world.state, true), null, false, false);
    if (events & EVENT_OVER) break;
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}

// Keep FIELD referenced for the bundler's sake: the field size shapes every scene.
void FIELD;
