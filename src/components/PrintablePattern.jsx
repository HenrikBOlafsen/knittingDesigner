import { PRINT_ORDER, REGION_LABELS, CHARTABLE, STITCH_BG } from "../lib/constants";
import { chartRowAt } from "../lib/chartUtils";

function regionInstructions(key, spec) {
  switch (key) {
    case "heelFlap":
      return `Work back and forth over ${spec.heelSts} sts, slipping the first stitch of every row, for ${spec.heelFlapRows} rows.`;
    case "heelTurn":
      return `Turn the heel with short rows over the center portion of the ${spec.heelSts} heel sts, using your preferred short-row method. Roughly ${spec.heelTurnRows} rows — exact count depends on the method.`;
    case "gusset":
      return `Pick up about ${spec.gussetPickupPerSide} sts along each side of the heel flap, then decrease 1 st every other round on each side until back to ${spec.castOn} sts total. About ${spec.gussetRows} rounds.`;
    case "toe":
      return `Decrease evenly (e.g. 4 sts per round) every other round until about ${Math.max(8, Math.round(spec.castOn / 4))} sts remain, then graft or close. About ${spec.toeRows} rounds.`;
    default:
      return null;
  }
}

/**
 * Renders a print-only sheet (hidden on screen via CSS in index.css,
 * revealed by @media print). One checkbox per row/round, with a strip of
 * colored cells alongside charted rows so you're following the actual
 * pattern as you tick rows off, not just counting blindly.
 */
export default function PrintablePattern({ spec, charts, lockedColors, regionCols, regionRowsTotal, meta }) {
  const sections = PRINT_ORDER.map((key) => {
    const totalRows = key === "heelTurn" ? spec.heelTurnRows : regionRowsTotal[key];
    const chart = CHARTABLE.has(key) ? charts[key] : null;
    const hasChart = chart && chart.cells.some((row) => row.some((c) => c));
    return {
      key,
      label: REGION_LABELS[key],
      totalRows,
      swatch: hasChart ? null : lockedColors[key] || STITCH_BG,
      cols: regionCols[key],
      chart: hasChart ? chart : null,
      instructions: regionInstructions(key, spec),
    };
  });

  return (
    <div id="print-root">
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 2 }}>Sock Draft — knitting sheet</h1>
      <p style={{ fontSize: 11, color: "#555", marginBottom: 12 }}>{meta.dateStr}</p>

      <table style={{ fontSize: 11, borderCollapse: "collapse", marginBottom: 12 }}>
        <tbody>
          <tr><td style={{ paddingRight: 16, color: "#555" }}>Size</td><td>{meta.sizeStr}</td></tr>
          <tr><td style={{ paddingRight: 16, color: "#555" }}>Gauge</td><td>{meta.stsPer10} sts / {meta.rowsPer10} rows per 10cm</td></tr>
          <tr><td style={{ paddingRight: 16, color: "#555" }}>Fit</td><td>{meta.fitStr}</td></tr>
          <tr><td style={{ paddingRight: 16, color: "#555" }}>Cast on</td><td>{spec.castOn} sts</td></tr>
        </tbody>
      </table>

      <p style={{ fontSize: 10, color: "#777", marginBottom: 18, maxWidth: 480 }}>
        Shaping math is rule-of-thumb — check gauge and fit before committing to a full sock.
        Tick a box for each row or round as you complete it.
      </p>

      {sections.map((s) => (
        <div key={s.key} style={{ breakInside: "avoid", pageBreakInside: "avoid", marginBottom: 20 }}>
          <h2 style={{ fontSize: 13, fontWeight: 700, marginBottom: 3, display: "flex", alignItems: "center", gap: 6 }}>
            {s.swatch && <span style={{ width: 10, height: 10, background: s.swatch, border: "1px solid #999", display: "inline-block" }} />}
            {s.label} — {s.totalRows} rows
          </h2>
          {s.instructions && <p style={{ fontSize: 10, color: "#444", marginBottom: 6, maxWidth: 480 }}>{s.instructions}</p>}
          <div>
            {Array.from({ length: s.totalRows }).map((_, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 1 }}>
                <span style={{ width: 8, height: 8, border: "1px solid #000", display: "inline-block", flexShrink: 0 }} />
                <span style={{ fontSize: 8, width: 20, color: "#333", flexShrink: 0 }}>{i + 1}</span>
                {s.chart && (
                  <div style={{ display: "flex" }}>
                    {chartRowAt(s.chart, s.totalRows, i).map((c, ci) => (
                      <span key={ci} style={{ width: 3.5, height: 8, background: c || "#fff", border: "0.5px solid #ddd" }} />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
