import { useMemo, useState } from 'react';
import {
  patchWidth, effectiveDielectric, lengthExtension,
  patchLength, groundPlane, edgeImpedance, insetFeedDistance,
} from '../lib/patch';
import { Tooltip } from './Tooltip';
import type { Substrate } from '../types';

interface Props {
  freq: number;
  substrate: Substrate;
  onDimensions?: (rows: DimRow[]) => void;
}

interface DimRow {
  name: string; value: number; unit: string; formula: string; cstParam: string;
}

interface PatchSVGProps {
  W: number; L: number; Wg: number; Lg: number; y0: number; h: number;
}

function PatchSVG({ W, L, Wg, Lg, y0, h }: PatchSVGProps) {
  const svgW = 340, svgH = 280;
  const pad = 20;
  const scale = Math.min((svgW - 2 * pad) / Wg, (svgH - 80) / Lg);

  const gW = Wg * scale;
  const gH = Lg * scale;
  const pW = W * scale;
  const pH = L * scale;
  const gx = (svgW - gW) / 2;
  const gy = (svgH - gH) / 2 - 10;

  const px = (svgW - pW) / 2;
  const py = gy + (gH - pH) / 2;

  // Inset feed point (centre of bottom edge, indented y0*scale from bottom)
  const feedX = svgW / 2;
  const feedY = py + pH - y0 * scale;

  return (
    <svg width={svgW} height={svgH} className="antenna-svg">
      {/* Ground plane */}
      <rect x={gx} y={gy} width={gW} height={gH} fill="#c8d8e8" stroke="#4a6fa5" strokeWidth={1.5} />
      <text x={gx + 4} y={gy + 14} fontSize={10} fill="#4a6fa5">Ground ({Wg.toFixed(1)}×{Lg.toFixed(1)} mm)</text>

      {/* Patch */}
      <rect x={px} y={py} width={pW} height={pH} fill="#ffd700" stroke="#b8860b" strokeWidth={2} />
      <text x={svgW / 2} y={py + pH / 2} textAnchor="middle" fontSize={10} fontWeight="bold" fill="#5c4a00">
        Patch
      </text>
      <text x={svgW / 2} y={py + pH / 2 + 13} textAnchor="middle" fontSize={9} fill="#5c4a00">
        W={W.toFixed(1)} × L={L.toFixed(1)} mm
      </text>

      {/* Inset feed slot (simplified visual) */}
      {!isNaN(y0) && y0 > 0 && (
        <>
          <line x1={feedX} y1={py + pH} x2={feedX} y2={py + pH + 20}
            stroke="#e53e3e" strokeWidth={2} strokeDasharray="4,2" />
          <circle cx={feedX} cy={feedY} r={4} fill="#e53e3e" />
          <text x={feedX + 6} y={feedY - 4} fontSize={9} fill="#e53e3e">feed (y₀={y0.toFixed(1)} mm)</text>
        </>
      )}

      {/* Substrate thickness indicator */}
      <rect x={gx} y={gy + gH + 4} width={gW} height={8} fill="#d4e8d4" stroke="#2e7d32" strokeWidth={1} />
      <text x={svgW / 2} y={gy + gH + 14} textAnchor="middle" fontSize={9} fill="#2e7d32">
        Substrate h = {h.toFixed(2)} mm
      </text>

      {/* Dimension arrows */}
      <line x1={px} y1={gy + gH + 26} x2={px + pW} y2={gy + gH + 26} stroke="#888" strokeWidth={1} markerEnd="url(#arr)" markerStart="url(#arr)" />
      <text x={svgW / 2} y={gy + gH + 36} textAnchor="middle" fontSize={9} fill="#888">W = {W.toFixed(1)} mm</text>

      <defs>
        <marker id="arr" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#888" />
        </marker>
      </defs>
    </svg>
  );
}

export function PatchAntenna({ freq, substrate }: Props) {
  const [z0, setZ0] = useState(50);

  const r = useMemo(() => {
    const { er, h } = substrate;
    const W = patchWidth(freq, er);
    const erEff = effectiveDielectric(er, W, h);
    const dL = lengthExtension(erEff, W, h);
    const L = patchLength(freq, erEff, dL);
    const { Lg, Wg } = groundPlane(L, W, h);
    const Rin = edgeImpedance(freq, W, h);
    const y0 = insetFeedDistance(Rin, L, z0);
    const valid = W / h > 1;
    return { W, erEff, dL, L, Lg, Wg, Rin, y0, valid };
  }, [freq, substrate, z0]);

  const rows: DimRow[] = [
    { name: 'Patch width W',           value: r.W,     unit: 'mm', cstParam: 'patch_W',    formula: 'W = c/(2f)·√(2/(εr+1))' },
    { name: 'Effective εr (εreff)',     value: r.erEff, unit: '',   cstParam: 'ereff',      formula: 'εreff = (εr+1)/2 + (εr−1)/2·(1+12h/W)^−½' },
    { name: 'Length extension ΔL',      value: r.dL,    unit: 'mm', cstParam: 'patch_dL',   formula: 'ΔL/h = 0.412·(εreff+0.3)(W/h+0.264)/((εreff−0.258)(W/h+0.8))' },
    { name: 'Patch length L',           value: r.L,     unit: 'mm', cstParam: 'patch_L',    formula: 'L = λg/2 − 2ΔL' },
    { name: 'Ground plane length Lg',   value: r.Lg,    unit: 'mm', cstParam: 'gnd_L',      formula: 'Lg = L + 6h' },
    { name: 'Ground plane width Wg',    value: r.Wg,    unit: 'mm', cstParam: 'gnd_W',      formula: 'Wg = W + 6h' },
    { name: 'Edge impedance Rin',       value: r.Rin,   unit: 'Ω',  cstParam: 'patch_Rin',  formula: 'Rin ≈ 1/(2G₁), G₁ = W/(120λ)·[1−(k₀h)²/24]' },
    { name: 'Inset feed distance y₀',  value: isNaN(r.y0) ? 0 : r.y0, unit: 'mm', cstParam: 'patch_y0', formula: 'y₀ = L/π·arccos(√(Z₀/Rin))' },
  ];

  return (
    <div className="antenna-panel">
      <div className="panel-header">
        <h2>Microstrip Patch Antenna</h2>
        <span className="tag-approx">Transmission-line model · starting point for CST</span>
      </div>

      {!r.valid && (
        <div className="warning-box">
          ⚠ Validity check failed: W/h = {(r.W / substrate.h).toFixed(2)} (should be &gt;1 for this model).
          Consider a thinner substrate or lower frequency.
        </div>
      )}

      <div className="panel-body">
        <div className="results-col">
          <div className="param-group">
            <label>
              <Tooltip text="Target source impedance for the inset feed depth calculation. Typically 50 Ω for coax/SMA.">
                <span className="lbl">Z₀ source (Ω)</span>
              </Tooltip>
              <input type="number" min={1} max={300} step={1}
                value={z0} onChange={e => setZ0(parseFloat(e.target.value) || 50)} />
            </label>
          </div>

          <table className="dim-table">
            <thead>
              <tr><th>Parameter</th><th>Value</th><th>Unit</th><th>Formula / Assumption</th></tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.name}>
                  <td>{row.name}</td>
                  <td className="mono">{row.value.toFixed(3)}</td>
                  <td>{row.unit}</td>
                  <td className="formula-cell">{row.formula}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {isNaN(r.y0) && (
            <div className="info-box">
              ℹ Rin ({r.Rin.toFixed(1)} Ω) ≤ Z₀ ({z0} Ω) — inset feed cannot match directly.
              Use a quarter-wave transformer or probe feed instead. Sweep in CST.
            </div>
          )}

          <div className="notes-box">
            <strong>Assumptions &amp; next steps in CST:</strong>
            <ul>
              <li>Model assumes thin substrate (h ≪ λ) and W/h &gt; 1 — verify with the check above.</li>
              <li>Mutual conductance G₁₂ between radiating slots is neglected; Rin may be off by 10–20%.</li>
              <li>Inset feed depth y₀ is a starting point — sweep in CST for S₁₁ &lt; −10 dB.</li>
              <li>Ground plane uses the 6h rule-of-thumb; a larger ground reduces back radiation.</li>
              <li>Feed line width for 50 Ω must be computed separately (use a microstrip calculator).</li>
            </ul>
          </div>
        </div>

        <div className="sketch-col">
          <PatchSVG W={r.W} L={r.L} Wg={r.Wg} Lg={r.Lg} y0={isNaN(r.y0) ? 0 : r.y0} h={substrate.h} />
          <p className="sketch-caption">Top view — not to scale</p>
        </div>
      </div>

      <ExportBlock rows={rows} shapeName="Patch" />
    </div>
  );
}

function ExportBlock({ rows, shapeName }: { rows: DimRow[]; shapeName: string }) {
  const text = rows.map(r => `${r.cstParam} = ${r.value.toFixed(4)} ' ${r.unit}`).join('\n');
  const copy = () => navigator.clipboard.writeText(text);
  return (
    <div className="export-block">
      <div className="export-header">
        <span>CST Parameter List — {shapeName}</span>
        <button onClick={copy} className="copy-btn">Copy to clipboard</button>
      </div>
      <pre className="cst-output">{text}</pre>
    </div>
  );
}
