// Lumen Tide — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  /** Visual size of the lantern only (hitbox stays `radius`); 1.28 ≈ +28%. */
  visualScale: 1.28,
  accel: 2600,
  maxSpeed: 420,
  friction: 0.86,
  dashSpeed: 980,
  dashTime: 0.16,
  dashCooldown: 1.4,
  invulnerable: 1.6,
};

export const LIVES = 3;

/** A glow-mote: the light you collect. */
export const MOTE = {
  radius: 11,
  points: 10,
  drift: 26,
  sway: 34,
  interval: 0.85,
  intervalScale: 0.94,
  minInterval: 0.3,
};

/** A surge mote: golden, rare, worth far more, and it spawns near danger. */
export const SURGE = {
  radius: 15,
  points: 150,
  everySeconds: 18,
  lifeSeconds: 7,
};

/** An ink hazard: dark, drifting, deadly on touch. */
export const HAZARD = {
  radius: 20,
  speed: 55,
  speedPerWave: 9,
  interval: 1.5,
  intervalScale: 0.9,
  minInterval: 0.55,
  maxAlive: 26,
};

/** Seconds of play per wave; speeds and spawn rates stop growing at the last wave. */
export const WAVE = { seconds: 40, max: 12 };

/** Combo: collecting quickly raises the multiplier; a hit resets it. */
export const COMBO = { windowSeconds: 3, max: 8, stepEvery: 4 };

/** Dash-shatter: dashing through a hazard destroys it for bonus points. */
export const SHATTER_POINTS = 25;

/** How many motes, hazards and particles can exist at once; pools are allocated once, at boot. */
export const POOL = { motes: 48, hazards: 32, particles: 240, floaters: 24 };

export const PALETTE = {
  deep: '#04101f',
  sea: '#07263a',
  glow: '#0b3d4d',
  beam: '#9fe8ff',
  mote: '#7dffd4',
  moteCore: '#eafff5',
  surge: '#ffd34d',
  surgeCore: '#fff6cf',
  ink: '#2a1445',
  inkRim: '#b06bff',
  urchin: '#3d0f2e',
  urchinSpike: '#ff5d8f',
  player: '#ffe9a8',
  playerCore: '#fffbe8',
  trail: '#7dd8ff',
  text: '#f2fbff',
  muted: '#8fb8c9',
  danger: '#ff5d73',
  panel: 'rgba(4, 20, 34, 0.82)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lumen-tide.best';
