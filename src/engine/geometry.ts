export { evalTopSurface } from '../data/profiles';
import { evalTopSurface, getWallTop, KeycapProfile } from '../data/profiles';

export interface MeshBuffers {
  vboPos: WebGLBuffer | null;
  vboNorm: WebGLBuffer | null;
  vboMeta: WebGLBuffer | null;
  ibo: WebGLBuffer | null;
  count: number;
}

export interface SliceData {
  outer: [number, number][];
  inner: [number, number][];
}

export interface CachedKeycap {
  outerMesh: MeshBuffers;
  cutWallMesh: MeshBuffers | null;
  slice: SliceData;
}

export function roundedRectSDF(px: number, pz: number, halfW: number, halfD: number, radius: number): number {
  const r = Math.min(radius, halfW * 0.92, halfD * 0.92);
  const ix = halfW - r;
  const iz = halfD - r;
  const dx = Math.abs(px) - ix;
  const dz = Math.abs(pz) - iz;
  return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - r;
}

export function roundedRectPoint(angle: number, halfW: number, halfD: number, radius: number): [number, number] {
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  const ax = Math.abs(dx);
  const az = Math.abs(dz);
  const r = Math.min(radius, halfW * 0.92, halfD * 0.92);
  const ix = halfW - r;
  const iz = halfD - r;

  const tx = ax > 1e-8 ? halfW / ax : 1e9;
  const tz = az > 1e-8 ? halfD / az : 1e9;
  const tBox = tx < tz ? tx : tz;
  const bx = ax * tBox;
  const bz = az * tBox;

  if (bx <= ix || bz <= iz || r <= 1e-6) {
    return [dx * tBox, dz * tBox];
  }

  // Exact analytic intersection with the rounded corner quarter-circle centered at (ix, iz)
  const b = ax * ix + az * iz;
  const c = ix * ix + iz * iz - r * r;
  const disc = b * b - c;
  const t = b + Math.sqrt(disc > 0 ? disc : 0);
  return [dx * t, dz * t];
}

/**
 * Finds the exact maximum interior -X extent that stays strictly inside
 * the keycap's tapered rounded-rectangle inner wall at (y, z).
 * Eliminates any cutaway extrusion artifact poking through the outer shell.
 */
function findSafeInnerDepthX(
  z: number,
  y: number,
  p: KeycapProfile,
  h: number,
  zOff: number
): number {
  const t = Math.max(0, Math.min(1, y / Math.max(1, h)));
  const bulge = Math.sin(t * Math.PI) * p.wallBulge;
  const { bevel } = getWallTop(p);
  const outerHW = p.baseW * 0.5 * (1 - t) + (p.topW * 0.5 + bevel * 0.25) * t + bulge;
  const outerHD = p.baseD * 0.5 * (1 - t) + (p.topD * 0.5 + bevel * 0.25) * t + bulge;
  const outerCR = p.baseRadius * (1 - t) + p.topRadius * t;

  const margin = p.wallThick + 0.3;
  const innerHW = Math.max(0.35, outerHW - margin);
  const innerHD = Math.max(0.35, outerHD - margin);
  const innerCR = Math.max(0.15, outerCR * 0.85);
  const localZ = z - zOff * t;

  if (Math.abs(localZ) >= innerHD) {
    return 0.0;
  }

  let lo = 0;
  let hi = innerHW;
  for (let iter = 0; iter < 12; iter++) {
    const mid = (lo + hi) * 0.5;
    if (roundedRectSDF(mid, localZ, innerHW, innerHD, innerCR) <= 0) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return lo;
}

export function buildMeshBuffers(
  gl: WebGLRenderingContext,
  positions: number[],
  normals: Float32Array | number[],
  meta: number[],
  indices: number[]
): MeshBuffers {
  const vboPos = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vboPos);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

  const vboNorm = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vboNorm);
  gl.bufferData(gl.ARRAY_BUFFER, normals instanceof Float32Array ? normals : new Float32Array(normals), gl.STATIC_DRAW);

  const vboMeta = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vboMeta);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(meta), gl.STATIC_DRAW);

  const ibo = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

  return { vboPos, vboNorm, vboMeta, ibo, count: indices.length };
}

export function computeSmoothNormals(positions: number[], indices: number[]): Float32Array {
  const norms = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const i0 = indices[i] * 3;
    const i1 = indices[i + 1] * 3;
    const i2 = indices[i + 2] * 3;
    const ax = positions[i1] - positions[i0];
    const ay = positions[i1 + 1] - positions[i0 + 1];
    const az = positions[i1 + 2] - positions[i0 + 2];
    const bx = positions[i2] - positions[i0];
    const by = positions[i2 + 1] - positions[i0 + 1];
    const bz = positions[i2 + 2] - positions[i0 + 2];
    const nx = ay * bz - az * by;
    const ny = az * bx - ax * bz;
    const nz = ax * by - ay * bx;
    norms[i0] += nx;
    norms[i0 + 1] += ny;
    norms[i0 + 2] += nz;
    norms[i1] += nx;
    norms[i1 + 1] += ny;
    norms[i1 + 2] += nz;
    norms[i2] += nx;
    norms[i2 + 1] += ny;
    norms[i2 + 2] += nz;
  }
  for (let i = 0; i < norms.length; i += 3) {
    const len = Math.hypot(norms[i], norms[i + 1], norms[i + 2]) || 1;
    norms[i] /= len;
    norms[i + 1] /= len;
    norms[i + 2] /= len;
  }
  return norms;
}

function intersectSegments2D(
  a0: [number, number],
  a1: [number, number],
  b0: [number, number],
  b1: [number, number]
): [number, number] | null {
  const dax = a1[0] - a0[0];
  const day = a1[1] - a0[1];
  const dbx = b1[0] - b0[0];
  const dby = b1[1] - b0[1];
  const denom = dax * dby - day * dbx;
  if (Math.abs(denom) < 1e-8) return null;
  const dx = b0[0] - a0[0];
  const dy = b0[1] - a0[1];
  const t = (dx * dby - dy * dbx) / denom;
  const u = (dx * day - dy * dax) / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return [a0[0] + t * dax, a0[1] + t * day];
  }
  return null;
}

export function offsetProfileInward(
  seamPts: [number, number][],
  thick: number,
  preserveLength = false
): [number, number][] {
  const n = seamPts.length;
  if (n < 3) return seamPts.map((pt) => [pt[0], pt[1]]);

  const segNorms: [number, number][] = [];
  for (let i = 0; i < n - 1; i++) {
    const du = seamPts[i + 1][0] - seamPts[i][0];
    const dy = seamPts[i + 1][1] - seamPts[i][1];
    const len = Math.hypot(du, dy) || 1;
    segNorms.push([dy / len, -du / len]);
  }

  const raw: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    if (i === 0) {
      const nx0 = Math.max(0.55, segNorms[0][0]);
      raw.push([seamPts[0][0] + thick / nx0, 0]);
      continue;
    }
    if (i === n - 1) {
      const nxLast = Math.max(0.55, -segNorms[n - 2][0]);
      raw.push([seamPts[n - 1][0] - thick / nxLast, 0]);
      continue;
    }
    const n0 = segNorms[i - 1];
    const n1 = segNorms[i];
    let bx = n0[0] + n1[0];
    let by = n0[1] + n1[1];
    const bl = Math.hypot(bx, by) || 1;
    bx /= bl;
    by /= bl;
    const denom = Math.max(0.55, bx * n0[0] + by * n0[1]);
    const scale = Math.min(thick * 1.4, thick / denom);
    const iu = seamPts[i][0] + bx * scale;
    const iy = Math.max(0, seamPts[i][1] + by * scale);
    raw.push([iu, iy]);
  }

  // Prune any self-intersection swallowtail loops formed when wall thickness > corner fillet radius
  const chain: { pt: [number, number]; origIndices: number[] }[] = raw.map((pt, idx) => ({
    pt,
    origIndices: [idx],
  }));

  let foundIntersection = true;
  let guard = 0;
  while (foundIntersection && guard < 24) {
    foundIntersection = false;
    guard++;
    outerLoop: for (let i = 0; i < chain.length - 3; i++) {
      // Search farthest non-adjacent segment first so entire corner loops are trimmed in one cut
      for (let j = chain.length - 2; j >= i + 2; j--) {
        const hit = intersectSegments2D(chain[i].pt, chain[i + 1].pt, chain[j].pt, chain[j + 1].pt);
        if (hit) {
          const mergedIndices: number[] = [];
          for (let k = i + 1; k <= j; k++) {
            mergedIndices.push(...chain[k].origIndices);
          }
          chain.splice(i + 1, j - i, { pt: hit, origIndices: mergedIndices });
          foundIntersection = true;
          break outerLoop;
        }
      }
    }
  }

  if (!preserveLength) {
    return chain.map((c) => c.pt);
  }

  const mapped: [number, number][] = new Array(n);
  for (const node of chain) {
    for (const idx of node.origIndices) {
      mapped[idx] = node.pt;
    }
  }
  return mapped;
}

/**
 * Exact half-span along the parallel axis where a slice line at `coord` (along the perpendicular axis)
 * intersects a rounded rectangle with half-extents (perpHalf, spanHalf) and corner radius `cr`.
 * Returns null if the slice plane lies completely outside the rounded rectangle.
 */
function roundedRectHalfSpan(
  coord: number,
  perpHalf: number,
  spanHalf: number,
  cr: number
): number | null {
  if (perpHalf <= 1e-5 || spanHalf <= 1e-5) return null;
  const r = Math.min(cr, perpHalf * 0.92, spanHalf * 0.92);
  const a = Math.abs(coord);
  if (a >= perpHalf) return null;
  const flatPerp = perpHalf - r;
  if (a <= flatPerp || r <= 1e-6) return spanHalf;
  const d = a - flatPerp;
  return spanHalf - r + Math.sqrt(Math.max(0, r * r - d * d));
}

export function sampleAxisSlice(
  p: KeycapProfile,
  rowIdx: number,
  isConvex: boolean,
  axis: 'side' | 'front',
  sliceOffset = 0
): SliceData {
  const h = p.heights[rowIdx];
  const ang = (p.angles[rowIdx] * Math.PI) / 180;
  const zOff = isConvex ? 0 : p.topZOff;
  const halfBW = p.baseW * 0.5;
  const halfBD = p.baseD * 0.5;
  const halfTW = p.topW * 0.5;
  const halfTD = p.topD * 0.5;
  const { bevel, run, drop } = getWallTop(p);

  const wallSteps = 8;
  const bevSteps = 4;
  const topSteps = 28;

  const wallHw = (t: number) => halfBW * (1 - t) + (halfTW + run) * t + Math.sin(t * Math.PI) * p.wallBulge;
  const wallHd = (t: number) => halfBD * (1 - t) + (halfTD + run) * t + Math.sin(t * Math.PI) * p.wallBulge;
  const wallCr = (t: number) => p.baseRadius * (1 - t) + (p.topRadius + bevel * 0.35) * t;

  if (axis === 'side') {
    const sx = sliceOffset;
    if (Math.abs(sx) >= halfBW - 1e-3) {
      return { outer: [], inner: [] };
    }

    const pts: [number, number][] = [];
    const hitsTop = Math.abs(sx) < halfTW - 0.04;

    if (hitsTop) {
      // Back wall rising t = 0 -> 1
      for (let r = 0; r <= wallSteps; r++) {
        const t = r / wallSteps;
        const hw = wallHw(t);
        const hd = wallHd(t);
        const cr = wallCr(t);
        const cz = zOff * t;
        const zSpan = roundedRectHalfSpan(sx, hw, hd, cr) ?? 0;
        const z = -zSpan + cz;
        const ex = sx * (halfTW / hw);
        const ez = -zSpan * (halfTD / hd) + cz;
        const rimY = evalTopSurface(ex, ez, p, h, ang, isConvex).y - drop;
        pts.push([z, Math.max(0, rimY * t)]);
      }
      // Back bevel
      for (let b = 1; b <= bevSteps; b++) {
        const aB = (b / bevSteps) * (Math.PI * 0.5);
        const out = Math.cos(aB) * run;
        const down = (1 - Math.sin(aB)) * drop;
        const hwB = halfTW + out;
        const hdB = halfTD + out;
        const crB = p.topRadius + out * 0.6;
        const zSpanB = roundedRectHalfSpan(sx, hwB, hdB, crB) ?? halfTD;
        const z = -zSpanB + zOff;
        const ex = sx * Math.min(1, halfTW / hwB);
        const ez = -zSpanB * Math.min(1, halfTD / hdB) + zOff;
        const y = evalTopSurface(ex, ez, p, h, ang, isConvex).y - down;
        pts.push([z, y]);
      }
      // Top surface across dish at x = sx
      const topZSpan = roundedRectHalfSpan(sx, halfTW, halfTD, p.topRadius) ?? halfTD;
      for (let i = 1; i < topSteps; i++) {
        const u = i / topSteps;
        const z = -topZSpan * (1 - u) + topZSpan * u + zOff;
        pts.push([z, evalTopSurface(sx, z, p, h, ang, isConvex).y]);
      }
      // Front bevel
      for (let b = bevSteps; b >= 1; b--) {
        const aB = (b / bevSteps) * (Math.PI * 0.5);
        const out = Math.cos(aB) * run;
        const down = (1 - Math.sin(aB)) * drop;
        const hwB = halfTW + out;
        const hdB = halfTD + out;
        const crB = p.topRadius + out * 0.6;
        const zSpanB = roundedRectHalfSpan(sx, hwB, hdB, crB) ?? halfTD;
        const z = zSpanB + zOff;
        const ex = sx * Math.min(1, halfTW / hwB);
        const ez = zSpanB * Math.min(1, halfTD / hdB) + zOff;
        const y = evalTopSurface(ex, ez, p, h, ang, isConvex).y - down;
        pts.push([z, y]);
      }
      // Front wall descending t = 1 -> 0
      for (let r = wallSteps; r >= 0; r--) {
        const t = r / wallSteps;
        const hw = wallHw(t);
        const hd = wallHd(t);
        const cr = wallCr(t);
        const cz = zOff * t;
        const zSpan = roundedRectHalfSpan(sx, hw, hd, cr) ?? 0;
        const z = zSpan + cz;
        const ex = sx * (halfTW / hw);
        const ez = zSpan * (halfTD / hd) + cz;
        const rimY = evalTopSurface(ex, ez, p, h, ang, isConvex).y - drop;
        pts.push([z, Math.max(0, rimY * t)]);
      }

      // Compute inner cavity respecting tapered side wall clearance at x = sx
      const rawInner = offsetProfileInward(pts, p.wallThick, true);
      if (Math.abs(sx) >= halfBW - p.wallThick) {
        return { outer: pts, inner: [[pts[0][0], 0], [pts[pts.length - 1][0], 0]] };
      }
      const innerMaxT = (() => {
        if (Math.abs(sx) <= wallHw(1) - p.wallThick) return 1;
        let lo = 0;
        let hi = 1;
        for (let iter = 0; iter < 14; iter++) {
          const mid = (lo + hi) * 0.5;
          if (wallHw(mid) - p.wallThick >= Math.abs(sx)) lo = mid;
          else hi = mid;
        }
        return lo;
      })();
      if (innerMaxT < 0.995) {
        const clampedInner = rawInner.map(([iz, iy]) => {
          const rimY = evalTopSurface(sx * (halfTW / Math.max(0.5, wallHw(innerMaxT))), iz, p, h, ang, isConvex).y - drop;
          const capY = Math.max(0, rimY * innerMaxT);
          return [iz, Math.min(iy, capY)] as [number, number];
        });
        return { outer: pts, inner: clampedInner };
      }
      return { outer: pts, inner: rawInner };
    }

    // Skirt / outer wall slice: halfTW <= |sx| < halfBW
    let tPeak = 1;
    if (Math.abs(sx) > wallHw(1)) {
      let lo = 0;
      let hi = 1;
      for (let iter = 0; iter < 16; iter++) {
        const mid = (lo + hi) * 0.5;
        if (wallHw(mid) >= Math.abs(sx)) lo = mid;
        else hi = mid;
      }
      tPeak = lo;
    }

    const slopeSteps = 10;
    const crestSteps = 14;
    for (let r = 0; r <= slopeSteps; r++) {
      const t = (r / slopeSteps) * tPeak;
      const hw = wallHw(t);
      const hd = wallHd(t);
      const cr = wallCr(t);
      const cz = zOff * t;
      const zSpan = roundedRectHalfSpan(Math.min(Math.abs(sx), hw - 1e-4), hw, hd, cr) ?? 0;
      const z = -zSpan + cz;
      const ex = Math.sign(sx) * halfTW;
      const ez = -zSpan * (halfTD / hd) + cz;
      const rimY = evalTopSurface(ex, ez, p, h, ang, isConvex).y - drop;
      pts.push([z, Math.max(0, rimY * t)]);
    }
    const hwP = wallHw(tPeak);
    const hdP = wallHd(tPeak);
    const crP = wallCr(tPeak);
    const czP = zOff * tPeak;
    const zSpanP = roundedRectHalfSpan(Math.min(Math.abs(sx), hwP - 1e-4), hwP, hdP, crP) ?? 0;
    for (let i = 1; i < crestSteps; i++) {
      const u = i / crestSteps;
      const zLocal = -zSpanP * (1 - u) + zSpanP * u;
      const z = zLocal + czP;
      const ex = Math.sign(sx) * halfTW;
      const ez = zLocal * (halfTD / hdP) + czP;
      const rimY = evalTopSurface(ex, ez, p, h, ang, isConvex).y - drop;
      pts.push([z, Math.max(0, rimY * tPeak)]);
    }
    for (let r = slopeSteps; r >= 0; r--) {
      const t = (r / slopeSteps) * tPeak;
      const hw = wallHw(t);
      const hd = wallHd(t);
      const cr = wallCr(t);
      const cz = zOff * t;
      const zSpan = roundedRectHalfSpan(Math.min(Math.abs(sx), hw - 1e-4), hw, hd, cr) ?? 0;
      const z = zSpan + cz;
      const ex = Math.sign(sx) * halfTW;
      const ez = zSpan * (halfTD / hd) + cz;
      const rimY = evalTopSurface(ex, ez, p, h, ang, isConvex).y - drop;
      pts.push([z, Math.max(0, rimY * t)]);
    }

    // If inside the hollow cavity at the base, build the inner cavity arch; otherwise solid plastic wall!
    if (Math.abs(sx) >= halfBW - p.wallThick - 0.05) {
      return { outer: pts, inner: [[pts[0][0], 0], [pts[pts.length - 1][0], 0]] };
    }
    let tInPeak = 0;
    {
      let lo = 0;
      let hi = tPeak;
      for (let iter = 0; iter < 14; iter++) {
        const mid = (lo + hi) * 0.5;
        if (wallHw(mid) - p.wallThick >= Math.abs(sx)) lo = mid;
        else hi = mid;
      }
      tInPeak = lo;
    }
    const innerPts: [number, number][] = [];
    for (let r = 0; r <= 6; r++) {
      const t = (r / 6) * tInPeak;
      const hwIn = Math.max(0.1, wallHw(t) - p.wallThick);
      const hdIn = Math.max(0.1, wallHd(t) - p.wallThick);
      const crIn = Math.max(0.1, wallCr(t) * 0.8);
      const cz = zOff * t;
      const zSpan = roundedRectHalfSpan(Math.min(Math.abs(sx), hwIn - 1e-4), hwIn, hdIn, crIn) ?? 0;
      const z = -zSpan + cz;
      const ex = Math.sign(sx) * halfTW;
      const ez = -zSpan * (halfTD / Math.max(0.5, wallHd(t))) + cz;
      const rimY = evalTopSurface(ex, ez, p, h, ang, isConvex).y - drop;
      innerPts.push([z, Math.max(0, rimY * t)]);
    }
    for (let r = 6; r >= 0; r--) {
      const t = (r / 6) * tInPeak;
      const hwIn = Math.max(0.1, wallHw(t) - p.wallThick);
      const hdIn = Math.max(0.1, wallHd(t) - p.wallThick);
      const crIn = Math.max(0.1, wallCr(t) * 0.8);
      const cz = zOff * t;
      const zSpan = roundedRectHalfSpan(Math.min(Math.abs(sx), hwIn - 1e-4), hwIn, hdIn, crIn) ?? 0;
      const z = zSpan + cz;
      const ex = Math.sign(sx) * halfTW;
      const ez = zSpan * (halfTD / Math.max(0.5, wallHd(t))) + cz;
      const rimY = evalTopSurface(ex, ez, p, h, ang, isConvex).y - drop;
      innerPts.push([z, Math.max(0, rimY * t)]);
    }
    return { outer: pts, inner: innerPts };
  }

  // Front Cross-Section (Coronal) at z = zOff + sliceOffset
  const szLocalTop = sliceOffset;
  const targetZ = zOff + szLocalTop;
  if (Math.abs(targetZ) >= halfBD - 1e-3) {
    return { outer: [], inner: [] };
  }

  const pts: [number, number][] = [];
  const hitsTop = Math.abs(szLocalTop) < halfTD - 0.04;

  if (hitsTop) {
    for (let r = 0; r <= wallSteps; r++) {
      const t = r / wallSteps;
      const hw = wallHw(t);
      const hd = wallHd(t);
      const cr = wallCr(t);
      const cz = zOff * t;
      const dz = targetZ - cz;
      const xSpan = roundedRectHalfSpan(dz, hd, hw, cr) ?? 0;
      const ex = -xSpan * (halfTW / hw);
      const ez = dz * (halfTD / hd) + cz;
      const rimY = evalTopSurface(ex, ez, p, h, ang, isConvex).y - drop;
      pts.push([-xSpan, Math.max(0, rimY * t)]);
    }
    for (let b = 1; b <= bevSteps; b++) {
      const aB = (b / bevSteps) * (Math.PI * 0.5);
      const out = Math.cos(aB) * run;
      const down = (1 - Math.sin(aB)) * drop;
      const hwB = halfTW + out;
      const hdB = halfTD + out;
      const crB = p.topRadius + out * 0.6;
      const xSpanB = roundedRectHalfSpan(szLocalTop, hdB, hwB, crB) ?? halfTW;
      const ex = -xSpanB * Math.min(1, halfTW / hwB);
      const ez = szLocalTop * Math.min(1, halfTD / hdB) + zOff;
      pts.push([-xSpanB, evalTopSurface(ex, ez, p, h, ang, isConvex).y - down]);
    }
    const topXSpan = roundedRectHalfSpan(szLocalTop, halfTD, halfTW, p.topRadius) ?? halfTW;
    for (let i = 1; i < topSteps; i++) {
      const u = i / topSteps;
      const x = -topXSpan * (1 - u) + topXSpan * u;
      pts.push([x, evalTopSurface(x, targetZ, p, h, ang, isConvex).y]);
    }
    for (let b = bevSteps; b >= 1; b--) {
      const aB = (b / bevSteps) * (Math.PI * 0.5);
      const out = Math.cos(aB) * run;
      const down = (1 - Math.sin(aB)) * drop;
      const hwB = halfTW + out;
      const hdB = halfTD + out;
      const crB = p.topRadius + out * 0.6;
      const xSpanB = roundedRectHalfSpan(szLocalTop, hdB, hwB, crB) ?? halfTW;
      const ex = xSpanB * Math.min(1, halfTW / hwB);
      const ez = szLocalTop * Math.min(1, halfTD / hdB) + zOff;
      pts.push([xSpanB, evalTopSurface(ex, ez, p, h, ang, isConvex).y - down]);
    }
    for (let r = wallSteps; r >= 0; r--) {
      const t = r / wallSteps;
      const hw = wallHw(t);
      const hd = wallHd(t);
      const cr = wallCr(t);
      const cz = zOff * t;
      const dz = targetZ - cz;
      const xSpan = roundedRectHalfSpan(dz, hd, hw, cr) ?? 0;
      const ex = xSpan * (halfTW / hw);
      const ez = dz * (halfTD / hd) + cz;
      const rimY = evalTopSurface(ex, ez, p, h, ang, isConvex).y - drop;
      pts.push([xSpan, Math.max(0, rimY * t)]);
    }

    const rawInner = offsetProfileInward(pts, p.wallThick, true);
    if (Math.abs(targetZ) >= halfBD - p.wallThick) {
      return { outer: pts, inner: [[pts[0][0], 0], [pts[pts.length - 1][0], 0]] };
    }
    const innerMaxT = (() => {
      if (Math.abs(targetZ - zOff) <= wallHd(1) - p.wallThick) return 1;
      let lo = 0;
      let hi = 1;
      for (let iter = 0; iter < 14; iter++) {
        const mid = (lo + hi) * 0.5;
        if (wallHd(mid) - p.wallThick >= Math.abs(targetZ - zOff * mid)) lo = mid;
        else hi = mid;
      }
      return lo;
    })();
    if (innerMaxT < 0.995) {
      const clampedInner = rawInner.map(([ix, iy]) => {
        const rimY = evalTopSurface(ix * (halfTW / Math.max(0.5, wallHw(innerMaxT))), targetZ, p, h, ang, isConvex).y - drop;
        const capY = Math.max(0, rimY * innerMaxT);
        return [ix, Math.min(iy, capY)] as [number, number];
      });
      return { outer: pts, inner: clampedInner };
    }
    return { outer: pts, inner: rawInner };
  }

  // Front/Rear outer skirt wall slice
  let tPeak = 1;
  if (Math.abs(targetZ - zOff) > wallHd(1)) {
    let lo = 0;
    let hi = 1;
    for (let iter = 0; iter < 16; iter++) {
      const mid = (lo + hi) * 0.5;
      if (wallHd(mid) >= Math.abs(targetZ - zOff * mid)) lo = mid;
      else hi = mid;
    }
    tPeak = lo;
  }

  const slopeSteps = 10;
  const crestSteps = 14;
  const ezSign = Math.sign(szLocalTop) || 1;
  for (let r = 0; r <= slopeSteps; r++) {
    const t = (r / slopeSteps) * tPeak;
    const hw = wallHw(t);
    const hd = wallHd(t);
    const cr = wallCr(t);
    const cz = zOff * t;
    const dz = targetZ - cz;
    const xSpan = roundedRectHalfSpan(Math.min(Math.abs(dz), hd - 1e-4), hd, hw, cr) ?? 0;
    const ex = -xSpan * (halfTW / hw);
    const ez = ezSign * halfTD + zOff;
    const rimY = evalTopSurface(ex, ez, p, h, ang, isConvex).y - drop;
    pts.push([-xSpan, Math.max(0, rimY * t)]);
  }
  const hwP = wallHw(tPeak);
  const hdP = wallHd(tPeak);
  const crP = wallCr(tPeak);
  const czP = zOff * tPeak;
  const dzP = targetZ - czP;
  const xSpanP = roundedRectHalfSpan(Math.min(Math.abs(dzP), hdP - 1e-4), hdP, hwP, crP) ?? 0;
  for (let i = 1; i < crestSteps; i++) {
    const u = i / crestSteps;
    const x = -xSpanP * (1 - u) + xSpanP * u;
    const ex = x * (halfTW / hwP);
    const ez = ezSign * halfTD + zOff;
    const rimY = evalTopSurface(ex, ez, p, h, ang, isConvex).y - drop;
    pts.push([x, Math.max(0, rimY * tPeak)]);
  }
  for (let r = slopeSteps; r >= 0; r--) {
    const t = (r / slopeSteps) * tPeak;
    const hw = wallHw(t);
    const hd = wallHd(t);
    const cr = wallCr(t);
    const cz = zOff * t;
    const dz = targetZ - cz;
    const xSpan = roundedRectHalfSpan(Math.min(Math.abs(dz), hd - 1e-4), hd, hw, cr) ?? 0;
    const ex = xSpan * (halfTW / hw);
    const ez = ezSign * halfTD + zOff;
    const rimY = evalTopSurface(ex, ez, p, h, ang, isConvex).y - drop;
    pts.push([xSpan, Math.max(0, rimY * t)]);
  }

  if (Math.abs(targetZ) >= halfBD - p.wallThick - 0.05) {
    return { outer: pts, inner: [[pts[0][0], 0], [pts[pts.length - 1][0], 0]] };
  }
  let tInPeak = 0;
  {
    let lo = 0;
    let hi = tPeak;
    for (let iter = 0; iter < 14; iter++) {
      const mid = (lo + hi) * 0.5;
      if (wallHd(mid) - p.wallThick >= Math.abs(targetZ - zOff * mid)) lo = mid;
      else hi = mid;
    }
    tInPeak = lo;
  }
  const innerPts: [number, number][] = [];
  for (let r = 0; r <= 6; r++) {
    const t = (r / 6) * tInPeak;
    const hwIn = Math.max(0.1, wallHw(t) - p.wallThick);
    const hdIn = Math.max(0.1, wallHd(t) - p.wallThick);
    const crIn = Math.max(0.1, wallCr(t) * 0.8);
    const cz = zOff * t;
    const dz = targetZ - cz;
    const xSpan = roundedRectHalfSpan(Math.min(Math.abs(dz), hdIn - 1e-4), hdIn, hwIn, crIn) ?? 0;
    const ex = -xSpan * (halfTW / Math.max(0.5, wallHw(t)));
    const ez = ezSign * halfTD + zOff;
    const rimY = evalTopSurface(ex, ez, p, h, ang, isConvex).y - drop;
    innerPts.push([-xSpan, Math.max(0, rimY * t)]);
  }
  for (let r = 6; r >= 0; r--) {
    const t = (r / 6) * tInPeak;
    const hwIn = Math.max(0.1, wallHw(t) - p.wallThick);
    const hdIn = Math.max(0.1, wallHd(t) - p.wallThick);
    const crIn = Math.max(0.1, wallCr(t) * 0.8);
    const cz = zOff * t;
    const dz = targetZ - cz;
    const xSpan = roundedRectHalfSpan(Math.min(Math.abs(dz), hdIn - 1e-4), hdIn, hwIn, crIn) ?? 0;
    const ex = xSpan * (halfTW / Math.max(0.5, wallHw(t)));
    const ez = ezSign * halfTD + zOff;
    const rimY = evalTopSurface(ex, ez, p, h, ang, isConvex).y - drop;
    innerPts.push([xSpan, Math.max(0, rimY * t)]);
  }
  return { outer: pts, inner: innerPts };
}

export function buildKeycapMesh(
  gl: WebGLRenderingContext,
  p: KeycapProfile,
  rowIdx: number,
  isConvex: boolean,
  cutaway: boolean
): CachedKeycap {
  const h = p.heights[rowIdx];
  const ang = (p.angles[rowIdx] * Math.PI) / 180;
  const zOff = isConvex ? 0 : p.topZOff;
  const halfBW = p.baseW * 0.5;
  const halfBD = p.baseD * 0.5;
  const halfTW = p.topW * 0.5;
  const halfTD = p.topD * 0.5;

  const wallRings = 8;
  const bevSteps = 4;
  const dishRings = 11;
  const { bevel, run, drop } = getWallTop(p);

  const startA = cutaway ? Math.PI * 0.5 : 0;
  const endA = cutaway ? Math.PI * 1.5 : Math.PI * 2;
  const nSeg = cutaway ? 24 : 48;
  const cols = nSeg + 1;

  const allRings: [number, number, number, number, number][][] = [];

  for (let r = 0; r <= wallRings; r++) {
    const t = r / wallRings;
    const bulge = Math.sin(t * Math.PI) * p.wallBulge;
    const hw = halfBW * (1 - t) + (halfTW + run) * t + bulge;
    const hd = halfBD * (1 - t) + (halfTD + run) * t + bulge;
    const cr = p.baseRadius * (1 - t) + (p.topRadius + bevel * 0.35) * t;
    const cz = zOff * t;

    const ring: [number, number, number, number, number][] = [];
    for (let i = 0; i <= nSeg; i++) {
      const a = startA + (i / nSeg) * (endA - startA);
      let [px, pz] = roundedRectPoint(a, hw, hd, cr);
      if (cutaway && (i === 0 || i === nSeg)) px = 0;
      const wz = pz + cz;
      const ex = px * (halfTW / hw);
      const ez = pz * (halfTD / hd) + cz;
      const surf = evalTopSurface(ex, ez, p, h, ang, isConvex);
      const rimY = surf.y - drop;
      ring.push([px, Math.max(0, rimY * t), wz, 0, 0]);
    }
    allRings.push(ring);
  }

  for (let b = 1; b <= bevSteps; b++) {
    const f = b / bevSteps;
    const angB = f * (Math.PI * 0.5);
    const outScale = Math.cos(angB) * run;
    const upDrop = (1 - Math.sin(angB)) * drop;
    const hw = halfTW + outScale;
    const hd = halfTD + outScale;
    const cr = p.topRadius + outScale * 0.6;
    const ring: [number, number, number, number, number][] = [];
    for (let i = 0; i <= nSeg; i++) {
      const a = startA + (i / nSeg) * (endA - startA);
      let [px, pz] = roundedRectPoint(a, hw, hd, cr);
      if (cutaway && (i === 0 || i === nSeg)) px = 0;
      const wz = pz + zOff;
      const ex = px * Math.min(1, halfTW / hw);
      const ez = pz * Math.min(1, halfTD / hd) + zOff;
      const surf = evalTopSurface(ex, ez, p, h, ang, isConvex);
      ring.push([px, surf.y - upDrop, wz, surf.drop, f * 0.9]);
    }
    allRings.push(ring);
  }

  for (let d = 1; d < dishRings; d++) {
    const s = 1 - d / dishRings;
    const hw = Math.max(0.08, halfTW * s);
    const hd = Math.max(0.08, halfTD * s);
    const cr = p.topRadius * s;
    const ring: [number, number, number, number, number][] = [];
    for (let i = 0; i <= nSeg; i++) {
      const a = startA + (i / nSeg) * (endA - startA);
      let [px, pz] = roundedRectPoint(a, hw, hd, cr);
      if (cutaway && (i === 0 || i === nSeg)) px = 0;
      const wz = pz + zOff;
      const surf = evalTopSurface(px, wz, p, h, ang, isConvex);
      ring.push([px, surf.y, wz, surf.drop, 1.0]);
    }
    allRings.push(ring);
  }

  const positions: number[] = [];
  const meta: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < allRings.length; r++) {
    for (let i = 0; i < cols; i++) {
      const v = allRings[r][i];
      positions.push(v[0], v[1], v[2]);
      meta.push(v[3], v[4]);
    }
  }
  for (let r = 0; r < allRings.length - 1; r++) {
    for (let i = 0; i < nSeg; i++) {
      const a = r * cols + i;
      const b = a + 1;
      const c = (r + 1) * cols + i;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const centerSurf = evalTopSurface(0, zOff, p, h, ang, isConvex);
  const centerIdx = positions.length / 3;
  positions.push(0, centerSurf.y, zOff);
  meta.push(centerSurf.drop, 1.0);
  const lastRingBase = (allRings.length - 1) * cols;
  for (let i = 0; i < nSeg; i++) {
    indices.push(lastRingBase + i, centerIdx, lastRingBase + i + 1);
  }

  const outerNormals = computeSmoothNormals(positions, indices);
  if (cutaway) {
    for (let r = 0; r < allRings.length; r++) {
      for (const i of [0, nSeg]) {
        const vi = (r * cols + i) * 3;
        outerNormals[vi] = 0;
        const l = Math.hypot(outerNormals[vi + 1], outerNormals[vi + 2]) || 1;
        outerNormals[vi + 1] /= l;
        outerNormals[vi + 2] /= l;
      }
    }
    outerNormals[centerIdx * 3] = 0;
    const cl = Math.hypot(outerNormals[centerIdx * 3 + 1], outerNormals[centerIdx * 3 + 2]) || 1;
    outerNormals[centerIdx * 3 + 1] /= cl;
    outerNormals[centerIdx * 3 + 2] /= cl;
  }

  const outerMesh = buildMeshBuffers(gl, positions, outerNormals, meta, indices);

  let cutWallMesh: MeshBuffers | null = null;
  if (cutaway) {
    const seamPts: [number, number][] = [];
    for (let r = 0; r < allRings.length; r++) {
      seamPts.push([allRings[r][nSeg][2], allRings[r][nSeg][1]]);
    }
    seamPts.push([zOff, centerSurf.y]);
    for (let r = allRings.length - 1; r >= 0; r--) {
      seamPts.push([allRings[r][0][2], allRings[r][0][1]]);
    }

    const inner = offsetProfileInward(seamPts, p.wallThick, true);
    const cPos: number[] = [];
    const cNorm: number[] = [];
    const cMeta: number[] = [];
    const cIdx: number[] = [];

    // 1. Solid cutaway cross-section wall thickness face at exact x = 0.0
    for (let i = 0; i < seamPts.length - 1; i++) {
      const o0 = seamPts[i];
      const o1 = seamPts[i + 1];
      const n0 = inner[i];
      const n1 = inner[i + 1];
      const b = cPos.length / 3;
      cPos.push(0, o0[1], o0[0], 0, o1[1], o1[0], 0, n1[1], n1[0], 0, n0[1], n0[0]);
      for (let k = 0; k < 4; k++) {
        cNorm.push(1, 0, 0);
        cMeta.push(0, 0);
      }
      cIdx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }

    // 2. Tapered inner cavity ceiling & back/front walls strictly bounded inside the outer shell
    // Uses constant-length `inner` so cutaway cavity meshes share exact topology for smooth GPU morphing
    const iStart = cPos.length / 3;
    for (let i = 0; i < inner.length; i++) {
      const uz = inner[i][0];
      const iy = inner[i][1];
      const safeDepth = findSafeInnerDepthX(uz, iy, p, h, zOff);
      cPos.push(0, iy, uz, -safeDepth, iy, uz);

      let prevIdx = Math.max(0, i - 1);
      while (prevIdx > 0 && Math.hypot(inner[prevIdx][0] - uz, inner[prevIdx][1] - iy) < 1e-4) {
        prevIdx--;
      }
      let nextIdx = Math.min(inner.length - 1, i + 1);
      while (nextIdx < inner.length - 1 && Math.hypot(inner[nextIdx][0] - uz, inner[nextIdx][1] - iy) < 1e-4) {
        nextIdx++;
      }
      const prev = inner[prevIdx];
      const next = inner[nextIdx];
      const dz = next[0] - prev[0];
      const dy = next[1] - prev[1];
      const tl = Math.hypot(dz, dy) || 1;
      cNorm.push(0, -dz / tl, dy / tl, 0, -dz / tl, dy / tl);
      cMeta.push(0, 0, 0, 0);
    }
    for (let i = 0; i < inner.length - 1; i++) {
      const a = iStart + i * 2;
      cIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }

    cutWallMesh = buildMeshBuffers(gl, cPos, cNorm, cMeta, cIdx);
  }

  const slice = sampleAxisSlice(p, rowIdx, isConvex, 'side');
  return { outerMesh, cutWallMesh, slice };
}

export function buildBoxMesh(gl: WebGLRenderingContext, w: number, h: number, d: number): MeshBuffers {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const hd = d * 0.5;
  const verts = [
    [-hw, hh, -hd, 0, 1, 0], [hw, hh, -hd, 0, 1, 0], [hw, hh, hd, 0, 1, 0], [-hw, hh, hd, 0, 1, 0],
    [-hw, -hh, hd, 0, -1, 0], [hw, -hh, hd, 0, -1, 0], [hw, -hh, -hd, 0, -1, 0], [-hw, -hh, -hd, 0, -1, 0],
    [-hw, -hh, hd, 0, 0, 1], [hw, -hh, hd, 0, 0, 1], [hw, hh, hd, 0, 0, 1], [-hw, hh, hd, 0, 0, 1],
    [hw, -hh, -hd, 0, 0, -1], [-hw, -hh, -hd, 0, 0, -1], [-hw, hh, -hd, 0, 0, -1], [hw, hh, -hd, 0, 0, -1],
    [hw, -hh, hd, 1, 0, 0], [hw, -hh, -hd, 1, 0, 0], [hw, hh, -hd, 1, 0, 0], [hw, hh, hd, 1, 0, 0],
    [-hw, -hh, -hd, -1, 0, 0], [-hw, -hh, hd, -1, 0, 0], [-hw, hh, hd, -1, 0, 0], [-hw, hh, -hd, -1, 0, 0],
  ];
  const pos: number[] = [];
  const norm: number[] = [];
  const meta: number[] = [];
  const idx: number[] = [];
  for (let f = 0; f < 6; f++) {
    const b = f * 4;
    for (let v = 0; v < 4; v++) {
      pos.push(verts[b + v][0], verts[b + v][1], verts[b + v][2]);
      norm.push(verts[b + v][3], verts[b + v][4], verts[b + v][5]);
      meta.push(0, 0);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return buildMeshBuffers(gl, pos, norm, meta, idx);
}
