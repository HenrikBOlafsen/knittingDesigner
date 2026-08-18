import { PRINT_ORDER, REGION_LABELS, CHARTABLE, LOCKED_DEFAULT, DEFAULT_STITCH } from "../lib/constants";
import { chartRowAt, chartColors } from "../lib/chartUtils";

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

/** A region with only one color in play — nothing to chart, just say which
 * color to use. Covers both single-color charted regions and regions that
 * can't be charted at all (heel, gusset, toe, ...). */
function PlainRows({ totalRows, color }) {
  return (
    <p style={{ fontSize: "9pt", color: "#333", display: "flex", alignItems: "center", gap: 6 }}>
      <span style={{ width: 8, height: 8, background: color, border: "1px solid #999", display: "inline-block", flexShrink: 0 }} />
      Knit {totalRows} {totalRows === 1 ? "row" : "rows"} in this color.
    </p>
  );
}

/** The full colorwork grid for a region charted in more than one color.
 * Every column (row number / checkbox / colors) is forced to the same
 * fixed height so rows stack with no gap between them, and cell size
 * shrinks to fit the page width regardless of stitch count. */
function ChartRows({ chart, totalRows, cols }) {
  const cellMm = Math.max(1, Math.min(6, 165 / cols));
  const checkMm = Math.min(2.3, cellMm);
  const numFontPt = Math.max(5, Math.min(7, cellMm * 3));
  const rows = Array.from({ length: totalRows }, (_, i) => i);
  return (
    <table style={{ borderCollapse: "collapse", borderSpacing: 0 }}>
      <tbody>
        {rows.map((i) => {
          const rowColors = chartRowAt(chart, totalRows, i);
          const tickMark = (i + 1) % 10 === 0;
          return (
            <tr key={i} style={{ breakInside: "avoid" }}>
              <td style={{ padding: 0, verticalAlign: "middle" }}>
                <div style={{ height: `${cellMm}mm`, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "flex-end", fontSize: `${numFontPt}pt`, lineHeight: 1, color: "#333", paddingRight: "1.5mm", fontWeight: tickMark ? 700 : 400 }}>
                  {i + 1}
                </div>
              </td>
              <td style={{ padding: 0, verticalAlign: "middle" }}>
                <div style={{ height: `${cellMm}mm`, overflow: "hidden", display: "flex", alignItems: "center", paddingRight: "1.5mm" }}>
                  <span style={{ width: `${checkMm}mm`, height: `${checkMm}mm`, border: "0.3mm solid #000", display: "inline-block", flexShrink: 0 }} />
                </div>
              </td>
              <td style={{ padding: 0, verticalAlign: "middle" }}>
                <div style={{ display: "flex", height: `${cellMm}mm` }}>
                  {rowColors.map((c, ci) => (
                    <span
                      key={ci}
                      style={{
                        width: `${cellMm}mm`,
                        height: `${cellMm}mm`,
                        background: c || DEFAULT_STITCH,
                        border: "0.15mm solid rgba(0,0,0,0.25)",
                        boxSizing: "border-box",
                      }}
                    />
                  ))}
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/**
 * Print-only knitting sheet (hidden on screen, revealed by @media print in
 * index.css). A chartable region (cuff, leg, foot) only prints as a grid
 * once it uses more than one color — a single-color chart (including one
 * nobody has painted yet, which defaults to all white) just states the
 * color to use, same as a shaping region that can't be charted at all.
 */
export default function PrintablePattern({ spec, charts, lockedColors, regionCols, regionRowsTotal, meta }) {
  const sections = PRINT_ORDER.map((key) => {
    const totalRows = key === "heelTurn" ? spec.heelTurnRows : regionRowsTotal[key];
    const chartable = CHARTABLE.has(key);
    const chart = chartable ? charts[key] : null;
    const colors = chartColors(chart);
    const multiColor = colors.size > 1;
    const color = chartable ? [...colors][0] || DEFAULT_STITCH : lockedColors[key] || LOCKED_DEFAULT;
    return {
      key,
      label: REGION_LABELS[key],
      totalRows,
      cols: regionCols[key],
      color,
      chart: multiColor ? chart : null,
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
        Regions charted in more than one color print as a full grid to follow row by row;
        single-color regions just say which color to use.
      </p>

      {sections.map((s) => (
        <div key={s.key} style={{ marginBottom: "6mm" }}>
          <h2 style={{ fontSize: 13, fontWeight: 700, marginBottom: 3, breakAfter: "avoid" }}>
            {s.label} — {s.totalRows} rows
          </h2>
          {s.instructions && <p style={{ fontSize: 10, color: "#444", marginBottom: 6, maxWidth: 480 }}>{s.instructions}</p>}
          {s.chart ? (
            <ChartRows chart={s.chart} totalRows={s.totalRows} cols={s.cols} />
          ) : (
            <PlainRows totalRows={s.totalRows} color={s.color} />
          )}
        </div>
      ))}
    </div>
  );
}
