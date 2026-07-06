/**
 * Archimedean Spiral Loop Antenna
 *
 * Spiral equation: r(θ) = r0 + k·θ
 *   r0 = inner radius (feed end)
 *   k  = growth rate = spacing / (2π)   so consecutive turns are 'spacing' apart
 *
 * Sizing rule (self-complementary spiral):
 *   outer circumference ≈ λ_low  → r_outer ≈ λ_low / (2π)
 *   inner circumference ≈ λ_high → r_inner ≈ λ_high / (2π)
 *
 * Spiral antennas are naturally circularly polarized and frequency-independent
 * over their operating band — flag this in the UI as a key design consideration.
 *
 * All dimensions in mm, frequencies in GHz.
 */

import { C } from './common';

function lambdaMM(fGHz: number): number {
  return (C / (fGHz * 1e9)) * 1000;
}

export interface SpiralDims {
  rOuter: number;  // mm
  rInner: number;  // mm
  k: number;       // growth rate mm/rad
  r0: number;      // inner start radius mm
  totalAngle: number; // total wind angle in radians (N turns * 2π)
}

/**
 * Compute Archimedean spiral geometry.
 *
 * @param fHighGHz  upper frequency limit (determines inner radius)
 * @param fLowGHz   lower frequency limit (determines outer radius)
 * @param nTurns    number of turns
 * @param wCond     conductor width (mm) — informational only, not used in sizing
 * @param spacing   edge-to-edge spacing between turns (mm)
 */
export function spiralDimensions(
  fHighGHz: number,
  fLowGHz: number,
  nTurns: number,
  wCond: number,
  spacing: number
): SpiralDims {
  const lHigh = lambdaMM(fHighGHz);
  const lLow  = lambdaMM(fLowGHz);

  const rInner = lHigh / (2 * Math.PI);
  const rOuter = lLow  / (2 * Math.PI);

  const totalAngle = nTurns * 2 * Math.PI;
  // k determined by requiring r(totalAngle) = rOuter when r0 = rInner
  // rOuter = rInner + k * totalAngle
  const k = (rOuter - rInner) / totalAngle;
  // cross-check: wCond + spacing sets practical lower bound on k
  const kMin = (wCond + spacing) / (2 * Math.PI);

  return {
    rOuter,
    rInner,
    k: Math.max(k, kMin),
    r0: rInner,
    totalAngle,
  };
}

interface Pt2 { x: number; y: number }

/**
 * Sample spiral path in SVG pixel coordinates.
 * The spiral is centred at (cx, cy) and scaled so rOuter maps to `radiusPx`.
 *
 * @param dims     spiral parameters
 * @param cx       SVG centre x
 * @param cy       SVG centre y
 * @param radiusPx pixel radius for rOuter
 * @param nPts     number of sample points
 */
export function spiralPath(
  dims: SpiralDims,
  cx: number,
  cy: number,
  radiusPx: number,
  nPts = 600
): Pt2[] {
  const scale = radiusPx / dims.rOuter;
  const pts: Pt2[] = [];
  for (let i = 0; i <= nPts; i++) {
    const theta = (i / nPts) * dims.totalAngle;
    const r = (dims.r0 + dims.k * theta) * scale;
    pts.push({
      x: cx + r * Math.cos(theta),
      y: cy - r * Math.sin(theta), // Y-down in SVG
    });
  }
  return pts;
}
