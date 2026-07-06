import { useMemo, useState } from 'react';
import {
  baseSide, effectivePerimeter,
  kochSnowflakePoints, minkowskiSquarePoints,
  KOCH_FACTOR, MINKOWSKI_FACTOR,
} from '../lib/fractal';
import { Tooltip } from './Tooltip';

interface Props {
  freq: number;
  bandwidth: number;
}

interface DimRow {
  name: string; value: number | string; unit: string; formula: string; cstParam: string;
}

function FractalSVG({
  type, iterations,
}: {
  type: 'koch' | 'minkowski';
  iterations: number;
}) {
  const svgS = 280;
  const cx = svgS / 2, cy = svgS / 2;
  const r = svgS / 2 - 20;

  const pts = useMemo(() => {
    return type === 'koch'
      ? kochSnowflakePoints(cx, cy, r * 0.7, iterations)
      : minkowskiSquarePoints(cx, cy, r * 0.6, iterations);
  }, [type, iterations, cx, cy, r]);

  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ' Z';

  return (
    <svg width={svgS} height={svgS} className="antenna-svg">
      <path d={d} fill="#ffd70030" stroke="#b8860b" strokeWidth={1.5} strokeLinejoin="round" />
      <text x={cx} y={svgS - 6} textAnchor="middle" fontSize={9} fill="#888">
        {type === 'koch' ? 'Koch snowflake' : 'Minkowski square'} — iteration {iterations}
      </text>
    </svg>
  );
}

export function FractalAntenna({ freq }: Props) {
  const [type, setType] = useState<'koch' | 'minkowski'>('koch');
  const [iterations, setIterations] = useState(2);

  const side = useMemo(() => baseSide(freq, iterations, type), [freq, iterations, type]);
  const perim = useMemo(() => effectivePerimeter(side, iterations, type), [side, iterations, type]);
  const factor = type === 'koch' ? KOCH_FACTOR : MINKOWSKI_FACTOR;

  const side0 = useMemo(() => baseSide(freq, 0, type), [freq, type]);

  const rows: DimRow[] = [
    { name: 'Target frequency',        value: freq,            unit: 'GHz', cstParam: 'frac_freq',   formula: 'user input' },
    { name: 'λ in free space',         value: (300/freq).toFixed(1), unit: 'mm', cstParam: 'frac_lambda', formula: 'λ = c/f' },
    { name: 'Perimeter factor per iter', value: factor.toFixed(4), unit: '', cstParam: 'frac_kFactor', formula: type === 'koch' ? '4/3 (Koch)' : '5/3 (Minkowski)' },
    { name: 'Base side (iteration 0)',  value: side0,           unit: 'mm', cstParam: 'frac_side0',  formula: type === 'koch' ? 'λ/(3·(4/3)^0) = λ/3' : 'λ/(4·(5/3)^0) = λ/4' },
    { name: `Side at iteration ${iterations}`, value: side, unit: 'mm', cstParam: 'frac_side',   formula: type === 'koch' ? `λ/(3·(4/3)^${iterations})` : `λ/(4·(5/3)^${iterations})` },
    { name: 'Effective perimeter',      value: perim,           unit: 'mm', cstParam: 'frac_perim',  formula: `${type === 'koch' ? '3' : '4'} × side × (factor)^n ≈ λ` },
    { name: 'Miniaturisation vs n=0',  value: `${((side/side0)*100).toFixed(1)}%`, unit: '', cstParam: 'frac_mini', formula: '(side_n / side_0) × 100%' },
  ];

  const cstText = rows
    .filter(r => typeof r.value === 'number')
    .map(r => `${r.cstParam} = ${(r.value as number).toFixed(4)} ' ${r.unit}`)
    .join('\n');
  const copy = () => navigator.clipboard.writeText(cstText);

  return (
    <div className="antenna-panel">
      <div className="panel-header">
        <h2>Fractal Loop Antenna</h2>
        <span className="tag-approx">Perimeter-scaling approximation · confirm miniaturisation in CST</span>
      </div>

      <div className="panel-body">
        <div className="results-col">
          <div className="param-group">
            <label>
              <Tooltip text="Koch uses a triangle base and equilateral bumps (perimeter ×4/3 per iter). Minkowski uses a square base with rectangular bumps (×5/3 per iter).">
                <span className="lbl">Fractal type</span>
              </Tooltip>
              <select value={type} onChange={e => setType(e.target.value as 'koch' | 'minkowski')}>
                <option value="koch">Koch (triangle base)</option>
                <option value="minkowski">Minkowski (square base)</option>
              </select>
            </label>

            <label>
              <Tooltip text="Number of fractal iterations (1–3). More iterations increase conductor path length but add complexity and reduce gain.">
                <span className="lbl">Iterations</span>
              </Tooltip>
              <select value={iterations} onChange={e => setIterations(Number(e.target.value))}>
                <option value={1}>1</option>
                <option value={2}>2</option>
                <option value={3}>3</option>
              </select>
            </label>
          </div>

          <table className="dim-table">
            <thead><tr><th>Parameter</th><th>Value</th><th>Unit</th><th>Formula</th></tr></thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.name}>
                  <td>{row.name}</td>
                  <td className="mono">{typeof row.value === 'number' ? row.value.toFixed(3) : row.value}</td>
                  <td>{row.unit}</td>
                  <td className="formula-cell">{row.formula}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="notes-box">
            <strong>Assumptions &amp; next steps in CST:</strong>
            <ul>
              <li>Miniaturisation factor is based on perimeter scaling only — actual resonant frequency shift depends on substrate loading, mutual coupling, and feed geometry.</li>
              <li>This model assumes the loop resonates when perimeter ≈ λ (fundamental mode). Confirm in CST eigenmode or frequency-domain solver.</li>
              <li>Koch uses a rectangular bump Minkowski island (5 sub-segments, factor 5/3). Variants exist — the SVG shows the geometry used here.</li>
              <li>Add a coplanar waveguide or microstrip feed in CST; the feed position affects the input impedance significantly.</li>
              <li>Higher iterations (n=3) may cause fabrication issues — check minimum feature size vs. your PCB design rules.</li>
            </ul>
          </div>
        </div>

        <div className="sketch-col">
          <FractalSVG type={type} iterations={iterations} />
          <p className="sketch-caption">
            {type === 'koch' ? 'Koch snowflake' : 'Minkowski square loop'} · iteration {iterations} preview
          </p>
          <div className="iteration-table">
            <table className="dim-table">
              <thead><tr><th>Iter n</th><th>Side (mm)</th><th>Perim (mm)</th><th>f_n / f_0</th></tr></thead>
              <tbody>
                {[0,1,2,3].map(n => {
                  const s = baseSide(freq, n, type);
                  const p = effectivePerimeter(s, n, type);
                  const ratio = s / side0;
                  return (
                    <tr key={n} className={n === iterations ? 'row-highlight' : ''}>
                      <td>{n}</td>
                      <td className="mono">{s.toFixed(2)}</td>
                      <td className="mono">{p.toFixed(2)}</td>
                      <td className="mono">{ratio.toFixed(3)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="export-block">
        <div className="export-header">
          <span>CST Parameter List — Fractal ({type}, n={iterations})</span>
          <button onClick={copy} className="copy-btn">Copy to clipboard</button>
        </div>
        <pre className="cst-output">{cstText}</pre>
      </div>
    </div>
  );
}
