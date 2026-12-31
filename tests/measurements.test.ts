import assert from 'node:assert/strict';
import test from 'node:test';
import { PROFILES, getProfileRowMetrics, getWallTop, getSpacebarArch, getProfilePeak, SPEC_COLUMNS, formatSpecValue } from '../src/data/profiles';
import { specSource } from '../src/data/provenance';
import { sampleAxisSlice, buildKeycapMesh } from '../src/engine/geometry';

for (const p of PROFILES) test(p.name, () => {
  for (let r = 0; r < 6; r++) {
    const convex = r === 5;
    const z = convex ? 0 : p.topZOff;
    const m = getProfileRowMetrics(p, r, 6);
    const wall = getWallTop(p);
    const near = (a: number, b: number) => Math.abs(a - b) < 0.0001;
    assert.ok(near(m.contactH, p.heights[r] + (convex ? getSpacebarArch(p) : -p.dishDepth)));
    assert.ok(near(Math.atan(m.heightDiff / p.topD) * 180 / Math.PI, p.angles[r]));
    const slope = (run: number, rise: number) => Math.atan2(run, rise) * 180 / Math.PI;
    assert.ok(near(m.frontWallAngle, slope(p.baseD / 2 - wall.hd - z, m.frontWallH)));
    assert.ok(near(m.rearWallAngle, slope(p.baseD / 2 - wall.hd + z, m.rearWallH)));
    assert.ok(near(m.sideAngle, slope(p.baseW / 2 - wall.hw, m.sideWallH)));
    if (convex && p.spacebarArch == null) assert.match(specSource(p, r, 'contactH'), /default/);
    assert.equal(m.deskAngle, p.angles[r] + 6);
    for (const col of SPEC_COLUMNS) {
      assert.ok(formatSpecValue(col.id, m, p));
      if (col.group !== 'catalog') assert.ok(specSource(p, r, col.id));
    }
    // Capture real vertex uploads without requiring a GPU.
    let vertices: Float32Array | undefined;
    const gl = {
      createBuffer() { return {}; }, bindBuffer() {},
      bufferData(_: unknown, data: Float32Array) { vertices ??= data; },
    } as unknown as WebGLRenderingContext;
    const side = buildKeycapMesh(gl, p, r, convex, false).slice.outer;
    const front = sampleAxisSlice(p, r, convex, 'front').outer;
    assert.ok(vertices && vertices.every(Number.isFinite));
    const points = [
      [0, m.contactH, z],
      [0, m.frontWallH, z + wall.hd],
      [0, m.rearWallH, z - wall.hd],
      [wall.hw, m.sideWallH, z],
    ];
    for (const [x, y, depth] of points) {
      const label = p.id + ' row ' + r + ' point ' + [x, y, depth];
      assert.ok(vertices.some((v, i) => i % 3 === 0 && near(v, x) && near(vertices![i+1], y) && near(vertices![i+2], depth)), 'mesh ' + label);
      if (!x) assert.ok(side.some(([u,h]) => near(u, depth) && near(h,y)), 'side ' + label);
      if (depth === z) assert.ok(front.some(([u,h]) => near(u,x) && near(h,y)), 'front ' + label);
    }
    if (convex) {
      const peak = getProfilePeak(p, r);
      const max = Math.max(...side.map(pt => pt[1]));
      assert.ok(peak.height >= max - 0.0001 && peak.height - max < 0.01);
    }
  }
});
