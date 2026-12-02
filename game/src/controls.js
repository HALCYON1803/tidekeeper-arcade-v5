// Keyboard + mouse controls, translated into the simulation's language: a move
// axis (-1..1 on each axis), an aim point in canvas pixels, and edge-triggered
// presses — fire / start / restart / pause / mute / bill. The canvas is scaled
// by CSS, so mouse coordinates are mapped back into the 1280x720 playfield.
import { KEYS, VIEW } from './tuning.js';

function inList(list, code) {
  return list.indexOf(code) !== -1;
}

export class Controls {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouse = { x: VIEW.width / 2, y: VIEW.height / 2 - 120, down: false };
    this.queue = [];
    canvas.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    canvas.addEventListener('mousemove', (e) => this.onMouse(e));
    canvas.addEventListener('mousedown', (e) => {
      this.onMouse(e);
      this.mouse.down = true;
      this.queue.push('fire');
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.tabIndex = 0;
  }

  onKey(e, down) {
    const gameKeys = [...KEYS.up, ...KEYS.down, ...KEYS.left, ...KEYS.right, ...KEYS.fire, ...KEYS.start, 'Space', ...KEYS.upgrade, ...KEYS.trap, ...KEYS.turret, ...KEYS.watch];
    if (gameKeys.indexOf(e.code) !== -1) e.preventDefault();
    if (down && !this.keys.has(e.code)) {
      if (inList(KEYS.fire, e.code)) this.queue.push('fire');
      if (inList(KEYS.start, e.code)) this.queue.push('start');
      if (inList(KEYS.restart, e.code)) this.queue.push('restart');
      if (inList(KEYS.pause, e.code)) this.queue.push('pause');
      if (inList(KEYS.mute, e.code)) this.queue.push('mute');
      if (inList(KEYS.bill, e.code)) this.queue.push('bill');
      if (inList(KEYS.upgrade, e.code)) this.queue.push('upgrade');
      if (inList(KEYS.trap, e.code)) this.queue.push('trap');
      if (inList(KEYS.turret, e.code)) this.queue.push('turret');
      if (inList(KEYS.watch, e.code)) this.queue.push('watch');
    }
    if (down) this.keys.add(e.code);
    else this.keys.delete(e.code);
  }

  onMouse(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * VIEW.width;
    this.mouse.y = ((e.clientY - rect.top) / rect.height) * VIEW.height;
  }

  /** The move axis this frame, normalised so diagonals are not faster. */
  axis() {
    let x = 0;
    let y = 0;
    for (const code of this.keys) {
      if (inList(KEYS.left, code)) x -= 1;
      if (inList(KEYS.right, code)) x += 1;
      if (inList(KEYS.up, code)) y -= 1;
      if (inList(KEYS.down, code)) y += 1;
    }
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  get firing() {
    if (this.mouse.down) return true;
    for (const code of this.keys) if (inList(KEYS.fire, code)) return true;
    return false;
  }

  /** Take and clear the queued edge presses (fire/start/restart/pause/mute/bill/upgrade/trap/turret/watch). */
  takeQueue() {
    const out = this.queue;
    this.queue = [];
    return out;
  }

  blur() {
    this.keys.clear();
    this.mouse.down = false;
  }
}
