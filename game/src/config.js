// config.js — every number that tunes Harbor Cup lives here: the pitch, the
// teams, the clock, and how fast, tired and strong the players are.
export const VIEW = { width: 1280, height: 800 };

export const PITCH = {
  x: 150,
  y: 150,
  width: 980,
  height: 500,
  goalMouth: 150,
  goalDepth: 30,
  lineWidth: 3,
};

export const MATCH = {
  // One half, two minutes of football. The clock runs up; at the end the
  // whistle blows and the match is over.
  lengthSeconds: 120,
  goalPauseSeconds: 2.6,
  kickoffPauseSeconds: 1.2,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Ember Coast',
    short: 'EMBER',
    shirt: '#e8542f',
    trim: '#ffd166',
    shorts: '#26221f',
    attackX: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Northlight',
    short: 'NORTH',
    shirt: '#2f7fe8',
    trim: '#eaf3ff',
    shorts: '#12233d',
    attackX: -1, // attacks the left-hand goal
  },
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 235,
  sprintSpeed: 330,
  accel: 1500,
  // Stamina: sprinting drains it, walking and standing refill it. A tired
  // player cannot sprint and moves a little slower.
  staminaMax: 100,
  sprintDrain: 24,
  walkRegen: 9,
  idleRegen: 16,
  minStaminaToSprint: 12,
  dribblePush: 285,
  tackleCooldown: 0.9,
  kickCooldown: 0.28,
};

export const BALL = {
  radius: 9,
  friction: 0.92, // per second, ground roll
  airFriction: 0.35,
  gravity: 520, // pulls a rising shot back down
  maxPassSpeed: 620,
  maxShotSpeed: 880,
  minShotSpeed: 560,
  // A ball higher than this sails over a keeper's reach and over the bar.
  barHeight: 46,
};

export const AI = {
  chaseRadius: 420,
  supportAhead: 130,
  keeperRush: 90,
  keeperLine: 26,
  reactionSeconds: 0.22,
};

export const CROWD = {
  rowsTop: 3,
  rowsBottom: 3,
  dotsPerRow: 92,
  excitementDecay: 0.35,
};
