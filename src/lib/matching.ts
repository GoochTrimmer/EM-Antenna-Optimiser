/**
 * Impedance Matching Helper
 *
 * Implements:
 *   1. Quarter-wave transformer
 *   2. Single shunt-stub matching (both solutions where they exist)
 *   3. Reflection coefficient and SWR from complex load
 *
 * All impedances in Ω, lengths in mm, frequencies in GHz.
 *
 * Reference: Pozar, "Microwave Engineering", 4th ed., Chapter 5.
 */

import { C, ereff as calcEreff } from './common';

/** Guided wavelength (mm) for a microstrip line */
function lambdaG(fGHz: number, erEff: number): number {
  return (C / (fGHz * 1e9 * Math.sqrt(erEff))) * 1000;
}

// ──────────────────────────────────────────────────────────────
// Quarter-wave transformer
// ──────────────────────────────────────────────────────────────

export interface QWResult {
  Zt: number;      // transformer characteristic impedance (Ω)
  lengthMM: number; // physical λ/4 length (mm)
}

/**
 * Quarter-wave transformer for a purely resistive load.
 * Z_transformer = sqrt(Z_source * Z_load)
 * Physical length = λg / 4  (guided wavelength at fGHz with effective εr)
 *
 * @param Zload    real load impedance (Ω)
 * @param Zsource  source impedance (Ω), default 50
 * @param fGHz     operating frequency
 * @param er       substrate relative permittivity
 * @param Wmm      line width (mm) — used to compute εreff
 * @param hmm      substrate thickness (mm)
 */
export function quarterWaveTransformer(
  Zload: number,
  Zsource: number,
  fGHz: number,
  er: number,
  Wmm: number,
  hmm: number
): QWResult {
  const Zt = Math.sqrt(Zsource * Zload);
  const erEff = calcEreff(er, Wmm, hmm);
  const lg = lambdaG(fGHz, erEff);
  return { Zt, lengthMM: lg / 4 };
}

// ──────────────────────────────────────────────────────────────
// Reflection coefficient and SWR
// ──────────────────────────────────────────────────────────────

export interface Gamma {
  re: number;
  im: number;
  mag: number;
  swr: number;
}

/**
 * Complex reflection coefficient Γ = (Z_L - Z_0) / (Z_L + Z_0)
 */
export function reflectionCoeff(ZrOhm: number, ZiOhm: number, Z0 = 50): Gamma {
  // (Zr + jZi - Z0) / (Zr + jZi + Z0)
  const numR = ZrOhm - Z0;
  const numI = ZiOhm;
  const denR = ZrOhm + Z0;
  const denI = ZiOhm;
  const denMag2 = denR * denR + denI * denI;
  const re = (numR * denR + numI * denI) / denMag2;
  const im = (numI * denR - numR * denI) / denMag2;
  const mag = Math.sqrt(re * re + im * im);
  const swr = mag < 1 ? (1 + mag) / (1 - mag) : Infinity;
  return { re, im, mag, swr };
}

// ──────────────────────────────────────────────────────────────
// Single shunt-stub matching
// ──────────────────────────────────────────────────────────────

export interface StubSol {
  dLambda: number; // distance from load, in wavelengths (0..0.5)
  dMM: number;     // distance in mm
  bStub: number;   // normalised susceptance the stub must supply (= −Im[y(d)])
  lscLambda: number; // short-circuit stub length in wavelengths
  lscMM: number;
  locLambda: number; // open-circuit stub length in wavelengths
  locMM: number;
}

/**
 * Single shunt-stub matching for complex load Z_L = Zr + jZi (Ω).
 * Returns up to two solutions.  Returns [] if g_L = 0 (pure reactive load).
 *
 * Math: normalise y_L = Y_L / Y_0.  Find d where Re[y(d)] = 1, then
 * add a stub with B_stub = -Im[y(d)].
 *
 * @param Zr    real part of load impedance (Ω)
 * @param Zi    imaginary part of load impedance (Ω)
 * @param Z0    characteristic impedance of the line (Ω), default 50
 * @param fGHz  operating frequency (for physical lengths)
 * @param er    substrate εr
 * @param Wmm   line width (mm)
 * @param hmm   substrate thickness (mm)
 */
export function stubMatching(
  Zr: number,
  Zi: number,
  Z0: number,
  fGHz: number,
  er: number,
  Wmm: number,
  hmm: number
): StubSol[] {
  // Normalised load admittance
  const denom = Zr * Zr + Zi * Zi;
  const gL = (Zr / denom) * Z0;
  const bL = (-Zi / denom) * Z0;

  if (gL <= 0) return []; // pure reactive or short-circuit — no solution

  const erEff = calcEreff(er, Wmm, hmm);
  const lg = lambdaG(fGHz, erEff); // guided λ in mm

  // Quadratic for t = tan(βd):
  // (gL(1-gL) - bL²) t² + 2bL t + (gL - 1) = 0
  const A = gL * (1 - gL) - bL * bL;
  const B = 2 * bL;
  const Cc = gL - 1;

  let tSols: number[];
  if (Math.abs(A) < 1e-12) {
    // Linear: B t + C = 0
    if (Math.abs(B) < 1e-12) return [];
    tSols = [-Cc / B];
  } else {
    const disc = B * B - 4 * A * Cc;
    if (disc < 0) return [];
    const sqrtDisc = Math.sqrt(disc);
    tSols = [(-B + sqrtDisc) / (2 * A), (-B - sqrtDisc) / (2 * A)];
  }

  const solutions: StubSol[] = [];
  for (const t of tSols) {
    // Convert t to d in (0, λ/2)
    let dLambda = Math.atan(t) / (2 * Math.PI);
    if (dLambda < 0) dLambda += 0.5;

    // Admittance at this d: y(d) = (yL + jt) / (1 + jyL*t)
    // Im[y(d)] = [(bL+t)(1-bL*t) - gL²*t] / [(1-bL*t)² + gL²*t²]
    const numIm = (bL + t) * (1 - bL * t) - gL * gL * t;
    const denMag2 = (1 - bL * t) ** 2 + (gL * t) ** 2;
    const imYd = numIm / denMag2;

    const bStub = -imYd; // normalised susceptance stub must supply

    // Short-circuit stub length: -cot(βl) = bStub → cot(βl) = -bStub → tan(βl) = -1/bStub
    let lscLambda = Math.atan(-1 / bStub) / (2 * Math.PI);
    if (lscLambda < 0) lscLambda += 0.5;

    // Open-circuit stub length: tan(βl) = bStub
    let locLambda = Math.atan(bStub) / (2 * Math.PI);
    if (locLambda < 0) locLambda += 0.5;

    solutions.push({
      dLambda,
      dMM: dLambda * lg,
      bStub,
      lscLambda,
      lscMM: lscLambda * lg,
      locLambda,
      locMM: locLambda * lg,
    });
  }

  return solutions;
}
