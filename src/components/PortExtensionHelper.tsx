/**
 * PortExtensionHelper — shared component for CST waveguide port extension.
 *
 * In CST Studio Suite, a waveguide port placed at the aperture of a Vivaldi
 * (or other slot antenna) must extend sufficiently into free space to capture
 * the full evanescent field.  The extension coefficient k scales a reference
 * length to give the physical extension distance.
 *
 * Typical CST usage: set the waveguide port to extend by k × (reference
 * dimension) outward from the aperture face.  The reference dimension is
 * usually the substrate height h or the slot half-width at the aperture.
 */

import { Tooltip } from './Tooltip';

interface Props {
  k: number;
  ext: number;     // antenna extension beyond taper (mm)
  subw: number;    // substrate width = aperture width (mm)
  h: number;       // substrate thickness (mm)
}

export function PortExtensionHelper({ k, ext, subw, h }: Props) {
  const extByExt  = k * ext;     // k × ext
  const extByH    = k * h;       // k × h (another common reference)
  const extByHalf = k * subw / 2; // k × (subw/2)

  return (
    <div className="port-ext-helper sub-section">
      <h4>
        <Tooltip text="In CST, a waveguide port at the Vivaldi aperture must extend into free space far enough to capture evanescent fields. The extension factor k multiplies a reference dimension to set this distance. Match the CST port definition to whichever formula you use.">
          <span style={{ borderBottom: '1px dotted #64748b', cursor: 'help' }}>
            Port Extension Helper (k = {k})
          </span>
        </Tooltip>
      </h4>

      <table className="dim-table" style={{ marginTop: 6 }}>
        <thead>
          <tr><th>Reference</th><th>Formula</th><th>Result</th><th>Unit</th></tr>
        </thead>
        <tbody>
          <tr>
            <td>k × ext</td>
            <td className="formula-cell">{k.toFixed(2)} × {ext.toFixed(2)}</td>
            <td className="mono">{extByExt.toFixed(3)}</td>
            <td>mm</td>
          </tr>
          <tr>
            <td>k × h</td>
            <td className="formula-cell">{k.toFixed(2)} × {h.toFixed(2)}</td>
            <td className="mono">{extByH.toFixed(3)}</td>
            <td>mm</td>
          </tr>
          <tr>
            <td>k × (subw/2)</td>
            <td className="formula-cell">{k.toFixed(2)} × {(subw/2).toFixed(2)}</td>
            <td className="mono">{extByHalf.toFixed(3)}</td>
            <td>mm</td>
          </tr>
        </tbody>
      </table>

      <div className="notes-box" style={{ marginTop: 8 }}>
        <strong>CST usage:</strong>
        <ul>
          <li>Define a waveguide port at the aperture face (width = subw, height covering the full slot opening).</li>
          <li>Set the port extension distance to one of the values above — k × ext is the design-table convention for this antenna.</li>
          <li>A rule of thumb: extend by at least 3× the largest transverse port dimension; verify fields are negligible at the port boundary in the CST field monitor.</li>
          <li>k = {k} is the extension coefficient exported to the CST parameter list as <code>k</code>.</li>
        </ul>
      </div>
    </div>
  );
}
