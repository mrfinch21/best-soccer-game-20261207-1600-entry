// match.js — the match state machine: title, kickoff, play, goal, full time.
// It owns the score, the clock, who kicks off, the human's player, and every
// kick, tackle and save. One updateMatch call is one frame of football.
import { BALL, MATCH, PITCH, PLAYER, TEAMS } from './config.js';
import { createBall, checkGoal, kickBall, placeAtCenter, updateBall } from './ball.js';
import { allPlayers, attackGoalX, buildSquads, clampToPitch, goalCenterY, playerTopSpeed, tickTimers, updateStamina } from './players.js';
import { drivePlayer, nearestToBall } from './ai.js';
import { startShootout, stepShootout } from './shootout.js';
import { commentFullTime, commentGoal, commentKickoff, commentPass, commentSave, commentShot, commentTackle, createCommentary } from './commentary.js';
import { makeRandom } from './random.js';

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

export function createMatch(seed) {
  const squads = buildSquads();
  return {
    rng: makeRandom(seed),
    squads,
    ball: createBall(),
    phase: 'title', // title | kickoff | play | goal | fulltime
    phaseTimer: 0,
    clock: 0,
    score: { home: 0, away: 0 },
    lastScorer: null,
    goalScorerName: '',
    controlled: squads.home[4],
    kickoffTeam: 'home',
    message: '',
    messageTimer: 0,
    stats: { homeShots: 0, awayShots: 0, homePasses: 0, awayPasses: 0 },
    mode: 'match', // 'match' | 'shootout'
    difficulty: 'normal', // 'easy' | 'normal' | 'hard'
    shootout: null, // shootout state while phase === 'shootout'
    extended: { homePossession: 0, awayPossession: 0, homeOnTarget: 0, awayOnTarget: 0, homePassesMade: 0, awayPassesMade: 0 },
    pendingPass: null, // { target, team, deadline } while a pass is in the air
    commentary: createCommentary(),
    goalFlash: null,
  };
}

// Line both teams up for a kickoff: the forward stands on the ball, the
// rest of the side behind it, and the forward owns the ball.
export function resetPositions(match, kickoffTeam) {
  const squads = buildSquads();
  match.squads = squads;
  match.kickoffTeam = kickoffTeam;
  placeAtCenter(match.ball);
  match.ball.lastTouch = kickoffTeam;
  const forward = squads[kickoffTeam][4];
  forward.x = match.ball.x - (kickoffTeam === 'home' ? 22 : -22);
  forward.y = match.ball.y;
  forward.homeX = forward.x;
  forward.homeY = forward.y;
  match.controlled = forward;
  match.controlled.hasBall = true;
  match.goalFlash = null;
}

export function startMatch(match) {
  match.phase = 'kickoff';
  match.phaseTimer = MATCH.kickoffPauseSeconds;
  match.clock = 0;
  match.score = { home: 0, away: 0 };
  match.lastScorer = null;
  match.goalFlash = null; // a fresh match has no goal to flash
  match.stats = { homeShots: 0, awayShots: 0, homePasses: 0, awayPasses: 0 };
  match.extended = { homePossession: 0, awayPossession: 0, homeOnTarget: 0, awayOnTarget: 0, homePassesMade: 0, awayPassesMade: 0 };
  match.pendingPass = null;
  match.mode = 'match';
  match.shootout = null;
  resetPositions(match, 'home');
  match.commentary = createCommentary();
  commentKickoff(match.commentary, match.clock, 'home');
  match.message = 'KICK OFF';
  match.messageTimer = 1.4;
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.min(MATCH.lengthSeconds, Math.floor(seconds)));
  const minutes = String(Math.floor(s / 60)).padStart(2, '0');
  const rest = String(s % 60).padStart(2, '0');
  return `${minutes}:${rest}`;
}

// ---------------------------------------------------------------------------
// Kicks: passing, shooting, tackling
// ---------------------------------------------------------------------------

// Score a teammate as a pass target: how well they sit in the direction the
// passer is aiming, how close they are, and how far up the pitch they are.
function passScore(fromPlayer, mate, aimX, aimY) {
  const dx = mate.x - fromPlayer.x;
  const dy = mate.y - fromPlayer.y;
  const dist = Math.hypot(dx, dy) || 1;
  const aimLen = Math.hypot(aimX - fromPlayer.x, aimY - fromPlayer.y) || 1;
  const alignment = ((dx / dist) * (aimX - fromPlayer.x) + (dy / dist) * (aimY - fromPlayer.y)) / aimLen;
  const upfield = mate.x * (fromPlayer.team === 'home' ? 1 : -1);
  return alignment * 2 - dist / 500 + upfield / 1200;
}

// The best pass target: the teammate most in the direction the human is
// aiming (mouse, or the way the controlled player faces).
export function pickPassTarget(match, fromPlayer, aimX, aimY) {
  const mates = match.squads[fromPlayer.team].filter((p) => p !== fromPlayer);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const score = passScore(fromPlayer, mate, aimX, aimY);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function recordKick(match, player, statKey) {
  match.ball.lastTouch = player.team;
  player.kickTimer = PLAYER.kickCooldown;
  player.hasBall = false;
  match.stats[statKey]++;
}

// ---------------------------------------------------------------------------
// Extended full-time stats: possession time, shots on target, completed
// passes. These only count; they never change how a match plays.
// ---------------------------------------------------------------------------

function recordShotOnTarget(match, team) {
  if (team === 'home') match.extended.homeOnTarget++;
  else match.extended.awayOnTarget++;
}

function trackExtendedStats(match, dt) {
  if (match.phase !== 'play') return;
  if (match.ball.lastTouch === 'home') match.extended.homePossession += dt;
  else if (match.ball.lastTouch === 'away') match.extended.awayPossession += dt;
}

// A pass counts as completed when its intended target takes the ball within
// three seconds of the kick; anything else is a pass that went astray.
function resolvePendingPass(match) {
  const pending = match.pendingPass;
  if (!pending) return;
  if (pending.target.hasBall) {
    if (pending.team === 'home') match.extended.homePassesMade++;
    else match.extended.awayPassesMade++;
    commentPass(match.commentary, match.clock, pending.team, pending.target.name);
    match.pendingPass = null;
    return;
  }
  if (match.clock > pending.deadline) match.pendingPass = null;
}

function tryPass(match, audio) {
  const me = match.controlled;
  if (me.kickTimer > 0) return;
  const aimX = me.x + me.faceX * 100;
  const aimY = me.y + me.faceY * 100;
  const target = pickPassTarget(match, me, aimX, aimY);
  if (!target) return;
  const dist = Math.hypot(target.x - me.x, target.y - me.y);
  const speed = Math.min(BALL.maxPassSpeed, 320 + dist * 0.9);
  kickBall(match.ball, me.x, me.y, target.x, target.y, speed, 0);
  recordKick(match, me, me.team === 'home' ? 'homePasses' : 'awayPasses');
  match.pendingPass = { target, team: me.team, deadline: match.clock + 3 };
  match.controlled = target;
  target.hasBall = false;
  audio.pass();
}

function tryShoot(match, audio) {
  const me = match.controlled;
  if (me.kickTimer > 0) return;
  const gx = attackGoalX(me.team);
  const dist = Math.hypot(gx - me.x, goalCenterY() - me.y);
  const power = Math.min(1, 0.55 + dist / 900);
  const speed = BALL.minShotSpeed + (BALL.maxShotSpeed - BALL.minShotSpeed) * power;
  // Aim for the far corner: a shot rises, so it can beat the keeper.
  const corner = goalCenterY() + (me.y < goalCenterY() ? 1 : -1) * (52 + match.rng.next() * 18);
  kickBall(match.ball, me.x, me.y, gx, corner, speed, 120 + power * 90);
  recordKick(match, me, me.team === 'home' ? 'homeShots' : 'awayShots');
  recordShotOnTarget(match, me.team);
  commentShot(match.commentary, match.clock, me.team, me.name, true);
  audio.kick(power);
}

// A defender's tackle: win the ball if close and the ball is on the ground.
function tryTackle(player, ball, match) {
  if (player.tackleTimer > 0 || player.kickTimer > 0) return false;
  const d = Math.hypot(player.x - ball.x, player.y - ball.y);
  if (d > PLAYER.radius + BALL.radius + 8 || ball.z > 20) return false;
  if (ball.lastTouch === player.team) return false;
  player.tackleTimer = PLAYER.tackleCooldown;
  const gx = attackGoalX(player.team);
  kickBall(ball, player.x, player.y, gx, ball.y + (match.rng.next() - 0.5) * 200, 380, 0);
  ball.lastTouch = player.team;
  commentTackle(match.commentary, match.clock, player.name);
  return true;
}

// ---------------------------------------------------------------------------
// Possession and the dribble
// ---------------------------------------------------------------------------

// Who has the ball: the closest player to a slow, low ball owns it.
function updatePossession(match) {
  const ball = match.ball;
  const players = allPlayers(match.squads);
  let owner = null;
  let best = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < best) {
      best = d;
      owner = p;
    }
  }
  const closeEnough = best < PLAYER.radius + BALL.radius + 6;
  // Live velocity, not the stale speed field: a ball that was JUST kicked
  // still reads slow for one frame, and handing it straight back to a
  // nearby player would eat the kick. A rising ball is never possessed.
  const liveSpeed = Math.hypot(ball.vx, ball.vy);
  const slowEnough = liveSpeed < 420 && ball.z < 26 && Math.abs(ball.vz) < 80;
  for (const p of players) p.hasBall = false;
  if (owner && closeEnough && slowEnough) {
    owner.hasBall = true;
    ball.lastTouch = owner.team;
    if (owner.team === 'home' && match.phase === 'play') {
      // The human plays the player with the ball, or the closest to it.
      match.controlled = owner;
    }
  } else if (ball.lastTouch === 'home' && match.phase === 'play') {
    // Loose ball: control the nearest Ember player to it.
    const { player } = nearestToBall(match.squads.home, ball);
    if (player) match.controlled = player;
  }
  resolvePendingPass(match);
}

function dribbleBall(match, dt) {
  const ball = match.ball;
  const owner = allPlayers(match.squads).find((p) => p.hasBall);
  if (!owner) return;
  // The ball rides a step ahead of its owner's run.
  const ahead = 22;
  const tx = owner.x + owner.faceX * ahead;
  const ty = owner.y + owner.faceY * ahead;
  ball.x += (tx - ball.x) * Math.min(1, 14 * dt);
  ball.y += (ty - ball.y) * Math.min(1, 14 * dt);
  ball.vx = owner.vx * 0.7;
  ball.vy = owner.vy * 0.7;
}

// Keepers save: a low, fast ball reaching the keeper is parried back
// into the field instead of flying straight in.
function parryKeeperSaves(match, audio) {
  for (const keeper of [match.squads.home[0], match.squads.away[0]]) {
    const d = Math.hypot(keeper.x - match.ball.x, keeper.y - match.ball.y);
    if (d >= 44 || match.ball.z >= BALL.barHeight || match.ball.speed <= 300) continue;
    if (match.ball.lastTouch === keeper.team) continue;
    const out = keeper.team === 'home' ? 1 : -1;
    // Parry it clear: back into the field and out toward a wing.
    match.ball.vx = Math.abs(match.ball.vx) * 0.8 * out + (match.rng.next() - 0.5) * 120;
    match.ball.vy = (match.rng.next() - 0.5) * 560;
    match.ball.vz = 130;
    match.ball.lastTouch = keeper.team;
    commentSave(match.commentary, match.clock, keeper.team, keeper.name);
    audio.bounce();
  }
}

// ---------------------------------------------------------------------------
// Phase changes
// ---------------------------------------------------------------------------

function endMatch(match, audio) {
  match.phase = 'fulltime';
  match.message = 'FULL TIME';
  match.messageTimer = 999;
  commentFullTime(match.commentary, match.clock, match.score);
  audio.whistle(3);
}

function celebrateGoal(match, scorerTeam, audio) {
  match.score[scorerTeam]++;
  match.lastScorer = scorerTeam;
  const scorer = match.squads[scorerTeam][4];
  match.goalScorerName = `${TEAMS[scorerTeam].name} — ${scorer.name} scores!`;
  match.phase = 'goal';
  match.phaseTimer = MATCH.goalPauseSeconds;
  match.message = 'GOAL!';
  match.messageTimer = MATCH.goalPauseSeconds;
  commentGoal(match.commentary, match.clock, scorerTeam, scorer.name);
  match.goalFlash = { name: scorer.name, clock: match.clock, team: scorerTeam };
  audio.cheer();
  audio.whistle(1);
}

// After a goal, the side that conceded kicks off again.
function resumeAfterGoal(match) {
  resetPositions(match, match.lastScorer === 'home' ? 'away' : 'home');
  match.phase = 'kickoff';
  match.phaseTimer = MATCH.kickoffPauseSeconds;
  match.message = 'KICK OFF';
  match.messageTimer = 1.2;
}

// ---------------------------------------------------------------------------
// One frame, per phase
// ---------------------------------------------------------------------------

// The clock runs through kickoff and goal celebrations too, like a real
// match: a two-minute game ends about two minutes after it starts.
function stepPause(match, audio, dt, onDone) {
  match.phaseTimer -= dt;
  if (match.phaseTimer > 0) return;
  if (match.clock >= MATCH.lengthSeconds) {
    endMatch(match, audio);
  } else {
    onDone();
  }
}

function stepTitle(match, input, audio) {
  if (input.confirmPressed()) {
    audio.unlock();
    audio.click();
    startMatch(match);
  }
  // P starts a penalty shootout; 1/2/3 pick the difficulty for it.
  if (input.pressed && input.pressed.has('p')) {
    audio.unlock();
    audio.click();
    startShootout(match);
  }
  if (input.pressed && input.pressed.has('1')) {
    match.difficulty = 'easy';
    audio.click();
  }
  if (input.pressed && input.pressed.has('2')) {
    match.difficulty = 'normal';
    audio.click();
  }
  if (input.pressed && input.pressed.has('3')) {
    match.difficulty = 'hard';
    audio.click();
  }
}

function stepFullTime(match, input, audio) {
  if (input.restartPressed() || input.confirmPressed()) {
    audio.click();
    startMatch(match);
  }
}

// Drive the human's player: run, sprint, aim with the mouse, pass, shoot.
function stepControlled(match, input, audio, dt) {
  const me = match.controlled;
  const move = input.moveVector();
  const moving = move.x !== 0 || move.y !== 0;
  const canSprint = updateStamina(me, input.sprinting(), moving, dt);
  const speed = playerTopSpeed(me);
  if (moving) {
    me.vx += (move.x * speed - me.vx) * Math.min(1, 12 * dt);
    me.vy += (move.y * speed - me.vy) * Math.min(1, 12 * dt);
    me.faceX = move.x;
    me.faceY = move.y;
  } else {
    me.vx *= Math.max(0, 1 - 10 * dt);
    me.vy *= Math.max(0, 1 - 10 * dt);
  }
  me.x += me.vx * dt;
  me.y += me.vy * dt;
  me.speed = Math.hypot(me.vx, me.vy);
  clampToPitch(me);
  void canSprint;

  // Mouse aim: the pass goes toward the pointer when it is on the pitch.
  if (input.pointer.inside) {
    const dx = input.pointer.x - me.x;
    const dy = input.pointer.y - me.y;
    const pointerDist = Math.hypot(dx, dy);
    if (pointerDist > 40) {
      me.faceX = dx / pointerDist;
      me.faceY = dy / pointerDist;
    }
  }

  if (me.hasBall) {
    if (input.passPressed()) tryPass(match, audio);
    else if (input.shootPressed()) tryShoot(match, audio);
  }
}

// An away outfielder with the ball near the Ember goal shoots; further out
// he sometimes lays the ball off to a teammate instead of dribbling.
function aiAttack(match, p, audio, dt) {
  const gx = attackGoalX('away');
  const goalDist = Math.hypot(gx - p.x, goalCenterY() - p.y);
  if (goalDist < 210 && p.kickTimer <= 0) {
    // Aim for a corner, but not every shot is on target.
    const miss = match.rng.next() < 0.2;
    const side = match.rng.next() > 0.5 ? 1 : -1;
    const aimY = miss
      ? goalCenterY() + side * (PITCH.goalMouth / 2 + 34)
      : goalCenterY() + side * (55 + match.rng.next() * 15);
    kickBall(match.ball, p.x, p.y, gx, aimY, 680 + match.rng.next() * 140, 130);
    recordKick(match, p, 'awayShots');
    if (!miss) recordShotOnTarget(match, 'away');
    commentShot(match.commentary, match.clock, 'away', p.name, !miss);
    audio.kick(0.7);
  } else if (p.kickTimer <= 0 && match.rng.next() < dt * 0.5) {
    const mate = pickPassTarget(match, p, gx, goalCenterY());
    if (mate) {
      kickBall(match.ball, p.x, p.y, mate.x, mate.y, 420, 0);
      recordKick(match, p, 'awayPasses');
      match.pendingPass = { target: mate, team: 'away', deadline: match.clock + 3 };
      audio.pass();
    }
  }
}

// Everyone the human does not control thinks for themselves.
function stepAi(match, audio, dt) {
  const me = match.controlled;
  for (const p of allPlayers(match.squads)) {
    if (p === me) continue;
    tickTimers(p, dt);
    drivePlayer(p, match.squads, match.ball, me, dt);
    // AI tackles and shoots when the moment is right.
    if (p.team === 'away' && p.role !== 'keeper') {
      if (tryTackle(p, match.ball, match)) audio.kick(0.4);
      if (p.hasBall) aiAttack(match, p, audio, dt);
    }
    if (p.team === 'home' && p.role !== 'keeper') {
      if (tryTackle(p, match.ball, match)) audio.kick(0.4);
    }
  }
  tickTimers(me, dt);
}

function stepPlay(match, input, audio, dt) {
  if (match.clock >= MATCH.lengthSeconds) {
    endMatch(match, audio);
    return;
  }
  stepControlled(match, input, audio, dt);
  stepAi(match, audio, dt);
  updatePossession(match);
  trackExtendedStats(match, dt);
  dribbleBall(match, dt);
  // Ball physics, then the goal test.
  updateBall(match.ball, dt);
  parryKeeperSaves(match, audio);
  const scorer = checkGoal(match.ball);
  if (scorer) celebrateGoal(match, scorer, audio);
}

export function updateMatch(match, input, audio, dt) {
  match.messageTimer = Math.max(0, match.messageTimer - dt);
  if (match.phase === 'title') {
    stepTitle(match, input, audio);
    return;
  }
  if (match.phase === 'fulltime') {
    stepFullTime(match, input, audio);
    return;
  }
  if (match.phase === 'shootout') {
    stepShootout(match, input, audio, dt);
    return;
  }
  match.clock += dt;
  if (match.phase === 'kickoff') {
    stepPause(match, audio, dt, () => {
      match.phase = 'play';
    });
    return;
  }
  if (match.phase === 'goal') {
    stepPause(match, audio, dt, () => resumeAfterGoal(match));
    return;
  }
  stepPlay(match, input, audio, dt);
}
