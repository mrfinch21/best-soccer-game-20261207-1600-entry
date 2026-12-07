// crowd.js — the stands: rows of supporters around the pitch, seeded so the
// same seed always draws the same faces, who leap and wave when a goal goes
// in. Excitement rises on a goal and fades back to a murmur.
import { CROWD, PITCH, VIEW } from './config.js';
import { makeRandom } from './random.js';

const SHIRT_COLORS = ['#e8542f', '#2f7fe8', '#ffd166', '#f4f1e8', '#7bc96f', '#e87ab0', '#8b5cf6'];

export function createCrowd(seed) {
  const rng = makeRandom(seed * 7919 + 13);
  const dots = [];
  const rows = [
    { y: 74, count: CROWD.dotsPerRow },
    { y: 98, count: CROWD.dotsPerRow },
    { y: 122, count: CROWD.dotsPerRow },
    { y: VIEW.height - 122, count: CROWD.dotsPerRow },
    { y: VIEW.height - 98, count: CROWD.dotsPerRow },
    { y: VIEW.height - 74, count: CROWD.dotsPerRow },
  ];
  for (const row of rows) {
    for (let i = 0; i < row.count; i++) {
      dots.push({
        x: 60 + (i / (row.count - 1)) * (VIEW.width - 120) + rng.range(-4, 4),
        y: row.y + rng.range(-3, 3),
        color: rng.pick(SHIRT_COLORS),
        phase: rng.range(0, Math.PI * 2),
        jump: rng.range(0.7, 1.3),
      });
    }
  }
  return { dots, excitement: 0, time: 0 };
}

export function exciteCrowd(crowd) {
  crowd.excitement = 1;
}

// A shootout kick lifts the stands in proportion to the drama: a goal
// brings everyone to their feet, a save draws a huge gasp, and a miss
// only a groan from the side that missed.
export function burstCrowdForShootout(crowd, result) {
  if (!crowd) return;
  if (result === 'goal') crowd.excitement = 1;
  else if (result === 'saved') crowd.excitement = Math.max(crowd.excitement, 0.75);
  else if (result === 'miss') crowd.excitement = Math.max(crowd.excitement, 0.4);
}

export function updateCrowd(crowd, dt) {
  crowd.time += dt;
  crowd.excitement = Math.max(0, crowd.excitement - CROWD.excitementDecay * dt);
}

export function drawCrowd(ctx, crowd) {
  const { dots, excitement, time } = crowd;
  // Stands: dark bands above and below the pitch.
  ctx.fillStyle = '#1d2733';
  ctx.fillRect(0, 48, VIEW.width, 92);
  ctx.fillRect(0, VIEW.height - 140, VIEW.width, 92);
  ctx.fillStyle = '#27374a';
  ctx.fillRect(0, 48, VIEW.width, 6);
  ctx.fillRect(0, VIEW.height - 54, VIEW.width, 6);
  for (const dot of dots) {
    const bounce = excitement > 0.05
      ? Math.abs(Math.sin(time * 9 + dot.phase)) * 14 * excitement * dot.jump
      : Math.sin(time * 1.6 + dot.phase) * 1.2;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - bounce, 3.4, 0, Math.PI * 2);
    ctx.fill();
    // A raised arm or two when the crowd is on its feet.
    if (excitement > 0.4 && Math.sin(dot.phase * 3) > 0.2) {
      ctx.strokeStyle = dot.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(dot.x, dot.y - bounce - 3);
      ctx.lineTo(dot.x + 3, dot.y - bounce - 9);
      ctx.stroke();
    }
  }
  void PITCH;
}

// Confetti pieces that burst from the goal mouth on a goal.
export function createConfetti(rng, x, y, count) {
  const pieces = [];
  const colors = ['#ffd166', '#e8542f', '#2f7fe8', '#7bc96f', '#f4f1e8'];
  for (let i = 0; i < count; i++) {
    pieces.push({
      x,
      y,
      vx: rng.range(-260, 260),
      vy: rng.range(-320, -60),
      color: rng.pick(colors),
      size: rng.range(3, 7),
      life: rng.range(0.9, 1.6),
      rot: rng.range(0, Math.PI * 2),
      spin: rng.range(-6, 6),
    });
  }
  return pieces;
}

export function updateConfetti(pieces, dt) {
  for (const p of pieces) {
    p.vy += 420 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.spin * dt;
    p.life -= dt;
  }
  return pieces.filter((p) => p.life > 0 && p.y < VIEW.height + 20);
}

export function drawConfetti(ctx, pieces) {
  for (const p of pieces) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
