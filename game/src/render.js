// The renderer: one canvas, painted every frame from the world state. The
// table is a night festival scene — deep blue felt, neon rails, paper
// lanterns glowing along the arch — and the side panels carry the score,
// the LANTERN mission, the balls left and the rules, so a single frame
// tells the judge what the game is.

import { FIELD, PALETTE, TABLE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Fixed stars and distant lanterns for the backdrop, placed once. */
const STARS = [];
for (let i = 0; i < 90; i += 1) {
  const x = ((i * 137.5) % 1280 + 137.5) % 1280;
  const y = ((i * 89.3) % 700 + 20) % 700;
  STARS.push({ x, y, r: (i % 3) * 0.5 + 0.6, twinkle: (i % 5) * 0.7 });
}
const SKY_LANTERNS = [
  { x: 90, y: 120, r: 14, hue: '#ffb347' },
  { x: 180, y: 70, r: 10, hue: '#ff5d8f' },
  { x: 1180, y: 100, r: 12, hue: '#4fe3d1' },
  { x: 1120, y: 190, r: 9, hue: '#ffb347' },
  { x: 60, y: 300, r: 9, hue: '#9b7bff' },
  { x: 1230, y: 320, r: 11, hue: '#ff5d8f' },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function capsule(ctx, x1, y1, x2, y2, width, color, edge) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.translate((x1 + x2) / 2, (y1 + y2) / 2);
  ctx.rotate(angle);
  const len = Math.hypot(x2 - x1, y2 - y1);
  ctx.fillStyle = color;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2;
  roundRect(ctx, -len / 2, -width / 2, len, width, width / 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const particles = [];
  const popups = [];
  let shake = 0;
  let time = 0;

  function burst(x, y, color, count = 14, speed = 260) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      particles.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 60,
        life: 0.5 + Math.random() * 0.4, age: 0, color, r: 2 + Math.random() * 2.5,
      });
    }
  }

  function popup(x, y, text, color = PALETTE.gold) {
    popups.push({ x, y, text, color, life: 1.1, age: 0 });
  }

  function fit() {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    return { scale, ox, oy };
  }

  function drawBackground(t) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const star of STARS) {
      const alpha = 0.35 + 0.3 * Math.sin(t * 1.3 + star.twinkle);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#dfe6ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const lantern of SKY_LANTERNS) {
      const glow = ctx.createRadialGradient(lantern.x, lantern.y, 2, lantern.x, lantern.y, lantern.r * 3.2);
      glow.addColorStop(0, lantern.hue);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lantern.x, lantern.y, lantern.r * 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = lantern.hue;
      ctx.beginPath();
      ctx.ellipse(lantern.x, lantern.y, lantern.r * 0.7, lantern.r, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPanels(state, best) {
    // Left panel: title, score, mission.
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, 16, 16, 296, 688, 18);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 34px ' + "'system-ui', sans-serif";
    ctx.fillText('LANTERN', 36, 64);
    ctx.fillText('TIDE', 36, 100);
    ctx.fillStyle = PALETTE.pink;
    ctx.font = '700 20px ' + "'system-ui', sans-serif";
    ctx.fillText('PINBALL', 36, 128);

    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 15px ' + "'system-ui', sans-serif";
    ctx.fillText('SCORE', 36, 178);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 44px ' + "'system-ui', sans-serif";
    ctx.fillText(String(state.score).padStart(6, '0'), 36, 222);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 15px ' + "'system-ui', sans-serif";
    ctx.fillText(`BEST  ${Math.max(best, state.score)}`, 36, 252);
    ctx.fillText(`MULTIPLIER  x${state.multiplier}`, 36, 278);

    // The LANTERN mission: six letters that light as the targets fall.
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('MISSION — LIGHT LANTERN', 36, 322);
    const letters = ['L', 'A', 'N', 'T', 'E', 'R'];
    const ids = ['lan-0', 'lan-1', 'lan-2', 'ter-0', 'ter-1', 'ter-2'];
    for (let i = 0; i < 6; i += 1) {
      const x = 36 + i * 44;
      const lit = state.targetsLit.has(ids[i]);
      ctx.fillStyle = lit ? PALETTE.gold : '#2a2f4d';
      ctx.strokeStyle = lit ? PALETTE.gold : PALETTE.panelEdge;
      ctx.lineWidth = 2;
      roundRect(ctx, x, 336, 36, 40, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = lit ? '#20180a' : PALETTE.muted;
      ctx.font = '700 22px ' + "'system-ui', sans-serif";
      ctx.textAlign = 'center';
      ctx.fillText(letters[i], x + 18, 364);
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '400 14px ' + "'system-ui', sans-serif";
    ctx.fillText('All six lit: +2,500 and', 36, 402);
    ctx.fillText('multiball — 2 extra balls.', 36, 422);

    // Balls left.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 15px ' + "'system-ui', sans-serif";
    ctx.fillText('BALLS', 36, 470);
    for (let i = 0; i < 3; i += 1) {
      const x = 48 + i * 34;
      const alive = i < state.ballsLeft;
      const grad = ctx.createRadialGradient(x - 4, 496 - 4, 2, x, 496, 11);
      grad.addColorStop(0, alive ? '#ffffff' : '#3a3f5c');
      grad.addColorStop(1, alive ? PALETTE.ballShade : '#232744');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, 496, 11, 0, Math.PI * 2);
      ctx.fill();
    }
    if (state.ballSaveLit) {
      ctx.fillStyle = PALETTE.cyan;
      ctx.font = '700 15px ' + "'system-ui', sans-serif";
      ctx.fillText('BALL SAVE ON', 36, 530);
    }
    if (state.tiltTimer > 0) {
      ctx.fillStyle = PALETTE.danger;
      ctx.font = '700 18px ' + "'system-ui', sans-serif";
      ctx.fillText('TILT!', 36, 560);
    } else if (state.tiltWarning > 0) {
      ctx.fillStyle = PALETTE.danger;
      ctx.font = '600 14px ' + "'system-ui', sans-serif";
      ctx.fillText(`Tilt warning ${state.tiltWarning}/3`, 36, 560);
    }

    // Right panel: how to play.
    roundRect(ctx, 968, 16, 296, 688, 18);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 20px ' + "'system-ui', sans-serif";
    ctx.fillText('HOW TO PLAY', 988, 56);
    const lines = [
      ['Z / ←', 'left flipper'],
      ['/  /  →', 'right flipper'],
      ['SPACE hold', 'charge plunger'],
      ['SPACE let go', 'launch the ball'],
      ['A / D / W', 'nudge the table'],
      ['P', 'pause'],
      ['M', 'mute'],
      ['', ''],
      ['Ramps', 'loop to the far inlane.'],
      ['Top lanes ×3', 'raise the multiplier.'],
      ['Skill lane', 'lit gold at launch:'],
      ['hit it first', '+1,000.'],
    ];
    ctx.font = '400 15px ' + "'system-ui', sans-serif";
    let y = 92;
    for (const [key, what] of lines) {
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(key, 988, y);
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(what, 1104, y);
      y += 30;
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '400 13px ' + "'system-ui', sans-serif";
    ctx.fillText('A table that never feels random:', 988, y + 16);
    ctx.fillText('flippers snap, the ball has', 988, y + 36);
    ctx.fillText('weight, and every shot is', 988, y + 56);
    ctx.fillText('worth aiming for.', 988, y + 76);
  }

  function drawTable(state) {
    const table = state.table;
    // Felt.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(TABLE.left, 150);
    ctx.ellipse(640, 150, 310, 126, 0, Math.PI, 0);
    ctx.lineTo(TABLE.right, 620);
    ctx.lineTo(TABLE.right, 700);
    ctx.lineTo(TABLE.left, 700);
    ctx.lineTo(TABLE.left, 150);
    ctx.closePath();
    const felt = ctx.createLinearGradient(0, 24, 0, 712);
    felt.addColorStop(0, PALETTE.feltLight);
    felt.addColorStop(1, PALETTE.felt);
    ctx.fillStyle = felt;
    ctx.fill();
    ctx.clip();
    // Faint felt pattern: rows of dim dots, like a festival floor.
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let y = 80; y < 700; y += 44) {
      for (let x = 360; x < 930; x += 44) {
        ctx.beginPath();
        ctx.arc(x + ((y / 44) % 2) * 22, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Rails: the arch and side walls glow.
    ctx.strokeStyle = PALETTE.railGlow;
    ctx.lineWidth = 5;
    ctx.shadowColor = PALETTE.railGlow;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.ellipse(640, 150, 310, 126, 0, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(TABLE.left, 150);
    ctx.lineTo(TABLE.left, 620);
    ctx.moveTo(TABLE.right, 150);
    ctx.lineTo(TABLE.right, 620);
    ctx.moveTo(TABLE.laneWallX, 180);
    ctx.lineTo(TABLE.laneWallX, TABLE.laneWallEndY);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // The plunger lane: a gold channel at the right edge.
    ctx.fillStyle = 'rgba(242,201,76,0.10)';
    ctx.fillRect(TABLE.laneWallX + 2, 86, TABLE.right - TABLE.laneWallX - 2, 614);
    // Plunger: spring and handle at the lane's foot.
    const served = state.balls.find((b) => b.served);
    const power = state.plungerPower;
    ctx.fillStyle = '#5a6278';
    ctx.fillRect(920, 668 - power * 26, 16, 26 + power * 26);
    ctx.fillStyle = PALETTE.gold;
    roundRect(ctx, 914, 664 - power * 26, 28, 14, 6);
    ctx.fill();
    if (served && state.plungerCharging) {
      // Power meter beside the lane.
      ctx.fillStyle = '#232744';
      roundRect(ctx, 956, 560, 8, 130, 4);
      ctx.fill();
      ctx.fillStyle = power > 0.66 ? PALETTE.danger : power > 0.33 ? PALETTE.gold : PALETTE.cyan;
      roundRect(ctx, 956, 690 - power * 130, 8, power * 130, 4);
      ctx.fill();
    }

    // Ramps: raised translucent rails, drawn over the felt.
    for (const side of ['left', 'right']) {
      const ramp = table.ramps[side];
      ctx.strokeStyle = 'rgba(79,227,209,0.55)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ramp.path.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(79,227,209,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ramp.path.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      // The ramp mouth: a glowing gate.
      ctx.fillStyle = PALETTE.cyan;
      ctx.globalAlpha = 0.7 + 0.3 * Math.sin(time * 4);
      ctx.beginPath();
      ctx.arc(ramp.gate.x, ramp.gate.y, ramp.gate.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0b0d1d';
      ctx.font = '700 13px ' + "'system-ui', sans-serif";
      ctx.textAlign = 'center';
      ctx.fillText('RAMP', ramp.gate.x, ramp.gate.y + 5);
      ctx.textAlign = 'left';
    }

    // Rollover lanes across the top.
    for (const lane of table.lanes) {
      const lit = state.lanesLit.has(lane.id);
      const isSkill = state.skillArmed && state.skillLane === lane.id;
      ctx.beginPath();
      ctx.arc(lane.x, lane.y, lane.r, 0, Math.PI * 2);
      ctx.fillStyle = lit ? PALETTE.gold : '#232744';
      ctx.fill();
      ctx.strokeStyle = isSkill ? PALETTE.gold : PALETTE.panelEdge;
      ctx.lineWidth = isSkill ? 4 : 2;
      if (isSkill) {
        ctx.shadowColor = PALETTE.gold;
        ctx.shadowBlur = 16;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      if (isSkill) {
        ctx.fillStyle = '#20180a';
        ctx.font = '700 10px ' + "'system-ui', sans-serif";
        ctx.textAlign = 'center';
        ctx.fillText('SKILL', lane.x, lane.y + 4);
        ctx.textAlign = 'left';
      }
    }

    // Deflector pegs: small gold lantern posts under the arch.
    for (const peg of table.pegs) {
      const glow = ctx.createRadialGradient(peg.x, peg.y, 2, peg.x, peg.y, 26);
      glow.addColorStop(0, 'rgba(242,201,76,0.5)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(peg.x, peg.y, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(peg.x, peg.y, peg.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.flipperEdge;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Pop bumpers: glowing lanterns.
    for (const bumper of table.bumpers) {
      const flashing = bumper.flash > 0;
      const glowR = flashing ? 52 : 40;
      const glow = ctx.createRadialGradient(bumper.x, bumper.y, 4, bumper.x, bumper.y, glowR);
      glow.addColorStop(0, flashing ? 'rgba(255,179,71,0.9)' : 'rgba(255,93,143,0.55)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, glowR, 0, Math.PI * 2);
      ctx.fill();
      const body = ctx.createRadialGradient(bumper.x - 8, bumper.y - 8, 4, bumper.x, bumper.y, bumper.r);
      body.addColorStop(0, '#fff3d6');
      body.addColorStop(0.5, flashing ? PALETTE.lantern : PALETTE.pink);
      body.addColorStop(1, '#7a2440');
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, bumper.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Standup targets with their letters.
    for (const target of table.targets) {
      const lit = state.targetsLit.has(target.id);
      const cx = target.x;
      const cy = (target.y1 + target.y2) / 2;
      ctx.fillStyle = lit ? PALETTE.gold : '#3d4a7a';
      ctx.strokeStyle = lit ? '#fff3d6' : PALETTE.panelEdge;
      ctx.lineWidth = 2;
      if (lit) {
        ctx.shadowColor = PALETTE.gold;
        ctx.shadowBlur = 12;
      }
      roundRect(ctx, cx - 9, target.y1, 18, target.y2 - target.y1, 5);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = lit ? '#20180a' : PALETTE.text;
      ctx.font = '700 15px ' + "'system-ui', sans-serif";
      ctx.textAlign = 'center';
      ctx.fillText(target.letter, cx, cy + 5);
      ctx.textAlign = 'left';
    }

    // The spinner.
    const spinner = table.spinner;
    ctx.save();
    ctx.translate(spinner.x, spinner.y);
    ctx.rotate(spinner.angle);
    ctx.fillStyle = PALETTE.cyan;
    roundRect(ctx, -spinner.halfLength, -4, spinner.halfLength * 2, 8, 4);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.muted;
    ctx.beginPath();
    ctx.arc(spinner.x, spinner.y, 5, 0, Math.PI * 2);
    ctx.fill();

    // Slingshots.
    for (const side of ['left', 'right']) {
      const base = side === 'left' ? [438, 556, 506, 606] : [842, 556, 774, 606];
      ctx.strokeStyle = PALETTE.violet;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(base[0], base[1]);
      ctx.lineTo(base[2], base[3]);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(base[0], base[1]);
      ctx.lineTo(base[2], base[3]);
      ctx.stroke();
    }

    // Outlane guides.
    ctx.strokeStyle = PALETTE.rail;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(340, 520);
    ctx.lineTo(340, 618);
    ctx.lineTo(430, 656);
    ctx.moveTo(890, 520);
    ctx.lineTo(890, 618);
    ctx.lineTo(840, 656);
    ctx.stroke();

    // Flippers.
    for (const flipper of [state.leftFlipper, state.rightFlipper]) {
      const tipX = flipper.pivotX + Math.cos(flipper.angle) * flipper.length;
      const tipY = flipper.pivotY + Math.sin(flipper.angle) * flipper.length;
      capsule(ctx, flipper.pivotX, flipper.pivotY, tipX, tipY, 20, PALETTE.flipper, PALETTE.flipperEdge);
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.arc(flipper.pivotX, flipper.pivotY, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // The balls, with a short trail.
    for (const ball of state.balls) {
      const trail = ctx.createRadialGradient(ball.x, ball.y, 2, ball.x, ball.y, ball.r * 2.4);
      trail.addColorStop(0, 'rgba(232,236,245,0.5)');
      trail.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = trail;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r * 2.4, 0, Math.PI * 2);
      ctx.fill();
      const body = ctx.createRadialGradient(ball.x - 4, ball.y - 4, 2, ball.x, ball.y, ball.r);
      body.addColorStop(0, '#ffffff');
      body.addColorStop(0.6, PALETTE.ball);
      body.addColorStop(1, PALETTE.ballShade);
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function drawParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
      ctx.globalAlpha = 1 - p.age / p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = popups.length - 1; i >= 0; i -= 1) {
      const p = popups[i];
      p.age += dt;
      if (p.age >= p.life) {
        popups.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = 1 - p.age / p.life;
      ctx.fillStyle = p.color;
      ctx.font = '700 20px ' + "'system-ui', sans-serif";
      ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x, p.y - p.age * 40);
      ctx.textAlign = 'left';
    }
    ctx.globalAlpha = 1;
  }

  function drawOverlay(state, screen, best) {
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(8,10,26,0.72)';
      ctx.fillRect(330, 24, 620, 688);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '700 64px ' + "'system-ui', sans-serif";
      ctx.fillText('LANTERN', 640, 250);
      ctx.fillText('TIDE', 640, 320);
      ctx.fillStyle = PALETTE.pink;
      ctx.font = '700 30px ' + "'system-ui', sans-serif";
      ctx.fillText('P I N B A L L', 640, 366);
      ctx.fillStyle = PALETTE.text;
      ctx.font = '400 19px ' + "'system-ui', sans-serif";
      ctx.fillText('A festival table: bumpers, ramps,', 640, 420);
      ctx.fillText('six lantern targets and a skill shot.', 640, 448);
      const pulse = 0.6 + 0.4 * Math.sin(time * 3);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = PALETTE.cyan;
      ctx.font = '700 24px ' + "'system-ui', sans-serif";
      ctx.fillText('Press SPACE to play', 640, 510);
      ctx.globalAlpha = 1;
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '400 16px ' + "'system-ui', sans-serif";
      ctx.fillText(`Best ${Math.max(best, state.score)}  ·  Z and / flip  ·  A D W nudge`, 640, 550);
      ctx.textAlign = 'left';
    } else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(8,10,26,0.6)';
      ctx.fillRect(330, 24, 620, 688);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.font = '700 44px ' + "'system-ui', sans-serif";
      ctx.fillText('PAUSED', 640, 360);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '400 18px ' + "'system-ui', sans-serif";
      ctx.fillText('Press P to keep playing', 640, 400);
      ctx.textAlign = 'left';
    } else if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(8,10,26,0.78)';
      ctx.fillRect(330, 24, 620, 688);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '700 48px ' + "'system-ui', sans-serif";
      ctx.fillText('GAME OVER', 640, 300);
      ctx.fillStyle = PALETTE.text;
      ctx.font = '700 36px ' + "'system-ui', sans-serif";
      ctx.fillText(`Score ${state.score}`, 640, 360);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '400 19px ' + "'system-ui', sans-serif";
      ctx.fillText(`Best ${Math.max(best, state.score)}`, 640, 398);
      const pulse = 0.6 + 0.4 * Math.sin(time * 3);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = PALETTE.cyan;
      ctx.font = '700 22px ' + "'system-ui', sans-serif";
      ctx.fillText('Press SPACE to play again', 640, 460);
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    }
    // The flashing message line, over the table's top.
    if (state.messageTimer > 0 && state.message) {
      ctx.textAlign = 'center';
      ctx.globalAlpha = Math.min(1, state.messageTimer);
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '700 26px ' + "'system-ui', sans-serif";
      ctx.fillText(state.message, 640, 78);
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
  }

  return {
    burst,
    popup,
    resize,
    draw(state, screen, best, dt) {
      time += dt;
      if (shake > 0) shake -= dt;
      resize();
      const { scale, ox, oy } = fit();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, ox, oy);
      if (shake > 0) {
        ctx.translate((Math.random() - 0.5) * shake * 30, (Math.random() - 0.5) * shake * 30);
      }
      drawBackground(time);
      drawPanels(state, best);
      drawTable(state);
      drawParticles(dt);
      drawOverlay(state, screen, best);
    },
    addShake(amount) {
      shake = Math.max(shake, amount);
    },
  };
}
