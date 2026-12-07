// render.js — everything the eye sees: the striped pitch and its markings,
// the goals and nets, the players and their numbers, the ball with its
// shadow and trail, the scoreboard and clock, and the banners that announce
// a goal or the end of the match.
import { BALL, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { SHOOTOUT } from './config.js';
import { formatClock } from './match.js';
import { shootoutPrompt } from './shootout.js';
import { drawConfetti, drawCrowd } from './crowd.js';
import { burstCrowdForShootout } from './crowd.js';
import { commentaryMinute, drawCommentary } from './commentary.js';

const FONT_NUMBER = 'bold 13px system-ui, sans-serif';
const FONT_SMALL = '12px system-ui, sans-serif';
const FONT_TAG = 'bold 12px system-ui, sans-serif';

// A rectangle with rounded corners, left as the current path.
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------------------------------------------------------------------------
// The pitch
// ---------------------------------------------------------------------------

function paintStripes(ctx) {
  const { x, y, width, height } = PITCH;
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3d9e4d' : '#359245';
    ctx.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
  }
}

function paintLines(ctx) {
  const { x, y, width, height } = PITCH;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = PITCH.lineWidth;
  // Touchline and halfway line.
  ctx.strokeRect(x, y, width, height);
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);
  ctx.lineTo(x + width / 2, y + height);
  ctx.stroke();
  // Centre circle and spot.
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
}

function paintBoxesAndArcs(ctx) {
  const { x, y, width, height } = PITCH;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + width;
    const dir = side === 0 ? 1 : -1;
    // Penalty box, six-yard box and penalty spot.
    ctx.strokeRect(Math.min(gx, gx + dir * 130), y + height / 2 - 150, 130, 300);
    ctx.strokeRect(Math.min(gx, gx + dir * 52), y + height / 2 - 90, 52, 180);
    ctx.beginPath();
    ctx.arc(gx + dir * 92, y + height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(gx + dir * 92, y + height / 2, 52, side === 0 ? -Math.PI / 3 : Math.PI * 0.66, side === 0 ? Math.PI / 3 : Math.PI * 1.33);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [y, y + height]) {
      ctx.beginPath();
      ctx.arc(gx, cy, 14, side === 0 ? (cy === y ? 0 : -Math.PI / 2) : (cy === y ? Math.PI / 2 : Math.PI), side === 0 ? (cy === y ? Math.PI / 2 : 0) : (cy === y ? Math.PI : Math.PI * 1.5));
      ctx.stroke();
    }
  }
}

function drawPitch(ctx) {
  paintStripes(ctx);
  paintLines(ctx);
  paintBoxesAndArcs(ctx);
}

// ---------------------------------------------------------------------------
// The goals
// ---------------------------------------------------------------------------

function paintNet(ctx, left, top) {
  const { goalDepth, goalMouth } = PITCH;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(left, top, goalDepth, goalMouth);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(left + (goalDepth / 6) * i, top);
    ctx.lineTo(left + (goalDepth / 6) * i, top + goalMouth);
    ctx.stroke();
  }
  for (let i = 1; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(left, top + (goalMouth / 6) * i);
    ctx.lineTo(left + goalDepth, top + (goalMouth / 6) * i);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const { x, y, width, height, goalMouth, goalDepth } = PITCH;
  const top = y + (height - goalMouth) / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + width;
    const outer = side === 0 ? gx - goalDepth : gx;
    paintNet(ctx, Math.min(outer, gx), top);
    // Posts and crossbar.
    ctx.strokeStyle = '#f4f1e8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx, top + goalMouth);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------------------
// The players
// ---------------------------------------------------------------------------

function paintPlayerShadow(ctx, player) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(player.x + 2, player.y + PLAYER.radius * 0.7, PLAYER.radius * 0.95, PLAYER.radius * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
}

function paintControlRing(ctx, player) {
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius + 7, 0, Math.PI * 2);
  ctx.stroke();
}

function paintKit(ctx, player, team) {
  // Shirt, shorts and head.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius - 1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(player.x, player.y + PLAYER.radius * 0.55, PLAYER.radius * 0.5, 0, Math.PI);
  ctx.fill();
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + player.faceX * (PLAYER.radius + 4), player.y + player.faceY * (PLAYER.radius + 4));
  ctx.stroke();
}

function paintNumberAndTag(ctx, player, isControlled) {
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT_NUMBER;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y - 1);
  // Name tag for the controlled player.
  if (isControlled) {
    ctx.font = FONT_TAG;
    ctx.fillStyle = '#ffd166';
    ctx.fillText(player.name, player.x, player.y - PLAYER.radius - 12);
  }
}

function paintStaminaArc(ctx, player) {
  // Tired players slow down and show it: a pale ring when stamina is low.
  if (player.stamina >= 30) return;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius + 3, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * player.stamina) / 100);
  ctx.stroke();
}

function drawPlayer(ctx, player, isControlled) {
  const team = TEAMS[player.team];
  paintPlayerShadow(ctx, player);
  if (isControlled) paintControlRing(ctx, player);
  paintKit(ctx, player, team);
  paintNumberAndTag(ctx, player, isControlled);
  paintStaminaArc(ctx, player);
}

// ---------------------------------------------------------------------------
// The ball
// ---------------------------------------------------------------------------

function paintBallTrail(ctx, trail) {
  // Motion trail so the ball reads at speed.
  for (let i = 0; i < trail.length; i++) {
    const t = trail[i];
    ctx.globalAlpha = 0.10 + 0.20 * (i / trail.length);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(t.x, t.y, BALL.radius * (0.5 + 0.4 * (i / trail.length)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function paintBallBody(ctx, ball) {
  // Shadow on the ground, shrinking as the ball rises.
  const shadowScale = Math.max(0.45, 1 - ball.z / 160);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + BALL.radius * 0.8, BALL.radius * shadowScale, BALL.radius * 0.45 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, lifted by its height.
  const by = ball.y - ball.z;
  const scale = 1 + ball.z / 260;
  ctx.fillStyle = '#f8f8f2';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#22201c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL.radius * scale, 0, Math.PI * 2);
  ctx.stroke();
  // Patches that spin with the ball.
  ctx.fillStyle = '#22201c';
  for (let i = 0; i < 3; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * BALL.radius * 0.45 * scale, by + Math.sin(a) * BALL.radius * 0.45 * scale, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBall(ctx, ball, trail) {
  paintBallTrail(ctx, trail);
  paintBallBody(ctx, ball);
}

// ---------------------------------------------------------------------------
// The HUD: scoreboard, stamina, hints
// ---------------------------------------------------------------------------

function paintTeamChip(ctx, x, y, w, h, team, label, alignRight) {
  ctx.fillStyle = team.shirt;
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = alignRight ? 'right' : 'left';
  ctx.fillText(label, alignRight ? x + w - 8 : x + 8, y + h / 2 + 1);
}

function drawScoreboard(ctx, match) {
  const w = 460;
  const h = 46;
  const x = (VIEW.width - w) / 2;
  const y = 4;
  ctx.fillStyle = 'rgba(10,16,24,0.88)';
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 9);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  paintTeamChip(ctx, x + 8, y + 8, 108, h - 16, TEAMS.home, 'EMBER', false);
  paintTeamChip(ctx, x + w - 116, y + 8, 108, h - 16, TEAMS.away, 'NORTH', true);
  // Score and clock.
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${match.score.home} — ${match.score.away}`, VIEW.width / 2, y + h / 2 - 8);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = match.phase === 'fulltime' ? '#ffd166' : '#cfe3ff';
  ctx.fillText(match.phase === 'fulltime' ? 'FULL TIME' : formatClock(match.clock), VIEW.width / 2, y + h - 11);
}

function drawStaminaBar(ctx, match) {
  const me = match.controlled;
  const w = 210;
  const h = 10;
  const x = 16;
  const y = VIEW.height - 30;
  ctx.fillStyle = 'rgba(10,16,24,0.75)';
  roundRect(ctx, x - 8, y - 18, w + 16, 34, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`STAMINA — ${me.name}`, x, y - 9);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = me.stamina > 30 ? '#7bc96f' : '#e8542f';
  roundRect(ctx, x, y, (w * me.stamina) / 100, h, 5);
  ctx.fill();
}

function drawHints(ctx) {
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = FONT_SMALL;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD / Arrows — move    Shift — sprint    X / Click — pass    Z / Space — shoot    R — restart', VIEW.width - 16, VIEW.height - 22);
}

// ---------------------------------------------------------------------------
// Overlays: banners, title, full time
// ---------------------------------------------------------------------------

function drawBanner(ctx, text, sub, color) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = 800;
  const h = 108;
  const x = (VIEW.width - w) / 2;
  const y = VIEW.height / 2 - h / 2 - 40;
  ctx.fillStyle = 'rgba(10,16,24,0.9)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(text, VIEW.width / 2, y + h / 2 - 14);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(sub, VIEW.width / 2, y + h - 26);
  }
  ctx.restore();
}

function drawTitle(ctx, match) {
  ctx.fillStyle = 'rgba(8,14,20,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('HARBOR CUP', VIEW.width / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Ember Coast  vs  Northlight', VIEW.width / 2, 312);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Five-a-side football on the harbor pitch. Two minutes, one winner.', VIEW.width / 2, 350);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 420);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('You play Ember Coast (orange). Pass with X or a click, shoot with Z or Space, sprint with Shift.', VIEW.width / 2, 452);
  void match;
}

function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(8,14,20,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const winner = match.score.home > match.score.away ? 'home' : match.score.away > match.score.home ? 'away' : null;
  const headline = winner ? `${TEAMS[winner].name.toUpperCase()} WIN!` : 'A DRAW ON THE HARBOR';
  const sub = `${TEAMS.home.name} ${match.score.home} — ${match.score.away} ${TEAMS.away.name}   •   Shots ${match.stats.homeShots}–${match.stats.awayShots}   •   Passes ${match.stats.homePasses}–${match.stats.awayPasses}   •   Press R to play again`;
  drawBanner(ctx, headline, sub, winner ? TEAMS[winner].shirt : '#f4f1e8');
}

// A gold flash under the goal banner: who scored, in which minute, and
// what the score looks like now. Only the goal phase ever shows it.
function drawGoalFlash(ctx, match) {
  const flash = match.goalFlash;
  if (!flash) return;
  const w = 620;
  const h = 36;
  const x = (VIEW.width - w) / 2;
  const y = VIEW.height / 2 + 118;
  ctx.fillStyle = 'rgba(10,16,24,0.88)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 8);
  ctx.stroke();
  const teamName = TEAMS[flash.team].name;
  const lead = match.score.home === match.score.away
    ? `level the scores at ${match.score.home}–${match.score.away}`
    : `${teamName} lead ${match.score.home}–${match.score.away}`;
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${flash.name} — ${commentaryMinute(flash.clock)} minute — ${lead}`, VIEW.width / 2, y + h / 2 + 1);
}

// ---------------------------------------------------------------------------
// New panels: penalty shootout, extended full-time stats, title difficulty
// ---------------------------------------------------------------------------

// One dot per kick taken, green for a goal and red for a save or a miss;
// empty dots are the kicks still to come.
function drawShootoutKickDots(ctx, so, px, py) {
  const slots = Math.max(SHOOTOUT.kicksPerSide, so.round);
  const homeKicks = so.kicks.filter((kick) => kick.team === 'home');
  const awayKicks = so.kicks.filter((kick) => kick.team === 'away');
  const rows = [
    { kicks: homeKicks, y: py + 78, label: TEAMS.home.short },
    { kicks: awayKicks, y: py + 102, label: TEAMS.away.short },
  ];
  ctx.font = 'bold 12px system-ui, sans-serif';
  for (const row of rows) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(row.label, px + 18, row.y);
    const totalW = slots * 24;
    const startX = VIEW.width / 2 - totalW / 2 + 12;
    for (let i = 0; i < slots; i++) {
      const kick = row.kicks[i];
      const cx = startX + i * 24;
      ctx.beginPath();
      ctx.arc(cx, row.y, 7, 0, Math.PI * 2);
      if (!kick) {
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fill();
      } else if (kick.result === 'goal') {
        ctx.fillStyle = '#7bc96f';
        ctx.fill();
      } else {
        ctx.fillStyle = '#e8542f';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }
  ctx.textAlign = 'center';
}

// The shootout panel: round, kick dots, live score, and what to press.
function drawShootoutOverlay(ctx, match) {
  const so = match.shootout;
  if (!so) return;
  const panelW = 620;
  const panelH = 150;
  const px = (VIEW.width - panelW) / 2;
  const py = 58;
  ctx.fillStyle = 'rgba(10,16,24,0.88)';
  roundRect(ctx, px, py, panelW, panelH, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  roundRect(ctx, px, py, panelW, panelH, 12);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px system-ui, sans-serif';
  const roundLabel = so.suddenDeath ? `SUDDEN DEATH — ROUND ${so.round}` : `ROUND ${so.round} OF ${SHOOTOUT.kicksPerSide}`;
  ctx.fillText(`PENALTY SHOOTOUT — ${roundLabel}`, VIEW.width / 2, py + 24);
  ctx.fillStyle = '#cfe3ff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`${TEAMS.home.short} ${so.homeScore} — ${so.awayScore} ${TEAMS.away.short}`, VIEW.width / 2, py + 52);
  drawShootoutKickDots(ctx, so, px, py);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(shootoutPrompt(so), VIEW.width / 2, py + panelH - 20);
  // A gold arrow on the goal mouth marks where the human is aiming.
  if (so.stage === 'aim' && so.shooter === 'home') {
    const gy = PITCH.y + PITCH.height / 2 + so.aim * SHOOTOUT.aimOffset;
    const gx = PITCH.x + PITCH.width + 8;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(gx, gy - 9);
    ctx.lineTo(gx + 12, gy);
    ctx.lineTo(gx, gy + 9);
    ctx.closePath();
    ctx.fill();
  }
}

// Possession, pass accuracy and shots on target under the full-time banner.
function drawExtendedStats(ctx, match) {
  const ext = match.extended;
  const totalPoss = ext.homePossession + ext.awayPossession;
  const homePossPct = totalPoss > 0 ? Math.round((ext.homePossession / totalPoss) * 100) : 50;
  const homePassPct = match.stats.homePasses > 0 ? Math.round((ext.homePassesMade / match.stats.homePasses) * 100) : 100;
  const awayPassPct = match.stats.awayPasses > 0 ? Math.round((ext.awayPassesMade / match.stats.awayPasses) * 100) : 100;
  const w = 720;
  const h = 58;
  const x = (VIEW.width - w) / 2;
  const y = VIEW.height / 2 + 92;
  ctx.fillStyle = 'rgba(10,16,24,0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `Possession ${homePossPct}% – ${100 - homePossPct}%   •   Pass accuracy ${homePassPct}% (${ext.homePassesMade}/${match.stats.homePasses}) – ${awayPassPct}% (${ext.awayPassesMade}/${match.stats.awayPasses})   •   On target ${ext.homeOnTarget} – ${ext.awayOnTarget}`,
    VIEW.width / 2, y + h / 2,
  );
}

// The difficulty line under the title, only when it is not Normal — so the
// plain title screen renders exactly as before.
function drawTitleModeHint(ctx, match) {
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = match.difficulty === 'easy' ? 'Easy' : match.difficulty === 'hard' ? 'Hard' : 'Normal';
  ctx.fillText(`Difficulty: ${label} — press 1 Easy · 2 Normal · 3 Hard · P for a penalty shootout`, VIEW.width / 2, 496);
}

// ---------------------------------------------------------------------------
// The frame
// ---------------------------------------------------------------------------

function drawOverlay(ctx, match) {
  if (match.phase === 'goal' && match.messageTimer > 0) {
    drawBanner(ctx, 'GOAL!', match.goalScorerName, '#ffd166');
  } else if (match.phase === 'kickoff' && match.messageTimer > 0) {
    drawBanner(ctx, 'KICK OFF', 'Ember Coast to start', '#eaf3ff');
  } else if (match.phase === 'title') {
    drawTitle(ctx, match);
    if (match.difficulty !== 'normal') drawTitleModeHint(ctx, match);
  } else if (match.phase === 'shootout') {
    drawShootoutOverlay(ctx, match);
  } else if (match.phase === 'fulltime') {
    drawFullTime(ctx, match);
    if (match.extended && match.extended.homePossession + match.extended.awayPossession > 0) drawExtendedStats(ctx, match);
  }
}

export function drawGame(ctx, match, crowd, confetti, trail) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#0c1420';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawCrowd(ctx, crowd);
  drawPitch(ctx);
  drawGoals(ctx);
  for (const p of match.squads.home) drawPlayer(ctx, p, p === match.controlled && match.phase !== 'title');
  for (const p of match.squads.away) drawPlayer(ctx, p, false);
  drawBall(ctx, match.ball, trail);
  drawConfetti(ctx, confetti);
  drawScoreboard(ctx, match);
  if (match.phase === 'play' || match.phase === 'goal' || match.phase === 'kickoff') {
    drawStaminaBar(ctx, match);
    drawHints(ctx);
  }
  drawOverlay(ctx, match);
  if (match.phase === 'goal' && match.goalFlash) drawGoalFlash(ctx, match);
  if (match.commentary && match.phase !== 'title') drawCommentary(ctx, match.commentary);
  if (match.phase === 'shootout' && match.shootout && match.shootout.stage === 'result' && match.shootout.lastResult) {
    burstCrowdForShootout(crowd, match.shootout.lastResult);
  }
}
