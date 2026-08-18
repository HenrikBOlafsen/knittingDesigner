import { useEffect, useRef, useState } from "react";
import { X, Plus, Pencil, Trash2, Eraser, Paintbrush, PaintBucket, Undo2, Redo2, RotateCcw, Minus } from "lucide-react";
import { STITCH_BG } from "../lib/constants";
import { clamp } from "../lib/math";
import { makeGrid, resizeRows, cloneCells, floodFill } from "../lib/chartUtils";
import StickerThumb from "./ui/StickerThumb";
import PaletteBar from "./ui/PaletteBar";

function newStickerId() {
  return "sticker_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export default function StickerLibrary({ open, onClose, stickers, setStickers, palette, onChangePalette, recentColors, selectedColor, onSelectColor }) {
  const [editingStickerId, setEditingStickerId] = useState(null);
  const editingSticker = stickers.find((s) => s.id === editingStickerId) || null;

  function createSticker() {
    const id = newStickerId();
    const cols = 8, rows = 8;
    setStickers((prev) => [...prev, { id, name: `Sticker ${prev.length + 1}`, cols, rows, cells: makeGrid(rows, cols) }]);
    setEditingStickerId(id);
  }
  function deleteSticker(id) {
    setStickers((prev) => prev.filter((s) => s.id !== id));
    if (editingStickerId === id) setEditingStickerId(null);
  }
  function renameSticker(id, name) {
    setStickers((prev) => prev.map((s) => (s.id === id ? { ...s, name } : s)));
  }
  function updateStickerCells(id, patch) {
    setStickers((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  function handleClose() {
    setEditingStickerId(null);
    onClose();
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6" onClick={handleClose}>
      <div
        className="bg-zinc-900 border border-zinc-700 rounded-xl w-full flex flex-col overflow-hidden"
        style={{ maxWidth: editingStickerId ? "36rem" : "42rem", maxHeight: "85vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        {!editingStickerId ? (
          <StickerListView
            stickers={stickers}
            onClose={handleClose}
            onCreate={createSticker}
            onEdit={setEditingStickerId}
            onDelete={deleteSticker}
            onRename={renameSticker}
          />
        ) : editingSticker ? (
          <StickerDrawView
            key={editingSticker.id}
            sticker={editingSticker}
            palette={palette}
            onChangePalette={onChangePalette}
            recentColors={recentColors}
            selectedColor={selectedColor}
            onSelectColor={onSelectColor}
            onChangeCells={(patch) => updateStickerCells(editingSticker.id, patch)}
            onDone={() => setEditingStickerId(null)}
          />
        ) : null}
      </div>
    </div>
  );
}

function StickerListView({ stickers, onClose, onCreate, onEdit, onDelete, onRename }) {
  return (
    <>
      <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
        <h2 className="font-serif text-lg text-amber-50">Stickers</h2>
        <button onClick={onClose} className="text-zinc-500 hover:text-zinc-200">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="p-5 overflow-auto">
        <p className="text-zinc-500 mb-4" style={{ fontSize: "11px" }}>
          Draw a small reusable motif once, then stamp it onto the cuff, leg, or foot as many times as you like.
        </p>
        <button onClick={onCreate} className="flex items-center gap-1.5 text-xs text-zinc-950 bg-amber-600 hover:bg-amber-500 rounded-md px-3 py-2 mb-5">
          <Plus className="w-3.5 h-3.5" /> New sticker
        </button>
        {stickers.length === 0 ? (
          <p className="text-zinc-600" style={{ fontSize: "11px" }}>No stickers yet.</p>
        ) : (
          <div className="grid grid-cols-3 gap-4">
            {stickers.map((s) => (
              <div key={s.id} className="border border-zinc-800 rounded-lg p-3 flex flex-col items-center gap-2">
                <div className="w-12 h-12 flex items-center justify-center">
                  <StickerThumb sticker={s} box={48} />
                </div>
                <input
                  value={s.name}
                  onChange={(e) => onRename(s.id, e.target.value)}
                  className="w-full bg-transparent text-center text-xs text-zinc-300 border-b border-transparent hover:border-zinc-700 focus:border-amber-500 focus:outline-none"
                />
                <div className="flex gap-1.5">
                  <button onClick={() => onEdit(s.id)} className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => onDelete(s.id)} className="p-1.5 rounded bg-zinc-800 hover:bg-rose-900 text-zinc-300 hover:text-rose-300">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

/**
 * The sticker's own small paint canvas. Structurally a near-duplicate of
 * ChartEditorModal's canvas logic, simplified (no seam/mode/stamp — just
 * brush, bucket, undo/redo, zoom, and resize). Unpainted cells render as a
 * checkerboard to make clear they're *transparent* (skipped when stamped),
 * not "background-colored".
 */
function StickerDrawView({ sticker, palette, onChangePalette, recentColors, selectedColor, onSelectColor, onChangeCells, onDone }) {
  const [tool, setTool] = useState("brush");
  const [cellPx, setCellPx] = useState(28);

  const canvasRef = useRef(null);
  const editCellsRef = useRef(sticker.cells.map((r) => r.slice()));
  const isPaintingRef = useRef(false);
  const historyRef = useRef({ past: [], future: [] });
  const pendingSnapshotRef = useRef(null);

  function pushHistory(snapshot) {
    historyRef.current.past.push(snapshot);
    if (historyRef.current.past.length > 50) historyRef.current.past.shift();
    historyRef.current.future = [];
  }
  function commit(patch = {}) {
    onChangeCells({ ...patch, cells: editCellsRef.current });
  }
  function undo() {
    const h = historyRef.current;
    if (h.past.length === 0) return;
    h.future.push(cloneCells(editCellsRef.current));
    editCellsRef.current = h.past.pop();
    draw();
    commit();
  }
  function redo() {
    const h = historyRef.current;
    if (h.future.length === 0) return;
    h.past.push(cloneCells(editCellsRef.current));
    editCellsRef.current = h.future.pop();
    draw();
    commit();
  }
  function clear() {
    pushHistory(cloneCells(editCellsRef.current));
    editCellsRef.current = makeGrid(sticker.rows, sticker.cols);
    draw();
    commit();
  }
  function resizeCols(newCols) {
    newCols = clamp(newCols, 1, 40);
    const cells = editCellsRef.current.map((row) => {
      const r = row.slice(0, newCols);
      while (r.length < newCols) r.push(null);
      return r;
    });
    editCellsRef.current = cells;
    commit({ cols: newCols });
  }
  function resizeRowsCount(newRows) {
    newRows = clamp(newRows, 1, 40);
    const cells = resizeRows(editCellsRef.current, newRows, sticker.cols);
    editCellsRef.current = cells;
    commit({ rows: newRows });
  }

  function zoomIn() { setCellPx((v) => clamp(v + 4, 4, 48)); }
  function zoomOut() { setCellPx((v) => clamp(v - 4, 4, 48)); }
  function zoomFit() { setCellPx(clamp(Math.floor(320 / sticker.cols), 10, 36)); }

  function draw() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { cols, rows } = sticker;
    canvas.width = cols * cellPx;
    canvas.height = rows * cellPx;
    const ctx = canvas.getContext("2d");
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const val = editCellsRef.current[r]?.[c];
        ctx.fillStyle = val || ((r + c) % 2 === 0 ? "#3f3f46" : "#27272a");
        ctx.fillRect(c * cellPx, r * cellPx, cellPx, cellPx);
      }
    }
    ctx.strokeStyle = "rgba(255,255,255,0.15)";
    ctx.lineWidth = 1;
    for (let c = 0; c <= cols; c++) {
      ctx.beginPath(); ctx.moveTo(c * cellPx, 0); ctx.lineTo(c * cellPx, rows * cellPx); ctx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath(); ctx.moveTo(0, r * cellPx); ctx.lineTo(cols * cellPx, r * cellPx); ctx.stroke();
    }
  }

  function cellAt(clientX, clientY) {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const c = Math.floor(((clientX - rect.left) / rect.width) * canvas.width / cellPx);
    const r = Math.floor(((clientY - rect.top) / rect.height) * canvas.height / cellPx);
    return { r, c };
  }
  function paintAt(clientX, clientY) {
    const { r, c } = cellAt(clientX, clientY);
    if (r < 0 || c < 0 || r >= sticker.rows || c >= sticker.cols) return;
    const color = selectedColor === "ERASE" ? null : selectedColor;
    if (editCellsRef.current[r][c] === color) return;
    editCellsRef.current[r][c] = color;
    draw();
  }
  function bucketAt(clientX, clientY) {
    const { r, c } = cellAt(clientX, clientY);
    if (r < 0 || c < 0 || r >= sticker.rows || c >= sticker.cols) return;
    const fillColor = selectedColor === "ERASE" ? null : selectedColor;
    const changed = floodFill(editCellsRef.current, r, c, sticker.rows, sticker.cols, fillColor);
    if (changed) draw();
  }

  useEffect(() => {
    setCellPx(clamp(Math.floor(320 / sticker.cols), 10, 36));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sticker.id]);

  useEffect(() => {
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sticker.cols, sticker.rows, cellPx]);

  useEffect(() => {
    function onKeyDown(e) {
      if ((e.key === "z" || e.key === "Z") && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function up() {
      if (isPaintingRef.current) {
        if (pendingSnapshotRef.current) {
          pushHistory(pendingSnapshotRef.current);
          pendingSnapshotRef.current = null;
        }
        commit();
      }
      isPaintingRef.current = false;
    }
    window.addEventListener("mouseup", up);
    return () => window.removeEventListener("mouseup", up);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
        <h2 className="font-serif text-lg text-amber-50">{sticker.name}</h2>
        <button onClick={onDone} className="text-zinc-500 hover:text-zinc-200">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex items-center gap-2 px-5 py-3 border-b border-zinc-800 flex-wrap">
        <PaletteBar
          palette={palette}
          onChangePalette={onChangePalette}
          selectedColor={selectedColor}
          onSelectColor={onSelectColor}
          recentColors={recentColors}
        />
        <button
          onClick={() => onSelectColor("ERASE")}
          className="w-6 h-6 rounded-full border border-zinc-600 flex items-center justify-center"
          style={{ backgroundColor: STITCH_BG, boxShadow: selectedColor === "ERASE" ? "0 0 0 2px #18181b, 0 0 0 4px #a1a1aa" : "none" }}
          title="Eraser — makes a cell transparent, not background-colored"
        >
          <Eraser className="w-3 h-3 text-zinc-700" />
        </button>

        <div className="w-px h-5 bg-zinc-700 mx-2" />

        <div className="flex rounded-md overflow-hidden border border-zinc-700">
          <button onClick={() => setTool("brush")} className={`px-2 py-1 flex items-center ${tool === "brush" ? "bg-amber-600 text-zinc-950" : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"}`}>
            <Paintbrush className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => setTool("bucket")} className={`px-2 py-1 flex items-center ${tool === "bucket" ? "bg-amber-600 text-zinc-950" : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"}`}>
            <PaintBucket className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="w-px h-5 bg-zinc-700 mx-2" />

        <button onClick={undo} disabled={historyRef.current.past.length === 0} className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30">
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button onClick={redo} disabled={historyRef.current.future.length === 0} className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30">
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-5 bg-zinc-700 mx-2" />

        <button onClick={zoomOut} disabled={cellPx <= 4} title="Zoom out" className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30">
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button onClick={zoomFit} title="Fit to view" className="px-2 py-1 rounded text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 font-mono w-12 text-center">
          {cellPx}px
        </button>
        <button onClick={zoomIn} disabled={cellPx >= 48} title="Zoom in" className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30">
          <Plus className="w-3.5 h-3.5" />
        </button>

        <button onClick={clear} className="ml-auto flex items-center gap-1.5 text-xs text-zinc-400 hover:text-rose-400 px-2 py-1.5 rounded hover:bg-zinc-800">
          <RotateCcw className="w-3.5 h-3.5" /> Clear
        </button>
      </div>

      <div className="flex items-center gap-4 px-5 py-2.5 border-b border-zinc-800 text-xs text-zinc-400">
        <div className="flex items-center gap-1.5">
          <span>Width</span>
          <button onClick={() => resizeCols(sticker.cols - 1)} className="p-1 rounded bg-zinc-800 hover:bg-zinc-700"><Minus className="w-3 h-3" /></button>
          <span className="w-6 text-center font-mono">{sticker.cols}</span>
          <button onClick={() => resizeCols(sticker.cols + 1)} className="p-1 rounded bg-zinc-800 hover:bg-zinc-700"><Plus className="w-3 h-3" /></button>
        </div>
        <div className="flex items-center gap-1.5">
          <span>Height</span>
          <button onClick={() => resizeRowsCount(sticker.rows - 1)} className="p-1 rounded bg-zinc-800 hover:bg-zinc-700"><Minus className="w-3 h-3" /></button>
          <span className="w-6 text-center font-mono">{sticker.rows}</span>
          <button onClick={() => resizeRowsCount(sticker.rows + 1)} className="p-1 rounded bg-zinc-800 hover:bg-zinc-700"><Plus className="w-3 h-3" /></button>
        </div>
        <span className="text-zinc-600" style={{ fontSize: "10px" }}>Checkerboard = transparent, won't overwrite the pattern when stamped</span>
      </div>

      <div className="p-5 overflow-auto flex justify-center">
        <canvas
          ref={canvasRef}
          className="border border-zinc-700"
          style={{ imageRendering: "pixelated", cursor: "crosshair" }}
          onMouseDown={(e) => {
            pendingSnapshotRef.current = cloneCells(editCellsRef.current);
            isPaintingRef.current = true;
            if (tool === "bucket") bucketAt(e.clientX, e.clientY);
            else paintAt(e.clientX, e.clientY);
          }}
          onMouseMove={(e) => { if (isPaintingRef.current && tool === "brush") paintAt(e.clientX, e.clientY); }}
          onWheel={(e) => {
            if (!e.ctrlKey && !e.metaKey) return;
            e.preventDefault();
            if (e.deltaY < 0) zoomIn();
            else zoomOut();
          }}
        />
      </div>

      <div className="px-5 py-3 border-t border-zinc-800 flex justify-end">
        <button onClick={onDone} className="text-xs text-zinc-950 bg-amber-600 hover:bg-amber-500 rounded-md px-4 py-2">
          Done
        </button>
      </div>
    </>
  );
}
