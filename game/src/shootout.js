// shootout.js — penalty shootout mode for Harbor Cup: five kicks a side,
// alternating, sudden death when level after five each. The human shoots
// for Ember Coast and keeps goal for Northlight's kicks. The keeper dives
// left, centre or right; a dive that reads the aim can still be beaten,
// and the AI shooter sometimes drags a kick wide on its own.
import { DIFFICULTY, PITCH, SHOOTOUT, TEAMS } from './config.js';
import { attackGoalX, goalCenterY, goalX } from './players.js';
import { checkGoal, kickBall, updateBall } from './ball.js';
import { commentShootoutKick, commentShootoutStart, commentShootoutWinner } from './commentary.js';

// A fresh shootout: no kicks taken, Ember to shoot first, walk-up pause.
export function createShootoutState() {
  return {
    kicks: [], // { team: 'home' | 'away', result: 'goal' | 'saved' | 'miss' }
    homeScore: 0,
    awayScore: 0,
    round: 1,
    shooter: 'home', // whose kick it is; the other side keeps goal
    stage: 'setup', // setup | aim | flight | result | done
    stageTimer: SHOOTOUT.setupSeconds,
    aim: 0, // -1 left, 0 centre, 1 right, from the shooter's view
    keeperDive: 0, // -1 left, 0 centre, 1 right, from the keeper's view
    pendingResult: null, // decided at the kick, settled when the ball arrives
    lastResult: null,
    winner: null,
    suddenDeath: false,
  };
}

// Start a shootout from the title screen: fresh score, Ember shooting.
export function startShootout(match) {
  match.mode = 'shootout';
  match.phase = 'shootout';
  match.clock = 0;
  match.score = { home: 0, away: 0 };
  match.shootout = createShootoutState();
  setupShootoutKick(match);
  match.message = 'PENALTY SHOOTOUT';
  match.messageTimer = 1.6;
  commentShootoutStart(match.commentary, 'home');
}

// Line the shooter up behind the spot and the keeper on the line.
function positionShootoutPlayers(match) {
  const so = match.shootout;
  const shooterTeam = so.shooter;
  const keeperTeam = shooterTeam === 'home' ? 'away' : 'home';
  const shooter = match.squads[shooterTeam][4];
  const keeper = match.squads[keeperTeam][0];
  const spotX = shooterTeam === 'home'
    ? PITCH.x + PITCH.width - SHOOTOUT.spotDistance
    : PITCH.x + SHOOTOUT.spotDistance;
  const spotY = goalCenterY();
  shooter.x = spotX - (shooterTeam === 'home' ? 26 : -26);
  shooter.y = spotY;
  shooter.vx = 0;
  shooter.vy = 0;
  shooter.faceX = shooterTeam === 'home' ? 1 : -1;
  shooter.faceY = 0;
  keeper.x = goalX(keeperTeam) + (keeperTeam === 'home' ? 1 : -1) * 26;
  keeper.y = spotY;
  keeper.vx = 0;
  keeper.vy = 0;
  keeper.faceX = keeperTeam === 'home' ? 1 : -1;
  keeper.faceY = 0;
  match.ball.x = spotX;
  match.ball.y = spotY;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.ball.lastTouch = shooterTeam;
  match.controlled = shooter;
}

// Ready the next kick: round and sudden death follow the kicks taken.
function setupShootoutKick(match) {
  const so = match.shootout;
  so.round = Math.floor(so.kicks.length / 2) + 1;
  so.suddenDeath = so.round > SHOOTOUT.kicksPerSide;
  so.stage = 'setup';
  so.stageTimer = SHOOTOUT.setupSeconds;
  so.aim = 0;
  so.keeperDive = 0;
  so.pendingResult = null;
  so.lastResult = null;
  positionShootoutPlayers(match);
}

// Decide a kick before the ball moves, so the flight only plays it out:
// the keeper reads the aim more often on harder difficulties, a dive on
// the right side saves a little over half the time, and the AI shooter
// sometimes misses the target entirely. Pure in, pure out — testable.
export function decideShootoutKick(rng, difficultyKey, isHumanShooter, aim, keeperDive) {
  const diff = DIFFICULTY[difficultyKey] || DIFFICULTY.normal;
  let dive = keeperDive;
  if (isHumanShooter) {
    // The AI keeper reads the shooter: quicker reactions read better.
    const correctRead = Math.max(0.15, Math.min(0.85, 0.75 - diff.aiReaction));
    if (rng.next() < correctRead) {
      dive = aim;
    } else {
      const otherSides = [-1, 0, 1].filter((zone) => zone !== aim);
      dive = otherSides[Math.floor(rng.next() * otherSides.length)];
    }
  }
  if (!isHumanShooter && rng.next() < SHOOTOUT.aiMissChance) {
    return { result: 'miss', dive, aim };
  }
  if (dive === aim) {
    const saveChance = Math.min(0.9, SHOOTOUT.baseSaveChance * diff.keeperReach);
    if (rng.next() < saveChance) return { result: 'saved', dive, aim };
  }
  return { result: 'goal', dive, aim };
}

// The AI shooter picks a side at random; the miss chance is decided later.
function aiShootoutAim(rng) {
  return [-1, 0, 1][Math.floor(rng.next() * 3)];
}

// Who has won, if anyone: an uncatchable lead inside five rounds, or a
// lead once both sides have taken the same number of kicks from round
// five on — including sudden death, where every round is decisive.
export function shootoutWinner(so) {
  const homeTaken = so.kicks.filter((kick) => kick.team === 'home').length;
  const awayTaken = so.kicks.filter((kick) => kick.team === 'away').length;
  const homeLeft = Math.max(0, SHOOTOUT.kicksPerSide - homeTaken);
  const awayLeft = Math.max(0, SHOOTOUT.kicksPerSide - awayTaken);
  if (so.round <= SHOOTOUT.kicksPerSide) {
    if (so.homeScore > so.awayScore + awayLeft) return 'home';
    if (so.awayScore > so.homeScore + homeLeft) return 'away';
  }
  if (homeTaken >= SHOOTOUT.kicksPerSide && homeTaken === awayTaken && so.homeScore !== so.awayScore) {
    return so.homeScore > so.awayScore ? 'home' : 'away';
  }
  return null;
}

// One line for the overlay: what is happening, and what to press next.
export function shootoutPrompt(so) {
  if (so.stage === 'done') {
    const winnerName = so.winner === 'home' ? TEAMS.home.name : TEAMS.away.name;
    return `${winnerName} win the shootout — ENTER for another, R for the title screen`;
  }
  if (so.stage === 'result') {
    if (so.lastResult === 'goal') return 'GOAL! The net ripples.';
    if (so.lastResult === 'saved') return 'SAVED! The keeper read it.';
    return 'WIDE! Off target.';
  }
  if (so.stage === 'aim') {
    if (so.shooter === 'home') return 'You shoot — A left, D right, W/S centre, then Z to shoot';
    return 'Northlight shoot — A/D to dive as keeper, Z to let them shoot';
  }
  if (so.stage === 'flight') return '...';
  const roundLabel = so.suddenDeath ? `sudden death, round ${so.round}` : `round ${so.round} of ${SHOOTOUT.kicksPerSide}`;
  return `${so.shooter === 'home' ? TEAMS.home.name : TEAMS.away.name} to shoot — ${roundLabel}`;
}

// The keeper dives sideways toward the side he picked, fast enough to get
// most of the way there while the ball is in the air.
function moveShootoutKeeper(match, dt) {
  const so = match.shootout;
  const keeperTeam = so.shooter === 'home' ? 'away' : 'home';
  const keeper = match.squads[keeperTeam][0];
  const targetY = goalCenterY() + so.keeperDive * SHOOTOUT.keeperDiveDistance;
  keeper.y += (targetY - keeper.y) * Math.min(1, 14 * dt);
  keeper.faceX = keeperTeam === 'home' ? 1 : -1;
}

// Has the ball reached the goal-line plane for the goal being shot at?
function shootoutBallAtLine(match) {
  const so = match.shootout;
  if (so.shooter === 'home') return match.ball.x > PITCH.x + PITCH.width - 14;
  return match.ball.x < PITCH.x + 14;
}

// Kick the ball at the decided target: a corner for a goal, the keeper's
// gloves for a save, outside the mouth for a miss.
function takeShootoutKick(match, audio) {
  const so = match.shootout;
  const humanShoots = so.shooter === 'home';
  const decided = decideShootoutKick(match.rng, match.difficulty, humanShoots, so.aim, so.keeperDive);
  so.keeperDive = decided.dive;
  so.pendingResult = decided.result;
  const middle = goalCenterY();
  let targetY;
  if (decided.result === 'miss') {
    targetY = middle + (so.aim >= 0 ? 1 : -1) * (PITCH.goalMouth / 2 + 34);
  } else if (decided.result === 'saved') {
    targetY = middle + decided.dive * SHOOTOUT.keeperDiveDistance;
  } else {
    targetY = middle + so.aim * SHOOTOUT.aimOffset;
  }
  const gx = attackGoalX(so.shooter);
  kickBall(match.ball, match.ball.x, match.ball.y, gx, targetY, 720, 60);
  match.ball.lastTouch = so.shooter;
  audio.kick(0.9);
  so.stage = 'flight';
  so.stageTimer = 0;
}

// Record the kick, count a goal on the board, and hold the result up.
function finishShootoutKick(match, result, audio) {
  const so = match.shootout;
  so.kicks.push({ team: so.shooter, result });
  if (result === 'goal') {
    if (so.shooter === 'home') so.homeScore++;
    else so.awayScore++;
    match.score[so.shooter]++;
    audio.cheer();
  } else if (result === 'saved') {
    audio.bounce();
  }
  so.lastResult = result;
  commentShootoutKick(match.commentary, so.round, so.shooter, match.squads[so.shooter][4].name, result, so.suddenDeath);
  so.pendingResult = null;
  so.stage = 'result';
  so.stageTimer = SHOOTOUT.resultSeconds;
}

// After the result pause: crown a winner, or set up the next kick.
function advanceShootout(match, audio) {
  const so = match.shootout;
  const winner = shootoutWinner(so);
  if (winner) {
    so.winner = winner;
    so.stage = 'done';
    so.stageTimer = 0;
    match.message = winner === 'home' ? 'EMBER WIN THE SHOOTOUT' : 'NORTHLIGHT WIN THE SHOOTOUT';
    match.messageTimer = 999;
    commentShootoutWinner(match.commentary, winner);
    audio.cheer();
    audio.whistle(3);
    return;
  }
  so.shooter = so.shooter === 'home' ? 'away' : 'home';
  setupShootoutKick(match);
}

// The aim window: the human picks a side to shoot at, or a side to dive
// to when Northlight shoot; the AI shooter kicks when the window closes.
function stepShootoutAim(match, input, audio, dt) {
  const so = match.shootout;
  const pressed = input.pressed || null;
  const humanShoots = so.shooter === 'home';
  if (pressed) {
    if (pressed.has('a')) {
      if (humanShoots) so.aim = -1;
      else so.keeperDive = -1;
    }
    if (pressed.has('d')) {
      if (humanShoots) so.aim = 1;
      else so.keeperDive = 1;
    }
    if (pressed.has('w') || pressed.has('s')) {
      if (humanShoots) so.aim = 0;
      else so.keeperDive = 0;
    }
  }
  if (humanShoots) {
    if (input.shootPressed() || input.passPressed()) takeShootoutKick(match, audio);
    return;
  }
  so.stageTimer -= dt;
  if (so.stageTimer <= 0 || input.shootPressed() || input.passPressed()) {
    so.aim = aiShootoutAim(match.rng);
    takeShootoutKick(match, audio);
  }
}

// The ball is in the air: a goal counts on the line, a save is parried
// back when the ball reaches the keeper, a miss dies at the line.
function stepShootoutFlight(match, audio, dt) {
  const so = match.shootout;
  so.stageTimer += dt;
  moveShootoutKeeper(match, dt);
  updateBall(match.ball, dt);
  const scorer = checkGoal(match.ball);
  if (scorer) {
    finishShootoutKick(match, 'goal', audio);
    return;
  }
  if (shootoutBallAtLine(match)) {
    if (so.pendingResult === 'saved') {
      match.ball.vx = -Math.abs(match.ball.vx) * 0.45;
      match.ball.vy = (match.rng.next() - 0.5) * 320;
      match.ball.vz = 150;
      audio.bounce();
      finishShootoutKick(match, 'saved', audio);
      return;
    }
    if (so.pendingResult === 'miss') {
      finishShootoutKick(match, 'miss', audio);
      return;
    }
  }
  if (so.stageTimer > SHOOTOUT.flightTimeoutSeconds) {
    finishShootoutKick(match, so.pendingResult || 'miss', audio);
  }
}

// One frame of the shootout: setup, aim, flight, result, then done.
export function stepShootout(match, input, audio, dt) {
  const so = match.shootout;
  if (!so) return;
  if (so.stage === 'done') {
    if (input.confirmPressed()) {
      audio.click();
      startShootout(match);
    } else if (input.restartPressed()) {
      audio.click();
      match.phase = 'title';
      match.mode = 'match';
      match.shootout = null;
      match.score = { home: 0, away: 0 };
      match.message = '';
    }
    return;
  }
  if (so.stage === 'setup') {
    so.stageTimer -= dt;
    if (so.stageTimer <= 0) {
      so.stage = 'aim';
      so.stageTimer = SHOOTOUT.aimSeconds;
    }
    return;
  }
  if (so.stage === 'aim') {
    stepShootoutAim(match, input, audio, dt);
    return;
  }
  if (so.stage === 'flight') {
    stepShootoutFlight(match, audio, dt);
    return;
  }
  if (so.stage === 'result') {
    so.stageTimer -= dt;
    if (so.stageTimer <= 0) advanceShootout(match, audio);
  }
}
