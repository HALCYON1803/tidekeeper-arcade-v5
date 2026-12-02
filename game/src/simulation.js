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
  ROGUE, SCORE, STEP, TIDE_HIGH, TIDE_PERIOD, VIEW, WRAITH,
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

  /** Fire one bolt at (aimX, aimY). Costs 1 bolt; returns null with no ammo. */
  fireBolt(aimX, aimY) {
    const s = this.state;
    if (s.ammo <= 0) return null;
    const p = s.player;
    const dx = aimX - p.x;
    const dy = aimY - p.y;
    const d = Math.hypot(dx, dy) || 1;
    s.bolts.push({
      id: boltId,
      x: p.x, y: p.y,
      vx: (dx / d) * PLAYER.boltSpeed,
      vy: (dy / d) * PLAYER.boltSpeed,
      life: 0.85,
      radius: PLAYER.boltRadius,
    });
    boltId += 1;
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

  killWraith(w, index) {
    const s = this.state;
    s.wraiths.splice(index, 1);
    s.kills += 1;
    s.hits += 1;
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
      this.addScore(SCORE.kill, 'WRAITH DOWN', w.x, w.y - 18, COLORS.good);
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
      if (lampDist < 30) {
        events.push(...this.loseFlame(!!w.boss));
        s.wraiths.splice(i, 1);
        if (s.screen !== SCREEN_PLAY) return events;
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
            } else {
              events.push(EVENT_HIT);
              events.push(...this.killWraith(w, j));
            }
            dead = true;
            break;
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
          // A bolt that flew out or fizzled without a hit breaks the combo.
          if (s.combo > 0) {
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
