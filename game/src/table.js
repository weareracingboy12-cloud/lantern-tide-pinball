// The table itself: every wall, bumper, target, lane and ramp, as plain
// geometry the physics in physics.js bounces the ball off. The layout is a
// festival table: a high arch, three pop bumpers under it, two target banks
// spelling LANTERN, a spinner in the middle, rollover lanes across the top
// and a ramp loop on each side that carries the ball to the far inlane.

import { TABLE } from './config.js';

/** A wall segment with its inward normal filled in (pointing at the table's middle). */
function wall(x1, y1, x2, y2, extra = {}) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  // One of the two perpendiculars; keep the one that faces the table centre.
  let nx = -dy / len;
  let ny = dx / len;
  const midX = (x1 + x2) / 2 - 640;
  const midY = (y1 + y2) / 2 - 360;
  if (nx * midX + ny * midY > 0) {
    nx = -nx;
    ny = -ny;
  }
  return { x1, y1, x2, y2, nx, ny, bounce: 0.42, ...extra };
}

/** Points along an ellipse arc, for the top arch and the ramp rails. */
export function arcPoints(cx, cy, rx, ry, fromDeg, toDeg, steps) {
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const deg = fromDeg + ((toDeg - fromDeg) * i) / steps;
    const rad = (deg * Math.PI) / 180;
    points.push({ x: cx + rx * Math.cos(rad), y: cy + ry * Math.sin(rad) });
  }
  return points;
}

/** The loop a ramp ride follows: a raised rail the ball runs along. */
function rampPath(points) {
  let length = 0;
  for (let i = 1; i < points.length; i += 1) {
    length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return { points, length };
}

export function buildTable() {
  const walls = [];

  // The top arch: an ellipse from the left wall, over the top, to the right wall.
  const arch = arcPoints(640, 150, 310, 126, 180, 360, 22);
  for (let i = 1; i < arch.length; i += 1) {
    walls.push(wall(arch[i - 1].x, arch[i - 1].y, arch[i].x, arch[i].y, { bounce: 0.55 }));
  }

  // Side walls, down to where the outlanes open.
  walls.push(wall(TABLE.left, 150, TABLE.left, 620));
  walls.push(wall(TABLE.right, 150, TABLE.right, 620));

  // The plunger lane's dividing wall. It stops well below the arch, so a
  // ball the arch throws left can cross over its top into the playfield;
  // a wall that ran all the way up to the arch would trap every launch
  // in the lane and drop it straight back onto the plunger.
  walls.push(wall(TABLE.laneWallX, 180, TABLE.laneWallX, TABLE.laneWallEndY, { bounce: 0.3 }));
  // The floor the served ball rests on, at the bottom of the lane.
  walls.push(wall(TABLE.laneWallX, 700, TABLE.right, 700, { bounce: 0.1 }));

  // Outlane dividers and the guides that feed the inlanes onto the flippers.
  // The dividers sit a ball's width from the walls, so there is no outlane
  // to fall through: every ball that comes down a side reaches a flipper,
  // and the only drain is the gap between the flippers themselves.
  walls.push(wall(340, 520, 340, 618));
  walls.push(wall(340, 618, 430, 656, { bounce: 0.6 }));
  walls.push(wall(890, 520, 890, 618));
  walls.push(wall(890, 618, 840, 656, { bounce: 0.6 }));

  // Slingshot faces: the angled kickers above each flipper.
  walls.push(wall(438, 556, 506, 606, { sling: 'left', bounce: 0.7 }));
  walls.push(wall(438, 556, 472, 514, { bounce: 0.4 }));
  walls.push(wall(842, 556, 774, 606, { sling: 'right', bounce: 0.7 }));
  walls.push(wall(842, 556, 808, 514, { bounce: 0.4 }));

  // Standup targets, three a side, spelling LANTERN between them.
  const targets = [];
  const leftLetters = ['L', 'A', 'N'];
  const rightLetters = ['T', 'E', 'R'];
  for (let i = 0; i < 3; i += 1) {
    const y = 296 + i * 46;
    targets.push({
      id: `lan-${i}`, letter: leftLetters[i], x: 352, y1: y, y2: y + 32,
      wall: wall(352, y, 352, y + 32, { target: `lan-${i}`, bounce: 0.55 }),
    });
    targets.push({
      id: `ter-${i}`, letter: rightLetters[i], x: 884, y1: y, y2: y + 32,
      wall: wall(884, y, 884, y + 32, { target: `ter-${i}`, bounce: 0.55 }),
    });
  }
  for (const target of targets) walls.push(target.wall);

  return {
    walls,
    bumpers: [
      { id: 'bumper-a', x: 530, y: 215, r: 26, kick: 640, bounce: 0.6 },
      { id: 'bumper-b', x: 640, y: 168, r: 26, kick: 640, bounce: 0.6 },
      { id: 'bumper-c', x: 750, y: 215, r: 26, kick: 640, bounce: 0.6 },
    ],
    // Deflector pegs under the arch: a ball sliding along the arch hits one
    // and drops into the bumper field instead of hugging a side wall all
    // the way down to an outlane.
    pegs: [
      { x: 430, y: 140, r: 14, bounce: 0.85 },
      { x: 850, y: 140, r: 14, bounce: 0.85 },
    ],
    targets,
    spinner: { x: 640, y: 300, halfLength: 24, angle: 0, spin: 0 },
    // Rollover lanes across the top: lighting all three raises the multiplier.
    lanes: [
      { id: 'lane-a', x: 520, y: 128, r: 17 },
      { id: 'lane-b', x: 640, y: 108, r: 17 },
      { id: 'lane-c', x: 760, y: 128, r: 17 },
    ],
    ramps: {
      left: {
        gate: { x: 520, y: 410, r: 28 },
        exit: { x: 828, y: 600, vx: -260, vy: 120 },
        path: rampPath([
          { x: 520, y: 410 }, { x: 448, y: 360 }, { x: 424, y: 288 },
          { x: 470, y: 208 }, { x: 560, y: 148 }, { x: 680, y: 138 },
          { x: 792, y: 188 }, { x: 862, y: 292 }, { x: 880, y: 412 },
          { x: 862, y: 528 }, { x: 828, y: 600 },
        ]),
      },
      right: {
        gate: { x: 760, y: 410, r: 28 },
        exit: { x: 452, y: 600, vx: 260, vy: 120 },
        path: rampPath([
          { x: 760, y: 410 }, { x: 832, y: 360 }, { x: 856, y: 288 },
          { x: 810, y: 208 }, { x: 720, y: 148 }, { x: 600, y: 138 },
          { x: 488, y: 188 }, { x: 418, y: 292 }, { x: 400, y: 412 },
          { x: 418, y: 528 }, { x: 452, y: 600 },
        ]),
      },
    },
    flippers: {
      left: { pivotX: 480, pivotY: 648, length: 130, side: 'left' },
      right: { pivotX: 800, pivotY: 648, length: 130, side: 'right' },
    },
    /** Below this line the ball has drained. */
    drainY: 708,
    /** Where a served ball waits in the plunger lane. */
    servePoint: { x: 928, y: 688 },
    plungerX: 928,
  };
}
