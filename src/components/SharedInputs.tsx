import { Tooltip } from './Tooltip';
import type { Substrate, AntennaShape } from '../types';

// Special substrate indices — export so App.tsx and child components can check them
export const ECOFLEX_IDX = 4; // requires user-supplied εr
export const CUSTOM_IDX  = 5; // fully custom

export const SUBSTRATES: Substrate[] = [
  { name: 'FR4',                           er: 4.4,  tanDelta: 0.020,  h: 1.6   },
  { name: 'Rogers RO4003C',                er: 3.38, tanDelta: 0.0027, h: 0.813 },
  { name: 'Rogers RT/duroid 5880',         er: 2.2,  tanDelta: 0.0009, h: 0.787 },
  { name: 'Alumina (96%)',                 er: 9.8,  tanDelta: 0.0001, h: 0.635 },
  // ECOFLEX_IDX = 4: er=0 is the sentinel meaning "user must supply from datasheet"
  { name: 'Ecoflex (silicone, flexible)',  er: 0,    tanDelta: 0.05,   h: 1.0   },
  // CUSTOM_IDX = 5
  { name: 'Custom',                        er: 4.4,  tanDelta: 0.020,  h: 1.6   },
];

const SHAPES: { value: AntennaShape; label: string }[] = [
  { value: 'patch',    label: 'Microstrip Patch' },
  { value: 'vivaldi',  label: 'Vivaldi (Tapered Slot)' },
  { value: 'fractal',  label: 'Fractal (Koch/Minkowski/Sierpinski)' },
  { value: 'spiral',   label: 'Archimedean Spiral' },
  { value: 'qrcode',   label: 'QR Code Meander' },
];

interface Props {
  freq: number;
  setFreq: (v: number) => void;
  bandwidth: number;
  setBandwidth: (v: number) => void;
  substrateIdx: number;
  setSubstrateIdx: (i: number) => void;
  customSubstrate: Substrate;
  setCustomSubstrate: (s: Substrate) => void;
  ecoflexEr: number;
  setEcoflexEr: (v: number) => void;
  shape: AntennaShape;
  setShape: (s: AntennaShape) => void;
}

export function SharedInputs({
  freq, setFreq,
  bandwidth, setBandwidth,
  substrateIdx, setSubstrateIdx,
  customSubstrate, setCustomSubstrate,
  ecoflexEr, setEcoflexEr,
  shape, setShape,
}: Props) {
  const isCustom   = substrateIdx === CUSTOM_IDX;
  const isEcoflex  = substrateIdx === ECOFLEX_IDX;
  const ecoflexMissing = isEcoflex && ecoflexEr === 0;

  // Effective er for display in the info strip
  const displaySub = isCustom
    ? customSubstrate
    : isEcoflex
      ? { ...SUBSTRATES[ECOFLEX_IDX], er: ecoflexEr }
      : SUBSTRATES[substrateIdx];

  return (
    <div className="shared-inputs card">
      <div className="input-row">
        <label>
          <Tooltip text="Centre frequency. 2.45 GHz = IEEE 802.11 b/g/n Wi-Fi channel.">
            <span className="lbl">Frequency (GHz)</span>
          </Tooltip>
          <input
            type="number" step="0.01" min="0.1" max="100"
            value={freq}
            onChange={e => setFreq(parseFloat(e.target.value) || 2.45)}
          />
        </label>

        <label>
          <Tooltip text="3 dB bandwidth in MHz. Used by Vivaldi, Fractal, and Spiral calculators to set lower/upper band edges.">
            <span className="lbl">Bandwidth (MHz)</span>
          </Tooltip>
          <input
            type="number" step="10" min="1" max="10000"
            value={bandwidth}
            onChange={e => setBandwidth(parseFloat(e.target.value) || 100)}
          />
        </label>

        <label>
          <Tooltip text="PCB or substrate material. εr sets wavelength inside the material; tanδ is the dielectric loss tangent. Ecoflex εr must be supplied from your datasheet.">
            <span className="lbl">Substrate</span>
          </Tooltip>
          <select value={substrateIdx} onChange={e => setSubstrateIdx(Number(e.target.value))}>
            {SUBSTRATES.map((s, i) => (
              <option key={s.name} value={i}>{s.name}</option>
            ))}
          </select>
        </label>

        <label>
          <Tooltip text="Antenna type. Each tab shows shape-specific inputs and an SVG preview.">
            <span className="lbl">Antenna Shape</span>
          </Tooltip>
          <select value={shape} onChange={e => setShape(e.target.value as AntennaShape)}>
            {SHAPES.map(s => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>
      </div>

      {/* Ecoflex εr input */}
      {isEcoflex && (
        <div className="input-row custom-row">
          <span className="lbl">Ecoflex:</span>
          <label>
            <Tooltip text="Ecoflex εr varies by formulation (roughly 2–3 in published measurements) — confirm from your material datasheet or a measured value before relying on computed results.">
              <span className="lbl" style={{ color: ecoflexMissing ? '#dc2626' : undefined }}>
                εr {ecoflexMissing ? '(required)' : ''}
              </span>
            </Tooltip>
            <input
              type="number" step="0.01" min="1" max="20"
              placeholder="enter from datasheet"
              value={ecoflexEr === 0 ? '' : ecoflexEr}
              style={{ borderColor: ecoflexMissing ? '#dc2626' : undefined }}
              onChange={e => setEcoflexEr(parseFloat(e.target.value) || 0)}
            />
          </label>
          <label>
            <span className="lbl">tan δ (≈)</span>
            <input type="text" disabled value="0.05 (typical — verify)" style={{ width: 160, color: '#64748b' }} />
          </label>
          <label>
            <span className="lbl">h (mm) — set per design</span>
            <input type="text" disabled value="1.0 (Vivaldi default)" style={{ width: 160, color: '#64748b' }} />
          </label>
        </div>
      )}

      {/* Ecoflex warning banner */}
      {ecoflexMissing && (
        <div className="warning-box" style={{ marginTop: 8 }}>
          ⚠ Enter Ecoflex εr from your datasheet/measurement — calculations using this substrate are
          disabled until a value is provided.
        </div>
      )}

      {/* Custom substrate fields */}
      {isCustom && (
        <div className="input-row custom-row">
          <span className="lbl">Custom substrate:</span>
          <label>
            εr
            <input type="number" step="0.01" min="1" max="50"
              value={customSubstrate.er}
              onChange={e => setCustomSubstrate({ ...customSubstrate, er: parseFloat(e.target.value) || 4.4 })}
            />
          </label>
          <label>
            tan δ
            <input type="number" step="0.0001" min="0" max="1"
              value={customSubstrate.tanDelta}
              onChange={e => setCustomSubstrate({ ...customSubstrate, tanDelta: parseFloat(e.target.value) || 0.02 })}
            />
          </label>
          <label>
            h (mm)
            <input type="number" step="0.01" min="0.01" max="10"
              value={customSubstrate.h}
              onChange={e => setCustomSubstrate({ ...customSubstrate, h: parseFloat(e.target.value) || 1.6 })}
            />
          </label>
        </div>
      )}

      <div className="substrate-info">
        {isEcoflex
          ? `Ecoflex (silicone, flexible) · εr = ${ecoflexEr > 0 ? ecoflexEr : '—  ← enter from datasheet'} · tan δ ≈ 0.05 · h = set per design`
          : `εr = ${displaySub.er} · tan δ = ${displaySub.tanDelta} · h = ${displaySub.h} mm`
        }
      </div>
    </div>
  );
}
