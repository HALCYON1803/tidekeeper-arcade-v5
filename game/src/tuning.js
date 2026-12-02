// TIDEKEEPER V3 — every number the rules run on, in one place.
//
// V5: Mara redrawn as the mysterious assassin keeper — near-black hooded
// cloak, cold amber rim light, two glowing eyes in the dark. Her palette
// lives in COLORS (maraCloak, maraRim, maraEye, ...); her drawn size is
// painter.js's business, her collision radius stays PLAYER.radius = 15 so
// the staged shots play exactly as V4's.
//
// The island is an ellipse in a 1280x720 sea; the lighthouse lamp sits at its
// heart. The tide is the clock: a full rise-and-fall lasts TIDE_PERIOD seconds,
// the beach shrinks as the water comes in, and salvage taken from the shallows
// at high tide pays TRIPLE.
//
// New in V3, all counted on screen: the ROGUE WAVE (a telegraphed surge lane
// every ~26s — clear the lane or lose a flame), HIT-STOP on kills, and a
// screen shake on boss hits. V2's counted systems stay: BOLTS (a real ammo
// reserve — firing spends one, salvage and wave clears refill it), LAMP_OIL
// (seconds of light left in the current flame — when it runs out a flame
// dies), and a named BOSS every BOSS_EVERY waves with BOSS_HITS hits.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const ISLAND = { cx: 640, cy: 430, rx: 330, ry: 185 };
export const LAMP = { x: 640, y: 318 };
export const LIGHTHOUSE = { x: 640, y: 398, w: 74, h: 96 };

export const TIDE_PERIOD = 48;
export const TIDE_HIGH = 0.72;
export const TIDE_DANGER = 0.86;

export const PLAYER = {
  radius: 15,
  speed: 265,
  fireCooldown: 0.16,
  heatPerShot: 21,
  heatCool: 34,
  overheatLock: 1.15,
  boltSpeed: 940,
  boltRadius: 6,
};

export const WRAITH = {
  radius: 17,
  baseSpeed: 62,
  speedPerWave: 9,
  spawnIntervalBase: 1.5,
  spawnIntervalMin: 0.42,
  quotaBase: 7,
  quotaPerWave: 3,
};

export const FLOTSAM = {
  radius: 14,
  value: 50,
  dangerValue: 150,
  drift: 14,
  maxOnSea: 6,
  spawnEvery: 2.6,
};

export const SCORE = {
  kill: 100,
  nearMissSave: 50,
  salvage: 50,
  dangerSalvage: 150,
  waveClear: 250,
  graze: 10,
  bossKill: 500,
  rogueDodge: 50,
};

export const COMBO = { perKill: 1, perSalvage: 1, step: 4, cap: 8 };
export const FLAMES_START = 3;

// --- V2: ammo, lamp oil, bosses ---------------------------------------------
export const BOLTS_START = 30;
export const BOLTS_MAX = 30;
export const BOLTS_PER_SALVAGE = 3;
export const BOLTS_PER_WAVE_CLEAR = 15;

export const FLAME_BURN_SECONDS = 16;
export const LAMP_OIL_MAX = 24;
export const OIL_PER_SALVAGE = 5;

export const BOSS_EVERY = 5;
export const BOSS_HITS = 3;
export const BOSS_NAMES = ['GALE-MOTHER RUE', 'THE DROWNED CHOIR', 'STORM-KING BRINE'];

// --- V6: WEAPON UPGRADES — bought with salvage, real rules -----------------
// Three levels, each a real change to how bolts fly. Lv1 is the standard
// bolt V1–V5 fired. Lv2 pierces: one bolt can kill two wraiths in a line.
// Lv3 fires twin bolts (two barrels, slight spread), each still piercing.
// Costs are paid from the salvage purse; the ledger receipts every purchase
// and the purse identity is salvageEarned − salvageSpent = salvage.
export const WEAPON = {
  levels: [
    { name: 'STANDARD BOLT', cost: 0, pierce: 0, bolts: 1 },
    { name: 'PIERCING BOLT', cost: 300, pierce: 1, bolts: 1 },
    { name: 'TWIN BOLT', cost: 600, pierce: 1, bolts: 2 },
  ],
};

// --- V6: THE SHOP — traps and an auto-turret, bought with salvage ---------
// A spike trap is laid at Mara's feet: the first ordinary wraith that steps
// on it dies (the boss is too big to trip it). A lamp turret is built where
// Mara stands: it aims itself at the nearest wraith in range and fires one
// bolt every 2 seconds. Turret bolts never break Mara's combo when they miss
// and never touch the boss — the boss fight stays hers alone. A turret is a
// consumable: it carries 20 rounds, then goes dark and must be rebuilt, so
// standing still can never farm the lamp safe behind it.
export const SHOP = {
  trapCost: 150,
  turretCost: 400,
  maxTraps: 4,
  maxTurrets: 2,
  trapRadius: 26,
  turretRange: 380,
  turretCooldown: 2.0,
  turretAmmo: 20,
};

// --- V6: THE DAILY WATCH — one claim per day of the keeper's watch --------
// Seven days, escalating. Each new game opens the next day of the watch;
// the day's reward can be claimed once — a second claim the same day pays 0.
// Flames and bolts are capped by their real reserves (5 flames, 30 bolts),
// so the ledger prints what was actually granted, never a promise.
export const WATCH = {
  maxFlames: 5,
  rewards: [
    { kind: 'flame', amount: 1, label: '+1 FLAME' },
    { kind: 'bolts', amount: 10, label: '+10 BOLTS' },
    { kind: 'salvage', amount: 50, label: '+50 SALVAGE' },
    { kind: 'salvage', amount: 100, label: '+100 SALVAGE' },
    { kind: 'flame', amount: 1, label: '+1 FLAME' },
    { kind: 'salvage', amount: 150, label: '+150 SALVAGE' },
    { kind: 'salvage', amount: 200, label: '+200 SALVAGE' },
  ],
};

// --- V3: the ROGUE WAVE — a telegraphed surge lane across the deck --------
// Every ROGUE_EVERY seconds of play a warning line marks a horizontal lane
// across the island for ROGUE_WARN_SECONDS; then the surge floods that lane
// for ROGUE_SURGE_SECONDS. Mara caught inside the lane when the surge hits
// loses a flame — step out of the lane and she weathers it. The Watch Bill
// prints the countdown and how many waves have been weathered.
export const ROGUE = {
  firstIn: 20,
  every: 26,
  warnSeconds: 3,
  surgeSeconds: 1.6,
  laneH: 110,
};

// --- V3: hit-stop — the world freezes for a beat on every kill ------------
export const HITSTOP = { kill: 0.06, bossKill: 0.12, bossHit: 0.05 };

export const COLORS = {
  seaDeep: '#06182e',
  sea: '#0a2a4a',
  seaLight: '#0f3a5e',
  foam: '#9fd8ef',
  sand: '#d9b380',
  sandWet: '#a97e4e',
  grass: '#3f7d4e',
  rock: '#5d6b7a',
  lamp: '#ffd166',
  lampHot: '#fff3c4',
  beam: '#ffe9a8',
  mara: '#ff8c42',
  maraDark: '#c85a1e',
  // V5 — Mara, the mysterious assassin keeper: a near-black hooded cloak in
  // the storm, the only warmth her lantern light and two cold amber eyes.
  // No cute palette anywhere: storm navy, charcoal, cold amber rim light.
  maraCloak: '#141a26',
  maraCloakEdge: '#2a3648',
  maraRim: '#ffc46b',
  maraShadow: '#070b12',
  maraEye: '#ffd166',
  maraScarf: '#232a36',
  maraSkin: '#c99a72',
  maraBelt: '#6b4a26',
  maraBoot: '#17100c',
  wraith: '#2b1d3a',
  wraithEye: '#ff4d6d',
  boss: '#4a1030',
  bossEye: '#ff2e63',
  crate: '#e8a33d',
  crateDark: '#8a5a16',
  hud: '#eaf6ff',
  hudDim: '#9db8cc',
  danger: '#ff5964',
  good: '#7dffb2',
  panel: 'rgba(4, 18, 34, 0.78)',
  panelSolid: '#041224',
  panelEdge: '#2a5a7a',
  rogueWarn: '#ff9f1c',
  rogueWater: '#4cc9f0',
};

export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  fire: ['Space'],
  start: ['Enter'],
  restart: ['KeyR'],
  pause: ['KeyP'],
  mute: ['KeyM'],
  bill: ['KeyT'],
  // V6 — the armoury and the watch: U upgrades the bolt, 1 lays a spike
  // trap, 2 builds a lamp turret, G claims today's Daily Watch reward.
  upgrade: ['KeyU'],
  trap: ['Digit1'],
  turret: ['Digit2'],
  watch: ['KeyG'],
};
