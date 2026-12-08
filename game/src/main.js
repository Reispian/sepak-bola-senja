// Titik masuk Sepak Bola Senja: loop requestAnimationFrame dengan
// langkah simulasi tetap 1/60 detik, input, suara, dan teks status
// untuk screen reader.
import { VIEW } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  createWorld, stepWorld, startMatch, applyShot, phaseLabel, formatClock, STEP,
  playerKick, playerKickAt, playerPass, cycleControlled,
} from './world.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;
const shot = params.get('shot');

const world = createWorld(seed);
const input = createInput(canvas);
const audio = createAudio();

if (shot) applyShot(world, shot);

let lastStatus = '';
function updateStatus() {
  let text;
  if (world.phase === 'title') {
    text = 'Layar judul Sepak Bola Senja. Senja FC melawan Fajar FC, skor 0 lawan 0. Tekan Enter untuk kick-off.';
  } else if (world.phase === 'goal') {
    text = `Gol! ${world.goalScorer === 'senja' ? 'Senja FC' : 'Fajar FC'} mencetak gol. Skor Senja ${world.score.senja}, Fajar ${world.score.fajar}.`;
  } else if (world.phase === 'end') {
    const result = world.score.senja > world.score.fajar ? 'Senja FC menang'
      : world.score.senja < world.score.fajar ? 'Fajar FC menang' : 'Hasil imbang';
    text = `Full time. ${result}, skor Senja ${world.score.senja}, Fajar ${world.score.fajar}. Tekan Enter untuk main lagi.`;
  } else if (world.paused) {
    text = 'Jeda. Tekan P untuk lanjut.';
  } else {
    text = `Babak berjalan. Skor Senja ${world.score.senja}, Fajar ${world.score.fajar}, sisa waktu ${formatClock(world.timeLeft)}.`;
  }
  if (text !== lastStatus) {
    lastStatus = text;
    statusEl.textContent = text;
  }
}

function drainEvents() {
  for (const event of world.events) {
    if (event === 'kick') audio.kick(true);
    else if (event === 'pass') audio.pass();
    else if (event === 'bounce') audio.bounce();
    else if (event === 'cheer') audio.cheer();
    else if (event === 'whistle') audio.whistle(false);
    else if (event === 'whistleLong') audio.whistle(true);
  }
  world.events.length = 0;
}

function handleKeys() {
  audio.unlock();
  if (input.pressed('Enter')) {
    if (world.phase === 'title' || world.phase === 'end') startMatch(world);
    return;
  }
  if (input.pressed('KeyR')) {
    if (world.phase !== 'title') startMatch(world);
    return;
  }
  if (input.pressed('KeyP')) {
    if (world.phase === 'play') world.paused = !world.paused;
    return;
  }
  if (world.phase !== 'play' || world.paused) return;
  const controlled = world.players[world.controlled];
  if (!controlled) return;
  if (input.pressed('Space')) playerKick(world, controlled);
  if (input.pressed('KeyX')) playerPass(world, controlled);
  if (input.pressed('Tab')) cycleControlled(world);
  const click = input.takeClick();
  if (click) playerKickAt(world, controlled, click.x, click.y);
}

let last = performance.now();
let accumulator = 0;

function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  handleKeys();
  if (!world.frozen) {
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= STEP && steps < 5) {
      stepWorld(world, input, STEP);
      accumulator -= STEP;
      steps += 1;
    }
    if (steps === 5) accumulator = 0;
  }
  drainEvents();
  render(ctx, world);
  updateStatus();
  requestAnimationFrame(frame);
}

canvas.width = VIEW.width;
canvas.height = VIEW.height;
updateStatus();
requestAnimationFrame(frame);

// Untuk pengujian otomatis: keadaan permainan bisa dibaca dari luar.
window.SepakBolaSenja = { world, phaseLabel };
