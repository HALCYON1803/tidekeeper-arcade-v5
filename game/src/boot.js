// TIDEKEEPER V3's entry point: the fixed-step loop, screen flow, and the ?shot=
// staging hook the screenshots are taken from. In shot mode the world is staged
// once and drawn once with the big-type HUD, then left frozen so a headless
// screenshot catches exactly that frame.
import { STEP } from './tuning.js';
import { SoundBoard } from './sounds.js';
import { Controls } from './controls.js';
import { paint } from './painter.js';
import { stageScene } from './scenes.js';
import {
  EVENT_BOSS, EVENT_BOSS_HIT, EVENT_COMBO_UP, EVENT_DANGER, EVENT_FLAME_OUT,
  EVENT_GRAZE, EVENT_HIT, EVENT_HORN, EVENT_HURT, EVENT_NEAR_MISS, EVENT_OVER,
  EVENT_PICKUP, EVENT_ROGUE_DODGED, EVENT_ROGUE_SWEEP, EVENT_ROGUE_WARN,
  EVENT_SHOOT, EVENT_WAVE_CLEAR,
  SCREEN_BILL, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, TideSim,
} from './simulation.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

const sim = new TideSim(20261201);
const controls = new Controls(canvas);
const sounds = new SoundBoard();
let muted = false;
let lastStatus = '';

function playEvents(events) {
  for (const e of events) {
    if (e === EVENT_SHOOT) sounds.shoot();
    else if (e === EVENT_HIT) sounds.hit();
    else if (e === EVENT_GRAZE) sounds.graze();
    else if (e === EVENT_PICKUP) sounds.pickup(false);
    else if (e === EVENT_DANGER) sounds.pickup(true);
    else if (e === EVENT_NEAR_MISS) sounds.nearMiss();
    else if (e === EVENT_HURT) sounds.hurt();
    else if (e === EVENT_FLAME_OUT) sounds.hurt();
    else if (e === EVENT_BOSS) sounds.bossRoar();
    else if (e === EVENT_BOSS_HIT) sounds.bossHit();
    else if (e === EVENT_ROGUE_WARN) sounds.rogueWarn();
    else if (e === EVENT_ROGUE_SWEEP) sounds.rogueSweep();
    else if (e === EVENT_ROGUE_DODGED) sounds.rogueDodged();
    else if (e === EVENT_COMBO_UP) sounds.comboUp();
    else if (e === EVENT_WAVE_CLEAR) sounds.waveClear();
    else if (e === EVENT_HORN) sounds.horn();
    else if (e === EVENT_OVER) {
      sounds.gameOver();
      sounds.stopDrone();
    }
  }
}

function announce() {
  const s = sim.state;
  const text = s.screen === SCREEN_PLAY
    ? `Score ${s.score}, wave ${s.wave}, ${s.flames} flames, ${s.ammo} bolts, lamp ${Math.ceil(s.lampOil)} seconds, tide ${Math.round(s.tide * 100)} percent.`
    : s.screen === SCREEN_BILL
      ? `Watch Bill, wave ${s.wave}. Press Enter to sail in.`
      : s.screen === SCREEN_OVER
        ? `Game over. Final score ${s.score}, wave ${s.wave}, best combo ${s.bestCombo}. One more try — press R to play again.`
        : 'Tidekeeper. Hold the light. Outrun the tide. Press Enter or click to begin.';
  if (text !== lastStatus) {
    lastStatus = text;
    statusEl.textContent = text;
  }
}

function frameInput() {
  return {
    axis: controls.axis(),
    aim: { x: controls.mouse.x, y: controls.mouse.y },
    firing: controls.firing,
    queue: controls.takeQueue(),
  };
}

function handleQueue(queue) {
  const s = sim.state;
  for (const q of queue) {
    if (q === 'mute') {
      muted = !muted;
      sounds.setMuted(muted);
    }
    if (q === 'start' && (s.screen === SCREEN_TITLE || s.screen === SCREEN_OVER)) {
      sounds.ensure();
      sounds.click();
      sim.startGame();
      sounds.startDrone();
    }
    if (q === 'start' && s.screen === SCREEN_BILL) {
      sounds.ensure();
      sounds.click();
      sim.beginWave();
    }
    if (q === 'restart') {
      sounds.ensure();
      sim.startGame();
      sounds.startDrone();
    }
    if (q === 'pause' && (s.screen === SCREEN_PLAY || s.screen === SCREEN_PAUSED)) {
      sim.state.screen = s.screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
    }
    if (q === 'bill' && s.screen === SCREEN_PLAY) {
      sim.openBill();
    } else if (q === 'bill' && s.screen === SCREEN_BILL) {
      sim.beginWave();
    }
    // V6 — the armoury and the watch, live in play only. Each buy is a real
    // rule in the sim (purse, caps, once-a-day); a failed buy stays silent.
    if (q === 'upgrade' && s.screen === SCREEN_PLAY) {
      if (sim.buyWeapon()) { sounds.ensure(); sounds.click(); }
    }
    if (q === 'trap' && s.screen === SCREEN_PLAY) {
      if (sim.buyTrap()) { sounds.ensure(); sounds.click(); }
    }
    if (q === 'turret' && s.screen === SCREEN_PLAY) {
      if (sim.buyTurret()) { sounds.ensure(); sounds.click(); }
    }
    if (q === 'watch' && s.screen === SCREEN_PLAY) {
      if (sim.claimWatch()) { sounds.ensure(); sounds.click(); }
    }
    if (q === 'fire' && s.screen === SCREEN_TITLE) {
      sounds.ensure();
      sounds.click();
      sim.startGame();
      sounds.startDrone();
    }
    if (q === 'fire' && s.screen === SCREEN_BILL) {
      sounds.ensure();
      sounds.click();
      sim.beginWave();
    }
  }
}

if (shotName) {
  // Screenshot mode: stage the scene, draw one frame big-type, and stop.
  // No sound, no loop.
  const staged = stageScene(shotName, sim);
  void staged;
  paint(ctx, sim, { x: 760, y: 240 }, false, true);
  document.title = `TIDEKEEPER V3 — ${shotName}`;
} else {
  let last = performance.now();
  let acc = 0;
  canvas.focus();
  const loop = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const queue = controls.takeQueue();
    handleQueue(queue);
    const s = sim.state;
    if (s.screen === SCREEN_PLAY) {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        const events = sim.step(STEP, frameInput());
        playEvents(events);
      }
    } else if (s.screen === SCREEN_TITLE) {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        sim.step(STEP, null);
      }
    }
    paint(ctx, sim, { x: controls.mouse.x, y: controls.mouse.y }, muted, false);
    announce();
    requestAnimationFrame(loop);
  };
  canvas.addEventListener('mousedown', () => sounds.ensure(), { once: true });
  window.addEventListener('keydown', () => sounds.ensure(), { once: true });
  requestAnimationFrame(loop);
}
