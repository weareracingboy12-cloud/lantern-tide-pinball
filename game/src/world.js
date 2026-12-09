// The game itself: the ball, the flippers, the plunger, the score and the
// rules. The world advances in fixed steps and answers with event flags, so
// the loop in main.js stays dumb and the screenshot scenes in shots.js can
// drive the same world with an autopilot instead of a player.

import { BALL, BALLS_PER_GAME, BALL_SAVE_SECONDS, FLIPPER, PLUNGER, POINTS, STEP, SUBSTEPS, TABLE, TILT } from './config.js';
import { buildTable } from './table.js';
import { clampSpeed, collideCircle, collideFlipper, collideSegment } from './physics.js';
import { randomPick } from './random.js';

export const EVENT_OVER = 1;
export const EVENT_DRAIN = 2;
export const EVENT_HIT = 4;
export const EVENT_RAMP = 8;
export const EVENT_LANTERN = 16;
export const EVENT_SKILL = 32;

const DEG = Math.PI / 180;
const LEFT_REST = 18 * DEG;
const LEFT_UP = -29 * DEG;
const RIGHT_REST = 180 * DEG - 18 * DEG;
const RIGHT_UP = 180 * DEG + 29 * DEG;

function makeFlipper(def, rest, up) {
  return {
    pivotX: def.pivotX, pivotY: def.pivotY, length: def.length,
    angle: rest, rest, up, angularSpeed: 0, held: false,
  };
}

function makeBall(x, y) {
  return { x, y, vx: 0, vy: 0, r: BALL.radius, served: false, ride: null, rideDist: 0 };
}

export function createWorld(random) {
  const table = buildTable();
  const state = {
    table,
    score: 0,
    best: 0,
    ballsLeft: BALLS_PER_GAME,
    balls: [],
    multiplier: 1,
    rampCombo: 0,
    targetsLit: new Set(),
    lanesLit: new Set(),
    skillLane: null,
    skillArmed: false,
    skillTimer: 0,
    serveTimer: 0,
    pendingServes: 0,
    timeSinceServe: 0,
    ballSaveLit: false,
    tiltTimer: 0,
    tiltWarning: 0,
    nudgeTimes: [],
    nudgeX: 0,
    nudgeY: 0,
    plungerPower: 0,
    plungerCharging: false,
    lanternFlashes: 0,
    message: '',
    messageTimer: 0,
    playTime: 0,
    over: false,
    attract: true,
  };
  const leftFlipper = makeFlipper(table.flippers.left, LEFT_REST, LEFT_UP);
  const rightFlipper = makeFlipper(table.flippers.right, RIGHT_REST, RIGHT_UP);
  state.leftFlipper = leftFlipper;
  state.rightFlipper = rightFlipper;

  function flash(message, seconds = 1.6) {
    state.message = message;
    state.messageTimer = seconds;
  }

  function addScore(base, x, y) {
    const gained = base * state.multiplier;
    state.score += gained;
    return gained;
  }

  function pickSkillLane() {
    state.skillLane = randomPick(random, table.lanes).id;
    state.skillArmed = true;
    state.skillTimer = 6;
  }

  /** Serve a ball into the plunger lane. `withSave` arms the ball save for
   * this ball; a ball the save itself returns gets no second save. */
  function serveBall(withSave = true) {
    const ball = makeBall(table.servePoint.x, table.servePoint.y);
    ball.served = true;
    state.balls.push(ball);
    state.timeSinceServe = 0;
    state.ballSaveLit = withSave;
    pickSkillLane();
  }

  function reset() {
    state.score = 0;
    state.ballsLeft = BALLS_PER_GAME;
    state.balls = [];
    state.multiplier = 1;
    state.rampCombo = 0;
    state.targetsLit = new Set();
    state.lanesLit = new Set();
    state.pendingServes = 0;
    state.serveTimer = 0;
    state.tiltTimer = 0;
    state.tiltWarning = 0;
    state.nudgeTimes = [];
    state.plungerPower = 0;
    state.plungerCharging = false;
    state.lanternFlashes = 0;
    state.playTime = 0;
    state.over = false;
    state.attract = false;
    leftFlipper.angle = LEFT_REST;
    rightFlipper.angle = RIGHT_REST;
    serveBall();
    flash('Ball 1 — light the skill lane!', 2);
  }

  function moveFlipper(flipper, held, dt) {
    const target = held && state.tiltTimer <= 0 ? flipper.up : flipper.rest;
    const speed = held ? FLIPPER.snapSpeed : FLIPPER.returnSpeed;
    const before = flipper.angle;
    const diff = target - before;
    const step = Math.max(-speed * dt, Math.min(speed * dt, diff));
    flipper.angle = before + step;
    flipper.angularSpeed = dt > 0 ? step / dt : 0;
    flipper.held = held;
  }

  function pointOnPath(path, dist) {
    let remaining = dist;
    for (let i = 1; i < path.points.length; i += 1) {
      const a = path.points[i - 1];
      const b = path.points[i];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (remaining <= segLen) {
        const t = segLen === 0 ? 0 : remaining / segLen;
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, done: false };
      }
      remaining -= segLen;
    }
    const last = path.points[path.points.length - 1];
    return { x: last.x, y: last.y, done: true };
  }

  function startRampRide(ball, side) {
    const ramp = table.ramps[side];
    ball.ride = ramp;
    ball.rideDist = 0;
    ball.vx = 0;
    ball.vy = 0;
    state.rampCombo += 1;
    const gained = addScore(POINTS.ramp + (state.rampCombo - 1) * POINTS.rampCombo, ball.x, ball.y);
    flash(`${side === 'left' ? 'Left' : 'Right'} ramp +${gained}`, 1.2);
    return EVENT_RAMP;
  }

  function checkLantern() {
    if (state.targetsLit.size < 6) return 0;
    state.targetsLit = new Set();
    state.lanternFlashes = 2;
    const gained = addScore(POINTS.lanternBonus, 640, 320);
    state.ballsLeft += 2;
    state.pendingServes += 2;
    flash(`LANTERN! +${gained} — multiball, 2 extra balls`, 2.5);
    return EVENT_LANTERN;
  }

  function checkLanes() {
    if (state.lanesLit.size < 3) return;
    state.lanesLit = new Set();
    if (state.multiplier < 5) state.multiplier += 1;
    const gained = addScore(POINTS.lanesBonus, 640, 120);
    flash(`All lanes lit! Multiplier x${state.multiplier} (+${gained})`, 2);
  }

  function applyNudge(nx, ny, now) {
    if (state.tiltTimer > 0) return;
    state.nudgeTimes = state.nudgeTimes.filter((t) => now - t < TILT.windowSeconds);
    state.nudgeTimes.push(now);
    state.nudgeX = nx;
    state.nudgeY = ny;
    if (state.nudgeTimes.length >= TILT.nudges) {
      state.tiltTimer = TILT.deadSeconds;
      state.tiltWarning = 0;
      state.nudgeTimes = [];
      flash('TILT! Flippers dead', 2);
    } else {
      state.tiltWarning = state.nudgeTimes.length;
    }
  }

  function stepWorld(dt, controls) {
    let events = 0;
    state.playTime += dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;
    if (state.tiltTimer > 0) state.tiltTimer -= dt;
    if (state.skillTimer > 0) {
      state.skillTimer -= dt;
      if (state.skillTimer <= 0) state.skillArmed = false;
    }
    if (state.lanternFlashes > 0) state.lanternFlashes -= dt;
    state.timeSinceServe += dt;

    if (controls?.nudge) applyNudge(controls.nudge.x, controls.nudge.y, state.playTime);

    moveFlipper(leftFlipper, !!controls?.left, dt);
    moveFlipper(rightFlipper, !!controls?.right, dt);

    // The plunger charges while held and launches on release.
    const servedBall = state.balls.find((b) => b.served);
    if (servedBall) {
      if (controls?.plunger) {
        state.plungerCharging = true;
        state.plungerPower = Math.min(1, state.plungerPower + dt / PLUNGER.chargeSeconds);
      } else if (state.plungerCharging) {
        state.plungerCharging = false;
        servedBall.served = false;
        servedBall.vy = -(PLUNGER.minLaunch + state.plungerPower * (PLUNGER.maxLaunch - PLUNGER.minLaunch));
        state.plungerPower = 0;
      }
    } else {
      state.plungerCharging = false;
      state.plungerPower = 0;
    }

    // Staggered extra balls for multiball: one at a time, and never while
    // a ball is still waiting in the plunger lane.
    if (state.pendingServes > 0) {
      state.serveTimer -= dt;
      if (state.serveTimer <= 0 && state.balls.length < 3 && !state.balls.some((b) => b.served)) {
        state.pendingServes -= 1;
        state.serveTimer = 0.8;
        serveBall(false);
      }
    }

    const sub = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s += 1) {
      for (const ball of [...state.balls]) {
        if (ball.ride) {
          ball.rideDist += 900 * sub;
          const at = pointOnPath(ball.ride.path, ball.rideDist);
          ball.x = at.x;
          ball.y = at.y;
          if (at.done) {
            const exit = ball.ride.exit;
            ball.ride = null;
            ball.vx = exit.vx;
            ball.vy = exit.vy;
          }
          continue;
        }
        if (!ball.served) {
          ball.vy += BALL.gravity * sub;
          if (state.nudgeX !== 0 || state.nudgeY !== 0) {
            ball.vx += state.nudgeX * 260;
            ball.vy += state.nudgeY * 180;
          }
          ball.x += ball.vx * sub;
          ball.y += ball.vy * sub;
          clampSpeed(ball, BALL.maxSpeed);
        }

        for (const seg of table.walls) {
          if (seg.target) {
            if (collideSegment(ball, seg) && !state.targetsLit.has(seg.target)) {
              state.targetsLit.add(seg.target);
              addScore(POINTS.target, ball.x, ball.y);
              events |= EVENT_HIT;
              events |= checkLantern();
            }
          } else if (seg.sling) {
            if (collideSegment(ball, seg)) {
              const dir = seg.sling === 'left' ? 1 : -1;
              ball.vx += dir * 420;
              ball.vy -= 260;
              addScore(POINTS.sling, ball.x, ball.y);
              events |= EVENT_HIT;
            }
          } else {
            collideSegment(ball, seg);
          }
        }

        for (const bumper of table.bumpers) {
          if (collideCircle(ball, bumper)) {
            addScore(POINTS.bumper, bumper.x, bumper.y);
            bumper.flash = 0.25;
            events |= EVENT_HIT;
          }
        }

        // Deflector pegs: no points, just a hard bounce back into play.
        for (const peg of table.pegs) {
          collideCircle(ball, peg);
        }

        // The spinner: a short arm the ball spins as it passes through.
        const spinner = table.spinner;
        const sx = spinner.x + Math.cos(spinner.angle) * spinner.halfLength;
        const sy = spinner.y + Math.sin(spinner.angle) * spinner.halfLength;
        const spinSeg = {
          x1: spinner.x - Math.cos(spinner.angle) * spinner.halfLength,
          y1: spinner.y - Math.sin(spinner.angle) * spinner.halfLength,
          x2: sx, y2: sy, nx: 0, ny: -1, bounce: 0.2,
        };
        if (collideSegment(ball, spinSeg)) {
          spinner.spin = Math.max(4, Math.min(18, Math.abs(ball.vx) / 60 + 4));
          addScore(POINTS.spinner, spinner.x, spinner.y);
          events |= EVENT_HIT;
        }

        collideFlipper(ball, leftFlipper);
        collideFlipper(ball, rightFlipper);

        // Rollover lanes across the top.
        for (const lane of table.lanes) {
          if (state.lanesLit.has(lane.id)) continue;
          const dx = ball.x - lane.x;
          const dy = ball.y - lane.y;
          if (dx * dx + dy * dy < (lane.r + ball.r) * (lane.r + ball.r)) {
            state.lanesLit.add(lane.id);
            addScore(POINTS.lane, lane.x, lane.y);
            if (state.skillArmed && lane.id === state.skillLane) {
              const gained = addScore(POINTS.skillShot, lane.x, lane.y);
              state.skillArmed = false;
              flash(`Skill shot! +${gained}`, 2);
              events |= EVENT_SKILL;
            }
            checkLanes();
            events |= EVENT_HIT;
          }
        }

        // Ramp mouths: a fast ball going up through one rides the loop.
        for (const side of ['left', 'right']) {
          const ramp = table.ramps[side];
          const dx = ball.x - ramp.gate.x;
          const dy = ball.y - ramp.gate.y;
          if (dx * dx + dy * dy < (ramp.gate.r + ball.r) * (ramp.gate.r + ball.r) && ball.vy < -80) {
            events |= startRampRide(ball, side);
            break;
          }
        }
      }
      state.nudgeX = 0;
      state.nudgeY = 0;
    }

    // Bumper flash decay and spinner spin-down.
    for (const bumper of table.bumpers) {
      if (bumper.flash > 0) bumper.flash -= dt;
    }
    const spinner = table.spinner;
    if (spinner.spin > 0.1) {
      spinner.angle += spinner.spin * dt;
      spinner.spin *= Math.pow(0.4, dt);
    } else {
      spinner.spin = 0;
    }

    // Drains.
    for (const ball of [...state.balls]) {
      if (ball.y > table.drainY) {
        state.balls.splice(state.balls.indexOf(ball), 1);
        events |= EVENT_DRAIN;
        state.rampCombo = 0;
        if (state.attract) {
          serveBall();
          continue;
        }
        if (state.ballSaveLit && state.timeSinceServe < BALL_SAVE_SECONDS) {
          state.ballSaveLit = false;
          flash('Ball saved!', 1.6);
          serveBall(false);
        } else if (state.balls.length === 0) {
          if (state.ballsLeft > 1) {
            state.ballsLeft -= 1;
            serveBall();
            flash(`Ball ${BALLS_PER_GAME - state.ballsLeft + 1}`, 1.6);
          } else {
            state.ballsLeft = 0;
            state.over = true;
            events |= EVENT_OVER;
          }
        }
      }
    }
    // A ball that settles back in the lane (below the lane wall's end) is
    // served again instead of draining: the plunger gets another go.
    for (const ball of [...state.balls]) {
      if (!ball.served && ball.x > TABLE.laneWallX && ball.y > 600 && Math.abs(ball.vy) < 60) {
        ball.served = true;
        ball.vx = 0;
        ball.vy = 0;
        ball.x = table.servePoint.x;
        ball.y = table.servePoint.y;
        pickSkillLane();
      }
    }

    return events;
  }

  return {
    state,
    table,
    reset,
    serveBall,
    step(dt, controls) {
      return stepWorld(dt, controls);
    },
  };
}
