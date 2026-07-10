export interface Substrate {
  name: string;
  er: number;
  tanDelta: number;
  h: number; // substrate thickness in mm
}

export type AntennaShape = 'patch' | 'vivaldi' | 'fractal' | 'spiral' | 'qrcode';

export interface SharedParams {
  freq: number;      // GHz
  bandwidth: number; // MHz
  substrate: Substrate;
  shape: AntennaShape;
}

export interface DimensionRow {
  name: string;
  value: number;
  unit: string;
  formula: string;
  cstParam?: string;
}

export interface PatchResults {
  W: number;
  ereff: number;
  deltaL: number;
  L: number;
  Lg: number;
  Wg: number;
  Rin: number;
  y0: number;
  valid: boolean; // W/h > 1
}

export interface VivaldiResults {
  fLow: number;
  lambdaLow: number;
  aperture: number;
  length: number;
  slotWidth: number;
}

export interface FractalResults {
  baseSize: number;
  lambda: number;
  sideAtIteration: (n: number) => number;
  perimeterFactor: (n: number) => number;
}

export interface SpiralResults {
  rOuter: number;
  rInner: number;
  k: number;
  r0: number;
}

export interface MatchingResult {
  // Quarter-wave
  Zt: number;
  qwLength: number; // mm
  // Stub
  solutions: StubSolution[];
  gamma: { re: number; im: number };
  swr: number;
}

export interface StubSolution {
  d: number;       // distance from load in mm
  dLambda: number; // distance in wavelengths
  lsc: number;     // short-circuit stub length mm
  loc: number;     // open-circuit stub length mm
  bStub: number;   // required stub susceptance (normalized)
}
