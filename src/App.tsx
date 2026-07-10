import { useState } from 'react';
import { SharedInputs, SUBSTRATES, ECOFLEX_IDX, CUSTOM_IDX } from './components/SharedInputs';
import { PatchAntenna } from './components/PatchAntenna';
import { VivaldiAntenna } from './components/VivaldiAntenna';
import { FractalAntenna } from './components/FractalAntenna';
import { SpiralAntenna } from './components/SpiralAntenna';
import { QRCodeAntenna } from './components/QRCodeAntenna';
import { ImpedanceMatching } from './components/ImpedanceMatching';
import type { AntennaShape, Substrate } from './types';
import './App.css';

export default function App() {
  const [freq, setFreq] = useState(2.45);
  const [bandwidth, setBandwidth] = useState(100);
  const [substrateIdx, setSubstrateIdx] = useState(0);
  const [customSubstrate, setCustomSubstrate] = useState<Substrate>({
    name: 'Custom', er: 4.4, tanDelta: 0.02, h: 1.6,
  });
  // Ecoflex εr is separately tracked (0 = not yet supplied by user)
  const [ecoflexEr, setEcoflexEr] = useState(0);
  const [shape, setShape] = useState<AntennaShape>('patch');

  const substrate: Substrate =
    substrateIdx === CUSTOM_IDX
      ? customSubstrate
      : substrateIdx === ECOFLEX_IDX
        ? { ...SUBSTRATES[ECOFLEX_IDX], er: ecoflexEr }
        : SUBSTRATES[substrateIdx];

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-inner">
          <h1>2.45 GHz Antenna Designer</h1>
          <span className="header-sub">
            Analytical starting-point tool for CST Studio Suite · all values are initial estimates
          </span>
        </div>
      </header>

      <div className="app-body">
        <SharedInputs
          freq={freq} setFreq={setFreq}
          bandwidth={bandwidth} setBandwidth={setBandwidth}
          substrateIdx={substrateIdx} setSubstrateIdx={setSubstrateIdx}
          customSubstrate={customSubstrate} setCustomSubstrate={setCustomSubstrate}
          ecoflexEr={ecoflexEr} setEcoflexEr={setEcoflexEr}
          shape={shape} setShape={setShape}
        />

        <main className="main-content">
          {shape === 'patch' && (
            <PatchAntenna freq={freq} substrate={substrate} />
          )}
          {shape === 'vivaldi' && (
            <VivaldiAntenna freq={freq} bandwidth={bandwidth} substrate={substrate} />
          )}
          {shape === 'fractal' && (
            <FractalAntenna freq={freq} bandwidth={bandwidth} />
          )}
          {shape === 'spiral' && (
            <SpiralAntenna freq={freq} bandwidth={bandwidth} />
          )}
          {shape === 'qrcode' && (
            <QRCodeAntenna freq={freq} />
          )}
        </main>

        <ImpedanceMatching freq={freq} substrate={substrate} />
      </div>

      <footer className="app-footer">
        All formulas are analytical approximations for CST starting-point geometry.
        They are not a substitute for full-wave EM simulation. · lib/ folder contains
        one commented file per antenna type for formula auditing.
      </footer>
    </div>
  );
}
