// main.js — boot and the game loop. One frame: read input, step the match,
// step the crowd and confetti, remember the ball's trail, draw everything.
// In a ?shot= preset the loop renders one frozen frame and stops, so a
// screenshot is the same every time it is taken.
import { VIEW } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createMatch, updateMatch } from './match.js';
import { startShootout } from './shootout.js';
import { createConfetti, createCrowd, exciteCrowd, updateConfetti, updateCrowd } from './crowd.js';
import { drawGame } from './render.js';
import { applyEndShot, applyPlayShot, applyStartShot, parseShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const input = createInput(canvas);
const audio = createAudio();
const { shot, seed } = parseShot(window.location.search);

const match = createMatch(seed);
const crowd = createCrowd(seed);
let confetti = [];
let trail = [];
let frozen = false;

// Stage a screenshot preset before the first frame.
if (shot === 'start') applyStartShot(match);
else if (shot === 'play') applyPlayShot(match, crowd);
else if (shot === 'end') applyEndShot(match, crowd);
if (shot) frozen = true;

// ?mode=shootout opens straight into the penalty shootout, and
// ?difficulty=easy|normal|hard picks the shootout difficulty up front.
const modeParams = new URLSearchParams(window.location.search);
const startMode = modeParams.get('mode');
const startDifficulty = modeParams.get('difficulty');
if (startDifficulty === 'easy' || startDifficulty === 'normal' || startDifficulty === 'hard') {
  match.difficulty = startDifficulty;
}
if (!shot && startMode === 'shootout') startShootout(match);

function step(dt) {
  const prevPhase = match.phase;
  updateMatch(match, input, audio, dt);
  updateCrowd(crowd, dt);
  // A goal sets the crowd off and bursts confetti from the goal mouth.
  if (match.phase === 'goal' && prevPhase !== 'goal') {
    exciteCrowd(crowd);
    const gx = match.lastScorer === 'home' ? VIEW.width - 220 : 220;
    confetti = confetti.concat(createConfetti(match.rng, gx, 400, 90));
  }
  confetti = updateConfetti(confetti, dt);
  // Keep the last few ball spots for the motion trail.
  trail.push({ x: match.ball.x, y: match.ball.y - match.ball.z });
  if (trail.length > 7) trail.shift();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) step(dt);
  drawGame(ctx, match, crowd, confetti, trail);
  input.endFrame();
  if (!frozen) requestAnimationFrame(frame);
}

// First user gesture unlocks sound.
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
window.addEventListener('keydown', () => audio.unlock(), { once: true });

requestAnimationFrame(frame);
