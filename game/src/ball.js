// ball.js — the ball: rolling friction, rising shots with gravity, bouncing
// off the touchlines, and the goal-line test. The ball carries a height `z`
// so a shot can rise over a keeper and dip under the bar.
import { BALL, PITCH } from './config.js';

export function createBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    lastTouch: null, // 'home' | 'away' | null
    speed: 0,
  };
}

export function kickBall(ball, fromX, fromY, toX, toY, speed, lift) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const dist = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = lift;
  ball.spin += speed * 0.02;
}

export function updateBall(ball, dt) {
  const friction = ball.z > 2 ? BALL.airFriction : BALL.friction;
  const drag = Math.exp(-friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
      ball.vx *= 0.6;
      ball.vy *= 0.6;
    }
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
  ball.speed = Math.hypot(ball.vx, ball.vy);
  bounceOffTouchlines(ball);
}

// The ball stays in play off the sidelines (arcade rules) except through a
// goal mouth, where it may cross the line and score.
function bounceOffTouchlines(ball) {
  const top = PITCH.y + BALL.radius;
  const bottom = PITCH.y + PITCH.height - BALL.radius;
  if (ball.y < top) {
    ball.y = top;
    ball.vy = Math.abs(ball.vy) * 0.7;
  } else if (ball.y > bottom) {
    ball.y = bottom;
    ball.vy = -Math.abs(ball.vy) * 0.7;
  }
  const mouthTop = PITCH.y + (PITCH.height - PITCH.goalMouth) / 2;
  const mouthBottom = mouthTop + PITCH.goalMouth;
  const inMouth = ball.y > mouthTop && ball.y < mouthBottom;
  const left = PITCH.x + BALL.radius;
  const right = PITCH.x + PITCH.width - BALL.radius;
  if (!inMouth) {
    if (ball.x < left) {
      ball.x = left;
      ball.vx = Math.abs(ball.vx) * 0.7;
    } else if (ball.x > right) {
      ball.x = right;
      ball.vx = -Math.abs(ball.vx) * 0.7;
    }
  }
  // The back of the net stops the ball: a shot over the bar or a goal that
  // is already scored never flies off the pitch.
  const netLeft = PITCH.x - PITCH.goalDepth - BALL.radius;
  const netRight = PITCH.x + PITCH.width + PITCH.goalDepth + BALL.radius;
  if (ball.x < netLeft) {
    ball.x = netLeft;
    ball.vx = Math.abs(ball.vx) * 0.35;
  } else if (ball.x > netRight) {
    ball.x = netRight;
    ball.vx = -Math.abs(ball.vx) * 0.35;
  }
}

// Returns 'home' when the away side scored into the home goal, 'away' when
// the home side scored, or null. A rising ball over the bar does not count.
export function checkGoal(ball) {
  const mouthTop = PITCH.y + (PITCH.height - PITCH.goalMouth) / 2;
  const mouthBottom = mouthTop + PITCH.goalMouth;
  if (ball.y < mouthTop || ball.y > mouthBottom) return null;
  if (ball.z > BALL.barHeight) return null;
  if (ball.x < PITCH.x - PITCH.goalDepth) return 'away';
  if (ball.x > PITCH.x + PITCH.width + PITCH.goalDepth) return 'home';
  return null;
}

export function placeAtCenter(ball) {
  ball.x = PITCH.x + PITCH.width / 2;
  ball.y = PITCH.y + PITCH.height / 2;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.lastTouch = null;
}
