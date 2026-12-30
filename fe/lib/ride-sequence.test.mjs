import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import {
  frameAt,
  frames,
  releaseAt,
  rideDistance,
  rideStart,
  rideEnd,
  sourcesOf,
} from "./ride-sequence.ts";

test("the stationary greeting leads into a mid-ride release and continued pedaling", () => {
  const positions = Array.from({ length: 1001 }, (_, i) => i / 1000);
  const sequence = positions.map(frameAt).filter((f, i, a) => f !== a[i - 1]);
  assert.deepEqual(sequence, [...frames.keys()]);
  assert.equal(rideDistance(releaseAt), 0.5);
  for (const p of positions.reverse()) {
    assert.equal(rideDistance(p) === 0, p <= rideStart);
    assert.equal(rideDistance(p) === 1, p >= rideEnd);
    assert.equal(frameAt(p) >= frames.indexOf("release-05"), p >= releaseAt);
  }
});

test("the rider and separate bottle assets exist", () => {
  for (const name of [...frames.flatMap(sourcesOf), "bottle", "ivory"]) {
    assert.ok(
      existsSync(
        new URL(`../public/images/cyclego/young/${name}.webp`, import.meta.url),
      ),
      name,
    );
  }
});
