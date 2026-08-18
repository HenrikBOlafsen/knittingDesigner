// Seed colors for a new design's editable palette (see App.jsx `palette`
// state) — not used directly for painting once loaded, since the user can
// rename/recolor/delete/add entries from there.
export const DEFAULT_PALETTE = [
  { id: "charcoal", name: "Charcoal", hex: "#292524" },
  { id: "cream", name: "Undyed cream", hex: "#efe8d8" },
  { id: "rust", name: "Rust", hex: "#b5533c" },
  { id: "teal", name: "Deep teal", hex: "#0f6b64" },
  { id: "mustard", name: "Mustard", hex: "#d9a441" },
  { id: "sage", name: "Sage", hex: "#6e7f5c" },
  { id: "rosewood", name: "Rosewood", hex: "#a24f5e" },
  { id: "indigo", name: "Indigo", hex: "#3d4a7a" },
];

export const STITCH_BG = "#e5ded0";
export const LOCKED_DEFAULT = "#57534e";

// Every stitch in a brand-new chart starts white until painted — there's no
// "no color" cell state, so a chart with only white in it just means the
// region hasn't been designed yet.
export const DEFAULT_STITCH = "#ffffff";

// Every region the sock is divided into, in construction order.
export const REGION_LABELS = {
  cuff: "Cuff",
  leg: "Leg",
  ankle: "Ankle",
  heelFlap: "Heel flap",
  heelTurn: "Heel turn",
  gusset: "Gusset",
  foot: "Foot",
  toe: "Toe",
};

// Which regions the user can paint a custom chart onto. Everything else is a
// "shaping" region (stitch count changes as it's knit) and stays a flat color.
export const CHARTABLE = new Set(["cuff", "leg", "foot"]);

// "ankle" is a 3D-viewer-only visual segment (see sockGeometry.js) — its
// stitches are just held leg stitches while the heel is worked, with no
// rows of their own to knit, so it's left out of the printed sheet.
export const PRINT_ORDER = ["cuff", "leg", "heelFlap", "heelTurn", "gusset", "foot", "toe"];

export const YARN_WEIGHTS = [
  { name: "Fingering", sts10: 30, rows10: 40 },
  { name: "Sport", sts10: 25, rows10: 34 },
  { name: "DK", sts10: 21, rows10: 28 },
  { name: "Worsted", sts10: 17, rows10: 23 },
  { name: "Bulky", sts10: 13, rows10: 18 },
];

export const FIT_OPTIONS = [
  { label: "Snug", ease: 10 },
  { label: "Regular", ease: 5 },
  { label: "Relaxed", ease: 0 },
];
