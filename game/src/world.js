// The simulation: one lantern, glowing motes to gather, ink hazards to dodge,
// waves that swell, and a combo that pays for risk. Fixed 1/60 s steps; every
// spawn, sway and wobble comes from the seeded random stream, never the clock.

import { COMBO, FIELD, HAZARD, LIVES, MOTE, PLAYER, POOL, SHATTER_POINTS, SURGE, WAVE } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_COLLECT = 1;
export const EVENT_SURGE = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_WAVE = 16;
export const EVENT_SHATTER = 32;
export const EVENT_DASH = 64;

export const KIND_INK = 'ink';
export const KIND_URCHIN = 'urchin';

export function createWorld(random) {
  const state = {
    time: 0,
    wave: 1,
    waveTime: 0,
    score: 0,
    lives: LIVES,
    combo: 1,
    comboCount: 0,
    comboTimer: 0,
    collected: 0,
    shattered: 0,
    deathReason: '',
    player: {
      x: FIELD.width / 2,
      y: FIELD.height / 2 + 60,
      vx: 0,
      vy: 0,
      radius: PLAYER.radius,
      dashTime: 0,
      dashCooldown: 0,
      invulnerable: 0,
      angle: -Math.PI / 2,
    },
    motes: [],
    hazards: [],
    particles: [],
    floaters: [],
    surge: null,
    plankton: [],
  };
  let moteTimer = 0.4;
  let hazardTimer = 1.2;
  let surgeTimer = SURGE.everySeconds;
  let attract = true;

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      if (state.particles.length >= POOL.particles) return;
      const a = random.next() * Math.PI * 2;
      const v = speed * (0.3 + random.next() * 0.7);
      state.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0.5 + random.next() * 0.4,
        maxLife: 0.9,
        size: 2 + random.next() * 4,
        color,
      });
    }
  }

  function floater(x, y, text, color) {
    if (state.floaters.length >= POOL.floaters) state.floaters.shift();
    state.floaters.push({ x, y, text, life: 1.1, maxLife: 1.1, color });
  }

  function spawnMote() {
    if (state.motes.length >= POOL.motes) return;
    state.motes.push({
      x: random.range(40, FIELD.width - 40),
      y: -20,
      phase: random.next() * Math.PI * 2,
      sway: random.range(0.6, 1.4),
      speed: MOTE.drift * random.range(0.8, 1.3),
      radius: MOTE.radius * random.range(0.85, 1.15),
      hue: random.pick(['#7dffd4', '#8ff5ff', '#a8ff9e']),
    });
  }

  function spawnHazard() {
    if (state.hazards.length >= Math.min(HAZARD.maxAlive, 10 + state.wave * 3)) return;
    const kind = random.next() < 0.6 ? KIND_INK : KIND_URCHIN;
    const speed = (HAZARD.speed + (state.wave - 1) * HAZARD.speedPerWave) * random.range(0.85, 1.2);
    if (kind === KIND_INK) {
      // Ink blobs rise from the deep, wobbling side to side.
      state.hazards.push({
        kind,
        x: random.range(60, FIELD.width - 60),
        y: FIELD.height + 30,
        vx: random.range(-30, 30),
        vy: -speed,
        radius: HAZARD.radius * random.range(0.85, 1.3),
        phase: random.next() * Math.PI * 2,
        wobble: random.range(0.5, 1.1),
        spin: random.range(-0.6, 0.6),
      });
    } else {
      // Urchins drift in from a side, spinning slowly.
      const fromLeft = random.next() < 0.5;
      state.hazards.push({
        kind,
        x: fromLeft ? -30 : FIELD.width + 30,
        y: random.range(120, FIELD.height - 140),
        vx: (fromLeft ? 1 : -1) * speed * 1.25,
        vy: random.range(-14, 14),
        radius: HAZARD.radius * random.range(0.8, 1.05),
        phase: random.next() * Math.PI * 2,
        wobble: random.range(0.4, 0.9),
        spin: random.range(-1.2, 1.2),
      });
    }
  }

  function spawnSurge() {
    // The golden surge mote appears near a hazard on purpose: the big points
    // sit next to the danger, so taking them is a choice, not a gift.
    let x = random.range(120, FIELD.width - 120);
    let y = random.range(140, FIELD.height - 220);
    if (state.hazards.length > 0) {
      const h = state.hazards[Math.floor(random.next() * state.hazards.length)];
      x = Math.min(FIELD.width - 60, Math.max(60, h.x + random.range(-90, 90)));
      y = Math.min(FIELD.height - 160, Math.max(120, h.y + random.range(-70, 70)));
    }
    state.surge = { x, y, life: SURGE.lifeSeconds, phase: random.next() * Math.PI * 2 };
  }

  function reset() {
    state.time = 0;
    state.wave = 1;
    state.waveTime = 0;
    state.score = 0;
    state.lives = LIVES;
    state.combo = 1;
    state.comboCount = 0;
    state.comboTimer = 0;
    state.collected = 0;
    state.shattered = 0;
    state.deathReason = '';
    state.player.x = FIELD.width / 2;
    state.player.y = FIELD.height / 2 + 60;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.dashTime = 0;
    state.player.dashCooldown = 0;
    state.player.invulnerable = 0;
    state.player.angle = -Math.PI / 2;
    state.motes = [];
    state.hazards = [];
    state.particles = [];
    state.floaters = [];
    state.surge = null;
    moteTimer = 0.4;
    hazardTimer = 1.2;
    surgeTimer = SURGE.everySeconds;
    // The background plankton: fixed dots from the seed, so the sea looks the same every run.
    state.plankton = [];
    for (let i = 0; i < 90; i += 1) {
      state.plankton.push({
        x: random.range(0, FIELD.width),
        y: random.range(0, FIELD.height),
        r: random.range(0.8, 2.6),
        phase: random.next() * Math.PI * 2,
        speed: random.range(0.3, 1.1),
        drift: random.range(4, 14),
      });
    }
    for (let i = 0; i < 10; i += 1) spawnMote();
  }

  function hitPlayer(hazard) {
    state.lives -= 1;
    state.combo = 1;
    state.comboCount = 0;
    state.comboTimer = 0;
    const p = state.player;
    p.invulnerable = PLAYER.invulnerable;
    p.vx = (p.x - hazard.x) * 2.2;
    p.vy = (p.y - hazard.y) * 2.2;
    burst(p.x, p.y, '#ff5d73', 26, 260);
    burst(p.x, p.y, '#b06bff', 14, 180);
    state.deathReason = hazard.kind === KIND_URCHIN
      ? 'An urchin stung the lantern.'
      : 'Ink swallowed the lantern.';
    if (state.lives <= 0) return EVENT_HIT | EVENT_OVER;
    return EVENT_HIT;
  }

  /**
   * Advance the world one fixed step.
   * @param {number} dt step seconds (1/60)
   * @param {{x:number,y:number}|null} move keyboard direction, or null
   * @param {{x:number,y:number}|null} pointer pointer position to ease toward, or null
   * @param {boolean} dash whether a dash was pressed this step
   * @param {boolean} isAttract title-screen drift: motes only, no hazards, no score
   */
  function step(dt, move, pointer, dash, isAttract) {
    attract = isAttract;
    state.time += dt;
    const p = state.player;
    let events = EVENT_NONE;

    // --- player movement ---
    if (dash && p.dashCooldown <= 0 && p.dashTime <= 0) {
      p.dashTime = PLAYER.dashTime;
      p.dashCooldown = PLAYER.dashCooldown;
      events |= EVENT_DASH;
      burst(p.x, p.y, '#7dd8ff', 10, 160);
    }
    if (p.dashTime > 0) {
      p.dashTime -= dt;
      const dx = move ? move.x : Math.cos(p.angle);
      const dy = move ? move.y : Math.sin(p.angle);
      p.vx = dx * PLAYER.dashSpeed;
      p.vy = dy * PLAYER.dashSpeed;
    } else if (move) {
      p.vx += move.x * PLAYER.accel * dt;
      p.vy += move.y * PLAYER.accel * dt;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > PLAYER.maxSpeed) {
        p.vx = (p.vx / speed) * PLAYER.maxSpeed;
        p.vy = (p.vy / speed) * PLAYER.maxSpeed;
      }
      p.angle = Math.atan2(move.y, move.x);
    } else if (pointer) {
      const dx = pointer.x - p.x;
      const dy = pointer.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        const target = Math.min(PLAYER.maxSpeed, dist * 6);
        p.vx += ((dx / dist) * target - p.vx) * Math.min(1, dt * 10);
        p.vy += ((dy / dist) * target - p.vy) * Math.min(1, dt * 10);
        p.angle = Math.atan2(dy, dx);
      } else {
        p.vx *= PLAYER.friction;
        p.vy *= PLAYER.friction;
      }
    } else {
      p.vx *= PLAYER.friction;
      p.vy *= PLAYER.friction;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.min(FIELD.width - 24, Math.max(24, p.x));
    p.y = Math.min(FIELD.height - 24, Math.max(76, p.y));
    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if (p.invulnerable > 0) p.invulnerable -= dt;
    // A glowing trail follows the lantern.
    if (Math.hypot(p.vx, p.vy) > 120) {
      state.particles.push({
        x: p.x - Math.cos(p.angle) * 14, y: p.y - Math.sin(p.angle) * 14,
        vx: -p.vx * 0.08, vy: -p.vy * 0.08,
        life: 0.45, maxLife: 0.45, size: 3 + random.next() * 3, color: '#7dd8ff',
      });
      if (state.particles.length > POOL.particles) state.particles.shift();
    }

    // --- combo clock ---
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 1;
        state.comboCount = 0;
      }
    }

    // --- waves ---
    if (!attract) {
      state.waveTime += dt;
      if (state.waveTime >= WAVE.seconds && state.wave < WAVE.max) {
        state.wave += 1;
        state.waveTime = 0;
        events |= EVENT_WAVE;
        floater(FIELD.width / 2, 200, `WAVE ${state.wave}`, '#9fe8ff');
        burst(p.x, p.y, '#9fe8ff', 12, 140);
      }
    }

    // --- spawns ---
    const moteInterval = Math.max(MOTE.minInterval, MOTE.interval * Math.pow(MOTE.intervalScale, state.wave - 1));
    moteTimer -= dt;
    if (moteTimer <= 0) {
      spawnMote();
      moteTimer = moteInterval * random.range(0.7, 1.3);
    }
    if (!attract) {
      const hazardInterval = Math.max(HAZARD.minInterval, HAZARD.interval * Math.pow(HAZARD.intervalScale, state.wave - 1));
      hazardTimer -= dt;
      if (hazardTimer <= 0) {
        spawnHazard();
        hazardTimer = hazardInterval * random.range(0.7, 1.3);
      }
      surgeTimer -= dt;
      if (surgeTimer <= 0 && !state.surge) {
        spawnSurge();
        surgeTimer = SURGE.everySeconds * random.range(0.85, 1.2);
      }
    }
    if (state.surge) {
      state.surge.life -= dt;
      if (state.surge.life <= 0) state.surge = null;
    }

    // --- motes drift and get collected ---
    for (let i = state.motes.length - 1; i >= 0; i -= 1) {
      const m = state.motes[i];
      m.y += m.speed * dt;
      m.x += Math.sin(state.time * m.sway + m.phase) * 22 * dt;
      if (m.y > FIELD.height + 30) {
        state.motes.splice(i, 1);
        continue;
      }
      const dx = p.x - m.x;
      const dy = p.y - m.y;
      const r = p.radius + m.radius + 6;
      if (dx * dx + dy * dy < r * r) {
        state.motes.splice(i, 1);
        if (!attract) {
          const pts = MOTE.points * state.combo;
          state.score += pts;
          state.collected += 1;
          state.comboCount += 1;
          state.comboTimer = COMBO.windowSeconds;
          if (state.comboCount >= COMBO.stepEvery && state.combo < COMBO.max) {
            state.combo += 1;
            state.comboCount = 0;
          }
          burst(m.x, m.y, m.hue, 10, 130);
          floater(m.x, m.y - 14, `+${pts}`, state.combo > 1 ? '#ffd34d' : '#7dffd4');
          events |= EVENT_COLLECT;
        }
      }
    }

    // --- the surge mote ---
    if (state.surge) {
      const s = state.surge;
      const dx = p.x - s.x;
      const dy = p.y - s.y;
      const r = p.radius + SURGE.radius + 8;
      if (dx * dx + dy * dy < r * r) {
        const pts = SURGE.points * state.combo;
        state.score += pts;
        state.collected += 1;
        burst(s.x, s.y, '#ffd34d', 30, 260);
        floater(s.x, s.y - 18, `SURGE +${pts}`, '#ffd34d');
        state.surge = null;
        events |= EVENT_SURGE;
      }
    }

    // --- hazards drift and hit ---
    for (let i = state.hazards.length - 1; i >= 0; i -= 1) {
      const h = state.hazards[i];
      h.phase += dt;
      h.x += (h.vx + Math.sin(h.phase * 1.4) * 26 * h.wobble) * dt;
      h.y += h.vy * dt;
      const out = h.y < -60 || h.y > FIELD.height + 60 || h.x < -70 || h.x > FIELD.width + 70;
      if (out) {
        state.hazards.splice(i, 1);
        continue;
      }
      const dx = p.x - h.x;
      const dy = p.y - h.y;
      const r = p.radius + h.radius - 4;
      if (dx * dx + dy * dy < r * r) {
        if (p.dashTime > 0) {
          // Dashing through a hazard shatters it: the risk move pays.
          state.hazards.splice(i, 1);
          const pts = SHATTER_POINTS * state.combo;
          state.score += pts;
          state.shattered += 1;
          burst(h.x, h.y, '#b06bff', 22, 240);
          floater(h.x, h.y - 16, `SHATTER +${pts}`, '#c98cff');
          events |= EVENT_SHATTER;
        } else if (p.invulnerable <= 0 && !attract) {
          events |= hitPlayer(h);
          if (events & EVENT_OVER) return events;
        }
      }
    }

    // --- particles and floaters fade ---
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.985;
      pt.vy *= 0.985;
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.life -= dt;
      f.y -= 34 * dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }

    return events;
  }

  reset();
  return { state, reset, step };
}
