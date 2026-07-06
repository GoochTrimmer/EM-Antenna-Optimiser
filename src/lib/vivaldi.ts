/**
 * Vivaldi (Tapered Slot) Antenna
 *
 * Sizing guidelines follow J. D. S. Langley et al. and standard design rules.
 * The feed transition (microstrip-to-slotline balun) is NOT computed here —
 * it must be designed separately in CST.
 *
 * All dimensions in mm, frequencies in GHz.
 */

import { C } from './common';

/** Lower cutoff frequency (GHz) from centre frequency and bandwidth (MHz) */
export function lowerCutoffFreq(fCentreGHz: number, bandwidthMHz: number): number {
  return fCentreGHz - bandwidthMHz / 2000;
}

/** Free-space wavelength in mm at f (GHz) */
function lambda(fGHz: number): number {
  return (C / (fGHz * 1e9)) * 1000;
}

/**
 * Core Vivaldi dimensions.
 *   aperture  ≈ λ_low / 2   (half-wavelength opening)
 *   length    ≈ λ_low        (one wavelength long — standard starting point)
 *   slotWidth ≈ λ_high / 10  (initial slot gap at the feed end, approximate)
 *
 * These are initial estimates; CST simulation is needed for the actual
 * frequency response.
 */
export function vivaldiDimensions(
  fLowGHz: number,
  fHighGHz: number,
  hmm: number
): { aperture: number; length: number; slotWidth: number; lambdaLow: number } {
  const lLow = lambda(fLowGHz);
  const lHigh = lambda(fHighGHz);
  return {
    lambdaLow: lLow,
    aperture: lLow / 2,
    length: lLow,
    // slot width ~ λ_high/10 but bounded below by substrate thickness
    slotWidth: Math.max(lHigh / 10, hmm * 1.5),
  };
}

/**
 * Exponential taper profile: y(x) = C1 * e^(R * x / L) + C2
 *
 * Boundary conditions:
 *   y(0)  = W_slot / 2   (half-slot width at feed end)
 *   y(L)  = aperture / 2 (half-aperture at open end)
 *
 * Returns array of {x, y} points in mm (one arm of the taper, ≥ 0 side).
 * The other arm is mirrored at y = 0.
 *
 * @param R      exponential rate parameter (try 1–8; larger R = faster flare)
 * @param L      antenna length in mm
 * @param Wslot  slot width at feed in mm
 * @param Wap    full aperture width in mm
 * @param n      number of sample points along x
 */
export function taperProfile(
  R: number,
  L: number,
  Wslot: number,
  Wap: number,
  n = 100
): { x: number; y: number }[] {
  const y0 = Wslot / 2;
  const yL = Wap / 2;
  // Solve: y0 = C1 + C2, yL = C1*e^R + C2
  const C1 = (yL - y0) / (Math.exp(R) - 1);
  const C2 = y0 - C1;
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = t * L;
    const y = C1 * Math.exp(R * t) + C2;
    pts.push({ x, y });
  }
  return pts;
}
