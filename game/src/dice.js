// A small seeded dice bag (mulberry32) so a screenshot scene staged from a
// seed always plays out the same way, and so the game never depends on
// Math.random's mood. One function, one job: turn a seed into a stream.
export function seededDice(seed) {
  let a = seed >>> 0;
  return function roll() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A dice bag with the helpers the simulation needs: range, pick, angle, chance. */
export function makeDice(seed) {
  const roll = seededDice(seed);
  return {
    roll,
    range(min, max) {
      return min + roll() * (max - min);
    },
    whole(min, max) {
      return Math.floor(min + roll() * (max - min + 1));
    },
    pick(list) {
      return list[Math.floor(roll() * list.length)];
    },
    angle() {
      return roll() * Math.PI * 2;
    },
    chance(p) {
      return roll() < p;
    },
  };
}
