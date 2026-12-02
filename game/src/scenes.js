// The screenshot scenes behind ?shot=bill|play|boss|over. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot — chase the nearest crate, stand between the lamp and the
// nearest wraith, fire only on a clean line, step out of a rogue-wave lane —
// so the frame is what a real game looks like and the same seed always gives
// the same frame. Four stages, four submitted images, one fixed seed
// (20261201). V4's story arc: 'bill' is wave-1 gameplay mid-bolt (the cover),
// 'play' is wave 4+ with the combo climbing, 'boss' plays waves 1–4 for real
// then fights the wave-5 boss on camera, and 'over' is the SAME run — it
// fights on into wave 5 until its score passes the boss shot's, then her
// lamp hand falters: she stands still and never fires, so the lamp is struck
// down on camera at wave 5 with a real final score and a full ledger behind it.
import { ISLAND, LAMP, STEP } from './tuning.js';
import { SCREEN_BILL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './simulation.js';

const TITLE_SECONDS = 6;
const PLAY_LIMIT_SECONDS = 420;
const BOSS_LIMIT_SECONDS = 300;
const OVER_LIMIT_SECONDS = 600;
// V6: the 'over' run stands still once its score passes this bar — the boss
// shot's measured score (41,050 after the combo fix) plus ~2,000, so the
// game-over panel always reads higher than the boss shot. Re-measure the
// boss shot before changing this number.
const OVER_TARGET_SCORE = 43000;

/** Distance from the lamp the pilot likes to stand at, so bolts meet wraiths mid-flight. */
const STANDOFF = 150;

/** Aim at the wraith's predicted position a bolt-flight ahead; null when none is in range. */
function pickTarget(state, ignoreBoss) {
  // The boss, if any, is always the target: it is worth 500 and ends the wave.
  // The 'over' scene passes ignoreBoss so the pilot hunts ordinary wraiths
  // and leaves the boss alive for the final frame.
  const boss = !ignoreBoss && state.wraiths.find((w) => w.boss && !w.ambient);
  if (boss) {
    const flight = Math.hypot(boss.x - state.player.x, boss.y - state.player.y) / 940;
    const dx = LAMP.x - boss.x;
    const dy = LAMP.y - boss.y;
    const d = Math.hypot(dx, dy) || 1;
    return {
      x: boss.x + (dx / d) * boss.speed * flight,
      y: boss.y + (dy / d) * boss.speed * flight,
    };
  }
  let best = null;
  let bestScore = Infinity;
  for (const w of state.wraiths) {
    if (w.ambient || w.boss) continue;
    const d = Math.hypot(w.x - state.player.x, w.y - state.player.y);
    if (d > 560) continue;
    const lampD = Math.hypot(w.x - LAMP.x, w.y - LAMP.y);
    const score = lampD * 1.6 + d * 0.4;
    if (score < bestScore) {
      bestScore = score;
      best = w;
    }
  }
  if (!best) return null;
  const flight = Math.hypot(best.x - state.player.x, best.y - state.player.y) / 940;
  const dx = LAMP.x - best.x;
  const dy = LAMP.y - best.y;
  const d = Math.hypot(dx, dy) || 1;
  return {
    x: best.x + (dx / d) * best.speed * flight,
    y: best.y + (dy / d) * best.speed * flight,
  };
}

/** The nearest crate to the player, or null when the sea is empty. */
function nearestCrate(state) {
  const p = state.player;
  let crate = null;
  let best = Infinity;
  for (const c of state.crates) {
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < best) {
      best = d;
      crate = c;
    }
  }
  return crate;
}

/**
 * Where the pilot wants to stand. Salvage is survival now — oil and bolts run
 * out — so a needy pilot (low oil, low bolts) or a quiet sea means chasing
 * the nearest crate; otherwise stand between the lamp and the nearest wraith.
 */
function pickStand(state) {
  const p = state.player;
  // V3: a rogue wave is coming — step out of the marked lane first, before
  // any crate or wraith. The lane never reaches the shore's edge, so the
  // nearest safe line is always a short step away.
  if (state.roguePhase === 'warn' || state.roguePhase === 'surge') {
    const edge = state.rogueLaneY;
    const clear = 55 + 30;
    if (Math.abs(p.y - edge) < clear) {
      const above = edge - clear - 20;
      const below = edge + clear + 20;
      const targetY = Math.abs(above - p.y) < Math.abs(below - p.y) ? above : below;
      return { x: p.x, y: targetY };
    }
  }
  const urgent = state.wraiths.some(
    (w) => !w.ambient && Math.hypot(w.x - LAMP.x, w.y - LAMP.y) < 230,
  );
  const needy = state.ammo < 12 || state.lampOil < 9;
  if (needy || !urgent) {
    const crate = nearestCrate(state);
    if (crate) return { x: crate.x, y: crate.y };
  }
  let wraith = null;
  let best = Infinity;
  for (const w of state.wraiths) {
    if (w.ambient) continue;
    const lampD = Math.hypot(w.x - LAMP.x, w.y - LAMP.y);
    if (lampD < best) {
      best = lampD;
      wraith = w;
    }
  }
  if (wraith) {
    const dx = wraith.x - LAMP.x;
    const dy = wraith.y - LAMP.y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: LAMP.x + (dx / d) * STANDOFF, y: LAMP.y + (dy / d) * STANDOFF };
  }
  const crate = nearestCrate(state);
  if (crate) return { x: crate.x, y: crate.y };
  return { x: ISLAND.cx, y: ISLAND.cy + 60 };
}

/** One autopilot step: move toward the stand point, fire on a clean line. */
function autopilotInput(state, ignoreBoss) {
  const p = state.player;
  const stand = pickStand(state);
  const dx = stand.x - p.x;
  const dy = stand.y - p.y;
  const d = Math.hypot(dx, dy);
  const axis = d > 10
    ? { x: dx / d, y: dy / d }
    : { x: 0, y: 0 };
  const target = pickTarget(state, ignoreBoss);
  const aim = target || { x: p.x, y: p.y - 100 };
  // Fire only on a clean line, one bolt in the air at a time, only at close
  // range, and only while bolts remain: a second bolt chasing a wraith the
  // first already killed is the classic combo-killer.
  let firing = target !== null && state.bolts.length === 0 && state.heat < 62
    && state.overheat <= 0 && state.ammo > 0
    && Math.hypot(target.x - p.x, target.y - p.y) < 460;
  if (firing) {
    for (const c of state.crates) {
      const t = ((c.x - p.x) * (aim.x - p.x) + (c.y - p.y) * (aim.y - p.y))
        / (Math.hypot(aim.x - p.x, aim.y - p.y) ** 2 || 1);
      if (t > 0 && t < 1) {
        const cx = p.x + (aim.x - p.x) * t;
        const cy = p.y + (aim.y - p.y) * t;
        if (Math.hypot(c.x - cx, c.y - cy) < 26) {
          firing = false;
          break;
        }
      }
    }
  }
  return { axis, aim, firing, queue: [] };
}

/**
 * V6 — the staged economy. Each scene names what Mara has bought by the
 * frame: the bolt level, how many traps and turrets. Buying is attempted
 * after every step, in the order weapon → turret → trap, and only when the
 * purse allows — the same rule a player follows, so a purchase lands the
 * moment the salvage exists. A target the run never affords simply never
 * appears, which the probe catches before any screenshot is taken.
 *
 * FIX (V6 fix round) — TURRET_SHOWCASE: open sand, lower-left of the
 * island, for the boss shot. A turret is bought where Mara happens to
 * stand, so it could sit half-hidden behind the boss, the ledger, or a
 * trap; the boss staging parks it here for the photo instead. On the
 * island (cx 640, cy 430, rx 330, ry 185): clear of the lighthouse
 * (640, 398), of Mara's boss-fight ground on the right, and of the traps
 * the autopilot lays (bottom-left and right in this run).
 */
const TURRET_SHOWCASE = { x: 430, y: 540 };

function autoBuy(sim, target) {
  if (!target) return;
  const s = sim.state;
  if (target.weaponLv && s.weaponLv < target.weaponLv) sim.buyWeapon();
  if (target.turrets && s.turrets.length < target.turrets) sim.buyTurret();
  if (target.traps && s.traps.length < target.traps) sim.buyTrap();
}

/** Run the world forward for `seconds` under the autopilot. */
function simulate(sim, seconds, target) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    // A cleared wave parks on the Watch Bill: the pilot reads it and sails on.
    if (sim.state.screen === SCREEN_BILL) sim.beginWave();
    const input = autopilotInput(sim.state);
    sim.step(STEP, input);
    autoBuy(sim, target);
    if (sim.state.screen === SCREEN_OVER) break;
  }
}

/**
 * Set `sim` to the named scene and return the screen to draw over it. Any
 * unknown name stages the title.
 */
export function stageScene(name, sim) {
  sim.reset();
  if (name === 'bill') {
    // V6 shot 1: main gameplay, wave 1 — the whole loop on one frame: full
    // HUD, the objective pill, a bolt mid-flight, wraiths closing in.
    // The watch is claimed on Day 1 (+1 FLAME, so the frame opens on x4
    // flames); nothing is bought yet — the bolt is still Lv1, the island
    // bare. V3's staging is unchanged otherwise.
    sim.startGame();
    sim.beginWave();
    sim.stageWatch(1);
    simulate(sim, 14);
    if (sim.state.screen === SCREEN_BILL) sim.beginWave();
    // Freeze on a frame with a bolt in the air: step the autopilot until
    // one is flying, then let it travel a few frames.
    let guard = 0;
    while (sim.state.bolts.length === 0 && guard < 120 && sim.state.screen === SCREEN_PLAY) {
      sim.step(STEP, autopilotInput(sim.state));
      guard += 1;
    }
    for (let i = 0; i < 4; i += 1) {
      if (sim.state.screen === SCREEN_PLAY) sim.step(STEP, autopilotInput(sim.state));
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'play') {
    // V6 shot 2: a higher wave — wave 4 or later, more wraiths on the sea,
    // the combo climbing, the rogue countdown ticking in the corner. By now
    // the watch is on Day 3 (+50 SALVAGE claimed at the start), the bolt is
    // Lv2 PIERCING, and one spike trap stands on the island — the first
    // things the purse could afford.
    sim.startGame();
    sim.beginWave();
    sim.stageWatch(3);
    const buys = { weaponLv: 2, traps: 1, turrets: 0 };
    const steps = Math.round(PLAY_LIMIT_SECONDS / STEP);
    for (let i = 0; i < steps; i += 1) {
      if (sim.state.screen === SCREEN_BILL) sim.beginWave();
      const input = autopilotInput(sim.state);
      sim.step(STEP, input);
      autoBuy(sim, buys);
      if (sim.state.screen === SCREEN_OVER) break;
      if (sim.state.wave >= 4) {
        // A few seconds into wave 4: the sea is crowded and the combo is up.
        simulate(sim, 8, buys);
        break;
      }
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'boss') {
    // Play waves 1-4 for real, then fight the wave-5 boss until it is
    // mid-dive with its intent panel on screen. The final approach runs
    // with the pilot holding fire, so the frame always catches the boss
    // alive and large — the first V3 render caught the kill instead.
    // V6: the watch is on Day 5 (+1 FLAME claimed at the start) and the
    // armoury is complete by the boss — Lv3 TWIN BOLT, two spike traps,
    // one lamp turret — bought from the purse as the salvage came in.
    sim.startGame();
    sim.beginWave();
    sim.stageWatch(5);
    const buys = { weaponLv: 3, traps: 2, turrets: 1 };
    const steps = Math.round(BOSS_LIMIT_SECONDS / STEP);
    for (let i = 0; i < steps; i += 1) {
      if (sim.state.screen === SCREEN_BILL) sim.beginWave();
      const input = autopilotInput(sim.state);
      sim.step(STEP, input);
      autoBuy(sim, buys);
      if (sim.state.screen === SCREEN_OVER) break;
      const boss = sim.boss();
      if (sim.state.wave === 5 && boss) {
        // Hold fire and let the boss dive until it is mid-dive AND in the
        // clear middle of the frame — not up in the HUD band, not down
        // behind its own intent panel, not behind the ledger. The first
        // V3 render froze it at the bottom-right, hidden by its panel.
        let guard = 0;
        while (guard < 300) {
          const b = sim.boss();
          if (!b) break;
          const dist = Math.hypot(b.x - LAMP.x, b.y - LAMP.y);
          if (dist < 430 && b.x > 180 && b.x < 860 && b.y > 230 && b.y < 500) break;
          const hold = { axis: { x: 0, y: 0 }, aim: { x: b.x, y: b.y }, firing: false, queue: [] };
          sim.step(STEP, hold);
          if (sim.state.screen !== SCREEN_PLAY) break;
          guard += 1;
        }
        // FIX (V6 fix round): park the lamp turret on the open showcase
        // sand so shot 3 shows it at a glance. The run is already frozen
        // — no more steps run after this — so moving it changes only the
        // rendered frame: the salvage spent, the kills it scored, and the
        // ledger are all untouched.
        if (sim.state.turrets.length > 0) {
          sim.state.turrets[0].x = TURRET_SHOWCASE.x;
          sim.state.turrets[0].y = TURRET_SHOWCASE.y;
        }
        // TRAP SHOWCASE (trap/turret redraw round): the autopilot lays a
        // trap where Mara stands, so one trap can end up UNDER her feet in
        // the frozen frame and read half-hidden. Nudge any trap that
        // overlaps her onto open sand beside her — the run is already
        // frozen, so this moves only the rendered frame: the trap count,
        // the kills and the ledger are untouched.
        for (const t of sim.state.traps) {
          const dx0 = t.x - sim.state.player.x;
          const dy0 = t.y - sim.state.player.y;
          const d = Math.hypot(dx0, dy0) || 1;
          if (d < 55) {
            t.x = sim.state.player.x + (dx0 / d) * 72;
            t.y = sim.state.player.y + (dy0 / d) * 72;
          }
        }
        break;
      }
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'over') {
    // V4: the same run as 'boss' — play waves 1–4 for real, reach wave 5,
    // then keep fighting the wave-5 wraiths (the boss stays alive, circling)
    // until the score has passed the boss shot's; only then does her lamp
    // hand falter — she stands still and never fires, so the lamp is struck
    // down on camera at wave 5 with a higher final score and a full ledger
    // behind it. One run, one story: wave 5 in shot 3, death at wave 5 in
    // shot 4. The hunt needs only a few kills (100 x the combo multiplier
    // each) and stays far below the wave-5 quota, so the wave never clears
    // before the lamp falls. V6: the same armoury as the boss shot (Lv3,
    // two traps, one turret) and the Day 5 watch claim, so the final panel
    // receipts the same run. The stand-still LATCHES on the score — the
    // V6 bug was gating it on `wave === 5`, so a hunt that crossed the bar
    // a wave late handed the autopilot the wheel again and the run fought
    // on to wave 10. The bar is the boss shot's score plus ~2,000, set
    // after measuring the boss shot (see OVER_TARGET_SCORE).
    sim.startGame();
    sim.beginWave();
    sim.stageWatch(5);
    const buys = { weaponLv: 3, traps: 2, turrets: 1 };
    let stoodStill = false;
    const steps = Math.round(OVER_LIMIT_SECONDS / STEP);
    for (let i = 0; i < steps; i += 1) {
      if (sim.state.screen === SCREEN_BILL) sim.beginWave();
      const inBossWave = sim.state.wave === 5;
      if (inBossWave && sim.state.score > OVER_TARGET_SCORE) stoodStill = true;
      const input = stoodStill
        ? { axis: { x: 0, y: 0 }, aim: { x: 640, y: 200 }, firing: false, queue: [] }
        : inBossWave
          ? autopilotInput(sim.state, true)
          : autopilotInput(sim.state);
      sim.step(STEP, input);
      autoBuy(sim, buys);
      if (sim.state.screen === SCREEN_OVER) break;
    }
    return { screen: SCREEN_OVER };
  }
  // Title: let the ambient wraiths circle a while so the sea is alive behind the text.
  for (let i = 0; i < Math.round(TITLE_SECONDS / STEP); i += 1) sim.step(STEP, null);
  return { screen: SCREEN_TITLE };
}
