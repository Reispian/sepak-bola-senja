// Sepak Bola Senja — semua angka dan warna permainan di satu tempat.
// Senja FC (oranye) menyerang ke kanan, Fajar FC (teal) menyerang ke kiri.
export const VIEW = { width: 960, height: 600 };

export const SKY = { top: 0, bottom: 78 };
export const PITCH = { x: 60, y: 84, width: 840, height: 456 };
export const GOAL_HALF = 52; // setengah tinggi mulut gawang, dalam piksel
export const GOAL_DEPTH = 18; // kedalaman jaring di luar garis gawang

export const MATCH_SECONDS = 120;
export const GOAL_BANNER_SECONDS = 2.6;

export const TEAM = {
  senja: {
    key: 'senja',
    name: 'SENJA',
    full: 'Senja FC',
    color: '#ff7a1a',
    dark: '#c85a08',
    trim: '#ffd23f',
    attackX: 1, // menyerang ke kanan
    goalX: PITCH.x, // gawang yang dijaga (kiri)
    speedBonus: 1.0,
  },
  fajar: {
    key: 'fajar',
    name: 'FAJAR',
    full: 'Fajar FC',
    color: '#17a2a2',
    dark: '#0d6e6e',
    trim: '#9ff5e8',
    attackX: -1, // menyerang ke kiri
    goalX: PITCH.x + PITCH.width, // gawang yang dijaga (kanan)
    speedBonus: 1.1, // Fajar sedikit lebih cepat: lawannya menantang
  },
};

// Formasi 5 orang: posisi sebagai pecahan lapangan dari sisi gawang sendiri.
// GK nomor 1, DF 2 dan 3, MF 7, FW 9.
export const FORMATION = [
  { role: 'GK', number: 1, fx: 0.055, fy: 0.5, speed: 168 },
  { role: 'DF', number: 2, fx: 0.26, fy: 0.26, speed: 158 },
  { role: 'DF', number: 3, fx: 0.26, fy: 0.74, speed: 158 },
  { role: 'MF', number: 7, fx: 0.46, fy: 0.5, speed: 168 },
  { role: 'FW', number: 9, fx: 0.64, fy: 0.5, speed: 176 },
];

export const BALL = {
  radius: 8,
  // Tiap detik bola menyimpan ~62% kecepatannya (gesekan rumput).
  keepPerSecond: 0.62,
  wallBounce: 0.55, // pantulan di garis lapangan
  catchSpeed: 270, // di bawah ini bola pelan menempel ke pemain
  kickSpeed: 580,
  passSpeed: 430,
  shootSpeed: 640,
};

export const PLAYER = {
  radius: 15,
  dribbleGap: 22, // jarak bola di depan carrier
  kickCooldown: 0.35,
  stealChancePerSecond: 0.3, // peluang bek merebut bola carrier
  stealCooldown: 0.9,
  sprintMultiplier: 1.45,
  staminaDrain: 32, // per detik saat lari cepat
  staminaRegen: 16, // per detik saat tidak lari cepat
};

export const AI = {
  thinkMin: 0.12, // jeda pikir tiap pemain AI
  thinkMax: 0.2,
  shootDistance: 250, // carrier menembak bila sedekat ini ke gawang
  pressDistance: 42, // lawan sedekat ini = carrier tertekan, cari operan
  keeperAdvance: 230, // bola sedekat ini ke gawang, kiper maju
};

export const COLORS = {
  grassA: '#2f9e4f',
  grassB: '#2a8f47',
  line: 'rgba(255,255,255,0.92)',
  nightTop: '#241145',
  nightMid: '#6e2a55',
  nightLow: '#e8734a',
  stand: '#1c1440',
  panel: 'rgba(12,10,28,0.88)',
  panelEdge: '#e8b93c',
  gold: '#ffd23f',
  ink: '#ffffff',
  muted: '#cfc8e8',
};
