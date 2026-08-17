import { clamp } from "./math";

/**
 * EU shoe size -> approximate foot length in cm (rough linear fit to common
 * size charts). Circumference is then estimated as a fraction of length for
 * an average-width foot. Both are approximations — see the "Enter my own
 * measurements" override in the UI for anyone who wants precision.
 */
export function euSizeToFootLengthCm(eu) {
  return clamp(eu * 0.7 - 2.7, 15, 34);
}

export function estimateFootCircCm(footLengthCm) {
  return footLengthCm * 0.85;
}

/**
 * Computes every number needed to both draw the 3D sock and knit it:
 * stitch/row counts for each region, based on gauge, measurements, and ease.
 *
 * This is intentionally rule-of-thumb sock math (vanilla cuff-down,
 * heel-flap-and-gusset construction), not a rigorously verified pattern
 * generator. Good for exploring a design; swatch and check fit before
 * knitting a whole sock from these numbers.
 */
export function computeSpec(p) {
  // p: footCircCm, footLengthCm, legLengthCm, cuffLengthCm, stsPer10, rowsPer10, easePct
  const gaugeStsPerCm = p.stsPer10 / 10;
  const gaugeRowsPerCm = p.rowsPer10 / 10;
  const effCirc = p.footCircCm * (1 - p.easePct / 100);
  let castOn = Math.round((effCirc * gaugeStsPerCm) / 4) * 4;
  castOn = clamp(castOn, 24, 120);
  const legRows = Math.max(4, Math.round(p.legLengthCm * gaugeRowsPerCm));
  const cuffRows = Math.max(2, Math.round(p.cuffLengthCm * gaugeRowsPerCm));
  const heelSts = castOn / 2;
  const heelFlapRows = heelSts; // rule of thumb: roughly square flap
  const gussetPickupPerSide = heelFlapRows; // ~1 st per slipped edge row
  const heelDepthCm = heelSts / 2 / gaugeStsPerCm;
  const toeLengthCm = Math.max(3, effCirc / 4);
  const toeRows = Math.max(6, Math.round(toeLengthCm * gaugeRowsPerCm));
  const straightFootCm = Math.max(1.5, p.footLengthCm - toeLengthCm - heelDepthCm);
  const footStraightRows = Math.max(4, Math.round(straightFootCm * gaugeRowsPerCm));
  const gussetRows = gussetPickupPerSide * 2; // decrease every other round back to castOn
  const heelTurnRows = Math.max(4, Math.round(heelSts / 2));

  return {
    effCirc,
    castOn,
    legRows,
    cuffRows,
    heelSts,
    heelFlapRows,
    gussetPickupPerSide,
    gussetRows,
    heelTurnRows,
    heelDepthCm,
    toeLengthCm,
    toeRows,
    straightFootCm,
    footStraightRows,
  };
}
