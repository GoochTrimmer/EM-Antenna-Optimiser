import { useMemo, useState } from 'react';
import { spiralDimensions, spiralPath } from '../lib/spiral';
import { Tooltip } from './Tooltip';

interface Props {
  freq: number;
  bandwidth: number;
}

interface DimRow {
  name: string; value: number; unit: string; formula: string; cstParam: string;
}

function SpiralSVG({
  dims,
}: {
  dims: ReturnType<typeof spiralDimensions>;
}) {
  const svgS = 280;
  const cx = svgS / 2, cy = svgS / 2;
  const radiusPx = svgS / 2 - 16;

  const pts = useMemo(
    () => spiralPath(dims, cx, cy, radiusPx, 800),
    [dims, cx, cy, radiusPx]
  );

  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  return (
    <svg width={svgS} height={svgS} className="antenna-svg">
      {/* Outer circle reference */}
      <circle cx={cx} cy={cy} r={radiusPx} fill="none" stroke="#e2e8f0" strokeWidth={1} strokeDasharray="4,4" />
      {/* Inner circle reference */}
      <circle cx={cx} cy={cy} r={(dims.rInner / dims.rOuter) * radiusPx}
        fill="none" stroke="#e2e8f0" strokeWidth={1} strokeDasharray="4,4" />

      <path d={d} fill="none" stroke="#b8860b" strokeWidth={2.5} strokeLinecap="round" />

      <text x={cx} y={svgS - 6} textAnchor="middle" fontSize={9} fill="#888">
        Archimedean spiral r(θ)=r₀+k·θ
      </text>
      <text x={cx + radiusPx + 4} y={cy} fontSize={9} fill="#4a6fa5" dominantBaseline="middle">
        r_out
      </text>
      <text x={cx + (dims.rInner / dims.rOuter) * radiusPx + 4} y={cy - 10}
        fontSize={9} fill="#4a6fa5">r_in</text>
    </svg>
  );
}

export function SpiralAntenna({ freq, bandwidth }: Props) {
  const [nTurns, setNTurns] = useState(3);
  const [wCond, setWCond] = useState(1.0);
  const [spacing, setSpacing] = useState(1.0);

  const fHigh = freq + bandwidth / 2000;
  const fLow  = Math.max(freq - bandwidth / 2000, 0.01);

  const dims = useMemo(
    () => spiralDimensions(fHigh, fLow, nTurns, wCond, spacing),
    [fHigh, fLow, nTurns, wCond, spacing]
  );

  const rows: DimRow[] = [
    { name: 'Upper freq limit',   value: fHigh,       unit: 'GHz', cstParam: 'spi_fHigh',   formula: 'f_high = f_centre + BW/2' },
    { name: 'Lower freq limit',   value: fLow,        unit: 'GHz', cstParam: 'spi_fLow',    formula: 'f_low = f_centre − BW/2' },
    { name: 'Inner radius r_in',  value: dims.rInner, unit: 'mm',  cstParam: 'spi_rInner',  formula: 'r_in ≈ λ_high / (2π)' },
    { name: 'Outer radius r_out', value: dims.rOuter, unit: 'mm',  cstParam: 'spi_rOuter',  formula: 'r_out ≈ λ_low / (2π)' },
    { name: 'Growth rate k',      value: dims.k,      unit: 'mm/rad', cstParam: 'spi_k',    formula: 'k = (r_out − r_in) / (N·2π)' },
    { name: 'Number of turns N',  value: nTurns,      unit: '',    cstParam: 'spi_N',       formula: 'user input' },
    { name: 'Conductor width',    value: wCond,       unit: 'mm',  cstParam: 'spi_wCond',   formula: 'user input' },
    { name: 'Turn spacing',       value: spacing,     unit: 'mm',  cstParam: 'spi_spacing', formula: 'user input' },
    { name: 'Overall diameter',   value: 2 * dims.rOuter, unit: 'mm', cstParam: 'spi_diam', formula: '2 × r_out' },
  ];

  const cstText = rows.map(r => `${r.cstParam} = ${r.value.toFixed(4)} ' ${r.unit}`).join('\n');
  const copy = () => navigator.clipboard.writeText(cstText);

  return (
    <div className="antenna-panel">
      <div className="panel-header">
        <h2>Archimedean Spiral Loop Antenna</h2>
        <span className="tag-approx">Outer circumference ≈ λ_low · inner ≈ λ_high · starting point for CST</span>
      </div>

      <div className="info-box" style={{ marginBottom: 12 }}>
        <strong>Design note:</strong> Archimedean spiral antennas are naturally <em>circularly polarised</em> and
        <em> frequency-independent</em> over their design band (f_low to f_high).
        Mention this in your report — it may be a key design advantage or consideration depending on the application.
      </div>

      <div className="panel-body">
        <div className="results-col">
          <div className="param-group">
            <label>
              <Tooltip text="Number of spiral turns. More turns → lower f_low for a given r_out, or smaller antenna for the same band.">
                <span className="lbl">Turns N</span>
              </Tooltip>
              <input type="number" min={1} max={20} step={1}
                value={nTurns} onChange={e => setNTurns(Math.max(1, parseInt(e.target.value) || 3))} />
            </label>

            <label>
              <Tooltip text="Conductor (strip) width in mm. Sets minimum separation between turns.">
                <span className="lbl">Conductor width (mm)</span>
              </Tooltip>
              <input type="number" min={0.1} max={10} step={0.1}
                value={wCond} onChange={e => setWCond(parseFloat(e.target.value) || 1)} />
            </label>

            <label>
              <Tooltip text="Edge-to-edge spacing between adjacent spiral turns in mm. Must be ≥ design-rule minimum.">
                <span className="lbl">Turn spacing (mm)</span>
              </Tooltip>
              <input type="number" min={0.1} max={10} step={0.1}
                value={spacing} onChange={e => setSpacing(parseFloat(e.target.value) || 1)} />
            </label>
          </div>

          <table className="dim-table">
            <thead><tr><th>Parameter</th><th>Value</th><th>Unit</th><th>Formula</th></tr></thead>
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

          <div className="notes-box">
            <strong>Assumptions &amp; next steps in CST:</strong>
            <ul>
              <li>Sizing rule (outer circumference ≈ λ_low) assumes free-space self-complementary spiral; substrate slows the wave — actual f_low will shift down slightly.</li>
              <li>Spiral antennas are circularly polarised (RHCP or LHCP depending on winding direction). Mention this as a key design feature in your report.</li>
              <li>The frequency-independent behaviour holds only when the antenna is terminated in its characteristic impedance (~188 Ω for self-complementary spiral in free space). Use a balun in CST.</li>
              <li>For 2.45 GHz WiFi (linear polarisation), a spiral may be unnecessary — document trade-offs.</li>
              <li>CST: simulate S₁₁, axial ratio, and radiation pattern vs. frequency across the full band.</li>
            </ul>
          </div>
        </div>

        <div className="sketch-col">
          <SpiralSVG dims={dims} />
          <p className="sketch-caption">r(θ) = r₀ + k·θ — dashed circles show r_in and r_out</p>
        </div>
      </div>

      <div className="export-block">
        <div className="export-header">
          <span>CST Parameter List — Spiral</span>
          <button onClick={copy} className="copy-btn">Copy to clipboard</button>
        </div>
        <pre className="cst-output">{cstText}</pre>
      </div>
    </div>
  );
}
