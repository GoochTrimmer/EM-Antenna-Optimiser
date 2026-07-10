import { useMemo, useState } from 'react';
import {
  generateQrMatrix, qrAntennaDimensions, connectedComponents,
  type ErrorCorrectionLevel, type QRFeedType, type QRMatrix,
} from '../lib/qrAntenna';
import { Tooltip } from './Tooltip';

interface Props {
  freq: number;
}

interface DimRow {
  name: string; value: number | string; unit: string; formula: string; cstParam: string;
}

const QUIET_ZONE = 4; // modules, per QR spec minimum

function QRSVG({ matrix }: { matrix: QRMatrix }) {
  const svgS = 280;
  const total = matrix.size + QUIET_ZONE * 2;
  const cell = svgS / total;

  return (
    <svg width={svgS} height={svgS} className="antenna-svg">
      <rect x={0} y={0} width={svgS} height={svgS} fill="#fafbfc" />
      {matrix.dark.map((row, r) =>
        row.map((isDark, c) =>
          isDark ? (
            <rect
              key={`${r}-${c}`}
              x={(c + QUIET_ZONE) * cell}
              y={(r + QUIET_ZONE) * cell}
              width={cell + 0.5}
              height={cell + 0.5}
              fill="#1e293b"
            />
          ) : null
        )
      )}
    </svg>
  );
}

export function QRCodeAntenna({ freq }: Props) {
  const [text, setText] = useState('https://example.com');
  const [ecLevel, setEcLevel] = useState<ErrorCorrectionLevel>('M');
  const [feedType, setFeedType] = useState<QRFeedType>('monopole');

  const matrix = useMemo(() => {
    try {
      return generateQrMatrix(text, ecLevel);
    } catch {
      return generateQrMatrix('QR', ecLevel);
    }
  }, [text, ecLevel]);

  const dims = useMemo(() => qrAntennaDimensions(freq, feedType, matrix), [freq, feedType, matrix]);
  const conn = useMemo(() => connectedComponents(matrix), [matrix]);

  const scannable = dims.modulePitch >= 0.3; // rough phone-camera-readable floor

  const rows: DimRow[] = [
    { name: 'Target frequency',        value: freq, unit: 'GHz', cstParam: 'qr_freq', formula: 'user input' },
    { name: 'Feed type',               value: feedType, unit: '', cstParam: 'qr_feed', formula: 'monopole: λ/4, dipole: λ/2' },
    { name: 'Target conductor length', value: dims.targetLength, unit: 'mm', cstParam: 'qr_targetLen', formula: feedType === 'monopole' ? 'λ/4' : 'λ/2' },
    { name: 'QR matrix size',          value: matrix.size, unit: 'modules', cstParam: 'qr_size', formula: 'from QR version (auto-selected for data length)' },
    { name: 'Dark (conductor) modules', value: dims.darkCount, unit: 'modules', cstParam: 'qr_darkCount', formula: 'count of dark cells' },
    { name: 'Fill ratio',              value: `${(dims.fillRatio * 100).toFixed(1)}%`, unit: '', cstParam: 'qr_fill', formula: 'dark / (size × size)' },
    { name: 'Module pitch',            value: dims.modulePitch, unit: 'mm', cstParam: 'qr_pitch', formula: 'targetLength / darkCount' },
    { name: 'Overall footprint',       value: dims.footprint, unit: 'mm', cstParam: 'qr_footprint', formula: 'size × pitch' },
    { name: 'Connected copper islands', value: conn.count, unit: '', cstParam: 'qr_islands', formula: '4-connected components of dark modules' },
    { name: 'Largest island',          value: conn.largest, unit: 'modules', cstParam: 'qr_largestIsland', formula: 'modules in biggest connected region' },
  ];

  const cstText = rows
    .filter(r => typeof r.value === 'number')
    .map(r => `${r.cstParam} = ${(r.value as number).toFixed(4)} ' ${r.unit}`)
    .join('\n');
  const copy = () => navigator.clipboard.writeText(cstText);

  return (
    <div className="antenna-panel">
      <div className="panel-header">
        <h2>QR Code Meander Antenna</h2>
        <span className="tag-approx">Space-filling meander approximation · confirm connectivity &amp; match in CST</span>
      </div>

      <div className="panel-body">
        <div className="results-col">
          <div className="param-group">
            <label>
              <Tooltip text="Text or URL encoded into the QR code. Longer data needs a bigger QR version (more modules), which changes the module pitch needed to hit the target electrical length.">
                <span className="lbl">Data / URL</span>
              </Tooltip>
              <input
                type="text" value={text} style={{ minWidth: 220 }}
                onChange={e => setText(e.target.value)}
              />
            </label>

            <label>
              <Tooltip text="QR error-correction level. Higher levels (Q, H) add more redundant dark modules, increasing conductor length and lowering the module pitch needed for a given target frequency — but also increase pattern complexity.">
                <span className="lbl">Error correction</span>
              </Tooltip>
              <select value={ecLevel} onChange={e => setEcLevel(e.target.value as ErrorCorrectionLevel)}>
                <option value="L">L (~7%)</option>
                <option value="M">M (~15%)</option>
                <option value="Q">Q (~25%)</option>
                <option value="H">H (~30%)</option>
              </select>
            </label>

            <label>
              <Tooltip text="Monopole: fed at one corner against a ground plane, target length λ/4. Dipole: fed at the center between two QR-patterned halves, target length λ/2.">
                <span className="lbl">Feed type</span>
              </Tooltip>
              <select value={feedType} onChange={e => setFeedType(e.target.value as QRFeedType)}>
                <option value="monopole">Monopole (λ/4, grounded)</option>
                <option value="dipole">Dipole (λ/2, balanced)</option>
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

          {conn.count > 1 && (
            <div className="warning-box">
              ⚠ {conn.count} isolated copper islands detected (largest has {conn.largest} of {dims.darkCount} dark
              modules). The QR data pattern does not form one continuous conductor — add bridging jumper traces
              (e.g. routed on a second layer) to realize the full {dims.targetLength.toFixed(1)} mm estimated
              length, or treat the islands as a fractal-like array of shorter coupled resonators.
            </div>
          )}

          {!scannable && (
            <div className="warning-box">
              ⚠ Module pitch ({dims.modulePitch.toFixed(3)} mm) is likely too small for a phone camera to
              reliably scan at normal reading distance — at this frequency/data length the pattern is
              effectively antenna-only, not a usable code. Shorten the data, lower the error-correction level,
              or target a lower frequency to increase the pitch.
            </div>
          )}

          <div className="notes-box">
            <strong>Assumptions &amp; next steps in CST:</strong>
            <ul>
              <li>Each dark module is assumed to contribute ≈1 module-pitch of meandered conductor length — a coarse approximation of the true routed path, not an exact trace length.</li>
              <li>QR version is auto-selected from the data length and error-correction level, so matrix size (and therefore module pitch for a fixed target length) changes with the text you enter.</li>
              <li>Include the quiet zone (≥4 modules of clear border, shown in the preview) if the etched pattern also needs to remain scannable.</li>
              <li>Verify DC continuity of the intended current path in your PCB layout tool — isolated islands (see warning above, if any) need explicit bridging.</li>
              <li>Feed placement (corner for monopole, center gap for dipole) and ground plane size materially affect impedance; sweep in CST rather than trusting the λ/4–λ/2 rule alone.</li>
            </ul>
          </div>
        </div>

        <div className="sketch-col">
          <QRSVG matrix={matrix} />
          <p className="sketch-caption">
            {matrix.size}×{matrix.size} modules · EC {ecLevel} · {dims.darkCount} dark modules · quiet zone shown
          </p>
        </div>
      </div>

      <div className="export-block">
        <div className="export-header">
          <span>CST Parameter List — QR Code Antenna ({feedType})</span>
          <button onClick={copy} className="copy-btn">Copy to clipboard</button>
        </div>
        <pre className="cst-output">{cstText}</pre>
      </div>
    </div>
  );
}
