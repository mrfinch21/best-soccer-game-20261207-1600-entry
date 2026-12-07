// commentary.js — the live commentary feed for Harbor Cup. Every big moment
// gets a minute-stamped line — kickoff, passes that find their man, tackles,
// shots, saves, goals, full time, and every kick of a shootout — and the
// renderer paints the latest three lines as a strip under the pitch. The
// feed only remembers the newest lines, so the ticker never goes stale.
// Flavor rotates on a plain counter, never on the match random generator,
// so commentary can never change how a match plays out.
import { COMMENTARY, TEAMS } from './config.js';

// A fresh feed: no lines yet, and the flavor rotation starting at the top.
export function createCommentary() {
  return { lines: [], flavor: 0 };
}

// The match minute for a clock reading: 0:00–0:59 is the 1st minute,
// 1:00–1:59 the 2nd, and so on, with the ordinal spelled out for prose.
export function commentaryMinute(seconds) {
  const minute = Math.floor(Math.max(0, seconds) / 60) + 1;
  const suffix = minute === 1 ? 'st' : minute === 2 ? 'nd' : minute === 3 ? 'rd' : 'th';
  return `${minute}${suffix}`;
}

// Add one line to the feed, stamped with the match minute (or an explicit
// label such as a shootout round), and forget the oldest lines once the
// feed grows past the configured memory.
export function pushCommentary(feed, clock, text, minuteLabel) {
  if (!feed) return null;
  const minute = minuteLabel || commentaryMinute(clock);
  feed.lines.push({ minute, text });
  while (feed.lines.length > COMMENTARY.maxLines) feed.lines.shift();
  return feed.lines[feed.lines.length - 1];
}

// Pick the next flavor line in rotation and move the counter on, so the
// same call never reads the same twice in a row.
function pickFlavor(feed, lines) {
  if (!feed) return lines[0];
  const line = lines[feed.flavor % lines.length];
  feed.flavor += 1;
  return line;
}

// Fill the {scorer}, {team}, {keeper}, {shooter}, {to} and {tackler} slots
// of a flavor line with the names of the players involved.
function fillFlavor(template, values) {
  let out = template;
  for (const key of Object.keys(values)) {
    out = out.split(`{${key}}`).join(values[key]);
  }
  return out;
}

const KICKOFF_LINES = [
  "We're underway at the harbor — {team} kick off.",
  'The whistle goes and {team} get us started.',
  'Two minutes of harbor football ahead — {team} to kick off.',
  "And we're off! {team} roll the ball out from the centre.",
];

const EMBER_GOAL_LINES = [
  '{scorer} finds the net for Ember Coast — and the harbor erupts!',
  'GOAL Ember! {scorer} curls it past the keeper.',
  'Ember Coast strike again — {scorer} with a finish the crowd will retell.',
  '{scorer} smashes it home! Ember Coast celebrate in front of their own end.',
  'A harbor roar — {scorer} scores for Ember Coast.',
  'Ember Coast double their joy: {scorer} slots it low and true.',
  'No header needed — {scorer} drills it along the ground for Ember.',
  'That one had menace from the first touch — {scorer} scores for Ember.',
];

const NORTHLIGHT_GOAL_LINES = [
  '{scorer} silences the harbor — Northlight score.',
  'GOAL Northlight! {scorer} beats the keeper at his near post.',
  'Northlight strike on the break — {scorer} finishes coolly.',
  '{scorer} bends one into the far corner for Northlight.',
  'A blue flash in the box — {scorer} scores for Northlight.',
  'Northlight level the noise: {scorer} with a crisp finish.',
  '{scorer} pounces on the loose ball and Northlight celebrate.',
  "Against the run of play? {scorer} won't care — Northlight score.",
];

const SAVE_LINES = [
  '{keeper} reads it and parries the shot away — huge save!',
  'What a stop! {keeper} throws himself across the line.',
  '{keeper} gets a strong hand to it and the danger is gone.',
  'The keeper stands tall — {keeper} turns the shot around the post.',
  'Denied! {keeper} spreads himself and blocks the effort.',
  '{keeper} had it covered all the way — comfortable save.',
];

const SHOT_LINES = [
  '{shooter} lets fly from distance.',
  '{shooter} shapes to shoot and goes for the far corner.',
  'A rising effort from {shooter} — the keeper watches it climb.',
  '{shooter} pulls the trigger on the edge of the box.',
  'Half a yard of space and {shooter} takes the shot.',
  '{shooter} tries his luck from range as the crowd rises.',
];

const OFF_TARGET_LINES = [
  '{shooter} drags the shot wide of the far post.',
  'Off target from {shooter} — the keeper had it watched all the way.',
  '{shooter} leans back and lifts it over the bar.',
];

const PASS_LINES = [
  '{team} keep the ball moving — {to} takes it in stride.',
  'A slick {team} pass finds {to} in space.',
  '{team} stroke it around the harbor pitch — {to} on the ball.',
  'Patient build-up from {team} — {to} collects the pass.',
];

const TACKLE_LINES = [
  '{tackler} steps in and wins it back.',
  'A firm challenge from {tackler} — ball won.',
  "{tackler} nicks it off the attacker's toes.",
  'Strong in the tackle, {tackler} turns defense into attack.',
];

const SHOOTOUT_GOAL_LINES = [
  '{shooter} sends the keeper the wrong way — {team} score in the shootout!',
  'Cool as you like — {shooter} slots it home for {team}.',
  '{shooter} picks the top corner and {team} celebrate the shootout goal.',
  'No mistake from {shooter} — {team} convert from the spot.',
];

const SHOOTOUT_SAVE_LINES = [
  'SAVED! The keeper guesses right and {shooter} is denied for {team}.',
  'The keeper reads {shooter} all the way — no goal for {team}.',
  'A strong hand from the keeper — {shooter} denied, {team} rue the miss.',
];

const SHOOTOUT_MISS_LINES = [
  'WIDE! {shooter} drags it past the post and {team} groan.',
  '{shooter} leans back and skies it over the bar — {team} lose the kick.',
  'Off the mark from {shooter} — {team} lose a kick in the shootout.',
];

const SHOOTOUT_START_LINES = [
  'The shootout begins — {team} to take the first kick.',
  'Five kicks each from the spot — {team} step up first.',
];

// Kickoff: the side kicking off gets the first line of the feed.
export function commentKickoff(feed, clock, teamKey) {
  const line = pickFlavor(feed, KICKOFF_LINES);
  pushCommentary(feed, clock, fillFlavor(line, { team: TEAMS[teamKey].name }));
}

// A goal: the scorer's name, with the flavor picked per scoring side so
// the two teams never share a celebration line.
export function commentGoal(feed, clock, teamKey, scorerName) {
  const lines = teamKey === 'home' ? EMBER_GOAL_LINES : NORTHLIGHT_GOAL_LINES;
  const line = pickFlavor(feed, lines);
  pushCommentary(feed, clock, fillFlavor(line, { scorer: scorerName }));
}

// A keeper save: the keeper's name and a line that credits the stop.
export function commentSave(feed, clock, keeperTeam, keeperName) {
  void keeperTeam;
  const line = pickFlavor(feed, SAVE_LINES);
  pushCommentary(feed, clock, fillFlavor(line, { keeper: keeperName }));
}

// A shot: on target gets a rising-effort line, off target a wayward one.
export function commentShot(feed, clock, teamKey, shooterName, onTarget) {
  void teamKey;
  const lines = onTarget ? SHOT_LINES : OFF_TARGET_LINES;
  const line = pickFlavor(feed, lines);
  pushCommentary(feed, clock, fillFlavor(line, { shooter: shooterName }));
}

// A completed pass: the pass found its man, so the ticker notes the move.
export function commentPass(feed, clock, teamKey, targetName) {
  const line = pickFlavor(feed, PASS_LINES);
  pushCommentary(feed, clock, fillFlavor(line, { team: TEAMS[teamKey].name, to: targetName }));
}

// A won tackle: the defender who stepped in gets the credit.
export function commentTackle(feed, clock, tacklerName) {
  const line = pickFlavor(feed, TACKLE_LINES);
  pushCommentary(feed, clock, fillFlavor(line, { tackler: tacklerName }));
}

// Full time: the result in one line, with the score spelled out.
export function commentFullTime(feed, clock, score) {
  const scoreText = `${TEAMS.home.name} ${score.home} — ${score.away} ${TEAMS.away.name}`;
  if (score.home > score.away) {
    pushCommentary(feed, clock, `Full time at the harbor — Ember Coast take it ${scoreText}. The crowd stays to applaud.`);
  } else if (score.away > score.home) {
    pushCommentary(feed, clock, `Full time — Northlight leave the harbor with the win, ${scoreText}.`);
  } else {
    pushCommentary(feed, clock, `Full time — honors even at the harbor, ${scoreText}. Neither side could find a winner.`);
  }
}

// The shootout opens: the first shooter is named before a ball is kicked.
export function commentShootoutStart(feed, teamKey) {
  const line = pickFlavor(feed, SHOOTOUT_START_LINES);
  pushCommentary(feed, 0, fillFlavor(line, { team: TEAMS[teamKey].name }), 'SO');
}

// One shootout kick, stamped with its round (or sudden death), with the
// drama picked per outcome: conversion, save, or miss.
export function commentShootoutKick(feed, round, teamKey, shooterName, result, suddenDeath) {
  const team = TEAMS[teamKey].name;
  const stage = suddenDeath ? `Sudden death, round ${round}` : `Round ${round}`;
  if (result === 'goal') {
    const line = pickFlavor(feed, SHOOTOUT_GOAL_LINES);
    pushCommentary(feed, 0, fillFlavor(line, { shooter: shooterName, team }), stage);
  } else if (result === 'saved') {
    const line = pickFlavor(feed, SHOOTOUT_SAVE_LINES);
    pushCommentary(feed, 0, fillFlavor(line, { shooter: shooterName, team }), stage);
  } else {
    const line = pickFlavor(feed, SHOOTOUT_MISS_LINES);
    pushCommentary(feed, 0, fillFlavor(line, { shooter: shooterName, team }), stage);
  }
}

// The shootout is decided: the winners take the Harbor Cup.
export function commentShootoutWinner(feed, teamKey) {
  pushCommentary(feed, 0, `${TEAMS[teamKey].name} hold their nerve — they win the shootout and take the Harbor Cup!`, 'FT');
}

// Paint the latest lines as a strip under the pitch: the minute in gold,
// the newest line bright, the older lines dimmed. Nothing draws when the
// feed is empty, so the screenshot presets render exactly as before.
export function drawCommentary(ctx, feed) {
  if (!feed || feed.lines.length === 0) return;
  const latest = feed.lines.slice(-COMMENTARY.visibleLines);
  const { stripX, stripY, stripWidth, stripHeight, lineHeight } = COMMENTARY;
  ctx.fillStyle = 'rgba(9,15,23,0.86)';
  ctx.fillRect(stripX, stripY, stripWidth, stripHeight);
  ctx.strokeStyle = 'rgba(255,209,102,0.65)';
  ctx.lineWidth = 1;
  ctx.strokeRect(stripX + 0.5, stripY + 0.5, stripWidth - 1, stripHeight - 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${COMMENTARY.fontSize}px system-ui, sans-serif`;
  latest.forEach((line, i) => {
    const y = stripY + 13 + i * lineHeight;
    const isNewest = i === latest.length - 1;
    ctx.fillStyle = '#ffd166';
    ctx.fillText(line.minute, stripX + 12, y);
    ctx.fillStyle = isNewest ? '#f8f8f2' : 'rgba(248,248,242,0.55)';
    ctx.fillText(line.text, stripX + 58, y);
  });
}
