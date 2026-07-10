/**
 * Fractal Antenna Geometry — Koch (triangle base), Minkowski (square base),
 * and Sierpinski (gasket/monopole).
 *
 * Koch & Minkowski: at each iteration the effective conductor path length
 * increases by a factor k (4/3 for Koch, 5/3 for the rectangular-bump
 * Minkowski variant used here).  If the loop perimeter ≈ λ at resonance,
 * a physically smaller shape achieves the same λ_eff after n iterations.
 *
 * Sierpinski gasket: behaves differently — instead of shrinking a single
 * resonance, each iteration adds a self-similar copy of the structure at
 * half the linear scale (δ = 2), producing an additional, higher, roughly
 * log-periodic resonant band (f_(k+1)/f_k ≈ δ). The outer envelope size is
 * fixed by the LOWEST band; iterating adds bands without shrinking the
 * antenna. Ref: Puente-Baliarda et al., "Fractal Multiband Antenna Based
 * on the Sierpinski Gasket," IEEE Trans. AP, 1998.
 *
 * This is an APPROXIMATE sizing rule — confirm in CST since the actual
 * resonance depends on substrate loading, feed geometry, and coupling.
 */

import { C } from './common';

/** Perimeter scaling factor per iteration */
export const KOCH_FACTOR = 4 / 3;
export const MINKOWSKI_FACTOR = 5 / 3; // rectangular-bump variant (5 sub-segs per seg)

/** Free-space λ in mm at fGHz */
function lambdaMM(fGHz: number): number {
  return (C / (fGHz * 1e9)) * 1000;
}

/**
 * Base side length (mm) of the unperturbed loop so that the fractal
 * antenna at `iterations` resonates near `fGHz`.
 *
 * Koch triangle:   perimeter = 3 * side * (4/3)^n = λ  → side = λ / (3 * (4/3)^n)
 * Minkowski square: perimeter = 4 * side * (5/3)^n = λ → side = λ / (4 * (5/3)^n)
 */
export function baseSide(
  fGHz: number,
  iterations: number,
  type: 'koch' | 'minkowski'
): number {
  const lambda = lambdaMM(fGHz);
  if (type === 'koch') {
    return lambda / (3 * Math.pow(KOCH_FACTOR, iterations));
  } else {
    return lambda / (4 * Math.pow(MINKOWSKI_FACTOR, iterations));
  }
}

/** Effective perimeter (mm) at iteration n */
export function effectivePerimeter(
  side: number,
  iterations: number,
  type: 'koch' | 'minkowski'
): number {
  const factor = type === 'koch' ? KOCH_FACTOR : MINKOWSKI_FACTOR;
  const nSides = type === 'koch' ? 3 : 4;
  return nSides * side * Math.pow(factor, iterations);
}

// ---------- Koch curve geometry ----------

interface Pt { x: number; y: number }

function kochSubdivide(p1: Pt, p2: Pt): Pt[] {
  const ax = p1.x + (p2.x - p1.x) / 3;
  const ay = p1.y + (p2.y - p1.y) / 3;
  const bx = p1.x + 2 * (p2.x - p1.x) / 3;
  const by = p1.y + 2 * (p2.y - p1.y) / 3;
  const dx = bx - ax;
  const dy = by - ay;
  // Apex of equilateral triangle on segment [a, b].
  // For a CW-wound triangle in screen coords (Y-down), outward bump = (dy, -dx)*√3/2.
  const apexX = (ax + bx) / 2 + (dy * Math.sqrt(3)) / 2;
  const apexY = (ay + by) / 2 - (dx * Math.sqrt(3)) / 2;
  return [{ x: ax, y: ay }, { x: apexX, y: apexY }, { x: bx, y: by }];
}

/** Recursively subdivide a list of edges by Koch rule */
function kochIterate(pts: Pt[], iterations: number): Pt[] {
  if (iterations === 0) return pts;
  const result: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    const inner = kochSubdivide(p1, p2);
    result.push(p1, ...inner);
  }
  return kochIterate(result, iterations - 1);
}

/**
 * Koch snowflake vertices in SVG coords, centred at (cx, cy), inscribed radius r.
 * Returns a closed polygon (last point = first point).
 */
export function kochSnowflakePoints(
  cx: number, cy: number, r: number, iterations: number
): Pt[] {
  // CW equilateral triangle in screen coords (Y-down)
  const base: Pt[] = [
    { x: cx, y: cy - r },
    { x: cx + r * Math.sqrt(3) / 2, y: cy + r / 2 },
    { x: cx - r * Math.sqrt(3) / 2, y: cy + r / 2 },
  ];
  const pts = kochIterate(base, iterations);
  return [...pts, pts[0]]; // close
}

// ---------- Minkowski rectangular-bump geometry ----------

function minkowskiSubdivide(p1: Pt, p2: Pt): Pt[] {
  // Divide segment into thirds; replace middle third with 3 sides of a square.
  const ax = p1.x + (p2.x - p1.x) / 3;
  const ay = p1.y + (p2.y - p1.y) / 3;
  const bx = p1.x + 2 * (p2.x - p1.x) / 3;
  const by = p1.y + 2 * (p2.y - p1.y) / 3;
  const dx = bx - ax;
  const dy = by - ay;
  // Outward perpendicular (CW screen, outward = (dy, -dx))
  return [
    { x: ax, y: ay },
    { x: ax + dy, y: ay - dx },
    { x: bx + dy, y: by - dx },
    { x: bx, y: by },
  ];
}

function minkowskiIterate(pts: Pt[], iterations: number): Pt[] {
  if (iterations === 0) return pts;
  const result: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    const inner = minkowskiSubdivide(p1, p2);
    result.push(p1, ...inner);
  }
  return minkowskiIterate(result, iterations - 1);
}

/**
 * Minkowski square loop vertices in SVG coords, centred at (cx, cy), half-side r.
 */
export function minkowskiSquarePoints(
  cx: number, cy: number, r: number, iterations: number
): Pt[] {
  // CW square in screen coords
  const base: Pt[] = [
    { x: cx - r, y: cy - r },
    { x: cx + r, y: cy - r },
    { x: cx + r, y: cy + r },
    { x: cx - r, y: cy + r },
  ];
  const pts = minkowskiIterate(base, iterations);
  return [...pts, pts[0]];
}

// ---------- Sierpinski gasket geometry ----------

/** Self-similarity scale factor between iterations (sub-triangle side = side/2) */
export const SIERPINSKI_DELTA = 2;

/**
 * Outer triangle side (mm) so the gasket's lowest band resonates near `fGHz`.
 * Modeled as a bow-tie/gasket monopole: slant height ≈ λ/4 (quarter-wave flare),
 * side = height * 2/√3 for an equilateral triangle.
 */
export function sierpinskiOuterSide(fGHz: number): number {
  const lambda = lambdaMM(fGHz);
  const height = lambda / 4;
  return (height * 2) / Math.sqrt(3);
}

/**
 * Resonant band frequencies (GHz) for a gasket whose lowest band is `fGHz`,
 * from iteration 0 (whole triangle) up to `iterations`. Each higher band
 * comes from a self-similar sub-structure at half the linear size, so
 * f_k ≈ fGHz * δ^k.
 */
export function sierpinskiBandFrequencies(fGHz: number, iterations: number): number[] {
  const bands: number[] = [];
  for (let k = 0; k <= iterations; k++) bands.push(fGHz * Math.pow(SIERPINSKI_DELTA, k));
  return bands;
}

/**
 * Recursively remove the middle (inverted) triangle, returning the list of
 * remaining filled sub-triangles ("leaves") after `iterations` steps.
 */
function sierpinskiSubdivide(p1: Pt, p2: Pt, p3: Pt, iterations: number): Pt[][] {
  if (iterations === 0) return [[p1, p2, p3]];
  const m12: Pt = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
  const m23: Pt = { x: (p2.x + p3.x) / 2, y: (p2.y + p3.y) / 2 };
  const m31: Pt = { x: (p3.x + p1.x) / 2, y: (p3.y + p1.y) / 2 };
  return [
    ...sierpinskiSubdivide(p1, m12, m31, iterations - 1),
    ...sierpinskiSubdivide(m12, p2, m23, iterations - 1),
    ...sierpinskiSubdivide(m31, m23, p3, iterations - 1),
  ];
}

/**
 * Sierpinski gasket as a list of filled triangles (each an array of 3
 * points), centred at (cx, cy), inscribed radius r, after `iterations`.
 */
export function sierpinskiGasketTriangles(
  cx: number, cy: number, r: number, iterations: number
): Pt[][] {
  const base: [Pt, Pt, Pt] = [
    { x: cx, y: cy - r },
    { x: cx + (r * Math.sqrt(3)) / 2, y: cy + r / 2 },
    { x: cx - (r * Math.sqrt(3)) / 2, y: cy + r / 2 },
  ];
  return sierpinskiSubdivide(base[0], base[1], base[2], iterations);
}
