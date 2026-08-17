export const PALETTE = [
  { name: "Charcoal", hex: "#292524" },
  { name: "Undyed cream", hex: "#efe8d8" },
  { name: "Rust", hex: "#b5533c" },
  { name: "Deep teal", hex: "#0f6b64" },
  { name: "Mustard", hex: "#d9a441" },
  { name: "Sage", hex: "#6e7f5c" },
  { name: "Rosewood", hex: "#a24f5e" },
  { name: "Indigo", hex: "#3d4a7a" },
];

export const STITCH_BG = "#e5ded0";
export const LOCKED_DEFAULT = "#57534e";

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

export const PRINT_ORDER = ["cuff", "leg", "ankle", "heelFlap", "heelTurn", "gusset", "foot", "toe"];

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
