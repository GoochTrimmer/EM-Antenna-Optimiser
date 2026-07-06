/**
 * SVG Smith Chart component.
 *
 * Draws constant-resistance and constant-reactance circles in the Γ-plane,
 * clipped to the unit circle.  Plots the load Γ point, SWR circle, and
 * (optionally) stub-matching solution points.
 *
 * Coordinate system: Γ_r on the real axis, Γ_i on the imaginary axis.
 * SVG mapping: svgX = cx + Γ_r * R,  svgY = cy − Γ_i * R  (Y inverted).
 */

interface SmithChartProps {
  ZrOhm: number;
  ZiOhm: number;
  Z0?: number;
  gammaRe: number;
  gammaIm: number;
  gammaMag: number;
  swr: number;
  solPoints?: { gammaRe: number; gammaIm: number; label: string }[];
}

const SVG_W = 300;
const SVG_H = 300;
const CX = SVG_W / 2;
const CY = SVG_H / 2;
const R = SVG_W / 2 - 6; // chart radius in px

function toPx(gr: number, gi: number) {
  return { x: CX + gr * R, y: CY - gi * R };
}

/** SVG circle for constant normalised resistance r, clipped to unit circle */
function rCircle(rNorm: number, color: string, label: boolean) {
  // Centre in Γ-plane: (r/(1+r), 0), radius 1/(1+r)
  const cx = CX + (rNorm / (1 + rNorm)) * R;
  const cy = CY;
  const cr = R / (1 + rNorm);
  return (
    <g key={`r${rNorm}`}>
      <circle cx={cx} cy={cy} r={cr}
        fill="none" stroke={color} strokeWidth={0.7} strokeOpacity={0.7}
        clipPath="url(#smith-clip)" />
      {label && (
        <text x={cx + cr - 2} y={cy - 2} fontSize={7} fill={color} fillOpacity={0.9}
          textAnchor="end">{rNorm}</text>
      )}
    </g>
  );
}

/** SVG arc for constant normalised reactance x, clipped to unit circle */
function xCircle(xNorm: number, color: string, label: boolean) {
  if (xNorm === 0) return null;
  // Centre in Γ-plane: (1, 1/x), radius |1/x|
  const cx = CX + R; // Γ_r = 1 → right edge
  const cy = CY - R / xNorm;
  const cr = Math.abs(R / xNorm);
  return (
    <g key={`x${xNorm}`}>
      <circle cx={cx} cy={cy} r={cr}
        fill="none" stroke={color} strokeWidth={0.7} strokeOpacity={0.7}
        clipPath="url(#smith-clip)" />
      {label && (
        <text x={CX + (R * 0.9)} y={cy + (xNorm > 0 ? -2 : 10)}
          fontSize={7} fill={color} fillOpacity={0.9}>{xNorm > 0 ? `+j${xNorm}` : `−j${Math.abs(xNorm)}`}</text>
      )}
    </g>
  );
}

export function SmithChart({
  ZrOhm, ZiOhm,
  gammaRe, gammaIm, gammaMag, swr,
  solPoints = [],
}: SmithChartProps) {
  const { x: lpx, y: lpy } = toPx(gammaRe, gammaIm);

  const rValues  = [0, 0.2, 0.5, 1, 2, 5];
  const xValues  = [0.2, 0.5, 1, 2, 5, -0.2, -0.5, -1, -2, -5];

  const swrCircleR = gammaMag * R;

  return (
    <svg width={SVG_W} height={SVG_H} className="smith-svg">
      <defs>
        {/* Clip to unit circle */}
        <clipPath id="smith-clip">
          <circle cx={CX} cy={CY} r={R} />
        </clipPath>
      </defs>

      {/* Chart background */}
      <circle cx={CX} cy={CY} r={R} fill="#f8fafc" stroke="#94a3b8" strokeWidth={1.5} />

      {/* Constant-r circles */}
      {rValues.map(rv => rCircle(rv, rv === 1 ? '#3b82f6' : '#94a3b8', true))}

      {/* Constant-x arcs */}
      {xValues.map(xv => xCircle(xv, xv > 0 ? '#f59e0b' : '#6366f1', true))}

      {/* Real axis */}
      <line x1={CX - R} y1={CY} x2={CX + R} y2={CY}
        stroke="#64748b" strokeWidth={0.8} />

      {/* SWR circle */}
      {gammaMag > 0 && gammaMag < 1 && (
        <circle cx={CX} cy={CY} r={swrCircleR}
          fill="none" stroke="#22c55e" strokeWidth={1.5} strokeDasharray="5,3" />
      )}

      {/* Stub solution points */}
      {solPoints.map((sp, i) => {
        const { x, y } = toPx(sp.gammaRe, sp.gammaIm);
        return (
          <g key={i}>
            <circle cx={x} cy={y} r={5} fill="#e53e3e" fillOpacity={0.8} />
            <text x={x + 7} y={y - 3} fontSize={8} fill="#e53e3e">{sp.label}</text>
          </g>
        );
      })}

      {/* Load point */}
      <circle cx={lpx} cy={lpy} r={6} fill="#2563eb" stroke="white" strokeWidth={1.5} />
      <text x={lpx + 8} y={lpy - 4} fontSize={8} fill="#2563eb" fontWeight="bold">Γ_L</text>

      {/* Short-circuit point (left edge) */}
      <circle cx={CX - R} cy={CY} r={3} fill="#64748b" />
      <text x={CX - R - 2} y={CY - 6} fontSize={7} fill="#64748b" textAnchor="middle">SC</text>

      {/* Open-circuit point (right edge) */}
      <circle cx={CX + R} cy={CY} r={3} fill="#64748b" />
      <text x={CX + R + 2} y={CY - 6} fontSize={7} fill="#64748b">OC</text>

      {/* Legend */}
      <text x={4} y={SVG_H - 30} fontSize={8} fill="#22c55e">— SWR circle (|Γ|={gammaMag.toFixed(3)})</text>
      <text x={4} y={SVG_H - 20} fontSize={8} fill="#2563eb">● Z_L = {ZrOhm.toFixed(1)}{ZiOhm >= 0 ? '+' : ''}{ZiOhm.toFixed(1)}j Ω</text>
      <text x={4} y={SVG_H - 10} fontSize={8} fill="#555">SWR = {swr > 100 ? '∞' : swr.toFixed(2)}</text>
    </svg>
  );
}
