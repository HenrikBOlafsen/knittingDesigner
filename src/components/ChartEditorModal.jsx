import { useEffect, useRef, useState } from "react";
import { X, Paintbrush, PaintBucket, Stamp, Pipette, Minus, Plus, Undo2, Redo2, RotateCcw } from "lucide-react";
import { DEFAULT_STITCH, REGION_LABELS } from "../lib/constants";
import { clamp } from "../lib/math";
import { effectiveRows, resizeRows, cloneCells, floodFill } from "../lib/chartUtils";
import StickerThumb from "./ui/StickerThumb";
import PaletteBar from "./ui/PaletteBar";

/**
 * Self-contained pattern editor for one chartable region. Owns all of its
 * own editing state (paint buffer, undo history, zoom, tool selection) and
 * only calls back up to the parent (via onChange) when a change should be
 * persisted — on mouseup after a stroke/bucket/stamp, on Clear, and on
 * mode/repeat-row changes.
 *
 * The sticker editor (StickerLibrary.jsx) is a near-identical parallel
 * system (brush, bucket, undo/redo, zoom) sized for small motifs instead of
 * a full region. They were kept as two separate implementations rather than
 * force-unified into one hook — see the README for notes on what a shared
 * `usePixelCanvas` hook could look like if you want to de-duplicate them.
 */
export default function ChartEditorModal({ regionKey, chart, stickers, palette, onChangePalette, recentColors, selectedColor, onSelectColor, onChange, onClose }) {
  const [tool, setTool] = useState("brush"); // "brush" | "bucket" | "stamp" | "eyedropper"
  const [showSeam, setShowSeam] = useState(false);
  const [selectedStickerId, setSelectedStickerId] = useState(null);
  const [cellPx, setCellPx] = useState(14);

  const canvasRef = useRef(null);
  const editCellsRef = useRef(chart.cells.map((r) => r.slice()));
  const isPaintingRef = useRef(false);
  const historyRef = useRef({ past: [], future: [] });
  const pendingSnapshotRef = useRef(null);

  function pushHistory(snapshotBeforeChange) {
    historyRef.current.past.push(snapshotBeforeChange);
    if (historyRef.current.past.length > 50) historyRef.current.past.shift();
    historyRef.current.future = [];
  }
  function commitEditCells(patch = {}) {
    onChange({ ...chart, ...patch, cells: editCellsRef.current });
  }
  function undo() {
    const h = historyRef.current;
    if (h.past.length === 0) return;
    h.future.push(cloneCells(editCellsRef.current));
    editCellsRef.current = h.past.pop();
    drawAll();
    commitEditCells();
  }
  function redo() {
    const h = historyRef.current;
    if (h.future.length === 0) return;
    h.past.push(cloneCells(editCellsRef.current));
    editCellsRef.current = h.future.pop();
    drawAll();
    commitEditCells();
  }

  function setMode(newMode) {
    const targetRows = newMode === "full" ? chart.fullRows : chart.repeatRows;
    const newCells = resizeRows(editCellsRef.current, targetRows, chart.cols, DEFAULT_STITCH);
    editCellsRef.current = newCells;
    commitEditCells({ mode: newMode });
  }
  function changeRepeatRows(delta) {
    const newRepeat = clamp(chart.repeatRows + delta, 1, 60);
    const newCells = resizeRows(editCellsRef.current, newRepeat, chart.cols, DEFAULT_STITCH);
    editCellsRef.current = newCells;
    commitEditCells({ repeatRows: newRepeat });
  }
  function clearChart() {
    pushHistory(cloneCells(editCellsRef.current));
    const rows = effectiveRows(chart);
    editCellsRef.current = Array.from({ length: rows }, () => Array(chart.cols).fill(DEFAULT_STITCH));
    drawAll();
    commitEditCells();
  }

  function zoomIn() {
    setCellPx((v) => clamp(v + 4, 4, 48));
  }
  function zoomOut() {
    setCellPx((v) => clamp(v - 4, 4, 48));
  }
  function zoomFit() {
    setCellPx(clamp(Math.floor(560 / chart.cols), 6, 22));
  }

  function drawAll() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cols = chart.cols;
    const rows = effectiveRows(chart);
    const TILE = showSeam ? 3 : 1;
    canvas.width = cols * TILE * cellPx;
    canvas.height = rows * cellPx;
    const ctx = canvas.getContext("2d");
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols * TILE; c++) {
        ctx.fillStyle = editCellsRef.current[r]?.[c % cols] || DEFAULT_STITCH;
        ctx.fillRect(c * cellPx, r * cellPx, cellPx, cellPx);
      }
    }
    if (cellPx >= 7) {
      ctx.strokeStyle = "rgba(0,0,0,0.15)";
      ctx.lineWidth = 1;
      for (let c = 0; c <= cols * TILE; c++) {
        ctx.beginPath(); ctx.moveTo(c * cellPx, 0); ctx.lineTo(c * cellPx, rows * cellPx); ctx.stroke();
      }
      for (let r = 0; r <= rows; r++) {
        ctx.beginPath(); ctx.moveTo(0, r * cellPx); ctx.lineTo(cols * TILE * cellPx, r * cellPx); ctx.stroke();
      }
    }
    if (TILE > 1) {
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 2;
      for (let k = 1; k < TILE; k++) {
        ctx.beginPath(); ctx.moveTo(k * cols * cellPx, 0); ctx.lineTo(k * cols * cellPx, rows * cellPx); ctx.stroke();
      }
    }
  }

  function paintAt(clientX, clientY) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cols = chart.cols;
    const TILE = showSeam ? 3 : 1;
    const vc = Math.floor(((clientX - rect.left) / rect.width) * canvas.width / cellPx);
    const r = Math.floor(((clientY - rect.top) / rect.height) * canvas.height / cellPx);
    if (r < 0 || vc < 0 || r >= effectiveRows(chart) || vc >= cols * TILE) return;
    const c = vc % cols;
    const color = selectedColor;
    if (editCellsRef.current[r][c] === color) return;
    editCellsRef.current[r][c] = color;
    const ctx = canvas.getContext("2d");
    for (let k = 0; k < TILE; k++) {
      const x = (k * cols + c) * cellPx;
      ctx.fillStyle = color || DEFAULT_STITCH;
      ctx.fillRect(x, r * cellPx, cellPx, cellPx);
      if (cellPx >= 7) {
        ctx.strokeStyle = "rgba(0,0,0,0.15)";
        ctx.strokeRect(x, r * cellPx, cellPx, cellPx);
      }
    }
  }

  function bucketAt(clientX, clientY) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cols = chart.cols;
    const TILE = showSeam ? 3 : 1;
    const vc = Math.floor(((clientX - rect.left) / rect.width) * canvas.width / cellPx);
    const r = Math.floor(((clientY - rect.top) / rect.height) * canvas.height / cellPx);
    if (r < 0 || vc < 0 || r >= effectiveRows(chart) || vc >= cols * TILE) return;
    const c = vc % cols;
    const fillColor = selectedColor;
    const changed = floodFill(editCellsRef.current, r, c, effectiveRows(chart), cols, fillColor);
    if (changed) drawAll();
  }

  function stampAt(clientX, clientY) {
    const canvas = canvasRef.current;
    const sticker = stickers.find((s) => s.id === selectedStickerId);
    if (!canvas || !sticker) return;
    const rect = canvas.getBoundingClientRect();
    const cols = chart.cols;
    const rows = effectiveRows(chart);
    const TILE = showSeam ? 3 : 1;
    const vc = Math.floor(((clientX - rect.left) / rect.width) * canvas.width / cellPx);
    const r0 = Math.floor(((clientY - rect.top) / rect.height) * canvas.height / cellPx);
    if (r0 < 0 || vc < 0 || r0 >= rows || vc >= cols * TILE) return;
    const c0 = vc % cols;
    let changed = false;
    for (let sr = 0; sr < sticker.rows; sr++) {
      const tr = r0 + sr;
      if (tr < 0 || tr >= rows) continue; // rows don't wrap — top/bottom of a region isn't circular
      for (let sc = 0; sc < sticker.cols; sc++) {
        const val = sticker.cells[sr][sc];
        if (val == null) continue; // transparent — leave the existing stitch alone
        const tc = ((c0 + sc) % cols + cols) % cols; // columns wrap — the region goes all the way around
        editCellsRef.current[tr][tc] = val;
        changed = true;
      }
    }
    if (changed) drawAll();
  }

  /** Picks up the color of the clicked cell instead of painting, then
   * drops back to the brush so you can immediately paint with it. */
  function eyedropAt(clientX, clientY) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cols = chart.cols;
    const TILE = showSeam ? 3 : 1;
    const vc = Math.floor(((clientX - rect.left) / rect.width) * canvas.width / cellPx);
    const r = Math.floor(((clientY - rect.top) / rect.height) * canvas.height / cellPx);
    if (r < 0 || vc < 0 || r >= effectiveRows(chart) || vc >= cols * TILE) return;
    const c = vc % cols;
    const color = editCellsRef.current[r]?.[c];
    if (color) onSelectColor(color);
    setTool("brush");
  }

  // Initial fit-to-view zoom, once, when this editor opens for this region.
  useEffect(() => {
    setCellPx(clamp(Math.floor(560 / chart.cols), 6, 22));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regionKey]);

  useEffect(() => {
    drawAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chart.mode, chart.repeatRows, showSeam, cellPx]);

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
        commitEditCells();
      }
      isPaintingRef.current = false;
    }
    window.addEventListener("mouseup", up);
    return () => window.removeEventListener("mouseup", up);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function closeAndCommit() {
    commitEditCells();
    onClose();
  }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-6" onClick={closeAndCommit}>
      <div
        className="bg-zinc-900 border border-zinc-700 rounded-xl w-full flex flex-col overflow-hidden"
        style={{ maxWidth: "50rem", maxHeight: "85vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
          <div>
            <h2 className="font-serif text-lg text-amber-50">{REGION_LABELS[regionKey]}</h2>
            <p className="text-zinc-500 font-mono mt-0.5" style={{ fontSize: "11px" }}>
              {chart.mode === "full"
                ? `${chart.cols} sts × ${chart.fullRows} rows — the whole region`
                : `${chart.cols} sts wide · repeat ${chart.repeatRows} rows · tiles ~${(chart.fullRows / chart.repeatRows).toFixed(1)}× down the region`}
            </p>
          </div>
          <button onClick={closeAndCommit} className="text-zinc-500 hover:text-zinc-200">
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

          <div className="w-px h-5 bg-zinc-700 mx-2" />

          <div className="flex rounded-md overflow-hidden border border-zinc-700">
            <button
              onClick={() => setTool("brush")}
              title="Brush — paint one stitch at a time"
              className={`px-2 py-1 flex items-center ${tool === "brush" ? "bg-amber-600 text-zinc-950" : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"}`}
            >
              <Paintbrush className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setTool("bucket")}
              title="Bucket — fill the connected area of the same color"
              className={`px-2 py-1 flex items-center ${tool === "bucket" ? "bg-amber-600 text-zinc-950" : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"}`}
            >
              <PaintBucket className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setTool("stamp")}
              title="Stamp — stick a saved sticker onto the pattern"
              className={`px-2 py-1 flex items-center ${tool === "stamp" ? "bg-amber-600 text-zinc-950" : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"}`}
            >
              <Stamp className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setTool("eyedropper")}
              title="Eyedropper — click a stitch to pick up its color"
              className={`px-2 py-1 flex items-center ${tool === "eyedropper" ? "bg-amber-600 text-zinc-950" : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"}`}
            >
              <Pipette className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={() => setShowSeam((v) => !v)}
            title="Show the pattern tiled side by side so you can paint across where it wraps"
            className={`px-2.5 py-1 rounded-md text-xs border ${showSeam ? "border-amber-500 text-amber-300 bg-amber-500/10" : "border-zinc-700 text-zinc-400 hover:border-zinc-500"}`}
          >
            Seam view
          </button>

          <div className="w-px h-5 bg-zinc-700 mx-2" />

          <div className="flex rounded-md overflow-hidden border border-zinc-700">
            <button
              onClick={() => setMode("full")}
              className={`px-2.5 py-1 text-xs ${chart.mode === "full" ? "bg-amber-600 text-zinc-950" : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"}`}
            >
              Full canvas
            </button>
            <button
              onClick={() => setMode("repeat")}
              className={`px-2.5 py-1 text-xs ${chart.mode === "repeat" ? "bg-amber-600 text-zinc-950" : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"}`}
            >
              Repeating tile
            </button>
          </div>

          {chart.mode === "repeat" && (
            <>
              <button onClick={() => changeRepeatRows(-1)} className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700"><Minus className="w-3.5 h-3.5" /></button>
              <span className="text-xs font-mono text-zinc-400 w-16 text-center inline-block">{chart.repeatRows} rows</span>
              <button onClick={() => changeRepeatRows(1)} className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700"><Plus className="w-3.5 h-3.5" /></button>
            </>
          )}

          <button
            onClick={undo}
            disabled={historyRef.current.past.length === 0}
            title="Undo (Ctrl+Z)"
            className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 disabled:hover:bg-zinc-800"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={historyRef.current.future.length === 0}
            title="Redo (Ctrl+Shift+Z)"
            className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 disabled:hover:bg-zinc-800"
          >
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

          <span className="ml-auto text-zinc-600" style={{ fontSize: "10px" }}>Ctrl+Z undo · Ctrl+Shift+Z redo</span>
          <button
            onClick={clearChart}
            className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-rose-400 px-2 py-1.5 rounded hover:bg-zinc-800"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Clear
          </button>
        </div>

        {tool === "stamp" && (
          <div className="flex items-center gap-2 px-5 py-3 border-b border-zinc-800 flex-wrap bg-zinc-950/50">
            {stickers.length === 0 ? (
              <p className="text-zinc-500" style={{ fontSize: "11px" }}>
                No stickers yet — close this and open <span className="text-amber-400">Stickers</span> in the header to draw one.
              </p>
            ) : (
              <>
                <span className="text-zinc-500" style={{ fontSize: "11px" }}>Stamp:</span>
                {stickers.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setSelectedStickerId(s.id)}
                    title={s.name}
                    className="p-1 rounded border"
                    style={{ borderColor: selectedStickerId === s.id ? "#f59e0b" : "#3f3f46" }}
                  >
                    <StickerThumb sticker={s} box={32} />
                  </button>
                ))}
              </>
            )}
          </div>
        )}

        <div className="p-5 overflow-auto">
          <canvas
            ref={canvasRef}
            className="border border-zinc-700"
            style={{ imageRendering: "pixelated", cursor: "crosshair" }}
            onMouseDown={(e) => {
              if (tool === "eyedropper") { eyedropAt(e.clientX, e.clientY); return; }
              if (tool === "stamp" && !selectedStickerId) return;
              pendingSnapshotRef.current = cloneCells(editCellsRef.current);
              isPaintingRef.current = true;
              if (tool === "bucket") bucketAt(e.clientX, e.clientY);
              else if (tool === "stamp") stampAt(e.clientX, e.clientY);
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

        <div className="px-5 py-3 border-t border-zinc-800 text-zinc-500" style={{ fontSize: "11px" }}>
          {chart.mode === "full"
            ? "You're charting the whole region — every row is unique, nothing repeats automatically."
            : "This repeat tiles automatically down the region on the 3D model and in the final pattern."}
        </div>
      </div>
    </div>
  );
}
