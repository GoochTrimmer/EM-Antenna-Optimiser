// Common physical constants and shared utility formulas

export const C = 3e8; // speed of light in m/s

/** Free-space wavelength in meters for frequency f in GHz */
export function wavelengthM(fGHz: number): number {
  return C / (fGHz * 1e9);
}

/** Free-space wavelength in mm for frequency f in GHz */
export function wavelengthMM(fGHz: number): number {
  return wavelengthM(fGHz) * 1000;
}

/**
 * Effective dielectric constant for microstrip line (W/h > 1 region).
 * Ref: Pozar, Microwave Engineering, eq. 3.195
 */
export function ereff(er: number, W: number, h: number): number {
  return (er + 1) / 2 + ((er - 1) / 2) * Math.pow(1 + 12 * h / W, -0.5);
}

/**
 * Guided wavelength in mm for a microstrip line.
 */
export function guidedWavelengthMM(fGHz: number, erEff: number): number {
  return wavelengthMM(fGHz) / Math.sqrt(erEff);
}

/** Convert degrees to radians */
export function deg2rad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** Clamp a value between lo and hi */
export function clamp(val: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, val));
}

/** Normalised admittance from complex impedance */
export function normalizedAdmittance(
  ZrOhm: number,
  ZiOhm: number,
  Z0: number
): { g: number; b: number } {
  const denom = ZrOhm * ZrOhm + ZiOhm * ZiOhm;
  return {
    g: (ZrOhm / denom) * Z0,
    b: (-ZiOhm / denom) * Z0,
  };
}
