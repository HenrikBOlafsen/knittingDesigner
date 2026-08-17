import { X } from "lucide-react";
import { PALETTE, REGION_LABELS } from "../lib/constants";

export default function LockedColorPicker({ regionKey, onSelectColor, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div className="bg-zinc-900 border border-zinc-700 rounded-xl p-5 w-72" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-serif text-base text-amber-50">{REGION_LABELS[regionKey]}</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-200">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-zinc-500 mb-4" style={{ fontSize: "11px" }}>
          This area changes stitch count as it's knit, so it stays a solid color rather than a custom chart.
        </p>
        <div className="flex flex-wrap gap-2">
          {PALETTE.map((c) => (
            <button
              key={c.hex}
              onClick={() => onSelectColor(c.hex)}
              className="w-7 h-7 rounded-full ring-1 ring-zinc-700 hover:ring-amber-500"
              style={{ backgroundColor: c.hex }}
              title={c.name}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
