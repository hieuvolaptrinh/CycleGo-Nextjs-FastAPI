// Each pose appears once, from its scroll progress until the next one.
// The numbered poses follow the crank: 01 down, 02 back, 03 up, 04 forward.
// 12, 23, 34 and 41 lie halfway between, so the pedals turn 45 degrees a step.
const sequence = [
  ["intro-01", 0],
  ["ride-01", 0.06],
  ["ride-12", 0.0925],
  ["ride-02", 0.125],
  ["ride-23", 0.1575],
  ["ride-03", 0.19],
  ["ride-34", 0.2225],
  ["ride-04", 0.255],
  ["ride-41", 0.2875],
  ["reach", 0.32],
  ["lift", 0.39],
  ["release-04", 0.45],
  ["release-05", 0.5],
  ["coast-12", 0.57],
  ["coast-02", 0.63],
  ["coast-23", 0.69],
  ["coast-03", 0.75],
  ["coast-34", 0.81],
] as const;

export const frames = sequence.map(([name]) => name);

// In-between poses are cut into a far-leg layer and a rider layer.
export function turnOf(name: string) {
  return name.match(/^(?:ride|coast)-(12|23|34|41)$/)?.[1];
}

export function sourcesOf(name: string) {
  const turn = turnOf(name);
  return turn ? [`turn-${turn}-far`, `turn-${turn}-near`] : [name, name];
}

export const rideStart = 0.06;
export const releaseAt = 0.5;
export const rideEnd = 0.88;
export const openHand = frames.indexOf("release-05");

function fraction(p: number, from: number, to: number) {
  return Math.max(0, Math.min(1, (p - from) / (to - from)));
}

// Keep rolling through the pickup. The bike reaches the center at release.
export function rideDistance(p: number) {
  const before = fraction(p, rideStart, releaseAt);
  const after = fraction(p, releaseAt, rideEnd);
  return 0.5 * (before + after * (0.625 + 0.375 * after));
}

export function frameAt(p: number) {
  return sequence.findLastIndex(([, start]) => p >= start);
}
