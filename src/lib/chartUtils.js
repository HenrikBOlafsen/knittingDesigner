/**
 * A "chart" is the pattern for one chartable region (cuff, leg, or foot):
 *   { cols, mode: "full" | "repeat", fullRows, repeatRows, cells }
 * `cells` is a 2D array (rows of cols), each cell either a hex color string
 * or null (unpainted / "background" stitch).
 *
 * Default is "full": one cell per real stitch/row of the region, no repeat.
 * "repeat" is opt-in: a small motif that tiles down the region automatically.
 */

import { clamp } from "./math";

export function makeGrid(rows, cols) {
  return Array.from({ length: rows }, () => Array(cols).fill(null));
}

export function createChart(cols, fullRows) {
  return {
    cols,
    mode: "full",
    fullRows,
    repeatRows: clamp(12, 1, Math.max(1, fullRows)),
    cells: makeGrid(fullRows, cols),
  };
}

export function resizeRows(cells, newRows, cols) {
  const out = cells.slice(0, newRows).map((row) => {
    const r = row.slice(0, cols);
    while (r.length < cols) r.push(null);
    return r;
  });
  while (out.length < newRows) out.push(Array(cols).fill(null));
  return out;
}

export function resizeChartCols(chart, newCols) {
  const cells = chart.cells.map((row) => {
    const r = row.slice(0, newCols);
    while (r.length < newCols) r.push(null);
    return r;
  });
  return { ...chart, cols: newCols, cells };
}

export function effectiveRows(chart) {
  return chart.mode === "repeat" ? chart.repeatRows : chart.fullRows;
}

/** Reads a single row's colors, tiling automatically if the chart is in repeat mode. */
export function chartRowAt(chart, totalRows, rowIndex) {
  const cols = chart.cols;
  if (chart.mode === "repeat") {
    const src = chart.cells[rowIndex % chart.repeatRows];
    return src ? src.slice(0, cols) : Array(cols).fill(null);
  }
  const src = chart.cells[rowIndex];
  return src ? src.slice(0, cols) : Array(cols).fill(null);
}

export function cloneCells(cells) {
  return cells.map((row) => row.slice());
}

/** Stack-based 4-directional flood fill. Mutates `cells` in place. Returns whether anything changed. */
export function floodFill(cells, startR, startC, rows, cols, fillColor) {
  const targetColor = cells[startR][startC];
  if (targetColor === fillColor) return false;
  const stack = [[startR, startC]];
  while (stack.length) {
    const [r, c] = stack.pop();
    if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
    if (cells[r][c] !== targetColor) continue;
    cells[r][c] = fillColor;
    stack.push([r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]);
  }
  return true;
}
