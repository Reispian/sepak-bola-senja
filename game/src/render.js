// Menggambar Sepak Bola Senja di canvas 960x600: stadion senja,
// lapangan bergaris, pemain, bola, papan skor, dan semua layar.
import {
  VIEW, SKY, PITCH, GOAL_HALF, GOAL_DEPTH, TEAM, COLORS, PLAYER,
} from './config.js';
import { clamp, distance } from './random.js';
import { phaseLabel, formatClock } from './world.js';

const CENTER_X = PITCH.x + PITCH.width / 2;
const CENTER_Y = PITCH.y + PITCH.height / 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, SKY.bottom + 30);
  g.addColorStop(0, COLORS.nightTop);
  g.addColorStop(0.55, COLORS.nightMid);
  g.addColorStop(1, COLORS.nightLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, SKY.bottom + 30);
  // Matahari rendah di ufuk.
  const sun = ctx.createRadialGradient(480, 62, 4, 480, 62, 90);
  sun.addColorStop(0, 'rgba(255,236,170,0.95)');
  sun.addColorStop(0.35, 'rgba(255,190,90,0.55)');
  sun.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(380, 0, 200, 130);
  ctx.fillStyle = '#ffedb0';
  ctx.beginPath();
  ctx.arc(480, 62, 24, 0, Math.PI * 2);
  ctx.fill();
  // Sorot lampu di kedua sudut atas tribun.
  for (const lx of [46, 914]) {
    const glow = ctx.createRadialGradient(lx, 26, 2, lx, 26, 120);
    glow.addColorStop(0, 'rgba(255,255,230,0.5)');
    glow.addColorStop(1, 'rgba(255,255,230,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 120, 0, 240, 140);
    ctx.fillStyle = '#fff8d6';
    ctx.beginPath();
    ctx.arc(lx, 26, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tribun gelap + penonton di sekeliling lapangan.
  ctx.fillStyle = COLORS.stand;
  ctx.fillRect(0, SKY.bottom, VIEW.width, PITCH.y - SKY.bottom + 2);
  ctx.fillRect(0, PITCH.y + PITCH.height, VIEW.width, VIEW.height - (PITCH.y + PITCH.height));
  ctx.fillRect(0, PITCH.y, PITCH.x - 2, PITCH.height);
  ctx.fillRect(PITCH.x + PITCH.width + 2, PITCH.y, VIEW.width - (PITCH.x + PITCH.width) - 2, PITCH.height);
  for (const dot of world.crowd) {
    ctx.fillStyle = dot.color;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Dasar stadion oranye di bawah.
  const base = ctx.createLinearGradient(0, 546, 0, VIEW.height);
  base.addColorStop(0, '#c85a08');
  base.addColorStop(1, '#8a3a06');
  ctx.fillStyle = base;
  ctx.fillRect(0, 546, VIEW.width, VIEW.height - 546);
  for (const dot of world.crowd) {
    if (dot.y < 548) continue;
    ctx.fillStyle = dot.color;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPitch(ctx) {
  // 12 strip vertikal selang-seling.
  const strips = 12;
  const sw = PITCH.width / strips;
  for (let i = 0; i < strips; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
    ctx.fillRect(PITCH.x + i * sw, PITCH.y, sw + 1, PITCH.height);
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Garis tengah + lingkaran tengah.
  ctx.beginPath();
  ctx.moveTo(CENTER_X, PITCH.y);
  ctx.lineTo(CENTER_X, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, 3, 0, Math.PI * 2);
  ctx.fill();
  // Kotak penalti, kotak 6 yard, busur, dan titik penalti di kedua sisi.
  for (const side of [1, -1]) {
    const boxX = side === 1 ? PITCH.x : PITCH.x + PITCH.width - 128;
    const sixX = side === 1 ? PITCH.x : PITCH.x + PITCH.width - 56;
    ctx.strokeRect(boxX, CENTER_Y - 122, 128, 244);
    ctx.strokeRect(sixX, CENTER_Y - 72, 56, 144);
    const spotX = side === 1 ? PITCH.x + 88 : PITCH.x + PITCH.width - 88;
    ctx.beginPath();
    ctx.arc(spotX, CENTER_Y, 3, 0, Math.PI * 2);
    ctx.fill();
    // Busur penalti (hanya bagian di luar kotak).
    ctx.beginPath();
    const a0 = side === 1 ? -Math.PI / 3.1 : Math.PI - Math.PI / 3.1;
    const a1 = side === 1 ? Math.PI / 3.1 : Math.PI + Math.PI / 3.1;
    ctx.arc(spotX, CENTER_Y, 74, a0, a1, side === -1);
    ctx.stroke();
  }
  // Busur sudut (seperempat lingkaran, menghadap ke dalam lapangan).
  const corners = [
    { cx: PITCH.x, cy: PITCH.y, a0: 0, a1: Math.PI / 2 },
    { cx: PITCH.x + PITCH.width, cy: PITCH.y, a0: Math.PI / 2, a1: Math.PI },
    { cx: PITCH.x, cy: PITCH.y + PITCH.height, a0: -Math.PI / 2, a1: 0 },
    { cx: PITCH.x + PITCH.width, cy: PITCH.y + PITCH.height, a0: Math.PI, a1: Math.PI * 1.5 },
  ];
  for (const c of corners) {
    ctx.beginPath();
    ctx.arc(c.cx, c.cy, 14, c.a0, c.a1);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [1, -1]) {
    const gx = side === 1 ? PITCH.x : PITCH.x + PITCH.width;
    const outer = side === 1 ? gx - GOAL_DEPTH : gx + GOAL_DEPTH;
    // Jaring: garis-garis tipis di dalam kotak gawang.
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let y = CENTER_Y - GOAL_HALF; y <= CENTER_Y + GOAL_HALF; y += 10) {
      ctx.beginPath();
      ctx.moveTo(Math.min(gx, outer), y);
      ctx.lineTo(Math.max(gx, outer), y);
      ctx.stroke();
    }
    for (let x = Math.min(gx, outer); x <= Math.max(gx, outer); x += 6) {
      ctx.beginPath();
      ctx.moveTo(x, CENTER_Y - GOAL_HALF);
      ctx.lineTo(x, CENTER_Y + GOAL_HALF);
      ctx.stroke();
    }
    // Tiang + mistar putih.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(outer, CENTER_Y - GOAL_HALF);
    ctx.lineTo(gx, CENTER_Y - GOAL_HALF);
    ctx.lineTo(gx, CENTER_Y + GOAL_HALF);
    ctx.lineTo(outer, CENTER_Y + GOAL_HALF);
    ctx.stroke();
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  // Jejak gerak yang memudar.
  b.trail.forEach((t, i) => {
    const alpha = 0.28 * (1 - i / b.trail.length);
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 5.5 - (i / b.trail.length) * 2.5, 0, Math.PI * 2);
    ctx.fill();
  });
  // Bayangan elips.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 9, 9, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Bola putih dengan bercak hitam.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, b.y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath();
  ctx.arc(b.x - 2, b.y - 2, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x + 3.5, b.y + 2.5, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x + 1, b.y - 4.5, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, world, p) {
  const team = TEAM[p.team];
  const isControlled = world.players[world.controlled] === p;
  // Bayangan.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 13, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Lingkaran tim + cincin gelap + trim.
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius - 4.5, 0, Math.PI * 2);
  ctx.stroke();
  // Garis arah hadap.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + Math.cos(p.face) * 13, p.y + Math.sin(p.face) * 13);
  ctx.stroke();
  // Nomor punggung.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  if (isControlled) {
    // Cincin putih + segitiga kuning di atas pemain yang dikendalikan.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER.radius - 14);
    ctx.lineTo(p.x - 7, p.y - PLAYER.radius - 4);
    ctx.lineTo(p.x + 7, p.y - PLAYER.radius - 4);
    ctx.closePath();
    ctx.fill();
    // Bar stamina kecil di bawah pemain.
    const w = 30;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - w / 2, p.y + PLAYER.radius + 6, w, 4);
    ctx.fillStyle = p.stamina > 30 ? '#7dff8a' : '#ff5d5d';
    ctx.fillRect(p.x - w / 2, p.y + PLAYER.radius + 6, (w * p.stamina) / 100, 4);
  }
}

function drawConfetti(ctx, world) {
  for (const c of world.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.globalAlpha = clamp(c.life, 0, 1);
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, world) {
  const x = 330;
  const y = 8;
  const w = 300;
  const h = 56;
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Nama tim.
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAM.senja.color;
  ctx.fillText('SENJA', x + 16, y + 15);
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAM.fajar.color;
  ctx.fillText('FAJAR', x + w - 16, y + 15);
  // Skor besar di tengah.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`${world.score.senja} - ${world.score.fajar}`, x + w / 2, y + 20);
  // Tembakan, jam, dan label fase.
  ctx.font = '12px sans-serif';
  ctx.fillStyle = COLORS.muted;
  ctx.textAlign = 'left';
  ctx.fillText(`Tembakan ${world.shots.senja} : ${world.shots.fajar}`, x + 16, y + 42);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`⏱ ${formatClock(world.timeLeft)}`, x + w / 2, y + 44);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.muted;
  ctx.font = '12px sans-serif';
  ctx.fillText(phaseLabel(world), x + w - 16, y + 42);
}

function drawHints(ctx) {
  ctx.fillStyle = 'rgba(8,6,20,0.72)';
  ctx.fillRect(0, 572, VIEW.width, 28);
  ctx.fillStyle = '#e8e2ff';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'WASD / Panah bergerak  •  Spasi tendang  •  X oper  •  Shift lari  •  Tab ganti pemain  •  P jeda  •  R ulang',
    VIEW.width / 2,
    586,
  );
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(8,6,20,0.55)';
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  const x = 130;
  const y = 100;
  const w = 700;
  const h = 400;
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('SEPAK BOLA', 480, y + 62);
  ctx.fillStyle = TEAM.senja.color;
  ctx.fillText('SENJA', 480, y + 122);
  ctx.fillStyle = '#ffffff';
  ctx.font = '17px sans-serif';
  ctx.fillText('Senja FC melawan Fajar FC di bawah lampu stadion.', 480, y + 178);
  ctx.fillText('Dua menit. Siapa paling banyak gol, dia yang menang.', 480, y + 202);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('TEKAN ENTER UNTUK KICK-OFF', 480, y + 248);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '14px sans-serif';
  ctx.fillText('Gerak: WASD atau tombol panah  •  Lari: Shift', 480, y + 292);
  ctx.fillText('Tendang: Spasi (atau klik mouse ke arah gawang)  •  Oper: X', 480, y + 316);
  ctx.fillText('Ganti pemain: Tab  •  Jeda: P  •  Main lagi: R', 480, y + 340);
  ctx.fillText('5 lawan 5  •  Kiper pintar  •  Gol dirayakan kembang api', 480, y + 372);
  void world;
}

function drawGoalBanner(ctx, world) {
  const scorer = TEAM[world.goalScorer || 'senja'];
  ctx.fillStyle = 'rgba(8,6,20,0.35)';
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff7a1a';
  ctx.font = 'bold 76px sans-serif';
  ctx.fillText('GOOOL!', 480, 268);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${scorer.full} mencetak gol!`, 480, 330);
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`${world.score.senja}  -  ${world.score.fajar}`, 480, 380);
}

function drawEnd(ctx, world) {
  ctx.fillStyle = 'rgba(8,6,20,0.55)';
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  const x = 190;
  const y = 120;
  const w = 580;
  const h = 350;
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  const senjaWon = world.score.senja > world.score.fajar;
  const draw = world.score.senja === world.score.fajar;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('FULL TIME', 480, y + 48);
  ctx.fillStyle = draw ? '#ffffff' : TEAM.senja.color;
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(
    draw ? 'IMBANG!' : senjaWon ? 'SENJA FC MENANG!' : 'FAJAR FC MENANG!',
    480,
    y + 108,
  );
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText(`SENJA ${world.score.senja} - ${world.score.fajar} FAJAR`, 480, y + 172);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '16px sans-serif';
  ctx.fillText(
    `Tembakan: Senja ${world.shots.senja}  •  Fajar ${world.shots.fajar}`,
    480,
    y + 222,
  );
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('TEKAN ENTER UNTUK MAIN LAGI', 480, y + 268);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '14px sans-serif';
  ctx.fillText('Terima kasih sudah bermain di Stadion Senja.', 480, y + 306);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,6,20,0.6)';
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText('JEDA', 480, 280);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('TEKAN P UNTUK LANJUT', 480, 330);
}

export function render(ctx, world) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawSky(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  // Urutkan pemain berdasarkan y agar yang di bawah menimpa yang di atas.
  const ordered = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of ordered) drawPlayer(ctx, world, p);
  drawBall(ctx, world);
  drawConfetti(ctx, world);
  drawScoreboard(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world);
  if (world.phase === 'goal') drawGoalBanner(ctx, world);
  if (world.phase === 'end') drawEnd(ctx, world);
  if (world.paused && world.phase === 'play') drawPaused(ctx);
  drawHints(ctx);
  void distance;
}
