// Circle physics against the table's walls: line segments, round bumpers
// and the moving flippers. Nothing here knows about score or rules; it only
// moves a ball and answers what it touched.

/** Dot product of two vectors. */
export function dot(ax, ay, bx, by) {
  return ax * bx + ay * by;
}

/** Length of a vector. */
export function length(ax, ay) {
  return Math.hypot(ax, ay);
}

/**
 * The closest point on segment (x1,y1)-(x2,y2) to (px,py), and how far
 * along the segment it sits (0 at the first end, 1 at the second).
 */
export function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return { x: x1 + dx * t, y: y1 + dy * t, t };
}

/**
 * Push `ball` out of a wall segment and bounce it. The wall is one-sided:
 * it only pushes when the ball is on the side its normal points away from,
 * which is how one-way gates and the ramp mouths work. Returns true when
 * the ball touched the wall.
 */
export function collideSegment(ball, seg) {
  const closest = closestOnSegment(ball.x, ball.y, seg.x1, seg.y1, seg.x2, seg.y2);
  let nx = ball.x - closest.x;
  let ny = ball.y - closest.y;
  let dist = length(nx, ny);
  if (dist >= ball.r) return false;
  if (dist < 0.0001) {
    // Dead centre on the wall: push along the wall's stored normal.
    nx = seg.nx;
    ny = seg.ny;
    dist = 0.0001;
  } else {
    nx /= dist;
    ny /= dist;
  }
  if (seg.oneSided) {
    // A one-sided wall only counts when the ball approaches from its face.
    if (dot(nx, ny, seg.nx, seg.ny) < 0) return false;
  }
  ball.x = closest.x + nx * ball.r;
  ball.y = closest.y + ny * ball.r;
  const into = dot(ball.vx, ball.vy, nx, ny);
  if (into < 0) {
    const bounce = seg.bounce ?? 0.42;
    ball.vx -= (1 + bounce) * into * nx;
    ball.vy -= (1 + bounce) * into * ny;
  }
  return true;
}

/**
 * Bounce `ball` off a round bumper. Returns true on a hit. A bumper with a
 * kick throws the ball back faster than it came in, which is what makes a
 * pop bumper feel alive; a plain post just bounces.
 */
export function collideCircle(ball, circle) {
  const dx = ball.x - circle.x;
  const dy = ball.y - circle.y;
  const dist = length(dx, dy);
  const minDist = ball.r + circle.r;
  if (dist >= minDist || dist < 0.0001) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x = circle.x + nx * minDist;
  ball.y = circle.y + ny * minDist;
  const into = dot(ball.vx, ball.vy, nx, ny);
  if (into < 0) {
    const kick = circle.kick ?? 0;
    const speed = Math.max(-into, kick);
    const bounce = circle.bounce ?? 0.5;
    ball.vx -= (1 + bounce) * into * nx;
    ball.vy -= (1 + bounce) * into * ny;
    // The kick is a shove along the normal, on top of the bounce.
    if (kick > 0) {
      ball.vx += nx * (speed - Math.max(-into, 0)) * 0.6;
      ball.vy += ny * (speed - Math.max(-into, 0)) * 0.6;
    }
  }
  return true;
}

/**
 * A flipper is a segment that rotates around its pivot. `flipper.angle` is
 * its current angle in radians; `angularSpeed` is how fast it is turning.
 * On contact the ball is pushed out along the flipper's normal and given
 * the contact point's own velocity, so a snapping flipper throws the ball.
 */
export function collideFlipper(ball, flipper) {
  const tipX = flipper.pivotX + Math.cos(flipper.angle) * flipper.length;
  const tipY = flipper.pivotY + Math.sin(flipper.angle) * flipper.length;
  const closest = closestOnSegment(ball.x, ball.y, flipper.pivotX, flipper.pivotY, tipX, tipY);
  let nx = ball.x - closest.x;
  let ny = ball.y - closest.y;
  let dist = length(nx, ny);
  if (dist >= ball.r) return false;
  if (dist < 0.0001) {
    nx = -Math.sin(flipper.angle);
    ny = Math.cos(flipper.angle);
    dist = 0.0001;
  } else {
    nx /= dist;
    ny /= dist;
  }
  ball.x = closest.x + nx * ball.r;
  ball.y = closest.y + ny * ball.r;
  // The contact point's velocity from the flipper's spin: omega cross r.
  const rx = closest.x - flipper.pivotX;
  const ry = closest.y - flipper.pivotY;
  const pointVx = -flipper.angularSpeed * ry;
  const pointVy = flipper.angularSpeed * rx;
  const relVx = ball.vx - pointVx;
  const relVy = ball.vy - pointVy;
  const into = dot(relVx, relVy, nx, ny);
  if (into < 0) {
    const bounce = 0.35;
    ball.vx = pointVx + relVx - (1 + bounce) * into * nx;
    ball.vy = pointVy + relVy - (1 + bounce) * into * ny;
  }
  return true;
}

/** Clamp a ball's speed so a long fall down the lane never tunnels. */
export function clampSpeed(ball, maxSpeed) {
  const speed = length(ball.vx, ball.vy);
  if (speed > maxSpeed) {
    ball.vx = (ball.vx / speed) * maxSpeed;
    ball.vy = (ball.vy / speed) * maxSpeed;
  }
}
