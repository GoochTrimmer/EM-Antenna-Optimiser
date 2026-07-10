/**
 * QR Code Meander Antenna
 *
 * Novelty/dual-purpose design: the dark modules of a real, scannable QR
 * code are used as a space-filling meander conductor (same miniaturisation
 * principle as a meander-line monopole/dipole — folding a long electrical
 * length into a small footprint), so the etched copper is simultaneously
 * a resonator and a scannable code.
 *
 * Sizing rule: pick the module pitch so that the number of dark modules,
 * each contributing roughly one unit length of meandered trace, sums to
 * the target quarter-wave (monopole) or half-wave (dipole) length.
 *
 *   targetLength = λ/4  or  λ/2
 *   modulePitch  = targetLength / darkModuleCount
 *
 * IMPORTANT CAVEAT: unlike a hand-drawn meander, a QR code's dark modules
 * are NOT guaranteed to form a single electrically continuous path — data
 * and error-correction bits are pseudo-random. `connectedComponents()`
 * reports how fragmented the pattern is so the UI can warn when bridging
 * jumpers (or a second routing layer) are needed to realize the estimated
 * conductor length. This is an APPROXIMATE starting point — confirm in CST.
 */

import qrcode from 'qrcode-generator';
import { C } from './common';

function lambdaMM(fGHz: number): number {
  return (C / (fGHz * 1e9)) * 1000;
}

export type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';
export type QRFeedType = 'monopole' | 'dipole';

export interface QRMatrix {
  size: number;
  dark: boolean[][];
}

/** Generate a QR module matrix for `text` at the given error-correction level (auto version). */
export function generateQrMatrix(text: string, ecLevel: ErrorCorrectionLevel): QRMatrix {
  const qr = qrcode(0, ecLevel);
  qr.addData(text.length > 0 ? text : ' ');
  qr.make();
  const size = qr.getModuleCount();
  const dark: boolean[][] = [];
  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) row.push(qr.isDark(r, c));
    dark.push(row);
  }
  return { size, dark };
}

export function countDarkModules(m: QRMatrix): number {
  let n = 0;
  for (const row of m.dark) for (const v of row) if (v) n++;
  return n;
}

/**
 * 4-connected component analysis of dark modules. Squares must share a full
 * edge (not just a corner) to form a real copper connection, so this uses
 * edge (not diagonal) adjacency.
 */
export function connectedComponents(m: QRMatrix): { count: number; largest: number } {
  const { size, dark } = m;
  const seen: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false));
  let count = 0;
  let largest = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!dark[r][c] || seen[r][c]) continue;
      count++;
      let compSize = 0;
      const stack: [number, number][] = [[r, c]];
      seen[r][c] = true;
      while (stack.length) {
        const [cr, cc] = stack.pop()!;
        compSize++;
        const neighbors: [number, number][] = [[cr - 1, cc], [cr + 1, cc], [cr, cc - 1], [cr, cc + 1]];
        for (const [nr, nc] of neighbors) {
          if (nr >= 0 && nr < size && nc >= 0 && nc < size && dark[nr][nc] && !seen[nr][nc]) {
            seen[nr][nc] = true;
            stack.push([nr, nc]);
          }
        }
      }
      largest = Math.max(largest, compSize);
    }
  }
  return { count, largest };
}

export interface QRAntennaDims {
  modulePitch: number;  // mm — side length of one QR module (trace/gap unit)
  footprint: number;    // mm — overall square side, size * modulePitch
  targetLength: number; // mm — λ/4 or λ/2 target conductor length
  darkCount: number;
  fillRatio: number;    // dark modules / total modules
}

export function qrAntennaDimensions(
  fGHz: number,
  feedType: QRFeedType,
  matrix: QRMatrix
): QRAntennaDims {
  const lambda = lambdaMM(fGHz);
  const targetLength = feedType === 'monopole' ? lambda / 4 : lambda / 2;
  const darkCount = countDarkModules(matrix);
  const modulePitch = targetLength / Math.max(darkCount, 1);
  const footprint = matrix.size * modulePitch;
  const fillRatio = darkCount / (matrix.size * matrix.size);
  return { modulePitch, footprint, targetLength, darkCount, fillRatio };
}
