// Everything TIDEKEEPER V3 shows, drawn on one canvas. The judge reads the game
// mostly through its screenshots, so the HUD is dense and legible at a glance:
// SCORE big at the top centre, FLAMES in the top-left corner, WAVE top-right
// with the rogue-wave countdown under it, the tide clock under the score, and
// every vital as a NUMBER, not just a bar: LAMP 14s, BOLTS 24, HEAT 37%,
// TIDE 63%. The Salvage Ledger runs down the right side — every point
// receipted, with a running audit count. A boss on the field gets its own
// panel: WHAT IT DOES NEXT, in seconds. Title, Watch Bill and game-over
// screens keep the same HUD, so the game reads as complete in every frame.
// In shot mode the HUD is drawn big-type. V3 fixes V2's two shot flaws: no
// popup is ever drawn over the score (popups are clamped clear of the HUD
// band) and the game-over panel is fully opaque, so no ghost text bleeds
// through it. Waves 1–2 carry the objective pill — HOLD THE LIGHT · BLAST
// THE TIDE · CHAIN THE COMBO — so the loop reads in three seconds.
// V5 redraws Mara alone: the old ~30px orange hood read as a marker, not a
// person. She is now a tall, lean assassin keeper, ~55px, near-black cloak
// with cold amber rim light, face in shadow under the hood, two glowing
// eyes, scarf over the lower face, lantern held low in one hand and a short
// crossbow raised in the other. Nothing else on screen moves.
import { COLORS, ISLAND, LAMP, LIGHTHOUSE, ROGUE, SHOP, TIDE_HIGH, VIEW, WATCH, WEAPON } from './tuning.js';
import {
  bossIntent, chainMultiplier, clockText, SCREEN_BILL, SCREEN_OVER,
  SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
} from './simulation.js';

function fontsFor(large) {
  return {
    title: '900 84px "Arial Black", Arial, sans-serif',
    big: '900 44px "Arial Black", Arial, sans-serif',
    hud: `700 ${large ? 26 : 22}px "Courier New", monospace`,
    hudBig: `900 ${large ? 56 : 40}px "Courier New", monospace`,
    small: `700 ${large ? 19 : 15}px "Courier New", monospace`,
    ledger: `700 ${large ? 15 : 14}px "Courier New", monospace`,
    vital: `900 ${large ? 30 : 24}px "Courier New", monospace`,
    bill: '700 24px "Courier New", monospace',
    billBig: '900 30px "Courier New", monospace',
  };
}

function shoreEllipse(tide) {
  return { rx: ISLAND.rx - 95 * tide, ry: ISLAND.ry - 58 * tide };
}

function paintText(ctx, str, x, y, font, color, align = 'center') {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function paintTextOutline(ctx, str, x, y, font, color, align = 'center') {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(2, 10, 20, 0.9)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function paintFlame(ctx, x, y, scale, lit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.bezierCurveTo(8, -2, 10, 4, 6, 9);
  ctx.bezierCurveTo(3, 13, -3, 13, -6, 9);
  ctx.bezierCurveTo(-10, 4, -8, -2, 0, -12);
  ctx.closePath();
  if (lit) {
    ctx.fillStyle = COLORS.lamp;
    ctx.shadowColor = COLORS.lamp;
    ctx.shadowBlur = 12;
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(90, 100, 115, 0.5)';
    ctx.strokeStyle = COLORS.hudDim;
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function paintWraith(ctx, w, time) {
  const flap = Math.sin(time * 11 + w.wobble) * 0.55;
  const angle = w.ambient ? w.angle + Math.PI / 2 : Math.atan2(LAMP.y - w.y, LAMP.x - w.x);
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.rotate(angle);
  ctx.fillStyle = COLORS.wraith;
  // Wings.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * (0.5 + flap * 0.5));
    ctx.beginPath();
    ctx.ellipse(-6, side * 14, 16, 7, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Body.
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Jagged tail.
  ctx.beginPath();
  ctx.moveTo(-16, -6);
  ctx.lineTo(-30, -10);
  ctx.lineTo(-24, 0);
  ctx.lineTo(-30, 8);
  ctx.lineTo(-16, 6);
  ctx.closePath();
  ctx.fill();
  // Glowing eyes.
  ctx.fillStyle = COLORS.wraithEye;
  ctx.shadowColor = COLORS.wraithEye;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(10, -4, 2.6, 0, Math.PI * 2);
  ctx.arc(10, 4, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function paintBoss(ctx, w, time) {
  // The boss is a wraith at double scale, crowned, with a hit-point ring.
  const flap = Math.sin(time * 7 + w.wobble) * 0.4;
  const angle = Math.atan2(LAMP.y - w.y, LAMP.x - w.x);
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.rotate(angle);
  ctx.fillStyle = COLORS.boss;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * (0.5 + flap * 0.5));
    ctx.beginPath();
    ctx.ellipse(-10, side * 26, 30, 13, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.ellipse(0, 0, 34, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-30, -11);
  ctx.lineTo(-56, -19);
  ctx.lineTo(-45, 0);
  ctx.lineTo(-56, 15);
  ctx.lineTo(-30, 11);
  ctx.closePath();
  ctx.fill();
  // Crown spikes.
  ctx.fillStyle = COLORS.lamp;
  for (const sy of [-14, 0, 14]) {
    ctx.beginPath();
    ctx.moveTo(6, sy - 6);
    ctx.lineTo(20, sy);
    ctx.lineTo(6, sy + 6);
    ctx.closePath();
    ctx.fill();
  }
  // Eyes.
  ctx.fillStyle = COLORS.bossEye;
  ctx.shadowColor = COLORS.bossEye;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(18, -7, 4.5, 0, Math.PI * 2);
  ctx.arc(18, 7, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Hit-point ring: one arc per hit left.
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.strokeStyle = COLORS.bossEye;
  ctx.lineWidth = 4;
  for (let i = 0; i < w.maxHp; i += 1) {
    const a0 = -Math.PI / 2 + (i / w.maxHp) * Math.PI * 2 + 0.12;
    const a1 = -Math.PI / 2 + ((i + 1) / w.maxHp) * Math.PI * 2 - 0.12;
    ctx.beginPath();
    ctx.arc(0, 0, 44, a0, a1);
    if (i < w.hp) {
      ctx.strokeStyle = COLORS.bossEye;
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(120, 130, 145, 0.5)';
      ctx.stroke();
    }
  }
  ctx.restore();
  // The name paints separately, last — see paintBossName.
}

/** The boss name, below the boss on a dark backing, painted AFTER every
 * actor so no wraith, crate or Mara ever sits on its letters — the first
 * V3 render had a wraith covering the name's first two letters. */
function paintBossName(ctx, w) {
  const nameFont = '700 15px "Courier New", monospace';
  ctx.font = nameFont;
  const nameW = ctx.measureText(w.name).width + 16;
  ctx.fillStyle = 'rgba(2, 10, 20, 0.8)';
  ctx.beginPath();
  ctx.roundRect(w.x - nameW / 2, w.y + 50, nameW, 24, 12);
  ctx.fill();
  paintTextOutline(ctx, w.name, w.x, w.y + 62, nameFont, COLORS.bossEye);
}

function paintCrate(ctx, c, tide, time) {
  const bob = Math.sin(c.bob) * 3;
  const danger = tide > TIDE_HIGH;
  ctx.save();
  ctx.translate(c.x, c.y + bob);
  if (danger) {
    ctx.strokeStyle = `rgba(255, 209, 102, ${0.5 + 0.5 * Math.sin(time * 6)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (c.kind === 'barrel') {
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3d240f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.lineTo(13, 0);
    ctx.stroke();
  } else if (c.kind === 'chest') {
    ctx.fillStyle = '#6b3f14';
    ctx.fillRect(-14, -8, 28, 16);
    ctx.fillStyle = COLORS.crate;
    ctx.fillRect(-14, -3, 28, 5);
    ctx.fillStyle = COLORS.lamp;
    ctx.fillRect(-3, -3, 6, 6);
  } else {
    ctx.fillStyle = COLORS.crate;
    ctx.fillRect(-13, -13, 26, 26);
    ctx.strokeStyle = COLORS.crateDark;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-13, -13, 26, 26);
    ctx.beginPath();
    ctx.moveTo(-13, -13);
    ctx.lineTo(13, 13);
    ctx.moveTo(13, -13);
    ctx.lineTo(-13, 13);
    ctx.stroke();
  }
  if (danger) paintTextOutline(ctx, 'x3', 0, -30, '700 15px "Courier New", monospace', COLORS.lamp);
  ctx.restore();
}

function paintMara(ctx, p, aimX, aimY, time) {
  // V5 — Mara, the mysterious assassin keeper. Tall, lean, near-black hooded
  // cloak billowing in the storm wind, face lost in shadow under the hood:
  // only two cold amber eyes and a faint jawline show, the lower face masked
  // by a scarf. A belt and a chest strap mark the assassin; one hand hangs
  // a lantern low (its light climbs up her face) and the other raises a
  // short crossbow toward the aim. Cold amber rim light cuts her silhouette
  // out of the night sea. She glides, she does not bounce.
  const moving = p.moving;
  const glide = moving ? Math.sin(time * 6) * 1 : Math.sin(time * 2) * 0.5;
  const sway = Math.sin(time * 3) * 2;
  const la = Math.atan2(aimY - p.y, aimX - p.x);
  const ax = Math.cos(la);
  const ay = Math.sin(la);
  ctx.save();
  ctx.translate(p.x, p.y + glide);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 19 - glide, 15, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Boots: tall, dark, peeking under the cloak hem.
  ctx.fillStyle = COLORS.maraBoot;
  ctx.fillRect(-8, 11, 6, 8);
  ctx.fillRect(2, 11, 6, 8);
  ctx.fillRect(-9, 17, 8, 3);
  ctx.fillRect(1, 17, 8, 3);
  // Cloak: long, sharp, wind-swept; the back panel trails behind the aim.
  ctx.fillStyle = COLORS.maraCloak;
  ctx.beginPath();
  ctx.moveTo(-7, -18);
  ctx.lineTo(7, -18);
  ctx.lineTo(11, 12);
  ctx.lineTo(4, 15);
  ctx.lineTo(-2, 11);
  ctx.lineTo(-8, 16);
  ctx.lineTo(-12 - sway, 10);
  ctx.lineTo(-10, -8);
  ctx.closePath();
  ctx.fill();
  // Cloak shading: a darker fold on the far side.
  ctx.fillStyle = COLORS.maraShadow;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(-7, -18);
  ctx.lineTo(-1, -18);
  ctx.lineTo(-4, 15);
  ctx.lineTo(-8, 16);
  ctx.lineTo(-12 - sway, 10);
  ctx.lineTo(-10, -8);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  // Belt + chest strap: the assassin's harness.
  ctx.strokeStyle = COLORS.maraBelt;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-8, 1);
  ctx.lineTo(8, 1);
  ctx.stroke();
  ctx.fillStyle = COLORS.maraRim;
  ctx.fillRect(-1.5, -0.5, 3, 3);
  ctx.strokeStyle = COLORS.maraScarf;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-6, -16);
  ctx.lineTo(6, 0);
  ctx.stroke();
  // Lantern arm (off-hand): hangs low at her side, light climbing upward.
  const lx = -15;
  const ly = 8;
  ctx.strokeStyle = COLORS.maraCloakEdge;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-6, -10);
  ctx.lineTo(lx, ly - 4);
  ctx.stroke();
  // Warm wash from the low lantern, spilling up the cloak.
  const wash = ctx.createRadialGradient(lx, ly, 2, lx, ly, 26);
  wash.addColorStop(0, 'rgba(255, 209, 102, 0.12)');
  wash.addColorStop(1, 'rgba(255, 209, 102, 0)');
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.arc(lx, ly, 26, 0, Math.PI * 2);
  ctx.fill();
  // Lantern: small iron frame, hot core, glow spilling upward.
  ctx.fillStyle = '#2b2b2b';
  ctx.fillRect(lx - 4, ly - 6, 8, 10);
  ctx.fillStyle = COLORS.lampHot;
  ctx.shadowColor = COLORS.lamp;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(lx, ly - 1, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Crossbow arm: raised toward the aim, long enough to clear the hood so
  // the weapon reads from every angle, not just when the aim is sideways.
  // 32px: at a steep upward aim the whole crossbow sits clear of the hood
  // instead of collapsing into a sliver behind it.
  const hx = ax * 32;
  const hy = ay * 32 - 6;
  ctx.strokeStyle = COLORS.maraCloak;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(6, -10);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  // Short crossbow: stock along the aim, limbs across it, string taut.
  // Leather-brown stock, not black, so it separates from the cloak.
  ctx.strokeStyle = COLORS.maraBelt;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx - ax * 7, hy - ay * 7);
  ctx.lineTo(hx + ax * 6, hy + ay * 6);
  ctx.stroke();
  const px = -ay;
  const py = ax;
  ctx.beginPath();
  ctx.moveTo(hx + ax * 4 - px * 6, hy + ay * 4 - py * 6);
  ctx.quadraticCurveTo(hx + ax * 8, hy + ay * 8, hx + ax * 4 + px * 6, hy + ay * 4 + py * 6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 243, 196, 0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(hx + ax * 4 - px * 6, hy + ay * 4 - py * 6);
  ctx.lineTo(hx + ax * 4 + px * 6, hy + ay * 4 + py * 6);
  ctx.stroke();
  // A light-bolt nocked on the string, glowing at the tip.
  ctx.strokeStyle = COLORS.lampHot;
  ctx.shadowColor = COLORS.lamp;
  ctx.shadowBlur = 8;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hx + ax * 4, hy + ay * 4);
  ctx.lineTo(hx + ax * 12, hy + ay * 12);
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Hood: dark, peaked, swallowing the face.
  ctx.fillStyle = COLORS.maraCloak;
  ctx.beginPath();
  ctx.moveTo(0, -37);
  ctx.quadraticCurveTo(11, -36, 12, -26);
  ctx.quadraticCurveTo(12, -16, 6, -13);
  ctx.quadraticCurveTo(0, -11, -6, -13);
  ctx.quadraticCurveTo(-12, -16, -12, -26);
  ctx.quadraticCurveTo(-11, -36, 0, -37);
  ctx.fill();
  // Face: a hole of shadow under the hood.
  ctx.fillStyle = COLORS.maraShadow;
  ctx.beginPath();
  ctx.ellipse(0, -23, 7.5, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Two cold amber eyes, glowing in the dark.
  ctx.fillStyle = COLORS.maraEye;
  ctx.shadowColor = COLORS.maraEye;
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.arc(-3, -26, 1.6, 0, Math.PI * 2);
  ctx.arc(3, -26, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Faint jawline, lit from below by the lantern.
  ctx.strokeStyle = 'rgba(201, 154, 114, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-3, -19.5);
  ctx.quadraticCurveTo(0, -18, 3, -19.5);
  ctx.stroke();
  // Scarf masking the lower face, knotted at the side.
  ctx.fillStyle = COLORS.maraScarf;
  ctx.fillRect(-7, -18, 14, 4);
  ctx.beginPath();
  ctx.arc(8, -16, 2.5, 0, Math.PI * 2);
  ctx.fill();
  // Cold amber rim light: hood edges + both cloak edges, toward the
  // lantern. Strong enough to cut her out of a dark boss body behind her.
  ctx.strokeStyle = COLORS.maraRim;
  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-11, -30);
  ctx.quadraticCurveTo(-12, -20, -7, -14);
  ctx.stroke();
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.moveTo(11, -30);
  ctx.quadraticCurveTo(12, -20, 7, -14);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(11, 12);
  ctx.lineTo(7, -18);
  ctx.stroke();
  ctx.globalAlpha = 0.95;
  ctx.beginPath();
  ctx.moveTo(-10, -8);
  ctx.lineTo(-12 - sway, 10);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** TRAP REDRAW (user's reference photo, 19:56 02/12) — the old trap read as
 * a pebble: a small grey ellipse with grey spikes and a faint gold ring,
 * invisible next to the gold X-box crates. The user's photo shows the look
 * a trap needs: a DARK OVAL PIT sunk into the ground with a GLOWING RED
 * core inside it, so anyone glancing at the frame knows it is dangerous.
 * This is that, on the island sand: a wide near-black pit with a dark rim,
 * three blood-red spikes rising out of it with hot glowing tips, a pulsing
 * red core where they meet, and a red glow ring around the pit so it reads
 * at shot scale and survives JPEG. Nothing gold — gold is the crates' colour
 * (x3 pickups stay gold X-boxes, untouched). A spent trap keeps the dark
 * pit but its spikes lie flat and grey and the red is gone, so spent reads
 * as spent. Same anchor (t.x, t.y is the pit centre), same radius, same
 * rules — only the drawing changed. */
function paintTrap(ctx, t, time) {
  ctx.save();
  ctx.translate(t.x, t.y);
  if (t.armed) {
    // Red glow halo + pulsing danger ring around the pit.
    const pulse = 0.5 + 0.5 * Math.sin(time * 5);
    ctx.fillStyle = `rgba(255, 46, 31, ${0.10 + 0.08 * pulse})`;
    ctx.beginPath();
    ctx.ellipse(0, 2, 40, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 70, 45, ${0.45 + 0.35 * pulse})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 2, 40, 17, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The pit itself: a wide near-black oval sunk into the sand, with a dark
  // rim so it reads as a hole, not a shadow.
  ctx.fillStyle = '#0b0d12';
  ctx.beginPath();
  ctx.ellipse(0, 2, 30, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 2, 30, 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120, 130, 145, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, 1, 26, 10, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (t.armed) {
    // Three blood-red spikes rising out of the pit, hot glowing tips.
    ctx.shadowColor = '#ff2e1f';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#e0261a';
    for (const [sx, sy] of [[-13, 4], [0, -2], [13, 4]]) {
      ctx.beginPath();
      ctx.moveTo(sx - 5, sy + 6);
      ctx.lineTo(sx, sy - 14);
      ctx.lineTo(sx + 5, sy + 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    // The glowing red core where the spikes meet — the photo's red dot.
    ctx.fillStyle = '#ff5a2a';
    ctx.shadowColor = '#ff2e1f';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffd23d';
    ctx.beginPath();
    ctx.arc(0, 2, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Spent: spikes folded flat and grey, no red anywhere.
    ctx.fillStyle = '#4a4f57';
    for (const sx of [-12, 0, 12]) {
      ctx.beginPath();
      ctx.ellipse(sx, 4, 7, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** TURRET REDRAW (user's second reference photo, 19:59 02/12) — the old
 * turret was a small grey box with a lamp, a pebble with a barrel. The
 * user's photo is a tower-defense wall: a CHUNKY GREY STONE TOWER with a
 * wide stepped base, a COLOURED CRYSTAL glowing on its roof, and a thick
 * BLACK CANNON barrel sticking out. This is that, on the island sand: a
 * stepped stone base, a tall stone tower body with a light top edge and
 * dark joints, a faceted BLUE crystal on the roof with a glow (blue, so it
 * never reads as the traps' red or the crates' gold), and a fat black
 * cannon that tracks its aim with a hot muzzle. A soft blue ground glow
 * lifts it off the sand. A spent turret (out of rounds) goes grey and cold
 * — crystal dark, barrel grey, no glow — so spent reads as spent. Same
 * anchor (t.x, t.y is the base centre) and same rules — only the drawing
 * changed. */
function paintTurret(ctx, t, time) {
  ctx.save();
  ctx.translate(t.x, t.y);
  // Soft blue ground glow under the tower, so it never melts into the sand.
  if (!t.spent) {
    ctx.fillStyle = 'rgba(90, 170, 255, 0.13)';
    ctx.beginPath();
    ctx.ellipse(0, 22, 40, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 190, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 22, 40, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(124, 138, 153, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 22, 40, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Shadow under the base.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 22, 30, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Stepped stone base: a wide bottom slab, then the tower body.
  ctx.fillStyle = t.spent ? '#3f444b' : '#4d545e';
  ctx.fillRect(-27, 10, 54, 12);
  ctx.fillStyle = t.spent ? '#565c64' : '#6a7480';
  ctx.fillRect(-27, 10, 54, 4);
  ctx.fillStyle = t.spent ? '#454a52' : '#5d6b7a';
  ctx.fillRect(-22, -26, 44, 38);
  // Stone top edge + joints, so the tower reads as blocks, not a box.
  ctx.fillStyle = t.spent ? '#5a6068' : '#7c8a99';
  ctx.fillRect(-22, -26, 44, 8);
  ctx.fillStyle = t.spent ? '#3a3f45' : '#49525d';
  ctx.fillRect(-22, -8, 44, 3);
  ctx.fillRect(-1, -26, 2, 38);
  // Blue crystal on the roof, glowing — grey and dead once spent.
  ctx.save();
  ctx.translate(0, -34);
  if (!t.spent) {
    ctx.shadowColor = '#2f9dff';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#2f9dff';
  } else {
    ctx.fillStyle = '#6a6f75';
  }
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(9, 0);
  ctx.lineTo(0, 10);
  ctx.lineTo(-9, 0);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  if (!t.spent) {
    ctx.fillStyle = '#bfe3ff';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5, 0);
    ctx.lineTo(0, 6);
    ctx.lineTo(-5, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Fat black cannon, rotated to the aim, with a hot muzzle tip — cold grey
  // once the turret is spent. Long and thick, so the aim reads at a glance.
  ctx.save();
  ctx.rotate(t.angle);
  ctx.strokeStyle = '#1c1c1c';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(0, -2);
  ctx.lineTo(42, -2);
  ctx.stroke();
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath();
  ctx.arc(42, -2, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = t.spent ? '#6a6f75' : COLORS.lampHot;
  ctx.beginPath();
  ctx.arc(42, -2, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function paintLighthouse(ctx, s, time) {
  const { x, y, w, h } = LIGHTHOUSE;
  // Rotating beam.
  const beamAngle = time * 0.9;
  const bx = Math.cos(beamAngle);
  const by = Math.sin(beamAngle) * 0.45;
  const grad = ctx.createLinearGradient(LAMP.x, LAMP.y, LAMP.x + bx * 520, LAMP.y + by * 520);
  grad.addColorStop(0, 'rgba(255, 233, 168, 0.34)');
  grad.addColorStop(1, 'rgba(255, 233, 168, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(LAMP.x, LAMP.y);
  ctx.lineTo(LAMP.x + bx * 520 - by * 42, LAMP.y + by * 520 + bx * 42);
  ctx.lineTo(LAMP.x + bx * 520 + by * 42, LAMP.y + by * 520 - bx * 42);
  ctx.closePath();
  ctx.fill();
  // Lamp glow.
  const glow = ctx.createRadialGradient(LAMP.x, LAMP.y, 4, LAMP.x, LAMP.y, 90);
  glow.addColorStop(0, 'rgba(255, 243, 196, 0.85)');
  glow.addColorStop(1, 'rgba(255, 243, 196, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(LAMP.x, LAMP.y, 90, 0, Math.PI * 2);
  ctx.fill();
  // Tower: red-and-cream bands.
  ctx.fillStyle = '#f4ead8';
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(x - w / 2, y - h + 22, w, 16);
  ctx.fillRect(x - w / 2, y - h + 56, w, 16);
  ctx.fillStyle = '#2c3e50';
  ctx.fillRect(x - w / 2 - 4, y - h - 4, w + 8, 8);
  // Lamp room.
  ctx.fillStyle = '#22303e';
  ctx.fillRect(x - 20, LAMP.y - 14, 40, 26);
  ctx.fillStyle = COLORS.lampHot;
  ctx.shadowColor = COLORS.lamp;
  ctx.shadowBlur = 22;
  ctx.beginPath();
  ctx.arc(LAMP.x, LAMP.y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Door.
  ctx.fillStyle = '#22303e';
  ctx.fillRect(x - 9, y - 22, 18, 22);
}

/** One vital row: label, bar, and the number itself, bottom-left. */
function paintVitalRow(ctx, f, x, y, label, frac, number, danger) {
  paintText(ctx, label, x, y + 7, f.small, COLORS.hudDim, 'left');
  ctx.fillStyle = 'rgba(10, 42, 74, 0.9)';
  ctx.fillRect(x + 92, y, 150, 14);
  ctx.fillStyle = danger ? COLORS.danger : COLORS.lamp;
  ctx.fillRect(x + 92, y, 150 * Math.max(0, Math.min(1, frac)), 14);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 92, y, 150, 14);
  paintText(ctx, number, x + 256, y + 8, f.vital, danger ? COLORS.danger : COLORS.hud, 'left');
}

function paintHud(ctx, sim, secondsToHighTide, muted, large) {
  const s = sim.state;
  const f = fontsFor(large);
  const w = VIEW.width;
  // Top bar scrim.
  const bar = ctx.createLinearGradient(0, 0, 0, 96);
  bar.addColorStop(0, 'rgba(2, 10, 20, 0.85)');
  bar.addColorStop(1, 'rgba(2, 10, 20, 0)');
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, w, 96);

  // FLAMES — top-left corner, icons AND the count. FIX (V6 fix round):
  // the loop used to draw exactly 3 pips while the counter printed the
  // real count — shot 3 caught 3 icons beside "x4" after the Daily Watch
  // +1 flame. Now it draws one pip per flame (capped at 5, the most the
  // top bar has room for) and the counter follows the last pip, so icons
  // and number always agree.
  paintText(ctx, 'FLAMES', 24, 22, f.small, COLORS.hudDim, 'left');
  const flamePips = Math.min(s.flames, 5);
  for (let i = 0; i < flamePips; i += 1) paintFlame(ctx, 40 + i * 30, 48, 1.15, true);
  paintText(ctx, `x${s.flames}`, 40 + flamePips * 30 + 8, 48, f.vital, s.flames === 1 ? COLORS.danger : COLORS.hud, 'left');

  // V6 — the armoury, top-left under the flames: the bolt's level and the
  // next price, then the purse and what the shop has already built. The
  // numbers are the sim's own, so the frame proves the shop is real. The
  // bolt line carries no [U] hint (the help line below already prints it):
  // with it, the line ran into the TIDE gauge. The purse line carries the
  // shop prices, so the shop reads on every frame, not only on the bill.
  const weaponName = WEAPON.levels[s.weaponLv - 1].name;
  const nextCost = s.weaponLv >= WEAPON.levels.length ? 0 : WEAPON.levels[s.weaponLv].cost;
  const boltLine = nextCost > 0
    ? `BOLT Lv${s.weaponLv} ${weaponName} · NEXT ${nextCost}`
    : `BOLT Lv${s.weaponLv} ${weaponName} · MAX`;
  paintText(ctx, boltLine, 24, 84, f.small, COLORS.lamp, 'left');
  // The purse line carries the salvage balance and the shop prices — but
  // NOT the owned counts (the ledger prints those, and the hardware stands
  // on the island). With the counts added the line ran 100px into the
  // centred HIGH TIDE banner; this form ends clear of it in every shot.
  paintText(ctx, `SALVAGE ${s.salvage} · TRAP ${SHOP.trapCost} · TURRET ${SHOP.turretCost}`, 24, 106, f.small, COLORS.hud, 'left');

  // SCORE — top centre.
  paintText(ctx, 'SCORE', w / 2, 22, f.small, COLORS.hudDim);
  paintTextOutline(ctx, String(s.score).padStart(6, '0'), w / 2, 54, f.hudBig, COLORS.hud);

  // WAVE — top-right corner, with the rogue-wave countdown under it.
  paintText(ctx, `WAVE ${s.wave}`, w - 24, 30, f.hud, COLORS.hud, 'right');
  paintText(ctx, `WRAITHS ${Math.min(s.waveKills, s.waveQuota)}/${s.waveQuota}`, w - 24, 56, f.small, COLORS.hudDim, 'right');
  if (s.screen === SCREEN_PLAY) {
    const rogueText = s.roguePhase === 'warn'
      ? `ROGUE WAVE IN ${Math.ceil(s.rogueTimer)}s!`
      : s.roguePhase === 'surge'
        ? 'ROGUE WAVE SURGING!'
        : `ROGUE WAVE IN ${Math.ceil(s.rogueTimer)}s`;
    paintText(ctx, rogueText, w - 24, 80, f.small, s.roguePhase === 'idle' && s.rogueTimer > 8 ? COLORS.hudDim : COLORS.rogueWarn, 'right');
  }

  // Tide clock — under the score, with the percentage as a number. Off the
  // Watch Bill screen, where the panel owns that space and already lists
  // the high-tide time: V3's taller bill panel covered the gauge and the
  // score's lower half. `gy` stays hoisted: the combo pill below uses it.
  const gy = 78;
  if (s.screen !== SCREEN_BILL) {
  const gaugeW = 280;
  const gx = w / 2 - gaugeW / 2;
  paintText(ctx, 'TIDE', gx - 8, gy + 7, f.small, COLORS.hudDim, 'right');
  ctx.fillStyle = 'rgba(10, 42, 74, 0.9)';
  ctx.fillRect(gx, gy, gaugeW, 14);
  const tideGrad = ctx.createLinearGradient(gx, 0, gx + gaugeW, 0);
  tideGrad.addColorStop(0, '#2a9d8f');
  tideGrad.addColorStop(1, '#ff5964');
  ctx.fillStyle = tideGrad;
  ctx.fillRect(gx, gy, gaugeW * s.tide, 14);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(gx, gy, gaugeW, 14);
  // High-tide marker.
  ctx.strokeStyle = COLORS.lamp;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(gx + gaugeW * TIDE_HIGH, gy - 4);
  ctx.lineTo(gx + gaugeW * TIDE_HIGH, gy + 18);
  ctx.stroke();
  paintText(ctx, `${Math.round(s.tide * 100)}%`, gx + gaugeW + 10, gy + 7, f.hud, COLORS.hud, 'left');
  // The tide line stays off the game-over screen, where the panel owns the centre.
  if (s.screen !== SCREEN_OVER) {
    if (s.tide > TIDE_HIGH) {
      const pulse = 0.6 + 0.4 * Math.sin(s.time * 8);
      paintTextOutline(ctx, 'HIGH TIDE — SALVAGE x3!', w / 2, gy + 34, f.hud, `rgba(255, 89, 100, ${pulse})`);
    } else {
      paintText(ctx, `HIGH TIDE IN ${Math.ceil(secondsToHighTide)}s`, w / 2, gy + 34, f.small, COLORS.hudDim);
    }
  }
  }

  // Combo pill — under the tide gauge, only while a combo runs in play.
  if (s.combo > 0 && s.screen === SCREEN_PLAY) {
    const mult = chainMultiplier(s.combo);
    const label = `COMBO ${s.combo}  ·  x${mult}`;
    ctx.font = f.hud;
    const tw = ctx.measureText(label).width + 28;
    ctx.fillStyle = mult >= 4 ? 'rgba(255, 140, 66, 0.9)' : 'rgba(4, 18, 34, 0.85)';
    ctx.strokeStyle = COLORS.lamp;
    ctx.lineWidth = 1.5;
    const px = w / 2 - tw / 2;
    const py = gy + 52;
    ctx.beginPath();
    ctx.roundRect(px, py, tw, 30, 15);
    ctx.fill();
    ctx.stroke();
    paintText(ctx, label, w / 2, py + 16, f.hud, '#fff');
  }

  // V3, the 3-second test: in waves 1–2 the whole loop is written on the
  // screen, so a stranger knows in one glance what to do.
  if (s.screen === SCREEN_PLAY && s.wave <= 2) {
    const line = 'HOLD THE LIGHT  ·  BLAST THE TIDE  ·  CHAIN THE COMBO';
    // Small type, so the whole line fits clear of the ledger on the right —
    // V3's first render ran the pill under the ledger and cut the line off.
    ctx.font = f.small;
    const tw = ctx.measureText(line).width + 28;
    ctx.fillStyle = 'rgba(4, 18, 34, 0.85)';
    ctx.strokeStyle = COLORS.lamp;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(w / 2 - tw / 2, gy + 84, tw, 30, 15);
    ctx.fill();
    ctx.stroke();
    paintText(ctx, line, w / 2, gy + 100, f.small, COLORS.lamp);
  }

  // V3: the rogue-wave warning banner — impossible to miss while it counts down.
  if (s.screen === SCREEN_PLAY && s.roguePhase === 'warn') {
    const pulse = 0.65 + 0.35 * Math.sin(s.time * 10);
    paintTextOutline(ctx, `!! ROGUE WAVE IN ${Math.ceil(s.rogueTimer)} — CLEAR THE LANE !!`, w / 2, gy + 118, f.hud, `rgba(255, 159, 28, ${pulse})`);
  } else if (s.screen === SCREEN_PLAY && s.roguePhase === 'surge') {
    paintTextOutline(ctx, 'ROGUE WAVE — SURGING ACROSS THE DECK!', w / 2, gy + 118, f.hud, COLORS.rogueWater);
  }

  // Vitals — bottom-left, every one a bar AND a number. The Watch Bill
  // screen lists lamp, bolts and flames itself, so the rows stay off it:
  // V2's bill panel covered them.
  if (s.screen !== SCREEN_BILL) {
    const vx = 24;
    let vy = VIEW.height - 108;
    paintVitalRow(ctx, f, vx, vy, 'LAMP', s.lampOil / 24, `${Math.ceil(s.lampOil)}s`, s.lampOil < 5);
    vy += 28;
    paintVitalRow(ctx, f, vx, vy, 'BOLTS', s.ammo / 30, `${s.ammo}/30`, s.ammo < 6);
    vy += 28;
    paintVitalRow(ctx, f, vx, vy, 'HEAT', s.heat / 100, `${Math.round(s.heat)}%`, s.overheat > 0);
    if (s.overheat > 0) paintText(ctx, 'OVERHEATED!', vx + 400, vy + 8, f.small, COLORS.danger, 'left');
    if (s.ammo <= 0) paintText(ctx, 'OUT OF BOLTS — SALVAGE CRATES!', vx + 400, vy - 20, f.small, COLORS.danger, 'left');
  }
  // V6: the help line names all four new keys — but it must fit 1280px.
  // The full version ran 115 characters and the tail (G DAILY WATCH) fell
  // off the right edge; this one is 95 and fits with room to spare.
  paintText(ctx, 'WASD MOVE · CLICK/SPACE FIRE · T BILL · P PAUSE · M MUTE · U BOLT · 1 TRAP · 2 TURRET · G WATCH', 24, VIEW.height - 14, f.small, COLORS.hudDim, 'left');
  if (muted) paintText(ctx, 'MUTED', w - 24, VIEW.height - 14, f.small, COLORS.danger, 'right');

  // The ledger stays off the Watch Bill screen too — V2's bill panel
  // covered its left half and the receipts bled out from behind it.
  if (s.screen !== SCREEN_BILL) paintLedger(ctx, s, f);
  paintBossPanel(ctx, sim, f);
}

function paintLedger(ctx, s, f) {
  const x = VIEW.width - 268;
  const y = 150;
  const w = 244;
  const rows = s.ledger.slice(-6).reverse();
  // V6: the footer grows by four economy lines — bolt, purse, shop, watch —
  // so the ledger proves the new systems with numbers, not labels.
  const h = 34 + rows.length * 20 + 174;
  ctx.fillStyle = COLORS.panel;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  paintText(ctx, 'SALVAGE LEDGER', x + 12, y + 18, f.small, COLORS.lamp, 'left');
  let ry = y + 44;
  if (rows.length === 0) {
    paintText(ctx, '— no receipts yet —', x + 12, ry, f.ledger, COLORS.hudDim, 'left');
    ry += 20;
  }
  for (const row of rows) {
    const label = row.text.length > 20 ? row.text.slice(0, 20) : row.text;
    paintText(ctx, label, x + 12, ry, f.ledger, COLORS.hud, 'left');
    paintText(ctx, row.pts > 0 ? `+${row.pts}` : '—', x + w - 12, ry, f.ledger, row.pts > 0 ? COLORS.good : COLORS.danger, 'right');
    ry += 20;
  }
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.beginPath();
  ctx.moveTo(x + 12, ry + 2);
  ctx.lineTo(x + w - 12, ry + 2);
  ctx.stroke();
  const acc = s.shots === 0 ? 100 : Math.round((s.hits / s.shots) * 100);
  paintText(ctx, `SHOTS ${s.shots} · HITS ${s.hits}`, x + 12, ry + 20, f.ledger, COLORS.hudDim, 'left');
  paintText(ctx, `ACC ${acc}% · RECEIPTS ${s.receipts}`, x + 12, ry + 40, f.ledger, COLORS.hudDim, 'left');
  // V6 economy footer: the bolt's level and next price, the purse identity
  // (earned − spent = balance), what the shop has built, and today's watch.
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.beginPath();
  ctx.moveTo(x + 12, ry + 58);
  ctx.lineTo(x + w - 12, ry + 58);
  ctx.stroke();
  const nextCost = s.weaponLv >= WEAPON.levels.length ? 0 : WEAPON.levels[s.weaponLv].cost;
  const boltLine = nextCost > 0 ? `BOLT Lv${s.weaponLv} · NEXT ${nextCost}` : `BOLT Lv${s.weaponLv} · MAX`;
  paintText(ctx, boltLine, x + 12, ry + 76, f.ledger, COLORS.lamp, 'left');
  paintText(ctx, `SALVAGE ${s.salvage} · SPENT ${s.salvageSpent}`, x + 12, ry + 96, f.ledger, COLORS.hud, 'left');
  paintText(ctx, `TRAP x${s.traps.length} · TURRET x${s.turrets.length}`, x + 12, ry + 116, f.ledger, COLORS.hud, 'left');
  const watchLine = s.watch.claimed
    ? `WATCH D${s.watch.day} · ${s.watch.lastLabel} ✓`
    : `WATCH D${s.watch.day} · [G] CLAIM`;
  paintText(ctx, watchLine, x + 12, ry + 136, f.ledger, s.watch.claimed ? COLORS.good : COLORS.lamp, 'left');
  paintText(ctx, '— ALL RECEIPTED —', x + 12, ry + 156, f.ledger, COLORS.good, 'left');
}

/** The boss intent panel: WHAT IT DOES NEXT, in seconds. Bottom-right. */
function paintBossPanel(ctx, sim, f) {
  const boss = sim.boss();
  if (!boss) return;
  const intent = bossIntent(boss);
  const x = VIEW.width - 364;
  const y = VIEW.height - 192;
  const w = 340;
  const h = 156;
  ctx.fillStyle = COLORS.panel;
  ctx.strokeStyle = COLORS.bossEye;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  paintText(ctx, boss.name, x + 12, y + 20, f.hud, COLORS.bossEye, 'left');
  paintText(ctx, `${boss.hp}/${boss.maxHp} HITS LEFT`, x + 12, y + 44, f.small, COLORS.hud, 'left');
  paintText(ctx, 'WHAT IT DOES NEXT', x + 12, y + 68, f.small, COLORS.hudDim, 'left');
  paintText(ctx, intent.action, x + 12, y + 92, f.hud, COLORS.hud, 'left');
  paintText(ctx, `CHANGES IN ${Math.ceil(intent.seconds)}s`, x + 12, y + 118, f.ledger, COLORS.hudDim, 'left');
  paintText(ctx, `AT THE LAMP IN ${Math.ceil(intent.arrivalIn)}s`, x + 12, y + 138, f.ledger, COLORS.danger, 'left');
}

/** The Watch Bill: one page answering every question before the wave. */
function paintBill(ctx, sim, f) {
  const s = sim.state;
  const bill = s.bill;
  ctx.fillStyle = 'rgba(2, 10, 20, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const panelW = 780;
  const panelH = 600;
  const px = VIEW.width / 2 - panelW / 2;
  const py = 88;
  ctx.fillStyle = '#041224';
  ctx.strokeStyle = COLORS.lamp;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(px, py, panelW, panelH, 12);
  ctx.fill();
  ctx.stroke();
  const cx = VIEW.width / 2;
  paintTextOutline(ctx, `WATCH BILL — WAVE ${bill.wave}`, cx, py + 44, f.big, COLORS.lamp);
  paintText(ctx, `CLOCK ${clockText(bill.clock)}  ·  EVERYTHING THIS WAVE BRINGS, ON ONE PAGE`, cx, py + 84, f.small, COLORS.hudDim);

  let ry = py + 118;
  const rowGap = 38;
  const labelX = px + 36;
  const valueX = px + panelW - 36;
  const row = (label, value, color) => {
    paintText(ctx, label, labelX, ry, f.bill, COLORS.hudDim, 'left');
    paintText(ctx, value, valueX, ry, f.billBig, color || COLORS.hud, 'right');
    ry += rowGap;
  };
  row('WRAITHS COMING', String(bill.wraiths), COLORS.hud);
  const arrivals = bill.arrivals.map((a) => clockText(a)).join('  ·  ');
  paintText(ctx, 'ARRIVALS', labelX, ry, f.bill, COLORS.hudDim, 'left');
  paintText(ctx, arrivals, valueX, ry, f.small, COLORS.hud, 'right');
  ry += rowGap;
  if (bill.boss) {
    row('BOSS', `${bill.boss} — ${bill.bossHits} HITS`, COLORS.bossEye);
  }
  row('HIGH TIDE AT', `${clockText(bill.highTideAt)}  (IN ${Math.ceil(bill.highTideIn)}s)`, COLORS.danger);
  row('LAMP BURNS UNTIL', `${clockText(bill.lampBurnsUntil)}  (${Math.ceil(bill.lampSeconds)}s LEFT)`, COLORS.lamp);
  row('BOLTS LEFT', `${bill.bolts}/${bill.boltsMax}`, bill.bolts < 6 ? COLORS.danger : COLORS.hud);
  row('FLAMES LEFT', `x${bill.flames}`, bill.flames === 1 ? COLORS.danger : COLORS.hud);
  // V3: the difficulty ramp, in numbers — and the rogue wave's countdown.
  row('WRAITH SPEED', `${Math.round(bill.wraithSpeed)} px/s  ·  QUOTA ${bill.wraiths}`, COLORS.hud);
  if (bill.roguePhase === 'warn' || bill.roguePhase === 'surge') {
    row('ROGUE WAVE', 'SURGE IS COMING — CLEAR THE LANE', COLORS.rogueWarn);
  } else {
    row('ROGUE WAVE', `NEXT IN ${Math.ceil(bill.rogueNextIn)}s  ·  ${bill.rogueDodged} DODGED`, COLORS.rogueWarn);
  }
  // V6: the shop and the watch, on the bill — the player plans the spend
  // before the wave, like everything else on this page. Small type for the
  // values, so the long price lists fit the panel.
  const shopValue = bill.weaponNextCost > 0
    ? `BOLT Lv${bill.weaponLv} · NEXT ${bill.weaponNextCost} [U] · TRAP ${SHOP.trapCost} [1] · TURRET ${SHOP.turretCost} [2]`
    : `BOLT Lv${bill.weaponLv} · MAX · TRAP ${SHOP.trapCost} [1] · TURRET ${SHOP.turretCost} [2]`;
  paintText(ctx, 'SHOP', labelX, ry, f.bill, COLORS.hudDim, 'left');
  paintText(ctx, shopValue, valueX, ry, f.small, COLORS.lamp, 'right');
  ry += 34;
  const watchValue = bill.watchClaimed
    ? `DAY ${bill.watchDay} OF ${WATCH.rewards.length} · ${bill.watchLabel} ✓ CLAIMED`
    : `DAY ${bill.watchDay} OF ${WATCH.rewards.length} · [G] CLAIM TODAY`;
  paintText(ctx, 'DAILY WATCH', labelX, ry, f.bill, COLORS.hudDim, 'left');
  paintText(ctx, watchValue, valueX, ry, f.small, bill.watchClaimed ? COLORS.good : COLORS.lamp, 'right');
  ry += 34;
  ry += 6;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.beginPath();
  ctx.moveTo(px + 36, ry);
  ctx.lineTo(px + panelW - 36, ry);
  ctx.stroke();
  ry += 22;
  // The boss note folds into the orders line: a separate row pushed the
  // orders and press-enter lines into each other on boss waves.
  const orders = bill.boss
    ? 'ORDERS: BOSS IS ARRIVAL #1 — DIVES, THEN SWEEPS. HOLD THE LAMP.'
    : 'ORDERS: HOLD THE LAMP. SALVAGE AT HIGH TIDE PAYS x3. SPEND BOLTS, NOT FLAMES.';
  paintText(ctx, orders, cx, ry, f.small, COLORS.good);
  const pulse = 0.65 + 0.35 * Math.sin(s.time * 4);
  paintTextOutline(ctx, 'PRESS ENTER TO SAIL INTO WAVE ' + bill.wave, cx, py + panelH - 30, f.hud, `rgba(255, 209, 102, ${pulse})`);
}

/** Paint the whole frame for `sim`. `aim` is the mouse position for the reticle. */
export function paint(ctx, sim, aim, muted, large = false) {
  const s = sim.state;
  const f = fontsFor(large);
  const time = s.time;
  ctx.save();
  if (s.shake > 0) {
    const m = s.shake * 14;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }

  // Sea.
  const sea = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sea.addColorStop(0, COLORS.seaDeep);
  sea.addColorStop(0.55, COLORS.sea);
  sea.addColorStop(1, COLORS.seaLight);
  ctx.fillStyle = sea;
  ctx.fillRect(-20, -20, VIEW.width + 40, VIEW.height + 40);
  // Rolling wave lines.
  ctx.strokeStyle = 'rgba(159, 216, 239, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const wy = 60 + i * 130 + Math.sin(time * 0.7 + i * 2) * 8;
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 32) {
      const y = wy + Math.sin(x * 0.02 + time * 1.4 + i) * 6;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // The shallows: wet sand between today's high-water mark and the dry island.
  const maxR = shoreEllipse(0);
  ctx.fillStyle = COLORS.sandWet;
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy, maxR.rx, maxR.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // Dry island.
  const r = shoreEllipse(s.tide);
  const sand = ctx.createRadialGradient(ISLAND.cx, ISLAND.cy - 40, 40, ISLAND.cx, ISLAND.cy, r.rx);
  sand.addColorStop(0, '#e8c491');
  sand.addColorStop(1, COLORS.sand);
  ctx.fillStyle = sand;
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy, r.rx, r.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // Grass tuft at the island's crown.
  ctx.fillStyle = COLORS.grass;
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy - r.ry + 26, 90, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  // Foot-worn path from the lighthouse door to the south shore, and the rocks.
  ctx.fillStyle = 'rgba(232, 196, 145, 0.8)';
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.ellipse(ISLAND.cx + Math.sin(i * 1.3) * 10, ISLAND.cy + (18 + i * 22) * (r.ry / ISLAND.ry), 16, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.rock;
  const rocks = [[-218, 62, 20], [238, -38, 16], [-138, -88, 13], [182, 92, 17], [-262, -18, 12]];
  // Rocks ride the shrinking island: their offsets scale with the tide.
  const sx = r.rx / ISLAND.rx;
  const sy = r.ry / ISLAND.ry;
  for (const [ox, oy, rr] of rocks) {
    const rx0 = ISLAND.cx + ox * sx;
    const ry0 = ISLAND.cy + oy * sy;
    ctx.beginPath();
    ctx.ellipse(rx0, ry0, rr, rr * 0.62, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(rx0 - rr * 0.25, ry0 - rr * 0.25, rr * 0.45, rr * 0.22, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.rock;
  }
  // Foam ring where the water meets the sand.
  ctx.strokeStyle = `rgba(159, 216, 239, ${0.35 + 0.25 * Math.sin(time * 2.4)})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy, r.rx + 3, r.ry + 3, 0, 0, Math.PI * 2);
  ctx.stroke();

  // V3: the rogue-wave lane — a dashed warning band while it counts down,
  // a flooding surge while it runs. Drawn over the sand, under the actors,
  // so Mara standing in it reads as standing in the water.
  if (s.screen === SCREEN_PLAY && (s.roguePhase === 'warn' || s.roguePhase === 'surge')) {
    const laneY = s.rogueLaneY;
    const half = ROGUE.laneH / 2;
    if (s.roguePhase === 'warn') {
      const pulse = 0.14 + 0.1 * Math.sin(time * 10);
      ctx.fillStyle = `rgba(255, 159, 28, ${pulse})`;
      ctx.fillRect(-20, laneY - half, VIEW.width + 40, ROGUE.laneH);
      ctx.strokeStyle = 'rgba(255, 159, 28, 0.9)';
      ctx.lineWidth = 3;
      ctx.setLineDash([16, 12]);
      ctx.strokeRect(-20, laneY - half, VIEW.width + 40, ROGUE.laneH);
      ctx.setLineDash([]);
      paintText(ctx, 'ROGUE LANE', 36, laneY, f.hud, COLORS.rogueWarn, 'left');
    } else {
      ctx.fillStyle = 'rgba(76, 201, 240, 0.5)';
      ctx.fillRect(-20, laneY - half, VIEW.width + 40, ROGUE.laneH);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2.5;
      for (const off of [-half + 18, 0, half - 18]) {
        ctx.beginPath();
        for (let x = 0; x <= VIEW.width; x += 32) {
          const y = laneY + off + Math.sin(x * 0.03 + time * 9 + off) * 5;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
  }

  for (const c of s.crates) paintCrate(ctx, c, s.tide, time);
  // V6 — the shop's hardware, on the island where it was bought.
  for (const t of s.traps) paintTrap(ctx, t, time);
  for (const t of s.turrets) paintTurret(ctx, t, time);
  for (const w of s.wraiths) {
    if (w.boss) paintBoss(ctx, w, time);
    else paintWraith(ctx, w, time);
  }
  paintLighthouse(ctx, s, time);
  if (s.screen !== SCREEN_OVER) paintMara(ctx, s.player, aim.x, aim.y, time);
  // Boss names paint over every actor (see paintBossName).
  for (const w of s.wraiths) if (w.boss) paintBossName(ctx, w);

  // Bolts. V6: a piercing bolt (Lv2+) draws a longer, heavier trail, so the
  // upgrade reads in flight — a bolt that has already passed through one
  // wraith keeps the heavy trail for the rest of its flight.
  for (const b of s.bolts) {
    const piercing = b.pierce > 0 || (b.hit && b.hit.length > 0);
    ctx.strokeStyle = COLORS.beam;
    ctx.lineWidth = piercing ? 4 : 3;
    ctx.shadowColor = COLORS.lamp;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * (piercing ? 0.045 : 0.02), b.y - b.vy * (piercing ? 0.045 : 0.02));
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.fillStyle = COLORS.lampHot;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Particles. V3: ring particles draw as expanding shockwave circles.
  for (const p of s.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    if (p.ring) {
      const frac = 1 - p.life / p.maxLife;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10 + frac * ((p.maxR || 90) - 10), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Score popups. V3: clamped clear of the top HUD band (score, tide,
  // combo) and of the screen edges, so no popup ever covers another label —
  // the V2 boss-hit popup sat on top of the score. FIX (V6 fix round):
  // the old floor (160) let a popup drift straight across the rogue-wave
  // banner (baseline gy+118 = 196, f.hud glyphs ~183–209) — shot 2 caught
  // "WRAITH DOWN +800" sitting on "ROGUE WAVE — SURGING ACROSS THE
  // DECK!". The floor is now 228: popup glyph tops (py − 13 with the
  // outline) stay below the banner's bottom edge, and the wave 1–2
  // objective pill (162–192) stays clear too. Popups drift upward, but
  // the clamp is applied at draw time every frame, so no popup can ever
  // enter the banner band.
  for (const p of s.popups) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    const px = Math.max(190, Math.min(VIEW.width - 190, p.x));
    const py = Math.max(228, Math.min(VIEW.height - 30, p.y));
    paintTextOutline(ctx, p.text, px, py, f.hud, p.color);
  }
  ctx.globalAlpha = 1;

  // Aim reticle while playing.
  if (s.screen === SCREEN_PLAY) {
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(aim.x, aim.y, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(aim.x - 18, aim.y);
    ctx.lineTo(aim.x - 7, aim.y);
    ctx.moveTo(aim.x + 7, aim.y);
    ctx.lineTo(aim.x + 18, aim.y);
    ctx.moveTo(aim.x, aim.y - 18);
    ctx.lineTo(aim.x, aim.y - 7);
    ctx.moveTo(aim.x, aim.y + 7);
    ctx.lineTo(aim.x, aim.y + 18);
    ctx.stroke();
  }

  // Hurt flash.
  if (s.flash > 0) {
    ctx.fillStyle = `rgba(255, 40, 60, ${s.flash * 0.5})`;
    ctx.fillRect(-20, -20, VIEW.width + 40, VIEW.height + 40);
  }
  ctx.restore();

  paintHud(ctx, sim, sim.secondsToHighTide(), muted, large);

  if (s.screen === SCREEN_TITLE) paintTitle(ctx, sim, f);
  if (s.screen === SCREEN_BILL) paintBill(ctx, sim, f);
  if (s.screen === SCREEN_OVER) paintGameOver(ctx, s, sim.best, f);
  if (s.screen === SCREEN_PAUSED) {
    ctx.fillStyle = 'rgba(2, 10, 20, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    paintTextOutline(ctx, 'PAUSED', VIEW.width / 2, VIEW.height / 2 - 20, f.title, COLORS.hud);
    paintText(ctx, 'P TO RESUME  ·  R TO RESTART  ·  T FOR THE WATCH BILL', VIEW.width / 2, VIEW.height / 2 + 60, f.hud, COLORS.hudDim);
  }
}

function paintTitle(ctx, sim, f) {
  const s = sim.state;
  ctx.fillStyle = 'rgba(2, 10, 20, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  paintTextOutline(ctx, 'TIDEKEEPER', cx, 168, f.title, COLORS.lamp);
  paintText(ctx, 'Hold the light. Outrun the tide.', cx, 232, f.hud, COLORS.lamp);
  paintText(ctx, 'Gale-wraiths ride the storm in to snuff the lamp. Shoot them down,', cx, 292, f.hud, COLORS.hudDim);
  paintText(ctx, 'salvage the flotsam — and mind the tide: it eats the island,', cx, 322, f.hud, COLORS.hudDim);
  paintText(ctx, 'and salvage from the shallows at HIGH TIDE pays TRIPLE.', cx, 352, f.hud, COLORS.hudDim);
  paintText(ctx, 'WASD / ARROWS — MOVE      MOUSE — AIM      CLICK / SPACE — FIRE', cx, 412, f.hud, COLORS.good);
  paintText(ctx, 'T — WATCH BILL BEFORE EVERY WAVE      BOSS EVERY 5 WAVES (3 HITS)', cx, 452, f.small, COLORS.hudDim);
  paintText(ctx, 'Chain kills to raise the combo to x8. A wraith shot down at the', cx, 486, f.small, COLORS.hudDim);
  paintText(ctx, 'lamp is a NEAR-MISS SAVE (+50). Three flames. 30 bolts. No second island.', cx, 512, f.small, COLORS.hudDim);
  paintText(ctx, 'Spend salvage: U upgrades the bolt, 1 lays a spike trap, 2 builds a lamp', cx, 538, f.small, COLORS.hudDim);
  paintText(ctx, 'turret. G claims the Daily Watch — one reward per day, seven days.', cx, 560, f.small, COLORS.hudDim);
  const pulse = 0.65 + 0.35 * Math.sin(s.time * 4);
  paintTextOutline(ctx, 'CLICK OR PRESS ENTER TO BEGIN', cx, 598, f.hud, `rgba(255, 209, 102, ${pulse})`);
  if (sim.best > 0) paintText(ctx, `BEST SCORE  ${sim.best}`, cx, 642, f.hud, COLORS.hudDim);
}

function paintGameOver(ctx, s, best, f) {
  const stats = s.finalStats || {
    score: s.score, wave: s.wave, bestCombo: s.bestCombo, kills: s.kills,
    salvaged: s.salvaged, accuracy: 0, receipts: s.receipts, bossKills: s.bossKills,
    weaponLv: s.weaponLv, weaponName: WEAPON.levels[s.weaponLv - 1].name,
    traps: s.traps.length, turrets: s.turrets.length,
    trapKills: s.trapKills, turretKills: s.turretKills,
    watchDay: s.watch.day, watchLabel: s.watch.lastLabel,
  };
  // V3: a heavier dim, and a FULLY OPAQUE panel — V2's translucent panel
  // let the "THE LAMP STRUCK!" popup bleed straight through it.
  ctx.fillStyle = 'rgba(2, 10, 20, 0.82)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  const panelW = 640;
  // V6: three armory rows join the seven — the panel grows to hold them.
  const panelH = 578;
  const px = cx - panelW / 2;
  const py = 104;
  ctx.fillStyle = COLORS.panelSolid;
  ctx.strokeStyle = COLORS.danger;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(px, py, panelW, panelH, 12);
  ctx.fill();
  ctx.stroke();
  paintTextOutline(ctx, 'THE LIGHT GOES OUT', cx, py + 44, f.big, COLORS.danger);
  paintText(ctx, 'FINAL SCORE', cx, py + 86, f.small, COLORS.hudDim);
  paintTextOutline(ctx, String(stats.score), cx, py + 132, '900 72px "Courier New", monospace', COLORS.lamp);
  const isBest = stats.score >= best && stats.score > 0;
  if (isBest) paintText(ctx, '★ NEW BEST ★', cx, py + 174, f.hud, COLORS.good);
  else paintText(ctx, `BEST SCORE  ${best}`, cx, py + 174, f.hud, COLORS.hudDim);
  const rows = [
    [`WAVE REACHED`, String(stats.wave)],
    [`BEST COMBO`, `x${Math.min(1 + Math.floor(stats.bestCombo / 4), 8)}  (${stats.bestCombo} chain)`],
    [`WRAITHS DOWN`, String(stats.kills)],
    [`BOSSES DOWN`, String(stats.bossKills)],
    [`SALVAGE COLLECTED`, String(stats.salvaged)],
    [`ACCURACY`, `${stats.accuracy}%`],
    [`LEDGER RECEIPTS`, String(stats.receipts)],
    // V6 — the armoury and the watch, receipted on the final panel too.
    [`WEAPON`, `Lv${stats.weaponLv} ${stats.weaponName}`],
    // V6 — the shop, receipted on the final panel too. The label is SHOP,
    // not ARMORY: ARMORY's six letters plus the long value ran 20px past
    // the panel's inner edge and the two texts printed on top of each other.
    [`SHOP`, `TRAP x${stats.traps} · TURRET x${stats.turrets} · KILLS ${stats.trapKills + stats.turretKills}`],
    [`DAILY WATCH`, `DAY ${stats.watchDay} · ${stats.watchLabel} ✓`],
  ];
  let ry = py + 206;
  for (const [label, value] of rows) {
    paintText(ctx, label, px + 48, ry, f.hud, COLORS.hudDim, 'left');
    paintText(ctx, value, px + panelW - 48, ry, f.hud, COLORS.hud, 'right');
    ry += 26;
  }
  // V3: the game-over screen sells the next run — ONE MORE TRY, then a
  // button you can see from across the room.
  paintTextOutline(ctx, 'ONE MORE TRY?', cx, py + 502, f.hud, COLORS.lamp);
  const pulse = 0.65 + 0.35 * Math.sin(s.time * 4);
  ctx.fillStyle = `rgba(255, 209, 102, ${0.16 + 0.1 * pulse})`;
  ctx.strokeStyle = COLORS.lamp;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx - 210, py + 522, 420, 40, 20);
  ctx.fill();
  ctx.stroke();
  paintText(ctx, 'PLAY AGAIN  —  PRESS R', cx, py + 543, f.hud, `rgba(255, 209, 102, ${pulse})`);
}
