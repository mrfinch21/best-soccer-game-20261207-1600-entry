// shots.js — deterministic states for the screenshots, driven by the page
// query: ?shot=start, ?shot=play or ?shot=end, with ?seed=N. A shot freezes
// the simulation on a chosen moment so the same URL always renders the
// same frame. Real play never uses these; they only stage the pictures.
import { PITCH } from './config.js';
import { exciteCrowd } from './crowd.js';
import { goalCenterY } from './players.js';

export function parseShot(search) {
  const params = new URLSearchParams(search);
  return {
    shot: params.get('shot'),
    seed: Number(params.get('seed') || 7),
  };
}

// Line the teams up for kickoff under the title screen.
export function applyStartShot(match) {
  match.phase = 'title';
  match.clock = 0;
  match.score = { home: 0, away: 0 };
}

// Mid-match: Ember lead 1–0, the clock at 01:12, the ball at the feet of the
// Ember forward on the edge of the Northlight box, defenders closing in.
export function applyPlayShot(match, crowd) {
  match.phase = 'play';
  match.clock = 72;
  match.score = { home: 1, away: 0 };
  match.stats = { homeShots: 5, awayShots: 3, homePasses: 11, awayPasses: 9 };
  const ball = match.ball;
  ball.x = PITCH.x + PITCH.width - 235;
  ball.y = goalCenterY() - 26;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.lastTouch = 'home';
  const forward = match.squads.home[4];
  forward.x = ball.x - 26;
  forward.y = ball.y + 8;
  forward.faceX = 1;
  forward.faceY = 0;
  forward.hasBall = true;
  forward.stamina = 62;
  match.controlled = forward;
  const mid = match.squads.home[3];
  mid.x = ball.x - 190;
  mid.y = ball.y + 120;
  const def = match.squads.home[1];
  def.x = PITCH.x + PITCH.width / 2 + 40;
  def.y = PITCH.y + 110;
  const keeper = match.squads.away[0];
  keeper.x = PITCH.x + PITCH.width - 34;
  keeper.y = goalCenterY() - 12;
  const awayDef = match.squads.away[1];
  awayDef.x = ball.x + 66;
  awayDef.y = ball.y - 54;
  const awayFwd = match.squads.away[4];
  awayFwd.x = PITCH.x + PITCH.width / 2 - 60;
  awayFwd.y = PITCH.y + PITCH.height - 130;
  exciteCrowd(crowd);
  crowd.excitement = 0.45;
}

// Full time: Ember win 2–1, the whistle blown, the crowd on its feet.
export function applyEndShot(match, crowd) {
  match.phase = 'fulltime';
  match.clock = 120;
  match.score = { home: 2, away: 1 };
  match.stats = { homeShots: 9, awayShots: 7, homePasses: 24, awayPasses: 21 };
  match.message = 'FULL TIME';
  match.messageTimer = 999;
  match.ball.x = PITCH.x + PITCH.width / 2 + 120;
  match.ball.y = goalCenterY() + 60;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  exciteCrowd(crowd);
  crowd.excitement = 0.8;
}
