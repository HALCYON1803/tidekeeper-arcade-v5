// TIDEKEEPER V3's rules, in one file: Mara on a shrinking island, gale-wraiths
// hunting the lamp, flotsam to salvage, and the tide as the clock. Nothing here
// paints or sounds: it steps a plain state forward and reports what happened as
// events, so the screenshot scenes can stage it and the painter can read it.
//
// The loop, learned in ten seconds: move (WASD/arrows), aim (mouse), fire
// (click/Space). Wraiths fly at the lamp — shoot them. Crates drift in on the
// waves — walk over them. The tide rises and falls on a 48-second cycle: the
// beach shrinks as it rises, and salvage taken from the shallows at high tide
// pays TRIPLE. Chained kills and salvages raise the combo multiplier to x8; a
// missed bolt or a lost flame resets it. A wraith shot down inches from the
// lamp is a Near-Miss Save. Every point is written into the Salvage Ledger as
// a receipt, with a running audit count.
//
// V2 adds three counted systems on top of that loop:
//   1. The WATCH BILL — one page [T] before every wave, built from a single
//      plan object: how many wraiths, when each arrives, when high tide peaks,
//      when the lamp burns out, how many bolts are left.
//   2. BOLTS and LAMP OIL — firing spends a bolt (salvage and wave clears
//      refill it); the lamp burns oil every second (salvage tops it up) and
//      a flame dies when the oil runs out.
//   3. A named BOSS every 5 waves — 3 hits to break, with a panel that says
//      what it does next, in seconds.
import {
  BOLTS_MAX, BOLTS_PER_SALVAGE, BOLTS_PER_WAVE_CLEAR, BOLTS_START, BOSS_EVERY,
  BOSS_HITS, BOSS_NAMES, COMBO, COLORS, FLAME_BURN_SECONDS, FLAMES_START,
  FLOTSAM, HITSTOP, ISLAND, LAMP, LAMP_OIL_MAX, OIL_PER_SALVAGE, PLAYER,
  ROGUE, SCORE, SHOP, STEP, TIDE_HIGH, TIDE_PERIOD, VIEW, WATCH, WEAPON,
  WRAITH,
} from './tuning.js';
import { makeDice } from './dice.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_BILL = 'bill';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSED = 'paused';

export const EVENT_SHOOT = 'shoot';
export const EVENT_HIT = 'hit';
export const EVENT_GRAZE = 'graze';
export const EVENT_PICKUP = 'pickup';
export const EVENT_DANGER = 'danger';
export const EVENT_NEAR_MISS = 'nearmiss';
export const EVENT_HURT = 'hurt';
export const EVENT_WAVE_CLEAR = 'waveclear';
export const EVENT_HORN = 'horn';
export const EVENT_OVER = 'over';
export const EVENT_CLICK = 'click';
export const EVENT_BOSS = 'boss';
export const EVENT_BOSS_HIT = 'bosshit';
export const EVENT_FLAME_OUT = 'flameout';
export const EVENT_ROGUE_WARN = 'roguewarn';
export const EVENT_ROGUE_SWEEP = 'roguesweep';
export const EVENT_ROGUE_DODGED = 'roguedodged';
export const EVENT_COMBO_UP = 'comboup';
export const EVENT_UPGRADE = 'upgrade';
export const EVENT_BUY = 'buy';
export const EVENT_WATCH = 'watch';

let boltId = 1;

/** The island's ellipse at a given tide height (0 = low, 1 = high). */
function shoreEllipse(tide) {
  return { rx: ISLAND.rx - 95 * tide, ry: ISLAND.ry - 58 * tide };
}

function keepOnShore(p, tide, margin) {
  const { rx, ry } = shoreEllipse(tide);
  const dx = (p.x - ISLAND.cx) / (rx - margin);
  const dy = (p.y - ISLAND.cy) / (ry - margin);
  const d = Math.hypot(dx, dy);
  if (d > 1) {
    p.x = ISLAND.cx + (dx / d) * (rx - margin);
    p.y = ISLAND.cy + (dy / d) * (ry - margin);
  }
}

/** Combo chain length -> score multiplier, capped at x8. */
export function chainMultiplier(combo) {
  return Math.min(1 + Math.floor(combo / COMBO.step), COMBO.cap);
}

/** How many wraiths must die to clear `wave`. */
export function wraithQuota(wave) {
  return WRAITH.quotaBase + WRAITH.quotaPerWave * (wave - 1);
}

/** Seconds between spawns on `wave` at the current tide. */
export function spawnGap(wave, tide) {
  const base = Math.max(
    WRAITH.spawnIntervalMin,
    WRAITH.spawnIntervalBase - 0.09 * (wave - 1),
  );
  return tide > TIDE_HIGH ? base * 0.8 : base;
}

/** The boss name for a boss wave (cycles through the three names). */
export function bossNameFor(wave) {
  const cycle = Math.floor(wave / BOSS_EVERY) - 1;
  return BOSS_NAMES[((cycle % BOSS_NAMES.length) + BOSS_NAMES.length) % BOSS_NAMES.length];
}

/** Clock seconds -> "MM:SS" for the Watch Bill and the HUD. */
export function clockText(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

/**
 * The Watch Bill: ONE object holding the whole coming cycle, so the player
 * never has to remember anything. Built from live state — the arrival times
 * are the real spawn schedule, the tide time is the real tide phase, the lamp
 * time is the real oil left, the bolts are the real reserve.
 */
export function planWatchBill(sim, betweenWaves) {
  const s = sim.state;
  const wave = s.wave;
  const gap = spawnGap(wave, s.tide);
  const firstArrival = s.clock + s.lull + s.spawnTimer;
  const arrivals = [];
  for (let i = 0; i < 5; i += 1) arrivals.push(firstArrival + i * gap);
  const isBossWave = wave % BOSS_EVERY === 0;
  const wraithSpeed = WRAITH.baseSpeed + WRAITH.speedPerWave * (wave - 1);
  return {
    wave,
    wraiths: betweenWaves ? wraithQuota(wave) : Math.max(0, s.waveQuota - s.waveKills),
    boss: isBossWave ? bossNameFor(wave) : null,
    bossHits: isBossWave ? BOSS_HITS : 0,
    arrivals,
    arrivalGap: gap,
    highTideAt: s.clock + sim.secondsToHighTide(),
    highTideIn: sim.secondsToHighTide(),
    lampBurnsUntil: s.clock + s.lampOil,
    lampSeconds: s.lampOil,
    bolts: s.ammo,
    boltsMax: BOLTS_MAX,
    flames: s.flames,
    clock: s.clock,
    // V3: the difficulty ramp, in numbers — how fast this wave's wraiths
    // fly, and when the next rogue wave is due (plus how many were dodged).
    wraithSpeed,
    rogueNextIn: s.roguePhase === 'idle' ? s.rogueTimer : 0,
    roguePhase: s.roguePhase,
    rogueDodged: s.rogueDodged,
    rogueCount: s.rogueCount,
    // V6: the armoury and the purse, so the bill can print the shop.
    weaponLv: s.weaponLv,
    weaponName: WEAPON.levels[s.weaponLv - 1].name,
    weaponNextCost: s.weaponLv >= WEAPON.levels.length ? 0 : WEAPON.levels[s.weaponLv].cost,
    weaponNextName: s.weaponLv >= WEAPON.levels.length ? 'MAX' : WEAPON.levels[s.weaponLv].name,
    salvage: s.salvage,
    traps: s.traps.length,
    turrets: s.turrets.length,
    watchDay: s.watch.day,
    watchStreak: s.watch.streak,
    watchClaimed: s.watch.claimed,
    watchLabel: s.watch.lastLabel,
  };
}

/** What the boss does next, in numbers the panel can print. */
export function bossIntent(w) {
  const dist = Math.hypot(w.x - LAMP.x, w.y - LAMP.y);
  const arrivalIn = dist / Math.max(1, w.speed);
  if (w.mode === 'sweep') {
    return { action: 'SWEEPING — DODGES BOLTS', seconds: w.modeTimer, arrivalIn };
  }
  return { action: 'DIVING AT THE LAMP', seconds: w.modeTimer, arrivalIn };
}

export class TideSim {
  constructor(seed = 20261201) {
    this.seed = seed;
    this.best = 0;
    // V6 — the Daily Watch streak survives across resets, like the best
    // score: each new game opens the next day of the watch.
    this.watchStreak = 1;
    this.reset();
  }

  reset() {
    this.dice = makeDice(this.seed);
    this.state = {
      screen: SCREEN_TITLE,
      time: 0,
      clock: 0,
      tidePhase: 0.12,
      tide: 0,
      score: 0,
      flames: FLAMES_START,
      ammo: BOLTS_START,
      lampOil: FLAME_BURN_SECONDS,
      wave: 1,
      combo: 0,
      bestCombo: 0,
      heat: 0,
      overheat: 0,
      fireTimer: 0,
      shots: 0,
      hits: 0,
      kills: 0,
      salvaged: 0,
      dangerSalvaged: 0,
      nearMisses: 0,
      grazes: 0,
      bossKills: 0,
      waveKills: 0,
      waveQuota: wraithQuota(1),
      spawnTimer: 1.2,
      flotsamTimer: 1.0,
      lull: 0,
      shake: 0,
      flash: 0,
      hitStop: 0,
      roguePhase: 'idle',
      rogueTimer: ROGUE.firstIn,
      rogueLaneY: ISLAND.cy,
      rogueCount: 0,
      rogueDodged: 0,
      rogueCaught: false,
      bossSpawned: false,
      bill: null,
      // V6 — the purse and the armoury. Salvage is a real currency now, not
      // just points: crates and the Daily Watch earn it, the weapon shop and
      // the trap/turret shop spend it, and the identity
      //   salvage = salvageEarned − salvageSpent
      // holds at every frame (the probe checks it). Traps and turrets live
      // on the island; their kills are counted separately in the ledger.
      salvage: 0,
      salvageEarned: 0,
      salvageSpent: 0,
      weaponLv: 1,
      weaponSpent: 0,
      traps: [],
      turrets: [],
      trapKills: 0,
      turretKills: 0,
      turretShots: 0,
      turretHits: 0,
      watch: {
        day: ((this.watchStreak - 1) % WATCH.rewards.length) + 1,
        streak: this.watchStreak,
        claimed: false,
        salvage: 0,
        flames: 0,
        bolts: 0,
        lastLabel: '—',
      },
      player: { x: ISLAND.cx, y: ISLAND.cy + 60, aim: -Math.PI / 2, moving: false },
      bolts: [],
      wraiths: [],
      crates: [],
      particles: [],
      popups: [],
      ledger: [],
      receipts: 0,
      finalStats: null,
    };
    this.updateTide();
    this.stageTitleAmbient();
  }

  /** A few wraiths circling the isle and crates bobbing, so the title is alive. */
  stageTitleAmbient() {
    const s = this.state;
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      s.wraiths.push({
        x: ISLAND.cx + Math.cos(a) * 430,
        y: ISLAND.cy + Math.sin(a) * 250,
        angle: a,
        orbit: 430,
        speed: 0.25 + i * 0.03,
        radius: WRAITH.radius,
        ambient: true,
        boss: false,
        minLamp: 999,
        grazedBy: 0,
        wobble: this.dice.range(0, Math.PI * 2),
      });
    }
    for (let i = 0; i < 3; i += 1) {
      const a = this.dice.angle();
      s.crates.push(this.makeCrate(a, 1.15 + i * 0.12));
    }
  }

  updateTide() {
    const s = this.state;
    s.tide = 0.5 - 0.5 * Math.cos(s.tidePhase * Math.PI * 2);
  }

  /** Seconds until the next high tide (the tide peaks at phase 0.5). */
  secondsToHighTide() {
    const p = this.state.tidePhase % 1;
    const ahead = p < 0.5 ? 0.5 - p : 1.5 - p;
    return ahead * TIDE_PERIOD;
  }

  /** The live boss, if one is on the field. */
  boss() {
    return this.state.wraiths.find((w) => w.boss) || null;
  }

  startGame() {
    const best = this.best;
    this.reset();
    this.best = best;
    // V6 — the next game opens the next day of the watch.
    this.watchStreak += 1;
    this.state.screen = SCREEN_BILL;
    this.state.bill = planWatchBill(this, true);
  }

  /** Leave the Watch Bill and play the wave it describes. */
  beginWave() {
    this.state.screen = SCREEN_PLAY;
  }

  /** Open the Watch Bill mid-wave (the game freezes behind it). */
  openBill() {
    if (this.state.screen !== SCREEN_PLAY) return;
    this.state.bill = planWatchBill(this, false);
    this.state.screen = SCREEN_BILL;
  }

  toTitle() {
    this.reset();
  }

  addLedger(text, pts) {
    const s = this.state;
    s.ledger.push({ text, pts, total: s.score });
    if (s.ledger.length > 40) s.ledger.shift();
    s.receipts += 1;
  }

  addScore(base, text, x, y, color) {
    const s = this.state;
    const mult = chainMultiplier(s.combo);
    const pts = base * mult;
    s.score += pts;
    s.popups.push({ x, y, text: `${text} +${pts}`, life: 1.1, color: color || COLORS.hud });
    this.addLedger(`${text} x${mult}`, pts);
    return pts;
  }

  // --- V6: the purse. Every earn and spend goes through here, so the
  // identity salvage = salvageEarned − salvageSpent holds at every frame. ---
  earnSalvage(amount) {
    const s = this.state;
    s.salvage += amount;
    s.salvageEarned += amount;
  }

  /** Spend from the purse; false when the purse is short — no negative money. */
  spendSalvage(amount) {
    const s = this.state;
    if (s.salvage < amount) return false;
    s.salvage -= amount;
    s.salvageSpent += amount;
    return true;
  }

  /** The next weapon level's price, or 0 when the bolt is already maxed. */
  weaponNextCost() {
    const s = this.state;
    return s.weaponLv >= WEAPON.levels.length ? 0 : WEAPON.levels[s.weaponLv].cost;
  }

  /** Buy the next bolt level [U]. Null when maxed or the purse is short. */
  buyWeapon() {
    const s = this.state;
    if (s.weaponLv >= WEAPON.levels.length) return null;
    const next = WEAPON.levels[s.weaponLv];
    if (!this.spendSalvage(next.cost)) return null;
    s.weaponLv += 1;
    s.weaponSpent += next.cost;
    this.addLedger(`BOLT Lv${s.weaponLv} — ${next.name} −${next.cost}`, 0);
    s.popups.push({
      x: s.player.x, y: s.player.y - 40,
      text: `BOLT Lv${s.weaponLv} — ${next.name}!`, life: 1.4, color: COLORS.lamp,
    });
    return EVENT_UPGRADE;
  }

  /** Lay a spike trap at Mara's feet [1]. One ordinary wraith dies on it. */
  buyTrap() {
    const s = this.state;
    if (s.traps.length >= SHOP.maxTraps) return null;
    if (!this.spendSalvage(SHOP.trapCost)) return null;
    s.traps.push({ x: s.player.x, y: s.player.y, radius: SHOP.trapRadius, armed: true });
    this.addLedger(`SPIKE TRAP SET −${SHOP.trapCost}`, 0);
    s.popups.push({
      x: s.player.x, y: s.player.y - 40,
      text: 'SPIKE TRAP SET!', life: 1.2, color: COLORS.good,
    });
    return EVENT_BUY;
  }

  /** Build a lamp turret where Mara stands [2]. It aims and fires itself. */
  buyTurret() {
    const s = this.state;
    if (s.turrets.length >= SHOP.maxTurrets) return null;
    if (!this.spendSalvage(SHOP.turretCost)) return null;
    // V6: a turret is a consumable, not a permanent win button — it carries
    // SHOP.turretAmmo shots, then goes dark and must be rebuilt. Without
    // this, a turret defends the lamp forever while Mara stands still, and
    // the game-over shot can never be staged at wave 5.
    s.turrets.push({
      x: s.player.x, y: s.player.y,
      cooldown: 0, angle: -Math.PI / 2, range: SHOP.turretRange,
      shotsLeft: SHOP.turretAmmo, spent: false,
    });
    this.addLedger(`LAMP TURRET BUILT −${SHOP.turretCost}`, 0);
    s.popups.push({
      x: s.player.x, y: s.player.y - 40,
      text: 'LAMP TURRET BUILT!', life: 1.2, color: COLORS.good,
    });
    return EVENT_BUY;
  }

  /**
   * Claim today's Daily Watch reward [G]. Once per day of the watch: a
   * second claim the same day pays 0 and returns null. The ledger prints
   * what was actually granted (flames/bolts are capped by their reserves).
   */
  claimWatch() {
    const s = this.state;
    const w = s.watch;
    if (w.claimed) return null;
    const reward = WATCH.rewards[w.day - 1];
    let granted = 0;
    if (reward.kind === 'salvage') {
      this.earnSalvage(reward.amount);
      granted = reward.amount;
      w.salvage += granted;
    } else if (reward.kind === 'flame') {
      granted = Math.min(reward.amount, WATCH.maxFlames - s.flames);
      s.flames += granted;
      w.flames += granted;
    } else {
      granted = Math.min(reward.amount, BOLTS_MAX - s.ammo);
      s.ammo += granted;
      w.bolts += granted;
    }
    w.claimed = true;
    const label = reward.kind === 'salvage' ? `+${granted} SALVAGE`
      : reward.kind === 'flame' ? `+${granted} FLAME`
      : `+${granted} BOLTS`;
    w.lastLabel = label;
    this.addLedger(`DAILY WATCH — DAY ${w.day} · ${label} ✓ CLAIMED`, 0);
    s.popups.push({
      x: s.player.x, y: s.player.y - 40,
      text: `DAILY WATCH — DAY ${w.day} · ${label}!`, life: 1.6, color: COLORS.good,
    });
    return EVENT_WATCH;
  }

  /** Staging helper: set the watch to a given day, then claim it. */
  stageWatch(day) {
    const s = this.state;
    s.watch.day = day;
    s.watch.streak = day;
    s.watch.claimed = false;
    return this.claimWatch();
  }

  burst(x, y, color, n, speed) {
    const s = this.state;
    for (let i = 0; i < n; i += 1) {
      const a = this.dice.angle();
      const v = this.dice.range(speed * 0.3, speed);
      s.particles.push({
        x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: this.dice.range(0.3, 0.7), maxLife: 0.7,
        color, size: this.dice.range(2, 5),
      });
    }
  }

  makeCrate(angle, radiusScale) {
    const { rx, ry } = shoreEllipse(0);
    return {
      x: ISLAND.cx + Math.cos(angle) * rx * radiusScale,
      y: ISLAND.cy + Math.sin(angle) * ry * radiusScale * 0.9 + 30,
      angle,
      radius: FLOTSAM.radius,
      bob: this.dice.range(0, Math.PI * 2),
      kind: this.dice.pick(['crate', 'barrel', 'chest']),
      value: FLOTSAM.value,
    };
  }

  spawnWraith() {
    const s = this.state;
    // A boss wave opens with its boss, first arrival, by name.
    if (s.wave % BOSS_EVERY === 0 && !s.bossSpawned) {
      s.bossSpawned = true;
      const angle = this.dice.angle();
      const r = this.dice.range(520, 600);
      s.wraiths.push({
        x: ISLAND.cx + Math.cos(angle) * r,
        y: Math.min(VIEW.height - 30, ISLAND.cy + Math.sin(angle) * r * 0.62),
        angle,
        speed: WRAITH.baseSpeed * 0.8 + WRAITH.speedPerWave * (s.wave - 1) * 0.5,
        radius: 34,
        ambient: false,
        boss: true,
        name: bossNameFor(s.wave),
        hp: BOSS_HITS,
        maxHp: BOSS_HITS,
        mode: 'dive',
        modeTimer: 4,
        minLamp: 999,
        grazedBy: 0,
        wobble: this.dice.range(0, Math.PI * 2),
      });
      return EVENT_BOSS;
    }
    const angle = this.dice.angle();
    const r = this.dice.range(520, 600);
    const speed = WRAITH.baseSpeed + WRAITH.speedPerWave * (s.wave - 1) + this.dice.range(-6, 14);
    s.wraiths.push({
      x: ISLAND.cx + Math.cos(angle) * r,
      y: Math.min(VIEW.height - 30, ISLAND.cy + Math.sin(angle) * r * 0.62),
      angle,
      speed,
      radius: WRAITH.radius,
      ambient: false,
      boss: false,
      minLamp: 999,
      grazedBy: 0,
      wobble: this.dice.range(0, Math.PI * 2),
    });
    return null;
  }

  spawnCrate() {
    const s = this.state;
    if (s.crates.length >= FLOTSAM.maxOnSea) return;
    const angle = this.dice.angle();
    s.crates.push(this.makeCrate(angle, this.dice.range(1.05, 1.45)));
  }

  /**
   * Fire at (aimX, aimY). Costs 1 bolt of ammo, whatever the level. V6: the
   * bolt's level is real — Lv2 pierces one wraith in a line, Lv3 fires twin
   * bolts on a slight spread, each still piercing. `pierce` counts how many
   * wraiths the bolt may still pass through; `hit` is the wraiths it already
   * killed, so a piercing bolt never kills the same wraith twice.
   */
  fireBolt(aimX, aimY) {
    const s = this.state;
    if (s.ammo <= 0) return null;
    const p = s.player;
    const level = WEAPON.levels[s.weaponLv - 1];
    const baseAngle = Math.atan2(aimY - p.y, aimX - p.x);
    // V6: a twin shot is two bolts on nearly the same line — ±0.02 rad, so
    // both usually strike the aimed wraith at combat range and the combo
    // survives the upgrade. The wider 0.055 spread doubled the miss rate
    // and halved the score; the two trails are still visibly separate.
    const spread = level.bolts > 1 ? 0.02 : 0;
    for (let i = 0; i < level.bolts; i += 1) {
      const a = baseAngle + (level.bolts > 1 ? (i === 0 ? -spread : spread) : 0);
      s.bolts.push({
        id: boltId,
        x: p.x, y: p.y,
        vx: Math.cos(a) * PLAYER.boltSpeed,
        vy: Math.sin(a) * PLAYER.boltSpeed,
        life: 0.85,
        radius: PLAYER.boltRadius,
        pierce: level.pierce,
        hit: [],
        turret: false,
      });
      boltId += 1;
    }
    s.ammo -= 1;
    s.fireTimer = PLAYER.fireCooldown;
    s.heat += PLAYER.heatPerShot;
    s.shots += 1;
    if (s.heat >= 100) {
      s.heat = 100;
      s.overheat = PLAYER.overheatLock;
    }
    return EVENT_SHOOT;
  }

  /** A turret's own shot: same bolt, no ammo, no heat, no combo on a miss. */
  turretFire(turret, tx, ty) {
    const s = this.state;
    const a = Math.atan2(ty - turret.y, tx - turret.x);
    s.bolts.push({
      id: boltId,
      x: turret.x, y: turret.y,
      vx: Math.cos(a) * PLAYER.boltSpeed,
      vy: Math.sin(a) * PLAYER.boltSpeed,
      life: 0.85,
      radius: PLAYER.boltRadius,
      pierce: 0,
      hit: [],
      turret: true,
    });
    boltId += 1;
    s.turretShots += 1;
    // V6: each shot spends one of the turret's own rounds. The last round
    // leaves the turret dark — it still stands on the island, but it will
    // never fire again until Mara builds another.
    turret.shotsLeft -= 1;
    if (turret.shotsLeft <= 0 && !turret.spent) {
      turret.spent = true;
      this.addLedger('TURRET SPENT', 0);
    }
  }

  /** Kill a wraith, receipted under its cause: bolt, trap or turret. */
  killWraith(w, index, cause = 'bolt') {
    const s = this.state;
    s.wraiths.splice(index, 1);
    s.kills += 1;
    // V6: hits are NOT counted here — a trap or turret kill is not one of
    // Mara's shots, and a piercing bolt killing two wraiths is still one
    // hit. The bolt-collision site counts Mara's first touch per bolt, so
    // accuracy can never pass 100%.
    if (cause === 'trap') s.trapKills += 1;
    if (cause === 'turret') s.turretKills += 1;
    s.waveKills += 1;
    s.combo += COMBO.perKill;
    if (s.combo > s.bestCombo) s.bestCombo = s.combo;
    this.burst(w.x, w.y, COLORS.wraithEye, 20, 190);
    this.burst(w.x, w.y, COLORS.lamp, 10, 120);
    // V3: a shockwave ring marks every kill, and the world freezes a beat.
    s.particles.push({
      x: w.x, y: w.y, vx: 0, vy: 0, life: 0.4, maxLife: 0.4,
      color: COLORS.lamp, size: 3, ring: true, maxR: 90,
    });
    s.hitStop = w.boss ? HITSTOP.bossKill : HITSTOP.kill;
    const events = [];
    // V3: the combo multiplier stepped up on this kill — chime for it.
    if (chainMultiplier(s.combo) > chainMultiplier(s.combo - COMBO.perKill)) events.push(EVENT_COMBO_UP);
    if (w.boss) {
      s.bossKills += 1;
      this.burst(w.x, w.y, COLORS.bossEye, 40, 300);
      this.addScore(SCORE.bossKill, 'BOSS DOWN', w.x, w.y - 18, COLORS.good);
      s.popups.push({
        x: ISLAND.cx, y: 190,
        text: `${w.name} DOWN  +${SCORE.bossKill * chainMultiplier(s.combo)}`, life: 1.8, color: COLORS.good,
      });
    } else {
      // V6: the kill is receipted under its cause, so the ledger can prove
      // the trap and the turret actually work.
      const label = cause === 'trap' ? 'TRAP KILL' : cause === 'turret' ? 'TURRET KILL' : 'WRAITH DOWN';
      this.addScore(SCORE.kill, label, w.x, w.y - 18, COLORS.good);
    }
    if (w.minLamp < 90) {
      s.nearMisses += 1;
      this.addScore(SCORE.nearMissSave, 'NEAR-MISS SAVE', w.x, w.y + 8, COLORS.lamp);
      events.push(EVENT_NEAR_MISS);
    }
    if (s.waveKills >= s.waveQuota) events.push(...this.clearWave());
    return events;
  }

  clearWave() {
    const s = this.state;
    const bonus = SCORE.waveClear * s.wave;
    s.score += bonus;
    this.addLedger(`WAVE ${s.wave} CLEAR`, bonus);
    s.popups.push({
      x: ISLAND.cx, y: 190,
      text: `WAVE ${s.wave} CLEAR  +${bonus}`, life: 1.6, color: COLORS.good,
    });
    s.ammo = Math.min(BOLTS_MAX, s.ammo + BOLTS_PER_WAVE_CLEAR);
    s.wave += 1;
    s.waveKills = 0;
    s.waveQuota = wraithQuota(s.wave);
    s.bossSpawned = false;
    s.lull = 2.5;
    s.spawnTimer = 1.4;
    // The next wave starts on the Watch Bill, not mid-flight.
    s.bill = planWatchBill(this, true);
    s.screen = SCREEN_BILL;
    return [EVENT_WAVE_CLEAR, EVENT_HORN];
  }

  /** A flame dies — by wraith strike, by the oil running out, or by the rogue wave. */
  loseFlame(struckByBoss, cause) {
    const s = this.state;
    s.flames -= 1;
    s.combo = 0;
    s.shake = 0.5;
    s.flash = 0.35;
    this.burst(LAMP.x, LAMP.y, COLORS.danger, 22, 260);
    const struckText = cause || (struckByBoss ? 'BOSS STRUCK THE LAMP!' : 'LAMP STRUCK!');
    this.addLedger(struckText, 0);
    s.popups.push({
      x: LAMP.x, y: LAMP.y - 60,
      text: cause || (struckByBoss ? 'THE BOSS STRUCK THE LAMP!' : 'THE LAMP IS STRUCK!'), life: 1.4, color: COLORS.danger,
    });
    if (s.flames <= 0) return this.gameOver();
    s.lampOil = FLAME_BURN_SECONDS;
    return [EVENT_HURT];
  }

  gameOver() {
    const s = this.state;
    s.screen = SCREEN_OVER;
    const accuracy = s.shots === 0 ? 0 : Math.round((s.hits / s.shots) * 100);
    s.finalStats = {
      score: s.score, wave: s.wave, bestCombo: s.bestCombo,
      kills: s.kills, salvaged: s.salvaged, accuracy, receipts: s.receipts,
      bossKills: s.bossKills,
      // V6 — the armoury and the purse, for the game-over panel.
      weaponLv: s.weaponLv,
      weaponName: WEAPON.levels[s.weaponLv - 1].name,
      traps: s.traps.length, turrets: s.turrets.length,
      trapKills: s.trapKills, turretKills: s.turretKills,
      salvage: s.salvage, salvageEarned: s.salvageEarned, salvageSpent: s.salvageSpent,
      watchDay: s.watch.day, watchLabel: s.watch.lastLabel,
    };
    if (s.score > this.best) this.best = s.score;
    return [EVENT_HURT, EVENT_OVER];
  }

  /**
   * Step the world one fixed step. `input` is {axis, aim, firing, queue} or
   * null for a staged scene. Returns the events that happened, for sounds
   * and the HUD. Only PLAY advances the clock, the tide and the lamp oil;
   * every screen advances animation time so the sea stays alive.
   */
  step(dt, input) {
    const s = this.state;
    const events = [];
    s.time += dt;
    if (s.shake > 0) s.shake = Math.max(0, s.shake - dt);
    if (s.flash > 0) s.flash = Math.max(0, s.flash - dt);
    if (s.overheat > 0) s.overheat = Math.max(0, s.overheat - dt);
    if (s.fireTimer > 0) s.fireTimer = Math.max(0, s.fireTimer - dt);
    s.heat = Math.max(0, s.heat - PLAYER.heatCool * dt);

    for (const p of s.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
      p.life -= dt;
    }
    s.particles = s.particles.filter((p) => p.life > 0);
    for (const p of s.popups) {
      p.y -= 34 * dt;
      p.life -= dt;
    }
    s.popups = s.popups.filter((p) => p.life > 0);
    for (const c of s.crates) c.bob += dt * 2;

    // V3 hit-stop: the world holds its breath for a beat after a kill.
    // Particles and popups already drifted above, so the freeze reads as impact.
    if (s.hitStop > 0) {
      s.hitStop = Math.max(0, s.hitStop - dt);
      return events;
    }

    if (s.screen === SCREEN_TITLE) {
      for (const w of s.wraiths) {
        w.angle += w.speed * dt * 0.4;
        w.x = ISLAND.cx + Math.cos(w.angle) * w.orbit;
        w.y = ISLAND.cy + Math.sin(w.angle) * w.orbit * 0.58;
      }
      return events;
    }
    if (s.screen !== SCREEN_PLAY) return events;

    // --- The clock: tide, game clock, lamp oil ---
    s.clock += dt;
    s.tidePhase = (s.tidePhase + dt / TIDE_PERIOD) % 1;
    this.updateTide();
    s.lampOil -= dt;
    if (s.lampOil <= 0) {
      events.push(...this.loseFlame(false));
      events.push(EVENT_FLAME_OUT);
      if (s.screen !== SCREEN_PLAY) return events;
    }

    // --- V3: the rogue wave — warn, surge, reset ---
    if (s.roguePhase === 'idle') {
      s.rogueTimer -= dt;
      if (s.rogueTimer <= 0) {
        s.roguePhase = 'warn';
        s.rogueTimer = ROGUE.warnSeconds;
        // The lane is a horizontal band across the island, somewhere Mara
        // can step out of in three seconds.
        s.rogueLaneY = ISLAND.cy + this.dice.range(-80, 90);
        s.rogueCaught = false;
        events.push(EVENT_ROGUE_WARN);
      }
    } else if (s.roguePhase === 'warn') {
      s.rogueTimer -= dt;
      if (s.rogueTimer <= 0) {
        s.roguePhase = 'surge';
        s.rogueTimer = ROGUE.surgeSeconds;
        events.push(EVENT_ROGUE_SWEEP);
      }
    } else {
      s.rogueTimer -= dt;
      // Caught in the lane while the surge is running: a flame dies.
      const mara = s.player;
      if (!s.rogueCaught && Math.abs(mara.y - s.rogueLaneY) < ROGUE.laneH / 2) {
        s.rogueCaught = true;
        events.push(...this.loseFlame(false, 'ROGUE WAVE TOOK A FLAME!'));
        if (s.screen !== SCREEN_PLAY) return events;
      }
      if (s.rogueTimer <= 0) {
        s.roguePhase = 'idle';
        s.rogueTimer = ROGUE.every;
        s.rogueCount += 1;
        if (!s.rogueCaught) {
          s.rogueDodged += 1;
          this.addScore(SCORE.rogueDodge, 'ROGUE WAVE DODGED', mara.x, mara.y - 30, COLORS.good);
          events.push(EVENT_ROGUE_DODGED);
        }
      }
    }

    // --- Mara moves ---
    const p = s.player;
    if (input) {
      const a = input.axis;
      p.x += a.x * PLAYER.speed * dt;
      p.y += a.y * PLAYER.speed * dt;
      p.moving = a.x !== 0 || a.y !== 0;
      p.aim = Math.atan2(input.aim.y - p.y, input.aim.x - p.x);
      keepOnShore(p, s.tide, 26);
      if (input.firing && s.fireTimer <= 0 && s.overheat <= 0) {
        const fired = this.fireBolt(input.aim.x, input.aim.y);
        if (fired) events.push(fired);
      }
    }

    // --- Spawning ---
    if (s.lull > 0) {
      s.lull -= dt;
    } else {
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        const bossEvent = this.spawnWraith();
        if (bossEvent) events.push(bossEvent);
        s.spawnTimer = spawnGap(s.wave, s.tide);
      }
    }
    s.flotsamTimer -= dt;
    if (s.flotsamTimer <= 0) {
      this.spawnCrate();
      s.flotsamTimer = FLOTSAM.spawnEvery + this.dice.range(0, 1.2);
    }

    // --- Crates wash ashore: they drift toward the island until they rest
    // at the CURRENT waterline (the tide shrinks the island, so the line
    // moves), so every crate is eventually reachable on foot. ---
    for (const c of s.crates) {
      const { rx, ry } = shoreEllipse(s.tide);
      const nx = (c.x - ISLAND.cx) / rx;
      const ny = (c.y - ISLAND.cy) / ry;
      if (Math.hypot(nx, ny) > 0.92) {
        const d = Math.hypot(c.x - ISLAND.cx, c.y - ISLAND.cy) || 1;
        c.x += ((ISLAND.cx - c.x) / d) * FLOTSAM.drift * dt;
        c.y += ((ISLAND.cy - c.y) / d) * FLOTSAM.drift * dt;
      }
    }

    // --- Wraiths hunt the lamp; the boss dives and sweeps in turns ---
    for (let i = s.wraiths.length - 1; i >= 0; i -= 1) {
      const w = s.wraiths[i];
      if (w.ambient) continue;
      w.wobble += dt * 3;
      const dx = LAMP.x - w.x;
      const dy = LAMP.y - w.y;
      const d = Math.hypot(dx, dy) || 1;
      const wob = Math.sin(w.wobble) * 0.35;
      const nx = dx / d;
      const ny = dy / d;
      const px = -ny * wob;
      const py = nx * wob;
      const tideBoost = s.tide > TIDE_HIGH ? 1.18 : 1;
      if (w.boss) {
        // Boss cycle: 4s dive at the lamp, 2s sweep sideways dodging bolts.
        w.modeTimer -= dt;
        if (w.modeTimer <= 0) {
          w.mode = w.mode === 'dive' ? 'sweep' : 'dive';
          w.modeTimer = w.mode === 'dive' ? 4 : 2;
        }
        if (w.mode === 'dive') {
          w.x += (nx + px * 0.4) * w.speed * tideBoost * dt;
          w.y += (ny + py * 0.4) * w.speed * tideBoost * dt;
        } else {
          w.x += px * w.speed * 1.4 * dt;
          w.y += py * w.speed * 1.4 * dt;
        }
      } else {
        w.x += (nx + px) * w.speed * tideBoost * dt;
        w.y += (ny + py) * w.speed * tideBoost * dt;
      }
      const lampDist = Math.hypot(w.x - LAMP.x, w.y - LAMP.y);
      if (lampDist < w.minLamp) w.minLamp = lampDist;
      // V6: a spike trap kills the first ordinary wraith that steps on it.
      // The boss is too big to trip one. A trapped wraith is gone from the
      // field, so the lamp-strike check below must not run on it.
      let trapped = false;
      if (!w.boss) {
        for (const t of s.traps) {
          if (t.armed && Math.hypot(w.x - t.x, w.y - t.y) < t.radius + w.radius) {
            t.armed = false;
            this.burst(t.x, t.y, COLORS.lamp, 12, 160);
            events.push(...this.killWraith(w, i, 'trap'));
            trapped = true;
            break;
          }
        }
      }
      if (trapped) {
        if (s.screen !== SCREEN_PLAY) return events;
        continue;
      }
      if (lampDist < 30) {
        events.push(...this.loseFlame(!!w.boss));
        s.wraiths.splice(i, 1);
        if (s.screen !== SCREEN_PLAY) return events;
      }
    }

    // --- V6: lamp turrets — aim themselves at the nearest wraith in range
    // and fire one bolt every 2 seconds. They never touch the boss, and
    // their bolts never break Mara's combo when they miss. ---
    for (const t of s.turrets) {
      t.cooldown -= dt;
      let target = null;
      let bestD = Infinity;
      for (const w of s.wraiths) {
        if (w.ambient || w.boss) continue;
        const d = Math.hypot(w.x - t.x, w.y - t.y);
        if (d < t.range && d < bestD) {
          bestD = d;
          target = w;
        }
      }
      if (target) {
        const flight = bestD / PLAYER.boltSpeed;
        const dx = LAMP.x - target.x;
        const dy = LAMP.y - target.y;
        const dl = Math.hypot(dx, dy) || 1;
        const px = target.x + (dx / dl) * target.speed * flight;
        const py = target.y + (dy / dl) * target.speed * flight;
        t.angle = Math.atan2(py - t.y, px - t.x);
        // A spent turret still tracks its target — it is out of rounds,
        // not blind — but it never fires again.
        if (t.cooldown <= 0 && !t.spent) {
          this.turretFire(t, px, py);
          t.cooldown = SHOP.turretCooldown;
        }
      }
    }

    // --- Bolts fly ---
    for (let i = s.bolts.length - 1; i >= 0; i -= 1) {
      const b = s.bolts[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      let dead = b.life <= 0 || b.x < -20 || b.x > VIEW.width + 20 || b.y < -20 || b.y > VIEW.height + 20;
      if (!dead) {
        for (let j = s.wraiths.length - 1; j >= 0; j -= 1) {
          const w = s.wraiths[j];
          if (w.ambient) continue;
          const d = Math.hypot(b.x - w.x, b.y - w.y);
          if (d < b.radius + w.radius) {
            // V6: a turret's bolt flies straight past the boss — the boss
            // fight stays Mara's alone. A piercing bolt never kills the
            // same wraith twice.
            if (b.turret && w.boss) continue;
            if (b.hit.indexOf(w) !== -1) continue;
            if (w.boss) {
              w.hp -= 1;
              s.hits += 1;
              this.burst(w.x, w.y, COLORS.bossEye, 10, 200);
              // V3: a boss hit shakes the screen and stops time a beat.
              s.shake = Math.max(s.shake, 0.35);
              s.hitStop = HITSTOP.bossHit;
              if (w.hp <= 0) {
                events.push(EVENT_HIT);
                events.push(...this.killWraith(w, j));
              } else {
                events.push(EVENT_BOSS_HIT);
                // V3: the hits-left popup hangs BELOW the boss, never up in
                // the score's row — V2 drew it above and it covered the score.
                s.popups.push({ x: w.x, y: w.y + 92, text: `${w.name} — ${w.hp} HIT${w.hp > 1 ? 'S' : ''} LEFT`, life: 1.0, color: COLORS.bossEye });
              }
              dead = true;
              break;
            } else {
              b.hit.push(w);
              if (b.turret) s.turretHits += 1;
              // V6: one of Mara's bolts counts one hit, however many wraiths
              // it pierces through — the first touch is the hit.
              if (!b.turret && b.hit.length === 1) s.hits += 1;
              events.push(EVENT_HIT);
              events.push(...this.killWraith(w, j, b.turret ? 'turret' : 'bolt'));
              // V6: a piercing bolt flies on through its first victim.
              if (b.pierce > 0) {
                b.pierce -= 1;
                // The kill may have cleared the wave — stop right there.
                if (s.screen !== SCREEN_PLAY) {
                  dead = true;
                  break;
                }
              } else {
                dead = true;
                break;
              }
            }
          }
          if (d < b.radius + w.radius + 16 && w.grazedBy !== b.id) {
            w.grazedBy = b.id;
          }
        }
      }
      if (dead) {
        if (b.life > 0) {
          // A bolt that died on impact: check grazes it caused on the way.
          for (const w of s.wraiths) {
            if (w.grazedBy === b.id) {
              s.grazes += 1;
              this.addScore(SCORE.graze, 'GRAZE', w.x, w.y - 14, COLORS.hudDim);
              events.push(EVENT_GRAZE);
              w.grazedBy = 0;
            }
          }
        } else {
          // A bolt that flew out or fizzled without a hit breaks the combo —
          // unless it is a turret's bolt, which never punishes Mara. V6: a
          // piercing bolt that killed and then flew on DID hit — it keeps
          // the combo. Without this check every piercing kill resets the
          // combo to zero and the upgrade halves the score.
          if (!b.turret && b.hit.length === 0 && s.combo > 0) {
            s.combo = 0;
            s.popups.push({ x: b.x, y: b.y, text: 'MISS — COMBO LOST', life: 0.8, color: COLORS.danger });
          }
          for (const w of s.wraiths) if (w.grazedBy === b.id) w.grazedBy = 0;
        }
        s.bolts.splice(i, 1);
        if (s.screen !== SCREEN_PLAY) return events;
      }
    }

    // --- Crates drift and get salvaged: +bolts, +lamp oil, +combo ---
    for (let i = s.crates.length - 1; i >= 0; i -= 1) {
      const c = s.crates[i];
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      if (d < PLAYER.radius + c.radius + 6) {
        // Danger salvage is a high-tide salvage: the tide is up, the
        // shallows pay triple, and the lamp is burning while you fetch it.
        const danger = s.tide > TIDE_HIGH;
        s.crates.splice(i, 1);
        s.salvaged += 1;
        if (danger) s.dangerSalvaged += 1;
        // V6 — a crate pays salvage into the purse, not just points:
        // 50 normally, 150 at high tide. This is the economy's income.
        this.earnSalvage(danger ? FLOTSAM.dangerValue : FLOTSAM.value);
        s.combo += COMBO.perSalvage;
        if (s.combo > s.bestCombo) s.bestCombo = s.combo;
        // V3: the combo multiplier stepped up on this salvage — chime for it.
        if (chainMultiplier(s.combo) > chainMultiplier(s.combo - COMBO.perSalvage)) events.push(EVENT_COMBO_UP);
        s.ammo = Math.min(BOLTS_MAX, s.ammo + BOLTS_PER_SALVAGE);
        s.lampOil = Math.min(LAMP_OIL_MAX, s.lampOil + OIL_PER_SALVAGE);
        this.burst(c.x, c.y, COLORS.crate, 10, 130);
        this.addScore(
          danger ? SCORE.dangerSalvage : SCORE.salvage,
          danger ? 'DANGER SALVAGE' : 'SALVAGE',
          c.x, c.y - 16,
          danger ? COLORS.danger : COLORS.good,
        );
        events.push(danger ? EVENT_DANGER : EVENT_PICKUP);
      }
    }
    return events;
  }
}
