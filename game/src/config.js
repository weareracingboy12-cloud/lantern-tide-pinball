// Lantern Tide Pinball: every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size. The table itself
// sits in the middle (x 330..950); the side panels hold the score, the
// mission letters and the rules, so the whole frame reads at a glance.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Physics substeps per fixed step: the ball is fast, so it moves in thirds. */
export const SUBSTEPS = 3;

export const TABLE = {
  left: 330,
  right: 950,
  top: 24,
  bottom: 712,
  /** The plunger lane is the strip at the table's right edge. */
  laneWallX: 906,
  laneTopY: 44,
  laneWallEndY: 556,
};

export const BALL = {
  radius: 11,
  gravity: 1500,
  /** Above this the ball is clamped: it must stay above the plunger's best launch. */
  maxSpeed: 1900,
  /** A ball slower than this on the plunger rest is treated as settled. */
  restSpeed: 24,
};

export const BALLS_PER_GAME = 3;

/** Seconds of ball save after a serve: a drain in this window gives the ball back. */
export const BALL_SAVE_SECONDS = 8;

export const FLIPPER = {
  /** Longer flippers with a near-horizontal rest: the drain gap between
   * their tips is about three ball widths, so a ball is saveable by skill. */
  length: 130,
  /** Rest angle, degrees below horizontal toward the drain. */
  restDegrees: 18,
  /** Raised angle, degrees above horizontal toward the wall. */
  upDegrees: 29,
  /** How fast the flipper snaps up, radians a second. */
  snapSpeed: 26,
  /** How fast it falls back, radians a second. */
  returnSpeed: 14,
  /** Extra ball speed the flipper adds on a clean hit. */
  kick: 620,
};

export const PLUNGER = {
  /** Power while the key is held, 0..1, charging over this many seconds. */
  chargeSeconds: 1.1,
  /** Launch speed at full power: high enough to climb the lane, round the
   * arch and drop into the playfield (about 1,330 is the bare minimum). */
  maxLaunch: 1800,
  /** Launch speed at the lightest touch: still enough to clear the arch
   * at half power, so a soft plunge is a skill shot, not a dead ball. */
  minLaunch: 900,
};

export const POINTS = {
  bumper: 100,
  sling: 50,
  target: 150,
  spinner: 100,
  lane: 250,
  ramp: 500,
  rampCombo: 250,
  skillShot: 1000,
  inlane: 100,
  outlane: 50,
  /** Completing all six LANTERN targets. */
  lanternBonus: 2500,
  /** Completing the three top rollover lanes. */
  lanesBonus: 1000,
};

/** Nudges closer together than this count toward a tilt. */
export const TILT = {
  nudges: 3,
  windowSeconds: 4,
  /** Seconds the flippers stay dead after a tilt. */
  deadSeconds: 2,
};

export const PALETTE = {
  backdrop: '#0b0d1d',
  skyTop: '#171233',
  skyBottom: '#0b0d1d',
  panel: '#151a33',
  panelEdge: '#2b3160',
  felt: '#12263a',
  feltLight: '#17384f',
  rail: '#3d5a80',
  railGlow: '#7fd4ff',
  gold: '#f2c94c',
  goldDim: '#8a6d1f',
  pink: '#ff5d8f',
  cyan: '#4fe3d1',
  violet: '#9b7bff',
  ball: '#e8ecf5',
  ballShade: '#9aa5bd',
  flipper: '#f2c94c',
  flipperEdge: '#a97e12',
  text: '#eef1f5',
  muted: '#9aa3c0',
  danger: '#ff5d5d',
  lantern: '#ffb347',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lantern-tide-pinball.best';
