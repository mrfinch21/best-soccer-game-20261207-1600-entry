// players.js — the two squads: who they are, where they stand, how they run
// and how tired they get. Five a side: a keeper, two defenders, a
// midfielder and a forward, each with a home spot in the formation.
import { PITCH, PLAYER, TEAMS } from './config.js';

const ROLES = ['keeper', 'defender', 'defender', 'midfielder', 'forward'];
const NAMES = {
  home: ['Ash', 'Bram', 'Cole', 'Dune', 'Ember'],
  away: ['Frost', 'Gale', 'Holly', 'Ivor', 'Juni'],
};

// Formation spots, as fractions of the pitch from the team's own goal line
// (0) to the opponent's goal line (1), and across the pitch (0..1).
const SPOTS = {
  keeper: { along: 0.045, across: 0.5 },
  defender: { along: 0.28, across: 0.28 },
  midfielder: { along: 0.48, across: 0.5 },
  forward: { along: 0.72, across: 0.5 },
};

// The two defenders split across the pitch; every other role uses its spot.
function spotFor(role, index) {
  const spot = SPOTS[role];
  const across = role === 'defender' ? (index === 1 ? 0.28 : 0.72) : spot.across;
  return { along: spot.along, across };
}

function makePlayer(key, team, role, index) {
  const spot = spotFor(role, index);
  const along = team.attackX === 1 ? spot.along : 1 - spot.along;
  const x = PITCH.x + along * PITCH.width;
  const y = PITCH.y + spot.across * PITCH.height;
  return {
    id: `${key}-${index}`,
    team: key,
    role,
    number: index + 1,
    name: NAMES[key][index],
    x,
    y,
    homeX: x,
    homeY: y,
    vx: 0,
    vy: 0,
    faceX: team.attackX,
    faceY: 0,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    kickTimer: 0,
    tackleTimer: 0,
    hasBall: false,
    speed: 0,
  };
}

export function buildSquads() {
  const squads = {};
  for (const key of ['home', 'away']) {
    squads[key] = ROLES.map((role, i) => makePlayer(key, TEAMS[key], role, i));
  }
  return squads;
}

export function allPlayers(squads) {
  return [...squads.home, ...squads.away];
}

export function goalX(teamKey) {
  // The x of the goal the team defends.
  return teamKey === 'home' ? PITCH.x : PITCH.x + PITCH.width;
}

export function attackGoalX(teamKey) {
  return teamKey === 'home' ? PITCH.x + PITCH.width : PITCH.x;
}

export function goalCenterY() {
  return PITCH.y + PITCH.height / 2;
}

// Move one player toward a target at up to `speed`, with smooth accel.
export function steerPlayer(player, targetX, targetY, speed, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    player.vx *= Math.max(0, 1 - 8 * dt);
    player.vy *= Math.max(0, 1 - 8 * dt);
  } else {
    const wantX = (dx / dist) * speed;
    const wantY = (dy / dist) * speed;
    player.vx += (wantX - player.vx) * Math.min(1, PLAYER.accel * dt / speed);
    player.vy += (wantY - player.vy) * Math.min(1, PLAYER.accel * dt / speed);
    player.faceX = dx / dist;
    player.faceY = dy / dist;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.speed = Math.hypot(player.vx, player.vy);
  clampToPitch(player);
}

export function clampToPitch(player) {
  // Players stay inside the touchlines: nobody may walk into a goal mouth
  // and dribble the ball over the line — goals come from shots, not walks.
  const margin = PLAYER.radius + 2;
  player.x = Math.max(PITCH.x + margin, Math.min(PITCH.x + PITCH.width - margin, player.x));
  player.y = Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.height - margin, player.y));
}

// Spend or recover stamina for one frame; returns whether sprint is allowed.
export function updateStamina(player, sprinting, moving, dt) {
  const wantSprint = sprinting && player.stamina > PLAYER.minStaminaToSprint;
  player.sprinting = wantSprint;
  if (wantSprint && moving) {
    player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
  } else if (moving) {
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.walkRegen * dt);
  } else {
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.idleRegen * dt);
  }
  return wantSprint;
}

export function playerTopSpeed(player) {
  const tired = 0.72 + 0.28 * (player.stamina / PLAYER.staminaMax);
  if (player.sprinting) return PLAYER.sprintSpeed * tired;
  return PLAYER.walkSpeed * (0.85 + 0.15 * (player.stamina / PLAYER.staminaMax));
}

export function tickTimers(player, dt) {
  player.kickTimer = Math.max(0, player.kickTimer - dt);
  player.tackleTimer = Math.max(0, player.tackleTimer - dt);
}
