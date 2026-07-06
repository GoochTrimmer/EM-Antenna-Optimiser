/**
 * VivaldiAntenna — Microstrip-fed Tapered Slot Antenna
 *
 * Supports two modes:
 *   Standard  : aperture/length sized analytically from frequency (original module)
 *   Flexible  : explicit CST design-parameter table for a flexible/liquid-metal
 *               variant (Ecoflex substrate + Galinstan conductor)
 *
 * Topology (flexible variant):
 *   Feed (MW) → QWM (λg/4 transformer) → QWS (λg/4 stub transition)
 *             → Tapered slot (length sL, rate r, half-gap s) → Aperture + ext
 *
 * CST export uses exact parameter names: e r s h ext MW k sL QWS QWM TL subw
 */

import { useMemo, useState } from 'react';
import { lowerCutoffFreq, vivaldiDimensions, taperProfile } from '../lib/vivaldi';
import { ereff as calcEreff } from '../lib/common';
import { PortExtensionHelper } from './PortExtensionHelper';
import { Tooltip } from './Tooltip';
import type { Substrate } from '../types';

// ─── Conductor definitions ─────────────────────────────────────────────────

type Conductor = 'copper' | 'galinstan';

const CONDUCTORS: { value: Conductor; label: string; sigma: number; note: string }[] = [
  {
    value: 'copper',
    label: 'Copper',
    sigma: 5.8e7,
    note: 'Standard PCB copper foil. Conductor thickness = e (PCB foil).',
  },
  {
    value: 'galinstan',
    label: 'Galinstan (liquid metal)',
    sigma: 3.46e6,
    note: 'Ga–In–Sn liquid-metal alloy, σ ≈ 3.46×10⁶ S/m. Traces are typically '
      + 'encapsulated in PDMS/Ecoflex microchannels — "thickness" e refers to the '
      + 'channel height/width, not a foil thickness.',
  },
];

// ─── Design parameters (flexible variant) ─────────────────────────────────

interface VivParams {
  e: number;     // conductor/channel thickness (mm)
  r: number;     // exponential taper rate (dimensionless)
  s: number;     // half slot gap at throat (mm)
  h: number;     // substrate thickness (mm)
  ext: number;   // extension beyond taper aperture (mm)
  MW: number;    // microstrip feed width (mm)
  k: number;     // port extension coefficient
  sL: number;    // tapered slot length (mm)
  QWS: number;   // quarter-wave stub length (mm)
  QWM: number;   // quarter-wave transformer length (mm)
  TL: number;    // total antenna length (mm)
  subw: number;  // substrate width (mm)
}

const FLEX_DEFAULTS: VivParams = {
  e: 0.035, r: 0.052, s: 0.9, h: 1.0, ext: 1.8,
  MW: 3.2, k: 8.57, sL: 18, QWS: 18, QWM: 22, TL: 70, subw: 75,
};

// ─── Topology SVG ─────────────────────────────────────────────────────────

function VivaldiTopologySVG({ p }: { p: VivParams }) {
  const SVG_W = 520, SVG_H = 230;
  const padX = 20, padYTop = 36, padYBot = 30;
  const drawW = SVG_W - 2 * padX;
  const drawH = SVG_H - padYTop - padYBot;

  const scaleX = drawW / p.TL;                 // px per mm (along length)
  const scaleY = drawH / p.subw;               // px per mm (across width)

  const feedLen = Math.max(p.TL - p.QWM - p.QWS - p.sL - p.ext, 0);

  // Section X boundaries in px (from padX)
  const x0 = padX;
  const x1 = padX + feedLen * scaleX;           // end of feed
  const x2 = x1 + p.QWM * scaleX;              // end of QWM
  const x3 = x2 + p.QWS * scaleX;              // end of QWS
  const x4 = x3 + p.sL * scaleX;               // end of taper
  const x5 = padX + p.TL * scaleX;             // right edge (= x4 + ext*scaleX)

  const cy = padYTop + (p.subw / 2) * scaleY;  // vertical centre

  // Slot half-widths in px (enforce min visual size for legibility)
  const slotHalfPx = Math.max(p.s * scaleY, 3.5);
  const apHalfPx   = (p.subw / 2) * scaleY;
  const mwHalfPx   = (p.MW / 2) * scaleY;

  // Taper arm samples
  const taperPts = useMemo(
    () => taperProfile(p.r, p.sL, 2 * p.s, p.subw, 120),
    [p.r, p.sL, p.s, p.subw]
  );

  // Build the path for the slot opening (the region NOT covered by metal)
  const topArmCmd = taperPts.map((pt, i) => {
    const px = x3 + (pt.x / p.sL) * (x4 - x3);
    const py = cy - pt.y * scaleY;
    return `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
  }).join(' ');

  const botArmRevCmd = [...taperPts].reverse().map(pt => {
    const px = x3 + (pt.x / p.sL) * (x4 - x3);
    const py = cy + pt.y * scaleY;
    return `L ${px.toFixed(1)} ${py.toFixed(1)}`;
  }).join(' ');

  // Full slot hole path (substrate visible through the ground plane)
  const slotPath = [
    `M ${x0} ${(cy - slotHalfPx).toFixed(1)}`,
    `L ${x3} ${(cy - slotHalfPx).toFixed(1)}`,
    topArmCmd.replace(/^M/, 'L'), // continue from x3
    `L ${x5} ${(cy - apHalfPx).toFixed(1)}`,
    `L ${x5} ${(cy + apHalfPx).toFixed(1)}`,
    botArmRevCmd,
    `L ${x3} ${(cy + slotHalfPx).toFixed(1)}`,
    `L ${x0} ${(cy + slotHalfPx).toFixed(1)}`,
    'Z',
  ].join(' ');

  // Taper arm outlines only (for gold border)
  const topTaperPath = taperPts.map((pt, i) => {
    const px = x3 + (pt.x / p.sL) * (x4 - x3);
    const py = cy - pt.y * scaleY;
    return `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
  }).join(' ');

  const botTaperPath = taperPts.map((pt, i) => {
    const px = x3 + (pt.x / p.sL) * (x4 - x3);
    const py = cy + pt.y * scaleY;
    return `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
  }).join(' ');

  // Radial stub circle (schematic indicator in QWS zone) — centred at mid of QWS
  const qwsCx = (x2 + x3) / 2;
  const qwsR  = Math.min((x3 - x2) / 2 - 4, mwHalfPx + 8);

  const sections = [
    { label: `Feed\n${feedLen.toFixed(1)} mm`, x: (x0 + x1) / 2, fill: '#dbeafe' },
    { label: `QWM\n${p.QWM} mm`, x: (x1 + x2) / 2, fill: '#ffedd5' },
    { label: `QWS\n${p.QWS} mm`, x: (x2 + x3) / 2, fill: '#ede9fe' },
    { label: `Taper sL\n${p.sL} mm`, x: (x3 + x4) / 2, fill: '#fef9c3' },
    { label: `ext\n${p.ext} mm`, x: (x4 + x5) / 2, fill: '#dcfce7' },
  ];

  // Zone x-boundaries for colored fills
  const zoneX = [x0, x1, x2, x3, x4, x5];

  return (
    <svg width={SVG_W} height={SVG_H} className="antenna-svg" style={{ width: '100%', maxWidth: SVG_W }}>
      {/* Substrate background */}
      <rect x={x0} y={padYTop} width={x5 - x0} height={p.subw * scaleY}
        fill="#f1f5f9" stroke="#94a3b8" strokeWidth={1.5} />

      {/* Zone fills */}
      {sections.map((sec, i) => (
        <rect key={i}
          x={zoneX[i]} y={padYTop}
          width={zoneX[i + 1] - zoneX[i]} height={p.subw * scaleY}
          fill={sec.fill} fillOpacity={0.55} stroke="none" />
      ))}

      {/* Ground plane metal (gray) clipped to the slot opening via mask) */}
      {/* We paint the slot hole white over the gray ground */}
      <rect x={x0} y={padYTop} width={x5 - x0} height={p.subw * scaleY}
        fill="#b0bec5" fillOpacity={0.45} stroke="none" />
      <path d={slotPath} fill="#f8fafc" stroke="none" />

      {/* Zone boundary dashed lines */}
      {[x1, x2, x3, x4].map((xv, i) => (
        <line key={i} x1={xv} y1={padYTop} x2={xv} y2={padYTop + p.subw * scaleY}
          stroke="#64748b" strokeWidth={1} strokeDasharray="4,3" />
      ))}

      {/* Taper arm curves */}
      <path d={topTaperPath} fill="none" stroke="#b8860b" strokeWidth={2} />
      <path d={botTaperPath} fill="none" stroke="#b8860b" strokeWidth={2} />

      {/* Microstrip feed line (gold) in feed/QWM/QWS zones */}
      <rect x={x0} y={cy - mwHalfPx} width={x3 - x0} height={2 * mwHalfPx}
        fill="#ffd700" stroke="#b8860b" strokeWidth={1} />

      {/* Radial stub indicator in QWS zone */}
      <circle cx={qwsCx} cy={cy} r={qwsR}
        fill="none" stroke="#7c3aed" strokeWidth={1.5} strokeDasharray="5,3" />
      <text x={qwsCx} y={cy + qwsR + 10} textAnchor="middle" fontSize={8} fill="#7c3aed">
        open stub
      </text>

      {/* Section labels at top */}
      {sections.map((sec, i) => {
        const lines = sec.label.split('\n');
        return (
          <g key={i}>
            <text x={sec.x} y={padYTop - 14} textAnchor="middle" fontSize={9} fontWeight="700" fill="#1e293b">
              {lines[0]}
            </text>
            <text x={sec.x} y={padYTop - 4} textAnchor="middle" fontSize={8} fill="#64748b">
              {lines[1]}
            </text>
          </g>
        );
      })}

      {/* Dimension: MW label */}
      <text x={(x0 + x1) / 2} y={cy - mwHalfPx - 3} textAnchor="middle" fontSize={8} fill="#b8860b" fontWeight="600">
        MW={p.MW} mm
      </text>

      {/* Dimension: s (slot half-gap) label */}
      <text x={x3 - 28} y={cy - slotHalfPx - 3} fontSize={8} fill="#1e293b">
        s={p.s} mm
      </text>

      {/* Aperture label */}
      <text x={x5 + 2} y={cy} fontSize={8} fill="#15803d" dominantBaseline="middle">
        subw
      </text>
      <line x1={x5 + 1} y1={padYTop} x2={x5 + 1} y2={padYTop + p.subw * scaleY}
        stroke="#15803d" strokeWidth={1} />

      {/* Total length annotation */}
      <line x1={x0} y1={SVG_H - 12} x2={x5} y2={SVG_H - 12} stroke="#1e293b" strokeWidth={1} />
      <text x={(x0 + x5) / 2} y={SVG_H - 2} textAnchor="middle" fontSize={9} fill="#1e293b">
        TL = {p.TL} mm
      </text>

      {/* Feed arrow */}
      <polygon points={`${x0 - 6},${cy} ${x0},${cy - 5} ${x0},${cy + 5}`} fill="#2563eb" />
      <text x={x0 - 8} y={cy - 8} fontSize={8} fill="#2563eb" textAnchor="end">feed</text>
    </svg>
  );
}

// ─── Main component ────────────────────────────────────────────────────────

interface Props {
  freq: number;
  bandwidth: number;
  substrate: Substrate;
}

type ParamKey = keyof VivParams;

const PARAM_META: { key: ParamKey; label: string; unit: string; desc: string }[] = [
  { key: 'e',    unit: 'mm', label: 'Conductor/channel thickness e', desc: 'PCB foil thickness (copper) or microchannel height/width (Galinstan). Not the substrate dielectric thickness.' },
  { key: 'r',    unit: '',   label: 'Taper rate r', desc: 'Exponential taper rate in y=±(A·e^(r·x)+C). Small r ≈ linear taper; larger r gives faster flare.' },
  { key: 's',    unit: 'mm', label: 'Half slot gap s', desc: 'Half-width of the tapered slot at its narrowest point (throat, at the QWS transition).' },
  { key: 'h',    unit: 'mm', label: 'Substrate thickness h', desc: 'Dielectric layer thickness between the microstrip conductor and the ground plane.' },
  { key: 'ext',  unit: 'mm', label: 'Extension ext', desc: 'Ground/slot extension length beyond the taper aperture — adds a straight radiating edge.' },
  { key: 'MW',   unit: 'mm', label: 'Microstrip width MW', desc: 'Width of the microstrip feed line. Determines its characteristic impedance together with h and εr.' },
  { key: 'k',    unit: '',   label: 'Extension coefficient k', desc: 'CST waveguide port extension factor. Used by the Port Extension Helper to compute physical port extension distances.' },
  { key: 'sL',   unit: 'mm', label: 'Slot length sL', desc: 'Length of the exponentially tapered slot region only (does not include feed/QWM/QWS or ext).' },
  { key: 'QWS',  unit: 'mm', label: 'Quarter-wave stub QWS', desc: 'Length of the λg/4 open stub at the microstrip-to-slotline transition. Provides the 180° phase shift needed for coupling.' },
  { key: 'QWM',  unit: 'mm', label: 'Quarter-wave match QWM', desc: 'Length of the λg/4 microstrip impedance transformer section, upstream of the stub transition.' },
  { key: 'TL',   unit: 'mm', label: 'Total length TL', desc: 'Full substrate length. Should equal feed + QWM + QWS + sL + ext.' },
  { key: 'subw', unit: 'mm', label: 'Substrate width subw', desc: 'Full substrate width perpendicular to propagation. Sets the aperture width and the waveguide port face size.' },
];

export function VivaldiAntenna({ freq, bandwidth, substrate }: Props) {
  const [conductor, setConductor] = useState<Conductor>('copper');
  const [params, setParams] = useState<VivParams>({ ...FLEX_DEFAULTS });

  const erValid = substrate.er > 0;
  const isEcoflex = substrate.name.includes('Ecoflex');

  const conductorInfo = CONDUCTORS.find(c => c.value === conductor)!;

  // Analytical dimensions (gated on valid εr)
  const analytical = useMemo(() => {
    if (!erValid) return null;
    const fLow  = Math.max(lowerCutoffFreq(freq, bandwidth), 0.01);
    const fHigh = freq + bandwidth / 2000;
    return vivaldiDimensions(fLow, fHigh, params.h);
  }, [freq, bandwidth, params.h, substrate.er, erValid]);

  // Guided wavelength for QWM/QWS electrical length check
  const erEff = erValid
    ? calcEreff(substrate.er, params.MW, params.h)
    : null;
  const lambdaG = erEff != null
    ? (3e8 / (freq * 1e9 * Math.sqrt(erEff))) * 1000
    : null;

  const feedLen = Math.max(params.TL - params.QWM - params.QWS - params.sL - params.ext, 0);
  const lengthSum = feedLen + params.QWM + params.QWS + params.sL + params.ext;
  const lengthOk  = Math.abs(lengthSum - params.TL) < 0.1;

  function setParam(key: ParamKey, val: number) {
    setParams(prev => ({ ...prev, [key]: val }));
  }

  function resetDefaults() {
    setParams({ ...FLEX_DEFAULTS });
  }

  // CST export (exact parameter names from the design table)
  const UNITS: Record<ParamKey, string> = {
    e: 'mm', r: '', s: 'mm', h: 'mm', ext: 'mm',
    MW: 'mm', k: '', sL: 'mm', QWS: 'mm', QWM: 'mm', TL: 'mm', subw: 'mm',
  };
  const cstLines = (Object.keys(params) as ParamKey[]).map(key => {
    const val = params[key].toFixed(key === 'r' || key === 'k' ? 6 : 4);
    const unit = UNITS[key];
    return unit ? `${key} = ${val} ' ${unit}` : `${key} = ${val}`;
  });
  const cstText = cstLines.join('\n');
  const copy = () => navigator.clipboard.writeText(cstText);

  return (
    <div className="antenna-panel">
      <div className="panel-header">
        <h2>Vivaldi Tapered Slot Antenna</h2>
        <span className="tag-approx">
          Microstrip-fed · QWM + QWS transition topology · starting point for CST
        </span>
      </div>

      {/* Ecoflex gate warning (duplicate of SharedInputs banner for in-panel visibility) */}
      {isEcoflex && !erValid && (
        <div className="warning-box" style={{ marginBottom: 12 }}>
          ⚠ Ecoflex substrate selected with no εr entered — analytical sections are disabled.
          Enter εr in the substrate bar above to re-enable.
        </div>
      )}

      {/* ── Conductor selector ─────────────────────────────────────────── */}
      <div className="param-group" style={{ marginBottom: 14 }}>
        <label>
          <Tooltip text="Conductor material affects skin depth and surface resistance. Galinstan is a liquid-metal alloy used in stretchable electronics — traces are formed as microchannels in the substrate.">
            <span className="lbl">Conductor material</span>
          </Tooltip>
          <select value={conductor} onChange={e => setConductor(e.target.value as Conductor)}>
            {CONDUCTORS.map(c => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </label>
        <div className="info-box" style={{ flex: 1, margin: 0 }}>
          σ = {conductorInfo.sigma.toExponential(2)} S/m · {conductorInfo.note}
        </div>
      </div>

      <div className="panel-body">
        {/* ── Left column ──────────────────────────────────────────────── */}
        <div className="results-col">

          {/* Design parameters */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <strong style={{ fontSize: '.88rem' }}>Design Parameters</strong>
            <button onClick={resetDefaults} className="copy-btn" style={{ padding: '3px 10px' }}>
              Reset to flexible-variant defaults
            </button>
          </div>

          <table className="dim-table">
            <thead>
              <tr>
                <th>CST Param</th>
                <th>Value</th>
                <th>Unit</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {PARAM_META.map(({ key, label, unit, desc }) => (
                <tr key={key}>
                  <td>
                    <Tooltip text={desc}>
                      <code style={{ borderBottom: '1px dotted #94a3b8', cursor: 'help', fontSize: '.85rem' }}>
                        {key}
                      </code>
                    </Tooltip>
                    <span style={{ fontSize: '.75rem', color: '#64748b', marginLeft: 4 }}>
                      {label.replace(/^[^ ]+ /, '')}
                    </span>
                  </td>
                  <td>
                    <input
                      type="number"
                      step={key === 'r' || key === 'k' ? 0.001 : 0.1}
                      min={0}
                      value={params[key]}
                      onChange={e => setParam(key, parseFloat(e.target.value) || 0)}
                      style={{ width: 90, padding: '3px 6px' }}
                    />
                  </td>
                  <td style={{ color: '#64748b', fontSize: '.8rem' }}>{unit}</td>
                  <td className="formula-cell">{desc}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Length budget check */}
          <div className={lengthOk ? 'info-box' : 'warning-box'} style={{ marginTop: 8 }}>
            {lengthOk ? '✓' : '⚠'} Length budget: feed ({feedLen.toFixed(1)}) + QWM ({params.QWM}) +
            QWS ({params.QWS}) + sL ({params.sL}) + ext ({params.ext}) = {lengthSum.toFixed(1)} mm
            {lengthOk ? ' = TL ✓' : ` ≠ TL (${params.TL}) — adjust params or TL`}
          </div>

          {/* Analytical sizing (gated on εr) */}
          {erValid && analytical && (
            <div className="sub-section">
              <h4>Analytical sizing (from frequency)</h4>
              <table className="dim-table">
                <thead><tr><th>Quantity</th><th>Value</th><th>Unit</th><th>Notes</th></tr></thead>
                <tbody>
                  <tr>
                    <td>Lower cutoff f</td>
                    <td className="mono">{Math.max(lowerCutoffFreq(freq, bandwidth), 0.01).toFixed(3)}</td>
                    <td>GHz</td>
                    <td className="formula-cell">f_centre − BW/2</td>
                  </tr>
                  <tr>
                    <td>Suggested aperture</td>
                    <td className="mono">{analytical.aperture.toFixed(2)}</td>
                    <td>mm</td>
                    <td className="formula-cell">≈ λ_low/2 (current subw = {params.subw} mm)</td>
                  </tr>
                  <tr>
                    <td>Suggested length</td>
                    <td className="mono">{analytical.length.toFixed(2)}</td>
                    <td>mm</td>
                    <td className="formula-cell">≈ λ_low (current TL = {params.TL} mm)</td>
                  </tr>
                  <tr>
                    <td>εreff (line W=MW, h)</td>
                    <td className="mono">{erEff!.toFixed(4)}</td>
                    <td></td>
                    <td className="formula-cell">Microstrip effective εr</td>
                  </tr>
                  <tr>
                    <td>λg (guided, at MW, h)</td>
                    <td className="mono">{lambdaG!.toFixed(2)}</td>
                    <td>mm</td>
                    <td className="formula-cell">λ₀/√εreff</td>
                  </tr>
                  <tr>
                    <td>λg/4 (QWM/QWS target)</td>
                    <td className="mono">{(lambdaG! / 4).toFixed(2)}</td>
                    <td>mm</td>
                    <td className="formula-cell">
                      QWM={params.QWM} mm {Math.abs(params.QWM - lambdaG! / 4) < 2 ? '✓' : '(Δ' + (params.QWM - lambdaG! / 4).toFixed(1) + ')'}
                      , QWS={params.QWS} mm {Math.abs(params.QWS - lambdaG! / 4) < 2 ? '✓' : '(Δ' + (params.QWS - lambdaG! / 4).toFixed(1) + ')'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {/* Port extension helper */}
          <PortExtensionHelper
            k={params.k}
            ext={params.ext}
            subw={params.subw}
            h={params.h}
          />

          {/* Notes */}
          <div className="notes-box">
            <strong>Assumptions &amp; next steps in CST:</strong>
            <ul>
              <li>QWM and QWS are both λg/4 at the design frequency — check against the λg/4 target in the analytical section above.</li>
              <li>The microstrip-to-slotline transition uses a λg/4 open stub (QWS) to provide a virtual short circuit at the slot; this is the critical coupling element — tune in CST first.</li>
              <li>
                {conductor === 'galinstan'
                  ? 'Galinstan traces: model as solid conductor in CST with σ = 3.46×10⁶ S/m; set "e" as channel height. Encapsulation (PDMS/Ecoflex walls) increases effective dielectric loading.'
                  : 'Copper traces: use σ = 5.8×10⁷ S/m in CST material settings; "e" is the foil thickness.'
                }
              </li>
              {isEcoflex && (
                <li>⚠ Ecoflex εr is frequency-dependent and stretch-dependent — remeasure after mechanical deformation if stretchability is a design requirement.</li>
              )}
              <li>Taper rate r = {params.r} is very gentle (nearly linear taper). Increase r to sharpen the flare; preview the curve in the taper SVG panel above.</li>
              <li>CST: simulate S₁₁, gain pattern, and E-field at transition to verify coupling. Target S₁₁ &lt; −10 dB across the band.</li>
            </ul>
          </div>
        </div>

        {/* ── Right column: SVG ─────────────────────────────────────── */}
        <div className="sketch-col">
          <VivaldiTopologySVG p={params} />
          <p className="sketch-caption">
            Top-view schematic · Feed → QWM (λg/4 transformer) → QWS (stub transition) →
            Tapered slot (sL, rate r) → ext
          </p>

          {/* Taper profile chart */}
          <div style={{ width: '100%', marginTop: 12 }}>
            <strong style={{ fontSize: '.8rem', display: 'block', marginBottom: 4 }}>
              Taper profile: y = C₁·e^(r·x/sL)+C₂ · r = {params.r}
            </strong>
            <TaperProfileMini r={params.r} sL={params.sL} s={params.s} subw={params.subw} />
          </div>
        </div>
      </div>

      {/* CST export */}
      <div className="export-block">
        <div className="export-header">
          <span>CST Parameter List — Vivaldi (exact parameter names)</span>
          <button onClick={copy} className="copy-btn">Copy to clipboard</button>
        </div>
        <pre className="cst-output">{cstText}</pre>
      </div>
    </div>
  );
}

// ─── Taper profile mini-chart (SVG) ───────────────────────────────────────

function TaperProfileMini({
  r, sL, s, subw,
}: { r: number; sL: number; s: number; subw: number }) {
  const W = 300, H = 120;
  const padX = 30, padY = 10;
  const drawW = W - 2 * padX, drawH = H - 2 * padY;

  const pts = taperProfile(r, sL, 2 * s, subw, 80);
  const maxY = subw / 2;

  const toSvg = (pt: { x: number; y: number }) => ({
    sx: padX + (pt.x / sL) * drawW,
    sy: padY + drawH - (pt.y / maxY) * drawH,
  });

  const path = pts.map((pt, i) => {
    const { sx, sy } = toSvg(pt);
    return `${i === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
  }).join(' ');

  return (
    <svg width={W} height={H} className="antenna-svg">
      {/* Axes */}
      <line x1={padX} y1={padY} x2={padX} y2={padY + drawH} stroke="#94a3b8" strokeWidth={1} />
      <line x1={padX} y1={padY + drawH} x2={padX + drawW} y2={padY + drawH} stroke="#94a3b8" strokeWidth={1} />

      {/* Taper curve */}
      <path d={path} fill="none" stroke="#b8860b" strokeWidth={2} />

      {/* Labels */}
      <text x={padX - 2} y={padY + drawH} textAnchor="end" fontSize={8} fill="#64748b">
        {s.toFixed(2)}
      </text>
      <text x={padX - 2} y={padY + 6} textAnchor="end" fontSize={8} fill="#64748b">
        {maxY.toFixed(1)}
      </text>
      <text x={padX} y={padY + drawH + 12} fontSize={8} fill="#64748b">0</text>
      <text x={padX + drawW} y={padY + drawH + 12} textAnchor="end" fontSize={8} fill="#64748b">
        {sL} mm
      </text>

      {/* Axis labels */}
      <text x={padX + drawW / 2} y={H - 1} textAnchor="middle" fontSize={8} fill="#64748b">
        x (along slot)
      </text>
      <text x={4} y={padY + drawH / 2} fontSize={8} fill="#64748b"
        transform={`rotate(-90,4,${padY + drawH / 2})`} textAnchor="middle">
        y (half-width)
      </text>

      {/* dashed reference lines */}
      <line x1={padX} y1={padY + drawH} x2={padX + drawW} y2={padY + drawH}
        stroke="#e2e8f0" strokeWidth={0.5} />
      <line x1={padX} y1={padY} x2={padX + drawW} y2={padY}
        stroke="#e2e8f0" strokeWidth={0.5} strokeDasharray="4,3" />
    </svg>
  );
}
