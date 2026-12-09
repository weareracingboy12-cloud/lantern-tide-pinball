// A small seeded random number generator: the same seed gives the same
// game, which is what makes the screenshot scenes repeatable and the
// skill-shot lane fair from one visit to the next.

export function createRandom(seed) {
  // mulberry32: a tiny generator with a long period, good enough for
  // picking lanes, jittering bumpers and staging the demo scenes.
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number in [min, max] from the generator. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** One element of `items`, picked by the generator. */
export function randomPick(random, items) {
  return items[Math.floor(random() * items.length)];
}
