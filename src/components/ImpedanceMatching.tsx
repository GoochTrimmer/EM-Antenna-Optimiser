import { useMemo, useState } from 'react';
import { quarterWaveTransformer, reflectionCoeff, stubMatching } from '../lib/matching';
import { ereff as calcEreff } from '../lib/common';
import { SmithChart } from './SmithChart';
import { Tooltip } from './Tooltip';
import type { Substrate } from '../types';

interface Props {
  freq: number;
  substrate: Substrate;
}

export function ImpedanceMatching({ freq, substrate }: Props) {
  const [ZrLoad, setZrLoad] = useState(75);
  const [ZiLoad, setZiLoad] = useState(20);
  const [Zsource, setZsource] = useState(50);
  // Estimate a 50-Ω microstrip width (rough) for ereff — user can override
  const [lineW, setLineW] = useState(2.0); // mm

  const { er, h, tanDelta } = substrate;

  const erEff = useMemo(() => calcEreff(er, lineW, h), [er, lineW, h]);

  const gamma = useMemo(
    () => reflectionCoeff(ZrLoad, ZiLoad, Zsource),
    [ZrLoad, ZiLoad, Zsource]
  );

  const qw = useMemo(
    () => quarterWaveTransformer(ZrLoad, Zsource, freq, er, lineW, h),
    [ZrLoad, Zsource, freq, er, lineW, h]
  );

  const stubs = useMemo(
    () => stubMatching(ZrLoad, ZiLoad, Zsource, freq, er, lineW, h),
    [ZrLoad, ZiLoad, Zsource, freq, er, lineW, h]
  );

  // Smith chart solution points: for each stub solution, the admittance point
  // at distance d is on the SWR circle where g=1
  const solPoints = stubs.map((s, i) => {
    // The matching point is where g=1 on the SWR circle.
    // Approximate: the admittance at distance d, normalised, has g=1.
    // In Γ-plane: the g=1 circle intersects the SWR circle.
    // We compute Γ at distance d from the load (rotating CW by 2βd).
    const betaD = 2 * Math.PI * s.dLambda;
    const Gamma0Re = gamma.re, Gamma0Im = gamma.im;
    const Gr = Gamma0Re * Math.cos(2 * betaD) + Gamma0Im * Math.sin(2 * betaD);
    const Gi = -Gamma0Re * Math.sin(2 * betaD) + Gamma0Im * Math.cos(2 * betaD);
    return { gammaRe: Gr, gammaIm: Gi, label: `Sol ${i + 1}` };
  });

  return (
    <div className="matching-panel card">
      <h2 className="section-title">Impedance Matching Helper</h2>

      <div className="matching-body">
        {/* ---- Inputs ---- */}
        <div className="matching-inputs">
          <h3>Load &amp; Line</h3>
          <div className="param-group">
            <label>
              <Tooltip text="Real part of the load impedance in ohms. For a patch antenna this is the edge Rin (or the designed feed-point impedance from CST).">
                <span className="lbl">Z_load real (Ω)</span>
              </Tooltip>
              <input type="number" step="1" value={ZrLoad}
                onChange={e => setZrLoad(parseFloat(e.target.value) || 50)} />
            </label>
            <label>
              <Tooltip text="Imaginary part of load impedance. Zero for a purely resistive load. Use a negative value for capacitive loads.">
                <span className="lbl">Z_load imag (Ω)</span>
              </Tooltip>
              <input type="number" step="1" value={ZiLoad}
                onChange={e => setZiLoad(parseFloat(e.target.value) || 0)} />
            </label>
            <label>
              <Tooltip text="Source impedance — typically 50 Ω for RF systems (coax/SMA). The quarter-wave transformer and stub designs target this value.">
                <span className="lbl">Z_source (Ω)</span>
              </Tooltip>
              <input type="number" step="1" min={1} value={Zsource}
                onChange={e => setZsource(parseFloat(e.target.value) || 50)} />
            </label>
            <label>
              <Tooltip text="Microstrip line width (mm). Used to compute effective dielectric constant εreff, which determines the guided wavelength and physical lengths.">
                <span className="lbl">Line width W (mm)</span>
              </Tooltip>
              <input type="number" step="0.1" min={0.1} value={lineW}
                onChange={e => setLineW(parseFloat(e.target.value) || 2)} />
            </label>
          </div>

          <div className="result-chip">
            εreff = {erEff.toFixed(3)} · tan δ = {tanDelta}
          </div>
          <div className="result-chip">
            |Γ| = {gamma.mag.toFixed(4)} · ∠Γ = {(Math.atan2(gamma.im, gamma.re) * 180 / Math.PI).toFixed(1)}°
          </div>
          <div className="result-chip">
            SWR = {gamma.swr > 100 ? '∞ (open/short)' : gamma.swr.toFixed(3)}
          </div>
          <div className="result-chip">
            Return loss = {gamma.mag > 0 ? (-20 * Math.log10(gamma.mag)).toFixed(2) : '∞'} dB
          </div>

          {/* Quarter-wave transformer */}
          <div className="sub-section">
            <h4>Quarter-Wave Transformer</h4>
            {ZiLoad !== 0 && (
              <div className="warning-box" style={{ margin: '6px 0' }}>
                ⚠ Q-wave transformer assumes a <em>real</em> load. Imaginary part Z_i = {ZiLoad} Ω is ignored.
                Add a reactive compensation element in series first.
              </div>
            )}
            <table className="dim-table">
              <tbody>
                <tr>
                  <td>Transformer Z_t</td>
                  <td className="mono">{qw.Zt.toFixed(2)}</td>
                  <td>Ω</td>
                  <td className="formula-cell">Zt = √(Z_src × Z_load)</td>
                </tr>
                <tr>
                  <td>Physical length</td>
                  <td className="mono">{qw.lengthMM.toFixed(3)}</td>
                  <td>mm</td>
                  <td className="formula-cell">λg/4 at f, εreff</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Stub matching */}
          <div className="sub-section">
            <h4>Single Shunt Stub Matching</h4>
            {stubs.length === 0 ? (
              <div className="warning-box">No real stub solution (pure reactive load or g_L ≤ 0).</div>
            ) : (
              stubs.map((s, i) => (
                <div key={i} className="stub-sol">
                  <strong>Solution {i + 1}</strong>
                  <table className="dim-table">
                    <tbody>
                      <tr>
                        <td>Distance d from load</td>
                        <td className="mono">{s.dMM.toFixed(3)}</td>
                        <td>mm</td>
                        <td className="formula-cell">{(s.dLambda).toFixed(4)} λg</td>
                      </tr>
                      <tr>
                        <td>SC stub length</td>
                        <td className="mono">{s.lscMM.toFixed(3)}</td>
                        <td>mm</td>
                        <td className="formula-cell">{s.lscLambda.toFixed(4)} λg · shorted end</td>
                      </tr>
                      <tr>
                        <td>OC stub length</td>
                        <td className="mono">{s.locMM.toFixed(3)}</td>
                        <td>mm</td>
                        <td className="formula-cell">{s.locLambda.toFixed(4)} λg · open end</td>
                      </tr>
                      <tr>
                        <td>Required stub suscept. B̄</td>
                        <td className="mono">{s.bStub.toFixed(4)}</td>
                        <td>norm.</td>
                        <td className="formula-cell">b_stub = −Im[y(d)]</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              ))
            )}
          </div>

          <div className="notes-box">
            <strong>Matching notes:</strong>
            <ul>
              <li>All lengths use guided wavelength λg = λ₀/√εreff with the line width and substrate you entered.</li>
              <li>Stub solutions assume a lossless transmission line — loss in the stub slightly shifts the match frequency.</li>
              <li>Verify S₁₁ &lt; −10 dB in CST with the actual feed-point impedance from simulation.</li>
            </ul>
          </div>
        </div>

        {/* ---- Smith Chart ---- */}
        <div className="smith-col">
          <h3>Smith Chart (Z₀ = {Zsource} Ω)</h3>
          <SmithChart
            ZrOhm={ZrLoad}
            ZiOhm={ZiLoad}
            Z0={Zsource}
            gammaRe={gamma.re}
            gammaIm={gamma.im}
            gammaMag={gamma.mag}
            swr={gamma.swr}
            solPoints={solPoints}
          />
          <p className="sketch-caption">
            ● Blue = load point · — Green = SWR circle · ● Red = stub match points
          </p>
        </div>
      </div>
    </div>
  );
}
