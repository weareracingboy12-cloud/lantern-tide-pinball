// The screenshot scenes behind ?shot=start|play|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot — launch when a ball waits, flip a flipper
// when the ball drops toward it — so the frame is what a short game really
// looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { EVENT_OVER, EVENT_RAMP } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 20;
const END_LIMIT_SECONDS = 420;

// The end scene's pilot is hurried, not random: a fixed seed keeps the
// frame repeatable from one screenshot run to the next.
let sloppySeed = 123456789;
function sloppyFlip() {
  sloppySeed = (sloppySeed * 1103515245 + 12345) >>> 0;
  return (sloppySeed / 4294967296) < 0.35;
}
const SAMPLE = 1 / 60;

/** Charge the plunger, then let go: the autopilot launches every ball. */
function autopilotControls(world, state, charging) {
  const served = state.balls.find((b) => b.served);
  if (served) {
    if (charging.power > 0.85) return { left: false, right: false, plunger: false, release: true };
    return { left: false, right: false, plunger: true, release: false };
  }
  let left = false;
  let right = false;
  for (const ball of state.balls) {
    if (ball.ride || ball.served) continue;
    // Flip late, when the ball is close over a flipper: a late flip sends
    // it up the near side, toward the ramps and the target banks. A ball
    // falling down the middle gets the nearer flipper, not a free drain.
    if (ball.vy > 40 && ball.y > 560 && ball.y < 668) {
      if (ball.x > 400 && ball.x < 640) left = true;
      else if (ball.x >= 640 && ball.x < 880) right = true;
    }
    // A ball resting on a flipper gets a nudge back into play.
    if (Math.abs(ball.vy) < 60 && ball.y > 620 && ball.y < 665) {
      if (ball.x > 400 && ball.x < 640) left = true;
      else if (ball.x >= 640 && ball.x < 880) right = true;
    }
  }
  return { left, right, plunger: false, release: false };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  const state = world.state;
  state.attract = false;
  world.reset();
  const charging = { power: 0 };
  if (name !== 'play' && name !== 'end' && name !== 'ramp') {
    // Title: let the world idle a few seconds with a ball waiting in the lane.
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { left: false, right: false, plunger: false, nudge: null });
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const sloppy = name === 'end';
  if (name === 'ramp') {
    // Run the bot until a ball starts a ramp ride, then freeze part-way
    // along the loop, so the frame shows the ride itself.
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      const controls = autopilotControls(world, state, charging);
      if (controls.plunger) charging.power += STEP;
      else charging.power = 0;
      const events = world.step(STEP, {
        left: controls.left,
        right: controls.right,
        plunger: controls.plunger,
        nudge: null,
      });
      if (events & EVENT_RAMP) {
        for (let j = 0; j < 30; j += 1) {
          world.step(STEP, { left: false, right: false, plunger: false, nudge: null });
        }
        return { screen: SCREEN_PLAY, best: state.score };
      }
      if (events & EVENT_OVER) {
        world.reset();
        charging.power = 0;
      }
    }
    return { screen: SCREEN_PLAY, best: state.score };
  }
  for (let i = 0; i < limit / STEP; i += 1) {
    const controls = autopilotControls(world, state, charging);
    if (controls.plunger) charging.power += STEP;
    else charging.power = 0;
    if (sloppy && sloppyFlip()) {
      // The end scene's pilot is hurried: it often flips the wrong flipper.
      controls.left = !controls.left;
      controls.right = !controls.right;
    }
    const events = world.step(STEP, {
      left: controls.left,
      right: controls.right,
      plunger: controls.plunger,
      nudge: null,
    });
    if (events & EVENT_OVER) {
      if (name === 'end') break;
      // The play scene keeps going: a fresh ball, so the frame is mid-game.
      world.reset();
      charging.power = 0;
    }
    if (state.over) break;
  }
  const over = state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
}
