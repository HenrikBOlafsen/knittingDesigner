export default function StickerThumb({ sticker, box = 48 }) {
  const { cols, rows } = sticker;
  const w = cols >= rows ? box : Math.round((box * cols) / rows);
  const h = rows >= cols ? box : Math.round((box * rows) / cols);
  return (
    <div
      style={{
        width: w,
        height: h,
        display: "grid",
        gridTemplateColumns: `repeat(${cols}, 1fr)`,
        gridTemplateRows: `repeat(${rows}, 1fr)`,
        backgroundColor: "#3f3f46",
      }}
    >
      {sticker.cells.flatMap((row, r) =>
        row.map((cell, c) => <div key={`${r}-${c}`} style={{ backgroundColor: cell || "transparent" }} />)
      )}
    </div>
  );
}
