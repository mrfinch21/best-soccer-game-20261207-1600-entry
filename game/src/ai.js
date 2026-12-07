// ai.js — the brains for every player the human does not control: chasing
// the ball, holding a formation that slides with play, supporting a teammate
// who has the ball, and a keeper who guards the line and rushes loose balls.
import { AI, PITCH } from './config.js';
import { attackGoalX, goalCenterY, goalX, playerTopSpeed, steerPlayer } from './players.js';

// Where a player stands when play is settled: home spot shifted toward the
// ball, so the whole shape slides up and down the pitch together.
export function formationTarget(player, ball) {
  const ballAcross = (ball.y - PITCH.y) / PITCH.height;
  const homeAcross = (player.homeY - PITCH.y) / PITCH.height;
  const across = homeAcross + (ballAcross - homeAcross) * 0.35;
  return {
    x: player.homeX + (ball.x - (PITCH.x + PITCH.width / 2)) * 0.22,
    y: PITCH.y + across * PITCH.height,
  };
}

// Where the keeper stands: on the line, shading toward the ball — or
// rushing out when a slow, loose ball sits right on the doorstep.
export function keeperTarget(keeper, ball) {
  const gx = goalX(keeper.team);
  const inward = keeper.team === 'home' ? 1 : -1;
  const ballDist = Math.hypot(ball.x - gx, ball.y - keeper.y);
  // Only rush a slow, loose ball right on the doorstep; otherwise hold the
  // line — a keeper who chases every attack leaves an empty net behind.
  if (ballDist < AI.keeperRush && ball.speed < 250 && ball.lastTouch !== keeper.team) {
    return { x: ball.x, y: ball.y };
  }
  const mouthTop = PITCH.y + (PITCH.height - PITCH.goalMouth) / 2;
  const mouthBottom = mouthTop + PITCH.goalMouth;
  const danger = Math.abs(ball.x - gx) < 380;
  // With the ball close and coming in, mirror its height across the mouth
  // so the corners are covered; far from danger, shade toward it a little.
  const y = danger
    ? Math.max(mouthTop + 18, Math.min(mouthBottom - 18, ball.y))
    : goalCenterY() + Math.max(-1, Math.min(1, (ball.y - goalCenterY()) / (PITCH.height / 2))) * 44;
  return { x: gx + inward * AI.keeperLine, y };
}

// Pick the outfield player nearest the ball on a team.
export function nearestToBall(players, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.role === 'keeper') continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return { player: best, dist: bestDist };
}

// The keeper's frame: hurry when the ball is near, amble otherwise.
function keeperTurn(player, ball, dt) {
  const topSpeed = playerTopSpeed(player);
  const t = keeperTarget(player, ball);
  const ballNear = Math.hypot(ball.x - player.x, ball.y - player.y) < 300;
  steerPlayer(player, t.x, t.y, topSpeed * (ballNear ? 1.2 : 0.7), dt);
}

// Our team has the ball: the carrier dribbles upfield, the nearest player
// chases a loose ball, everyone else runs into space ahead of it.
function attackTurn(player, squads, ball, isChaser, topSpeed, dt) {
  const gx = attackGoalX(player.team);
  if (isChaser && ball.lastTouch === player.team && player.hasBall) {
    steerPlayer(player, gx, goalCenterY() + (player.y - goalCenterY()) * 0.4, topSpeed * 0.92, dt);
  } else if (isChaser) {
    steerPlayer(player, ball.x, ball.y, topSpeed, dt);
  } else {
    const ahead = ball.x + (gx - ball.x > 0 ? AI.supportAhead : -AI.supportAhead);
    const t = formationTarget(player, ball);
    steerPlayer(player, (ahead + t.x) / 2, t.y, topSpeed * 0.85, dt);
  }
}

// The other team has the ball: the closest player presses, the rest fall
// back goal-side of the ball.
function defendTurn(player, squads, ball, isChaser, chaseDist, topSpeed, dt) {
  if (isChaser && chaseDist < AI.chaseRadius) {
    steerPlayer(player, ball.x, ball.y, topSpeed, dt);
  } else {
    const t = formationTarget(player, ball);
    const gx = goalX(player.team);
    const guardX = t.x + (gx - t.x) * 0.18;
    steerPlayer(player, guardX, t.y, topSpeed * 0.8, dt);
  }
}

// Drive one AI player for a frame. `controlled` is the human's player, which
// this never moves. `hasBallTeam` is the team that last touched the ball.
export function drivePlayer(player, squads, ball, controlled, dt) {
  const own = squads[player.team];
  const myTeamHasBall = ball.lastTouch === player.team;
  const topSpeed = playerTopSpeed(player);

  if (player.role === 'keeper') {
    keeperTurn(player, ball, dt);
    return;
  }

  const { player: chaser, dist: chaseDist } = nearestToBall(own, ball);
  const isChaser = chaser === player;

  if (myTeamHasBall) {
    attackTurn(player, squads, ball, isChaser, topSpeed, dt);
  } else {
    defendTurn(player, squads, ball, isChaser, chaseDist, topSpeed, dt);
  }
}
