// The painter: one canvas, layered like the sea — deep gradient, light rays,
// twinkling plankton, a coral seabed, then the lantern, the motes, the ink,
// and the HUD on top. Everything is drawn from the world state, nothing is an image.

import { FIELD, FONT, LIVES, PALETTE, PLAYER } from './config.js';
import { KIND_INK } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }
  fit();
  window.addEventListener('resize', fit);

  function glow(x, y, radius, color, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawBackground(state) {
    const t = state.time;
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.deep);
    grad.addColorStop(0.55, PALETTE.sea);
    grad.addColorStop(1, PALETTE.glow);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // Lighthouse rays sweeping slowly from above the water.
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = PALETTE.beam;
    for (let i = 0; i < 3; i += 1) {
      const cx = FIELD.width * (0.25 + i * 0.25) + Math.sin(t * 0.12 + i * 2.1) * 60;
      ctx.beginPath();
      ctx.moveTo(cx - 26, 0);
      ctx.lineTo(cx + 26, 0);
      ctx.lineTo(cx + 150, FIELD.height);
      ctx.lineTo(cx - 150, FIELD.height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Twinkling plankton drifting in the dark.
    for (const d of state.plankton) {
      const tw = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * d.speed + d.phase));
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#bfe9ff';
      ctx.beginPath();
      ctx.arc(d.x + Math.sin(t * 0.2 + d.phase) * d.drift, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Coral seabed silhouette.
    ctx.fillStyle = '#03101d';
    ctx.beginPath();
    ctx.moveTo(0, FIELD.height);
    ctx.lineTo(0, FIELD.height - 46);
    for (let x = 0; x <= FIELD.width; x += 64) {
      const y = FIELD.height - 46 - Math.sin(x * 0.011 + 1.7) * 18 - Math.sin(x * 0.031) * 8;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(FIELD.width, FIELD.height);
    ctx.closePath();
    ctx.fill();
    // Coral fans on the seabed.
    ctx.strokeStyle = 'rgba(125, 255, 212, 0.16)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 9; i += 1) {
      const x = 60 + i * 140 + Math.sin(i * 7.3) * 30;
      const base = FIELD.height - 30 - Math.sin(x * 0.011 + 1.7) * 18;
      for (let b = -2; b <= 2; b += 1) {
        ctx.beginPath();
        ctx.moveTo(x, base);
        ctx.quadraticCurveTo(x + b * 14, base - 34, x + b * 26, base - 52 - Math.abs(b) * -6);
        ctx.stroke();
      }
    }
  }

  function drawMote(m, t) {
    const pulse = 1 + 0.12 * Math.sin(t * 3 + m.phase);
    glow(m.x, m.y, m.radius * 3.2 * pulse, m.hue, 0.5);
    ctx.fillStyle = m.hue;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.radius * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.moteCore;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.radius * 0.45 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSurge(s, t) {
    const pulse = 1 + 0.18 * Math.sin(t * 5 + s.phase);
    const blink = s.life < 2 ? (Math.sin(t * 14) > 0 ? 1 : 0.35) : 1;
    ctx.globalAlpha = blink;
    glow(s.x, s.y, 64 * pulse, PALETTE.surge, 0.75);
    ctx.strokeStyle = PALETTE.surge;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 30 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + t * 0.8;
      ctx.beginPath();
      ctx.moveTo(s.x + Math.cos(a) * 34, s.y + Math.sin(a) * 34);
      ctx.lineTo(s.x + Math.cos(a) * 44, s.y + Math.sin(a) * 44);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.surge;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 15 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.surgeCore;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawInk(h) {
    const wob = Math.sin(h.phase * 2.2) * 0.14;
    glow(h.x, h.y, h.radius * 2.4, PALETTE.inkRim, 0.35);
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    for (let i = 0; i <= 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      const r = h.radius * (1 + wob * Math.sin(a * 3 + h.phase));
      const x = h.x + Math.cos(a) * r;
      const y = h.y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.inkRim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Two pale eyes in the dark.
    ctx.fillStyle = '#e8d5ff';
    const ex = Math.cos(h.phase * 0.7) * 3;
    ctx.beginPath();
    ctx.arc(h.x - 7 + ex, h.y - 4, 3.4, 0, Math.PI * 2);
    ctx.arc(h.x + 7 + ex, h.y - 4, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.arc(h.x - 7 + ex, h.y - 4, 1.6, 0, Math.PI * 2);
    ctx.arc(h.x + 7 + ex, h.y - 4, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawUrchin(h) {
    glow(h.x, h.y, h.radius * 2, PALETTE.urchinSpike, 0.3);
    ctx.strokeStyle = PALETTE.urchinSpike;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const spikes = 10;
    for (let i = 0; i < spikes; i += 1) {
      const a = (i / spikes) * Math.PI * 2 + h.phase * h.spin;
      ctx.beginPath();
      ctx.moveTo(h.x + Math.cos(a) * h.radius * 0.55, h.y + Math.sin(a) * h.radius * 0.55);
      ctx.lineTo(h.x + Math.cos(a) * h.radius * 1.55, h.y + Math.sin(a) * h.radius * 1.55);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.urchin;
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.radius * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb3c8';
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.radius * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawLantern(x, y, scale, t, angle, lit = true) {
    const s = scale;
    if (!lit) {
      // An empty, unlit lantern: outline only, no glow, no flame.
      ctx.strokeStyle = 'rgba(143, 184, 201, 0.45)';
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.arc(x, y - 8 * s, 9 * s, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x, y, 13 * s, 16 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(143, 184, 201, 0.35)';
      ctx.fillRect(x - 9 * s, y + 13 * s, 18 * s, 4 * s);
      return;
    }
    glow(x, y, 52 * s, PALETTE.player, 0.55);
    // Handle.
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.arc(x, y - 8 * s, 9 * s, Math.PI, 0);
    ctx.stroke();
    // Glass body.
    const body = ctx.createLinearGradient(x, y - 14 * s, x, y + 16 * s);
    body.addColorStop(0, '#fff6cf');
    body.addColorStop(1, '#ffb84d');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(x, y, 13 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Flame.
    const flick = 1 + 0.15 * Math.sin(t * 9 + x);
    ctx.fillStyle = PALETTE.playerCore;
    ctx.beginPath();
    ctx.ellipse(x, y - 1 * s, 5.5 * s, 8.5 * s * flick, 0, 0, Math.PI * 2);
    ctx.fill();
    // Base.
    ctx.fillStyle = '#8a6d3b';
    ctx.fillRect(x - 9 * s, y + 13 * s, 18 * s, 4 * s);
    // A faint beam in the facing direction.
    ctx.save();
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = PALETTE.beam;
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(70 * s, -16 * s);
    ctx.lineTo(70 * s, 16 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer(state) {
    const p = state.player;
    const t = state.time;
    const blink = p.invulnerable > 0 && Math.floor(t * 14) % 2 === 0;
    if (blink) return;
    const vs = PLAYER.visualScale;
    if (p.dashTime > 0) {
      glow(p.x, p.y, 110, PALETTE.trail, 0.5);
    }
    drawLantern(p.x, p.y, vs, t, p.angle);
    // A steady ring sets the lantern apart from the motes at a glance.
    ctx.strokeStyle = 'rgba(159, 232, 255, 0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 24 * vs, 0, Math.PI * 2);
    ctx.stroke();
    // Dash cooldown ring around the lantern.
    if (p.dashCooldown > 0) {
      ctx.strokeStyle = 'rgba(125, 216, 255, 0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 32 * vs, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - p.dashCooldown / PLAYER.dashCooldown));
      ctx.stroke();
    }
  }

  function drawHud(state, screen) {
    const t = state.time;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    // Score, dead centre at the top.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 13px ' + FONT;
    ctx.fillText('S C O R E', FIELD.width / 2, 26);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 40px ' + FONT;
    ctx.fillText(String(state.score), FIELD.width / 2, 64);

    // Combo, right under the score.
    if (state.combo > 1 && screen === SCREEN_PLAY) {
      ctx.fillStyle = PALETTE.surge;
      ctx.font = '800 18px ' + FONT;
      ctx.fillText(`COMBO x${state.combo}`, FIELD.width / 2, 90);
      const w = 90;
      ctx.fillStyle = 'rgba(255, 211, 77, 0.25)';
      ctx.fillRect(FIELD.width / 2 - w / 2, 98, w, 5);
      ctx.fillStyle = PALETTE.surge;
      ctx.fillRect(FIELD.width / 2 - w / 2, 98, w * (state.comboTimer / 3), 5);
    }

    // Lives: lanterns counted in the top-left corner.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 13px ' + FONT;
    ctx.fillText('LANTERNS', 24, 26);
    for (let i = 0; i < LIVES; i += 1) {
      const x = 44 + i * 34;
      const y = 48;
      // A lost lantern is drawn empty and unlit, never glowing (on the
      // game-over screen all three are out).
      drawLantern(x, y, 0.62, t, -Math.PI / 2, i < state.lives);
    }

    // Wave number, top-right corner.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 13px ' + FONT;
    ctx.fillText('WAVE', FIELD.width - 24, 26);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 40px ' + FONT;
    ctx.fillText(String(state.wave), FIELD.width - 24, 64);

    // Dash meter, bottom centre.
    if (screen === SCREEN_PLAY) {
      const w = 150;
      const ready = state.player.dashCooldown <= 0;
      ctx.textAlign = 'center';
      ctx.fillStyle = ready ? PALETTE.trail : PALETTE.muted;
      ctx.font = '700 12px ' + FONT;
      ctx.fillText(ready ? 'DASH READY  —  SPACE / CLICK' : 'DASH …', FIELD.width / 2, FIELD.height - 26);
      ctx.fillStyle = 'rgba(125, 216, 255, 0.25)';
      ctx.fillRect(FIELD.width / 2 - w / 2, FIELD.height - 20, w, 5);
      ctx.fillStyle = PALETTE.trail;
      ctx.fillRect(FIELD.width / 2 - w / 2, FIELD.height - 20, w * (1 - state.player.dashCooldown / PLAYER.dashCooldown), 5);
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(159, 232, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawTitle(state, best) {
    const t = state.time;
    ctx.textAlign = 'center';
    glow(FIELD.width / 2, 250, 260, '#0e5a6b', 0.8);
    ctx.fillStyle = PALETTE.beam;
    ctx.font = '800 92px ' + FONT;
    ctx.fillText('LUMEN TIDE', FIELD.width / 2, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '500 24px ' + FONT;
    ctx.fillText('Keep the lantern lit. Gather the glow, dodge the ink.', FIELD.width / 2, 296);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '400 18px ' + FONT;
    ctx.fillText('Move  ·  WASD / arrows / mouse        Dash  ·  SPACE / click (shatters ink!)', FIELD.width / 2, 336);
    ctx.fillText('Golden surge motes are worth 150 — they hide beside the danger.', FIELD.width / 2, 364);
    ctx.fillText('Collect fast to raise your combo up to x8.  ·  P pause  ·  M mute', FIELD.width / 2, 392);
    const blink = Math.sin(t * 3.4) > -0.2;
    if (blink) {
      ctx.fillStyle = PALETTE.surge;
      ctx.font = '800 26px ' + FONT;
      ctx.fillText('PRESS SPACE OR CLICK TO PLAY', FIELD.width / 2, 452);
    }
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '600 17px ' + FONT;
      ctx.fillText(`BEST  ${best}`, FIELD.width / 2, 496);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(3, 12, 22, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 54px ' + FONT;
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 8);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '400 20px ' + FONT;
    ctx.fillText('Press P or SPACE to keep playing', FIELD.width / 2, FIELD.height / 2 + 34);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(3, 12, 22, 0.5)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 560;
    const h = 400;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2 - 10;
    panel(x, y, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.danger;
    ctx.font = '800 52px ' + FONT;
    ctx.fillText('GAME OVER', FIELD.width / 2, y + 74);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '400 18px ' + FONT;
    ctx.fillText(state.deathReason || 'The light went out.', FIELD.width / 2, y + 108);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 14px ' + FONT;
    ctx.fillText('F I N A L   S C O R E', FIELD.width / 2, y + 158);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 64px ' + FONT;
    ctx.fillText(String(state.score), FIELD.width / 2, y + 222);
    ctx.fillStyle = state.score >= best && state.score > 0 ? PALETTE.surge : PALETTE.muted;
    ctx.font = '700 19px ' + FONT;
    ctx.fillText(state.score >= best && state.score > 0 ? `NEW BEST!  ${best}` : `BEST  ${best}`, FIELD.width / 2, y + 258);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '400 17px ' + FONT;
    ctx.fillText(
      `Wave ${state.wave}  ·  ${state.collected} motes gathered  ·  ${state.shattered} ink shattered`,
      FIELD.width / 2, y + 296,
    );
    const blink = Math.sin(state.time * 3.4) > -0.2;
    if (blink) {
      ctx.fillStyle = PALETTE.surge;
      ctx.font = '800 22px ' + FONT;
      ctx.fillText('PRESS R OR SPACE TO PLAY AGAIN', FIELD.width / 2, y + 348);
    }
  }

  function draw(state, screen, best) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, (canvas.width - FIELD.width * scale) / 2, (canvas.height - FIELD.height * scale) / 2);
    ctx.imageSmoothingEnabled = true;
    drawBackground(state);
    for (const m of state.motes) drawMote(m, state.time);
    if (state.surge) drawSurge(state.surge, state.time);
    for (const h of state.hazards) {
      if (h.kind === KIND_INK) drawInk(h);
      else drawUrchin(h);
    }
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Floating "+N" score popups are held back on the game-over screen so
    // they never cover the HUD score before the panel appears.
    if (screen !== SCREEN_OVER) {
      for (const f of state.floaters) {
        ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
        ctx.fillStyle = f.color;
        ctx.font = '800 19px ' + FONT;
        ctx.textAlign = 'center';
        ctx.fillText(f.text, f.x, f.y);
      }
    }
    ctx.globalAlpha = 1;
    drawPlayer(state);
    if (screen !== SCREEN_TITLE) drawHud(state, screen);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
    void dpr;
  }

  return { draw };
}
