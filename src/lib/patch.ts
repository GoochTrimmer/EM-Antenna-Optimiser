/**
 * Microstrip Patch Antenna — Transmission-Line Model
 *
 * Reference: Balanis, "Antenna Theory", 3rd ed., Chapter 14.
 * All dimensions in mm, frequency in GHz, impedances in Ω.
 *
 * Validity: this model is accurate when W/h > 1 and h << λ (thin substrate).
 * Use CST parameter sweep to fine-tune — especially the inset feed depth.
 */

import { C, ereff as calcEreff } from './common';

/** Patch width W (mm) that maximises radiation efficiency.
 *  Eq: W = c / (2f) * sqrt(2/(εr+1))
 */
export function patchWidth(fGHz: number, er: number): number {
  const f = fGHz * 1e9;
  return (C / (2 * f)) * Math.sqrt(2 / (er + 1)) * 1000; // → mm
}

/** Effective dielectric constant εreff from W (mm) and h (mm).
 *  Same as common.ereff but re-exported with patch-specific context.
 */
export function effectiveDielectric(er: number, Wmm: number, hmm: number): number {
  return calcEreff(er, Wmm, hmm);
}

/**
 * Fringing length extension ΔL (mm).
 * Hammerstad & Jensen approximation; valid for W/h > 1.
 * Eq: ΔL/h = 0.412 * (εreff + 0.3)(W/h + 0.264) / ((εreff - 0.258)(W/h + 0.8))
 */
export function lengthExtension(erEff: number, Wmm: number, hmm: number): number {
  const ratio = Wmm / hmm;
  return (
    0.412 *
    hmm *
    ((erEff + 0.3) * (ratio + 0.264)) /
    ((erEff - 0.258) * (ratio + 0.8))
  );
}

/**
 * Resonant patch length L (mm).
 * Effective resonant length = λg/2 - 2ΔL
 */
export function patchLength(fGHz: number, erEff: number, deltaLmm: number): number {
  const f = fGHz * 1e9;
  const lambdaG = (C / (f * Math.sqrt(erEff))) * 1000; // guided λ in mm
  return lambdaG / 2 - 2 * deltaLmm;
}

/** Ground plane dimensions using the 6h rule-of-thumb */
export function groundPlane(Lmm: number, Wmm: number, hmm: number): { Lg: number; Wg: number } {
  return { Lg: Lmm + 6 * hmm, Wg: Wmm + 6 * hmm };
}

/**
 * Edge input impedance Rin (Ω) of the patch.
 * Approximation via radiation conductance of a single slot.
 * Ref: Balanis 14-17: Rin ≈ 1/(2 G1) where
 *   G1 = W/(120 λ) * [1 - (k0 h)² / 24]   (W, λ, h all in same units)
 *
 * The mutual conductance G12 is neglected here for simplicity — note in UI.
 */
export function edgeImpedance(fGHz: number, Wmm: number, hmm: number): number {
  const f = fGHz * 1e9;
  const lambda = C / f; // m
  const W = Wmm / 1000;
  const h = hmm / 1000;
  const k0h = (2 * Math.PI * f * h) / C;
  const G1 = (W / (120 * lambda)) * (1 - (k0h * k0h) / 24);
  // Factor 2 G1 because two radiating slots
  return G1 > 0 ? 1 / (2 * G1) : 300;
}

/**
 * Inset feed distance y0 (mm) for a 50 Ω match.
 * Z_in(y0) = Rin * cos²(π y0 / L) = Z0 → y0 = L/π * arccos(sqrt(Z0/Rin))
 * Returns NaN if Rin < Z0 (cannot match this way).
 */
export function insetFeedDistance(Rin: number, Lmm: number, Z0 = 50): number {
  if (Rin <= Z0) return NaN;
  return (Lmm / Math.PI) * Math.acos(Math.sqrt(Z0 / Rin));
}
