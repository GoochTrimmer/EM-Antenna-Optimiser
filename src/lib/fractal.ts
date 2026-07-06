/**
 * Fractal Antenna Geometry — Koch (triangle base) and Minkowski (square base)
 *
 * Key relationship: at each iteration the effective conductor path length
 * increases by a factor k (4/3 for Koch, 5/3 for the rectangular-bump
 * Minkowski variant used here).  If the loop perimeter ≈ λ at resonance,
 * a physically smaller shape achieves the same λ_eff after n iterations.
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
  let result: Pt[] = [];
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
  let result: Pt[] = [];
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
