import { useMemo, useState } from 'react';
import {
  baseSide, effectivePerimeter,
  kochSnowflakePoints, minkowskiSquarePoints,
  KOCH_FACTOR, MINKOWSKI_FACTOR,
  sierpinskiOuterSide, sierpinskiBandFrequencies, sierpinskiGasketTriangles,
  SIERPINSKI_DELTA,
} from '../lib/fractal';
import { Tooltip } from './Tooltip';

type FractalType = 'koch' | 'minkowski' | 'sierpinski';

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
  type: FractalType;
  iterations: number;
}) {
  const svgS = 280;
  const cx = svgS / 2, cy = svgS / 2;
  const r = svgS / 2 - 20;

  const pts = useMemo(() => {
    if (type === 'koch') return kochSnowflakePoints(cx, cy, r * 0.7, iterations);
    if (type === 'minkowski') return minkowskiSquarePoints(cx, cy, r * 0.6, iterations);
    return [];
  }, [type, iterations, cx, cy, r]);

  const triangles = useMemo(() => {
    return type === 'sierpinski' ? sierpinskiGasketTriangles(cx, cy, r * 0.85, iterations) : [];
  }, [type, iterations, cx, cy, r]);

  const d = pts.length
    ? pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ' Z'
    : '';

  const label = type === 'koch' ? 'Koch snowflake' : type === 'minkowski' ? 'Minkowski square' : 'Sierpinski gasket';

  return (
    <svg width={svgS} height={svgS} className="antenna-svg">
      {type === 'sierpinski'
        ? triangles.map((tri, i) => (
            <polygon
              key={i}
              points={tri.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
              fill="#ffd70055" stroke="#b8860b" strokeWidth={1} strokeLinejoin="round"
            />
          ))
        : <path d={d} fill="#ffd70030" stroke="#b8860b" strokeWidth={1.5} strokeLinejoin="round" />
      }
      <text x={cx} y={svgS - 6} textAnchor="middle" fontSize={9} fill="#888">
        {label} — iteration {iterations}
      </text>
    </svg>
  );
}

export function FractalAntenna({ freq }: Props) {
  const [type, setType] = useState<FractalType>('koch');
  const [iterations, setIterations] = useState(2);
  const isSierpinski = type === 'sierpinski';

  // ---- Koch / Minkowski loop quantities ----
  const side = useMemo(() => (isSierpinski ? 0 : baseSide(freq, iterations, type)), [freq, iterations, type, isSierpinski]);
  const perim = useMemo(() => (isSierpinski ? 0 : effectivePerimeter(side, iterations, type)), [side, iterations, type, isSierpinski]);
  const factor = type === 'koch' ? KOCH_FACTOR : MINKOWSKI_FACTOR;
  const side0 = useMemo(() => (isSierpinski ? 0 : baseSide(freq, 0, type)), [freq, type, isSierpinski]);

  // ---- Sierpinski gasket quantities ----
  const outerSide = useMemo(() => sierpinskiOuterSide(freq), [freq]);
  const bands = useMemo(() => sierpinskiBandFrequencies(freq, iterations), [freq, iterations]);

  const rows: DimRow[] = isSierpinski
    ? [
        { name: 'Target (lowest band) frequency', value: freq, unit: 'GHz', cstParam: 'sier_freq', formula: 'user input' },
        { name: 'λ in free space',                value: (300/freq).toFixed(1), unit: 'mm', cstParam: 'sier_lambda', formula: 'λ = c/f' },
        { name: 'Self-similarity scale δ',        value: SIERPINSKI_DELTA, unit: '', cstParam: 'sier_delta', formula: 'sub-triangle side = side/2' },
        { name: 'Outer triangle side',            value: outerSide, unit: 'mm', cstParam: 'sier_side', formula: 'S = 2h/√3, h = λ/4' },
        { name: `Bands realised (n=${iterations})`, value: bands.length, unit: '', cstParam: 'sier_nbands', formula: 'iterations + 1' },
        { name: 'Highest band frequency',         value: bands[bands.length - 1], unit: 'GHz', cstParam: 'sier_fmax', formula: `f0 · δ^${iterations}` },
      ]
    : [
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
        <h2>Fractal Antenna</h2>
        <span className="tag-approx">
          {isSierpinski ? 'Log-periodic multiband approximation · confirm bands in CST' : 'Perimeter-scaling approximation · confirm miniaturisation in CST'}
        </span>
      </div>

      <div className="panel-body">
        <div className="results-col">
          <div className="param-group">
            <label>
              <Tooltip text="Koch uses a triangle base and equilateral bumps (perimeter ×4/3 per iter). Minkowski uses a square base with rectangular bumps (×5/3 per iter). Sierpinski removes the middle triangle each iteration, adding a higher self-similar resonant band instead of shrinking the antenna.">
                <span className="lbl">Fractal type</span>
              </Tooltip>
              <select value={type} onChange={e => setType(e.target.value as FractalType)}>
                <option value="koch">Koch (triangle base)</option>
                <option value="minkowski">Minkowski (square base)</option>
                <option value="sierpinski">Sierpinski (gasket, multiband)</option>
              </select>
            </label>

            <label>
              <Tooltip text="Number of fractal iterations (1–3). More iterations increase conductor path length but add complexity and reduce gain. For Sierpinski, each extra iteration adds one more resonant band.">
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
            {isSierpinski ? (
              <>
                <strong>Assumptions &amp; next steps in CST:</strong>
                <ul>
                  <li>Unlike the Koch/Minkowski loops, the Sierpinski gasket does not shrink for a fixed target frequency — iterating adds higher, roughly log-periodic bands (f_(k+1)/f_k ≈ δ = 2) above the fundamental set by the outer triangle.</li>
                  <li>Sizing rule treats the outer triangle as a bow-tie/gasket monopole with a quarter-wave slant height (h ≈ λ/4). Confirm with a CST time- or frequency-domain sweep across all predicted bands.</li>
                  <li>Real gasket antennas show band frequencies that deviate from the ideal δ=2 ratio, especially at low iteration counts and with a finite ground plane — treat the table as a starting sweep range.</li>
                  <li>Typically fed as a monopole/bow-tie at the apex, over a ground plane; feed gap and ground plane size materially affect impedance at each band.</li>
                  <li>Iteration 3 produces very fine gaps — check minimum trace/gap width against your PCB fabrication rules.</li>
                </ul>
              </>
            ) : (
              <>
                <strong>Assumptions &amp; next steps in CST:</strong>
                <ul>
                  <li>Miniaturisation factor is based on perimeter scaling only — actual resonant frequency shift depends on substrate loading, mutual coupling, and feed geometry.</li>
                  <li>This model assumes the loop resonates when perimeter ≈ λ (fundamental mode). Confirm in CST eigenmode or frequency-domain solver.</li>
                  <li>Koch uses a rectangular bump Minkowski island (5 sub-segments, factor 5/3). Variants exist — the SVG shows the geometry used here.</li>
                  <li>Add a coplanar waveguide or microstrip feed in CST; the feed position affects the input impedance significantly.</li>
                  <li>Higher iterations (n=3) may cause fabrication issues — check minimum feature size vs. your PCB design rules.</li>
                </ul>
              </>
            )}
          </div>
        </div>

        <div className="sketch-col">
          <FractalSVG type={type} iterations={iterations} />
          <p className="sketch-caption">
            {type === 'koch' ? 'Koch snowflake' : type === 'minkowski' ? 'Minkowski square loop' : 'Sierpinski gasket'} · iteration {iterations} preview
          </p>
          {isSierpinski ? (
            <div className="iteration-table">
              <table className="dim-table">
                <thead><tr><th>Band k</th><th>Freq (GHz)</th><th>λ (mm)</th><th>Sub-side (mm)</th></tr></thead>
                <tbody>
                  {bands.map((f, k) => (
                    <tr key={k} className={k === iterations ? 'row-highlight' : ''}>
                      <td>{k}</td>
                      <td className="mono">{f.toFixed(3)}</td>
                      <td className="mono">{(300/f).toFixed(1)}</td>
                      <td className="mono">{(outerSide / Math.pow(SIERPINSKI_DELTA, k)).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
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
          )}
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
