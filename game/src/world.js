// Dunia Sepak Bola Senja: keadaan pertandingan, fisika bola, AI kedua
// tim, gol, dan pergantian pemain. Langkah simulasi tetap 1/60 detik.
import {
  PITCH, GOAL_HALF, GOAL_DEPTH, MATCH_SECONDS, GOAL_BANNER_SECONDS,
  TEAM, FORMATION, BALL, PLAYER, AI,
} from './config.js';
import { makeRng, range, clamp, distance, angleTo } from './random.js';

export const STEP = 1 / 60;
const CENTER = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
const CROWD_COLORS = ['#ffd23f', '#ff7a1a', '#7fe3ff', '#ff5d8f', '#b6ff7a', '#ffffff', '#c9a7ff'];

function goalCenter(teamKey) {
  const team = TEAM[teamKey];
  return { x: team.goalX, y: CENTER.y };
}

function attackGoalCenter(teamKey) {
  const other = teamKey === 'senja' ? 'fajar' : 'senja';
  return goalCenter(other);
}

// Posisi formasi seorang pemain di lapangannya sendiri.
// fx diukur dari gawang sendiri (0) ke gawang lawan (1).
function homeSpot(player, ballX) {
  const team = TEAM[player.team];
  const shift = clamp((ballX - CENTER.x) / PITCH.width, -0.5, 0.5) * 0.32;
  const fx = clamp(player.fx + shift * (player.role === 'GK' ? 0.15 : 1), 0.02, 0.98);
  const x = team.attackX === 1
    ? PITCH.x + fx * PITCH.width
    : PITCH.x + (1 - fx) * PITCH.width;
  const y = PITCH.y + player.fy * PITCH.height;
  return { x, y };
}

function makePlayer(teamKey, slot, index) {
  return {
    team: teamKey,
    role: slot.role,
    number: slot.number,
    fx: slot.fx,
    fy: slot.fy,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    face: TEAM[teamKey].attackX === 1 ? 0 : Math.PI,
    speed: slot.speed * TEAM[teamKey].speedBonus,
    stamina: 100,
    think: 0,
    target: null,
    kickCd: 0,
    index,
  };
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const players = [];
  for (const teamKey of ['senja', 'fajar']) {
    FORMATION.forEach((slot, i) => {
      players.push(makePlayer(teamKey, slot, players.length));
    });
  }
  // Tribun: titik-titik penonton acak tapi seeded, tersebar di luar lapangan.
  const crowd = [];
  for (let i = 0; i < 520; i++) {
    let x;
    let y;
    const zone = rng();
    if (zone < 0.42) { x = range(rng, 0, 960); y = range(rng, 2, 74); }
    else if (zone < 0.72) { x = range(rng, 0, 960); y = range(rng, 548, 598); }
    else if (zone < 0.86) { x = range(rng, 2, 54); y = range(rng, 88, 536); }
    else { x = range(rng, 906, 958); y = range(rng, 88, 536); }
    crowd.push({ x, y, r: range(rng, 1.2, 2.6), color: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)] });
  }

  const world = {
    seed,
    rng,
    phase: 'title', // title | play | goal | end
    paused: false,
    timeLeft: MATCH_SECONDS,
    score: { senja: 0, fajar: 0 },
    shots: { senja: 0, fajar: 0 },
    players,
    ball: { x: CENTER.x, y: CENTER.y, vx: 0, vy: 0, carrier: null, trail: [], passTo: null },
    controlled: 4, // FW Senja (index 4) memegang bola saat kick-off
    goalTimer: 0,
    goalScorer: null,
    confetti: [],
    crowd,
    stealCd: 0,
    elapsed: 0,
    events: [], // suara yang harus dibunyikan pemanggil: 'kick' | 'pass' | 'bounce' | 'cheer' | 'whistle' | 'whistleLong'
    frozen: false, // mode ?shot=: adegan diam untuk screenshot
  };
  resetPositions(world, 'senja');
  return world;
}

function resetPositions(world, kickoffTeam) {
  const ballX = CENTER.x;
  for (const p of world.players) {
    const spot = homeSpot(p, ballX);
    // Kick-off: FW tim yang memulai berdiri di tengah bersama bola.
    if (p.role === 'FW' && p.team === kickoffTeam) {
      p.x = CENTER.x - TEAM[p.team].attackX * 34;
      p.y = CENTER.y;
    } else if (p.role === 'FW') {
      p.x = CENTER.x - TEAM[p.team].attackX * -60;
      p.y = CENTER.y + 46;
    } else if (p.role === 'MF' && p.team === kickoffTeam) {
      // MF tim kick-off mundur sedikit supaya tidak menumpuk FW di tengah.
      p.x = spot.x - TEAM[p.team].attackX * 40;
      p.y = spot.y + 64;
    } else {
      p.x = spot.x;
      p.y = spot.y;
    }
    p.vx = 0;
    p.vy = 0;
    p.target = null;
    p.face = TEAM[p.team].attackX === 1 ? 0 : Math.PI;
    p.stamina = 100;
  }
  const fw = world.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  world.ball.x = CENTER.x;
  world.ball.y = CENTER.y;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.carrier = fw || null;
  world.ball.trail = [];
  world.ball.passTo = null;
  if (kickoffTeam === 'senja') world.controlled = fw ? fw.index : 4;
}

export function startMatch(world) {
  world.phase = 'play';
  world.timeLeft = MATCH_SECONDS;
  world.score = { senja: 0, fajar: 0 };
  world.shots = { senja: 0, fajar: 0 };
  world.goalTimer = 0;
  world.goalScorer = null;
  world.confetti = [];
  resetPositions(world, 'senja');
  world.events.push('whistle');
}

export function restartMatch(world) {
  startMatch(world);
}

function teamOf(world, key) {
  return world.players.filter((p) => p.team === key);
}

function nearestPlayer(world, x, y, teamKey, excludeGk) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (teamKey && p.team !== teamKey) continue;
    if (excludeGk && p.role === 'GK') continue;
    const d = distance(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// Pemain Senja terdekat bola (bukan kiper) jadi yang dikendalikan.
export function autoSwitch(world) {
  const p = nearestPlayer(world, world.ball.x, world.ball.y, 'senja', true);
  if (p) world.controlled = p.index;
}

export function cycleControlled(world) {
  const outfield = teamOf(world, 'senja').filter((p) => p.role !== 'GK');
  outfield.sort((a, b) => distance(a.x, a.y, world.ball.x, world.ball.y) - distance(b.x, b.y, world.ball.x, world.ball.y));
  const current = outfield.findIndex((p) => p.index === world.controlled);
  const next = outfield[(current + 1) % outfield.length];
  if (next) world.controlled = next.index;
}

function setCarrier(world, player) {
  world.ball.carrier = player;
  world.ball.passTo = null;
  world.ball.vx = 0;
  world.ball.vy = 0;
  // Baru dapat bola: hadap langsung ke gawang lawan, supaya dribel
  // tidak dimulai ke arah gawang sendiri.
  const goal = attackGoalCenter(player.team);
  player.face = angleTo(player.x, player.y, goal.x, goal.y);
}

function freeBall(world, vx, vy) {
  world.ball.carrier = null;
  world.ball.vx = vx;
  world.ball.vy = vy;
  world.ball.passTo = null;
}

// Tendang ke arah sudut (radian) dengan kecepatan tertentu.
function kickBall(world, player, angle, speed, countShot) {
  freeBall(world, Math.cos(angle) * speed, Math.sin(angle) * speed);
  player.kickCd = PLAYER.kickCooldown;
  if (countShot) world.shots[player.team] += 1;
  world.events.push('kick');
}

export function playerKick(world, player) {
  if (world.ball.carrier !== player || player.kickCd > 0) return false;
  const goal = attackGoalCenter(player.team);
  const toGoal = angleTo(player.x, player.y, goal.x, goal.y);
  const face = player.face;
  // Arah tendangan = bauran arah hadap dan arah gawang lawan.
  const blend = 0.55;
  const dirX = Math.cos(face) * (1 - blend) + Math.cos(toGoal) * blend;
  const dirY = Math.sin(face) * (1 - blend) + Math.sin(toGoal) * blend;
  const angle = Math.atan2(dirY, dirX);
  const goalDist = distance(player.x, player.y, goal.x, goal.y);
  const hard = goalDist < AI.shootDistance + 60;
  // Hanya tendangan dari sepertiga akhir yang dihitung sebagai tembakan.
  kickBall(world, player, angle, hard ? BALL.shootSpeed : BALL.kickSpeed, goalDist < 340);
  return true;
}

export function playerKickAt(world, player, tx, ty) {
  if (world.ball.carrier !== player || player.kickCd > 0) return false;
  const angle = angleTo(player.x, player.y, tx, ty);
  const goal = attackGoalCenter(player.team);
  const toGoal = angleTo(player.x, player.y, goal.x, goal.y);
  const diff = Math.abs(((angle - toGoal + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  const goalDist = distance(player.x, player.y, goal.x, goal.y);
  kickBall(world, player, angle, BALL.kickSpeed, diff < 1.1 && goalDist < 340);
  return true;
}

export function playerPass(world, player) {
  if (world.ball.carrier !== player || player.kickCd > 0) return false;
  const mates = teamOf(world, player.team).filter((p) => p !== player);
  const goal = attackGoalCenter(player.team);
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const forward = (m.x - player.x) * TEAM[player.team].attackX;
    const dist = distance(player.x, player.y, m.x, m.y);
    if (dist < 30) continue;
    // Rekan paling maju dan paling bebas (jauh dari lawan) menang.
    let nearestFoe = Infinity;
    for (const foe of teamOf(world, player.team === 'senja' ? 'fajar' : 'senja')) {
      nearestFoe = Math.min(nearestFoe, distance(m.x, m.y, foe.x, foe.y));
    }
    const score = forward * 1.4 + nearestFoe * 0.9 - dist * 0.35;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  if (!best) return false;
  const angle = angleTo(player.x, player.y, best.x, best.y);
  freeBall(world, Math.cos(angle) * BALL.passSpeed, Math.sin(angle) * BALL.passSpeed);
  world.ball.passTo = best;
  player.kickCd = PLAYER.kickCooldown;
  world.events.push('pass');
  return true;
}

function spawnConfetti(world, atGoalX) {
  const colors = ['#ffd23f', '#ff7a1a', '#7fe3ff', '#ff5d8f', '#b6ff7a', '#ffffff'];
  for (let i = 0; i < 130; i++) {
    world.confetti.push({
      x: atGoalX + range(world.rng, -14, 14),
      y: CENTER.y + range(world.rng, -46, 46),
      vx: range(world.rng, -40, 40) + (atGoalX < CENTER.x ? 60 : -60),
      vy: range(world.rng, -190, -40),
      size: range(world.rng, 3, 7),
      color: colors[Math.floor(world.rng() * colors.length)],
      spin: range(world.rng, -6, 6),
      rot: range(world.rng, 0, Math.PI * 2),
      life: range(world.rng, 1.2, 2.4),
    });
  }
}

function onGoal(world, scoringTeam) {
  world.score[scoringTeam] += 1;
  world.phase = 'goal';
  world.goalTimer = GOAL_BANNER_SECONDS;
  world.goalScorer = scoringTeam;
  const goal = attackGoalCenter(scoringTeam);
  spawnConfetti(world, goal.x);
  world.events.push('cheer');
  world.events.push('whistle');
}

function doKickoff(world, concedingTeam) {
  resetPositions(world, concedingTeam);
  world.phase = 'play';
}

// --- AI -----------------------------------------------------------------

function aiDecide(world, p, dt) {
  p.think -= dt;
  if (p.think > 0) return;
  p.think = range(world.rng, AI.thinkMin, AI.thinkMax);
  const ball = world.ball;
  const carrier = ball.carrier;
  const myGoal = goalCenter(p.team);
  const foeGoal = attackGoalCenter(p.team);
  const foeKey = p.team === 'senja' ? 'fajar' : 'senja';

  if (p.role === 'GK') {
    // Jaga garis gawang, ikuti y bola; maju bila bola dekat dan menuju gawang.
    const ballComing = carrier === null && Math.sign(ball.vx) === TEAM[p.team].attackX * -1;
    const close = distance(ball.x, ball.y, myGoal.x, myGoal.y) < AI.keeperAdvance;
    const guardX = myGoal.x + TEAM[p.team].attackX * (close && ballComing ? 46 : 22);
    const guardY = clamp(ball.y, CENTER.y - GOAL_HALF + 6, CENTER.y + GOAL_HALF - 6);
    p.target = { x: guardX, y: guardY, sprint: false };
    return;
  }

  const iHaveIt = carrier === p;
  const mateHasIt = carrier !== null && carrier.team === p.team;
  const foeHasIt = carrier !== null && carrier.team === foeKey;

  if (iHaveIt) {
    const goalDist = distance(p.x, p.y, foeGoal.x, foeGoal.y);
    let pressed = false;
    for (const foe of teamOf(world, foeKey)) {
      if (distance(p.x, p.y, foe.x, foe.y) < AI.pressDistance) { pressed = true; break; }
    }
    if (goalDist < AI.shootDistance && world.rng() < 0.6) {
      // Tembak ke sudut jauh gawang, dengan sedikit kesalahan arah.
      const cornerY = CENTER.y + (world.rng() < 0.5 ? -1 : 1) * (GOAL_HALF - 12) + range(world.rng, -14, 14);
      const angle = angleTo(p.x, p.y, foeGoal.x, cornerY);
      kickBall(world, p, angle, BALL.shootSpeed, true);
      p.target = { x: foeGoal.x, y: cornerY, sprint: false };
      return;
    }
    if (pressed && world.rng() < 0.8) {
      playerPass(world, p);
      p.target = homeSpot(p, ball.x);
      return;
    }
    p.target = { x: foeGoal.x, y: foeGoal.y + (p.y > CENTER.y ? -24 : 24), sprint: goalDist < 320 };
    return;
  }

  if (mateHasIt) {
    // Tanpa bola: ke posisi formasi yang bergeser mengikuti bola.
    p.target = { ...homeSpot(p, ball.x), sprint: false };
    return;
  }

  if (foeHasIt) {
    const mates = teamOf(world, p.team).filter((q) => q.role !== 'GK');
    mates.sort((a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y));
    const chaser = mates[0];
    const blocker = mates[1];
    const carrierNearGoal = distance(ball.x, ball.y, myGoal.x, myGoal.y) < 300;
    if (chaser === p) {
      p.target = { x: ball.x, y: ball.y, sprint: true };
    } else if (blocker === p && carrierNearGoal) {
      // Bek kedua berdiri di jalur tembak antara bola dan gawang.
      const t = 0.3;
      p.target = {
        x: ball.x + (myGoal.x - ball.x) * t,
        y: ball.y + (myGoal.y - ball.y) * t,
        sprint: true,
      };
    } else {
      p.target = { ...homeSpot(p, ball.x), sprint: false };
    }
    return;
  }

  // Bola bebas: yang terdekat mengejar, sisanya siaga di formasi.
  const chaser = nearestPlayer(world, ball.x, ball.y, p.team, true);
  if (chaser === p || p.role === 'FW') {
    p.target = { x: ball.x, y: ball.y, sprint: distance(p.x, p.y, ball.x, ball.y) > 120 };
  } else {
    p.target = { ...homeSpot(p, ball.x), sprint: false };
  }
}

function moveToward(world, p, dt) {
  if (!p.target) return;
  const dx = p.target.x - p.x;
  const dy = p.target.y - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const wantSprint = p.target.sprint && p.stamina > 4;
  const mult = wantSprint ? PLAYER.sprintMultiplier : 1;
  // Membawa bola sedikit memperlambat lari (dribel).
  const carrySlow = world.ball.carrier === p ? 0.85 : 1;
  const top = p.speed * mult * carrySlow * (0.72 + 0.28 * (p.stamina / 100));
  const ax = (dx / dist) * top * 6;
  const ay = (dy / dist) * top * 6;
  p.vx += ax * dt;
  p.vy += ay * dt;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > top) { p.vx = (p.vx / speed) * top; p.vy = (p.vy / speed) * top; }
  if (wantSprint) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
  else p.stamina = Math.min(100, p.stamina + PLAYER.staminaRegen * dt);
  p.face = Math.atan2(p.vy, p.vx);
}

function separatePlayers(world) {
  const list = world.players;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 27;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// --- Langkah simulasi ----------------------------------------------------

export function stepWorld(world, input, dt) {
  world.elapsed += dt;
  if (world.phase === 'goal') {
    world.goalTimer -= dt;
    updateConfetti(world, dt);
    updateBallTrail(world);
    if (world.goalTimer <= 0) {
      const conceding = world.goalScorer === 'senja' ? 'fajar' : 'senja';
      world.goalScorer = null;
      doKickoff(world, conceding);
    }
    return;
  }
  if (world.phase !== 'play' || world.paused) return;

  world.timeLeft -= dt;
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    world.phase = 'end';
    world.events.push('whistleLong');
    return;
  }

  const controlled = world.players[world.controlled];
  const move = input ? input.moveVector() : { x: 0, y: 0 };
  const sprinting = input ? input.sprint : false;

  // Pemain yang dikendalikan pemain manusia.
  if (controlled) {
    if (move.x !== 0 || move.y !== 0) {
      const wantSprint = sprinting && controlled.stamina > 4;
      const mult = wantSprint ? PLAYER.sprintMultiplier : 1;
      const carrying = world.ball.carrier === controlled;
      const top = controlled.speed * mult * (carrying ? 0.85 : 1) * (0.72 + 0.28 * (controlled.stamina / 100));
      controlled.vx += move.x * top * 6 * dt;
      controlled.vy += move.y * top * 6 * dt;
      const speed = Math.hypot(controlled.vx, controlled.vy);
      if (speed > top) { controlled.vx = (controlled.vx / speed) * top; controlled.vy = (controlled.vy / speed) * top; }
      controlled.face = Math.atan2(move.y, move.x);
      if (wantSprint) controlled.stamina = Math.max(0, controlled.stamina - PLAYER.staminaDrain * dt);
      else controlled.stamina = Math.min(100, controlled.stamina + PLAYER.staminaRegen * dt);
    } else {
      controlled.vx *= Math.pow(0.02, dt);
      controlled.vy *= Math.pow(0.02, dt);
      controlled.stamina = Math.min(100, controlled.stamina + PLAYER.staminaRegen * dt);
    }
    controlled.target = null;
  }

  // AI untuk semua pemain lain (termasuk seluruh Fajar FC).
  for (const p of world.players) {
    if (p === controlled) continue;
    aiDecide(world, p, dt);
    moveToward(world, p, dt);
  }

  // Integrasi posisi pemain, tahan di dalam lapangan.
  for (const p of world.players) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clamp(p.x, PITCH.x + 14, PITCH.x + PITCH.width - 14);
    p.y = clamp(p.y, PITCH.y + 14, PITCH.y + PITCH.height - 14);
    if (p.kickCd > 0) p.kickCd -= dt;
  }
  separatePlayers(world);
  if (world.stealCd > 0) world.stealCd -= dt;

  stepBall(world, dt);
}

function updateConfetti(world, dt) {
  for (const c of world.confetti) {
    c.vy += 320 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.spin * dt;
    c.life -= dt;
  }
  world.confetti = world.confetti.filter((c) => c.life > 0 && c.y < 600);
}

function updateBallTrail(world) {
  const b = world.ball;
  b.trail.unshift({ x: b.x, y: b.y });
  if (b.trail.length > 12) b.trail.pop();
}

function stepBall(world, dt) {
  const b = world.ball;
  const carrier = b.carrier;
  if (carrier) {
    // Dribel: bola menempel di depan carrier.
    b.x = carrier.x + Math.cos(carrier.face) * PLAYER.dribbleGap;
    b.y = carrier.y + Math.sin(carrier.face) * PLAYER.dribbleGap;
    b.vx = carrier.vx;
    b.vy = carrier.vy;
    updateBallTrail(world);
    // Bek lawan bisa merebut bola carrier.
    if (world.stealCd <= 0) {
      const foeKey = carrier.team === 'senja' ? 'fajar' : 'senja';
      for (const foe of teamOf(world, foeKey)) {
        if (distance(foe.x, foe.y, b.x, b.y) < 25 && world.rng() < PLAYER.stealChancePerSecond * dt) {
          const hadSenja = carrier.team === 'senja';
          setCarrier(world, foe);
          world.stealCd = PLAYER.stealCooldown;
          if (hadSenja) autoSwitch(world);
          break;
        }
      }
    }
    return;
  }

  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const keep = Math.pow(BALL.keepPerSecond, dt);
  b.vx *= keep;
  b.vy *= keep;
  updateBallTrail(world);

  const inMouth = Math.abs(b.y - CENTER.y) < GOAL_HALF;
  // Gol: bola melewati garis gawang di dalam mulut gawang.
  if (b.x < PITCH.x && inMouth) { onGoal(world, 'fajar'); return; }
  if (b.x > PITCH.x + PITCH.width && inMouth) { onGoal(world, 'senja'); return; }

  // Pantul di dinding lapangan (kecuali mulut gawang).
  if (b.y < PITCH.y + BALL.radius) { b.y = PITCH.y + BALL.radius; b.vy = Math.abs(b.vy) * BALL.wallBounce; world.events.push('bounce'); }
  if (b.y > PITCH.y + PITCH.height - BALL.radius) { b.y = PITCH.y + PITCH.height - BALL.radius; b.vy = -Math.abs(b.vy) * BALL.wallBounce; world.events.push('bounce'); }
  if (b.x < PITCH.x + BALL.radius && !inMouth) { b.x = PITCH.x + BALL.radius; b.vx = Math.abs(b.vx) * BALL.wallBounce; world.events.push('bounce'); }
  if (b.x > PITCH.x + PITCH.width - BALL.radius && !inMouth) { b.x = PITCH.x + PITCH.width - BALL.radius; b.vx = -Math.abs(b.vx) * BALL.wallBounce; world.events.push('bounce'); }
  // Bola keluar lewat mulut gawang tapi belum melewati garis (nyangkut di tiang): pantulkan.
  if ((b.x < PITCH.x - GOAL_DEPTH || b.x > PITCH.x + PITCH.width + GOAL_DEPTH) && !inMouth) {
    b.x = clamp(b.x, PITCH.x - GOAL_DEPTH, PITCH.x + PITCH.width + GOAL_DEPTH);
  }

  // Sentuhan pemain pada bola bebas.
  const nowSpeed = Math.hypot(b.vx, b.vy);
  for (const p of world.players) {
    const reach = p.role === 'GK' ? 34 : 24;
    const d = distance(p.x, p.y, b.x, b.y);
    if (d >= reach) continue;
    if (b.passTo === p) { setCarrier(world, p); if (p.team === 'senja') world.controlled = p.index; break; }
    if (nowSpeed < BALL.catchSpeed) {
      setCarrier(world, p);
      if (p.team === 'fajar') autoSwitch(world);
      else world.controlled = p.index;
      break;
    }
    // Bola cepat memantul dari pemain (termasuk penyelamatan kiper).
    const nx = (b.x - p.x) / (d || 1);
    const ny = (b.y - p.y) / (d || 1);
    const dot = b.vx * nx + b.vy * ny;
    if (dot < 0) {
      b.vx = (b.vx - 2 * dot * nx) * 0.6;
      b.vy = (b.vy - 2 * dot * ny) * 0.6;
      b.x = p.x + nx * (reach + 1);
      b.y = p.y + ny * (reach + 1);
      world.events.push('bounce');
      break;
    }
  }
}

// --- Adegan screenshot (?shot=) ------------------------------------------

export function applyShot(world, shot) {
  world.frozen = true;
  if (shot === 'start') {
    world.phase = 'title';
    world.timeLeft = MATCH_SECONDS;
    world.score = { senja: 0, fajar: 0 };
    world.shots = { senja: 0, fajar: 0 };
    resetPositions(world, 'senja');
    return;
  }
  if (shot === 'play') {
    world.phase = 'play';
    world.timeLeft = 73;
    world.score = { senja: 1, fajar: 0 };
    world.shots = { senja: 6, fajar: 4 };
    resetPositions(world, 'senja');
    const fw = world.players.find((p) => p.team === 'senja' && p.role === 'FW');
    const df = world.players.find((p) => p.team === 'fajar' && p.role === 'DF' && p.number === 2);
    const gk = world.players.find((p) => p.team === 'fajar' && p.role === 'GK');
    if (fw) { fw.x = 612; fw.y = 298; fw.face = 0.3; world.controlled = fw.index; }
    if (df) { df.x = 702; df.y = 344; df.face = Math.PI; }
    if (gk) { gk.x = PITCH.x + PITCH.width - 24; gk.y = 300; }
    world.ball.carrier = null;
    world.ball.x = 648;
    world.ball.y = 262;
    world.ball.vx = 190;
    world.ball.vy = 55;
    world.ball.trail = [
      { x: 636, y: 258 }, { x: 624, y: 254 }, { x: 612, y: 250 },
      { x: 600, y: 246 }, { x: 588, y: 242 }, { x: 576, y: 238 },
    ];
    return;
  }
  if (shot === 'goal') {
    world.phase = 'goal';
    world.goalTimer = 2.2;
    world.goalScorer = 'senja';
    world.timeLeft = 88;
    world.score = { senja: 1, fajar: 0 };
    world.shots = { senja: 5, fajar: 3 };
    resetPositions(world, 'fajar');
    world.ball.carrier = null;
    world.ball.x = PITCH.x + PITCH.width + 8;
    world.ball.y = CENTER.y + 6;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.trail = [];
    spawnConfetti(world, PITCH.x + PITCH.width);
    return;
  }
  if (shot === 'end') {
    world.phase = 'end';
    world.timeLeft = 0;
    world.score = { senja: 2, fajar: 1 };
    world.shots = { senja: 9, fajar: 7 };
    resetPositions(world, 'senja');
  }
}

export function phaseLabel(world) {
  if (world.phase === 'title') return 'KICK-OFF';
  if (world.phase === 'goal') return 'GOOOL!';
  if (world.phase === 'end') return 'FULL TIME';
  if (world.paused) return 'JEDA';
  return 'BABAK BERJALAN';
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
