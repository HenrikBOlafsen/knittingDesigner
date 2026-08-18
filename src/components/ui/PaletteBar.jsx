import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";

function newColorId() {
  return "color_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/**
 * Editable color palette: click a swatch to paint with it, click the small
 * pencil badge to rename/recolor/delete it via the browser's native color
 * picker. Shared between ChartEditorModal and StickerLibrary so both stay
 * in sync on the same palette. Optionally shows a "recently used" strip
 * alongside it — plain swatches, no editing, auto-populated by the caller.
 */
export default function PaletteBar({ palette, onChangePalette, selectedColor, onSelectColor, recentColors }) {
  const [editingId, setEditingId] = useState(null);

  function updateColor(id, patch) {
    onChangePalette(palette.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }
  function removeColor(id) {
    onChangePalette(palette.filter((c) => c.id !== id));
    setEditingId(null);
  }
  function addColor() {
    const id = newColorId();
    onChangePalette([...palette, { id, name: "Custom", hex: "#888888" }]);
    setEditingId(id);
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {palette.map((c) => (
        <div key={c.id} className="relative group" style={{ paddingBottom: 4 }}>
          <button
            onClick={() => onSelectColor(c.hex)}
            title={c.name}
            className="w-6 h-6 rounded-full"
            style={{ backgroundColor: c.hex, boxShadow: selectedColor === c.hex ? `0 0 0 2px #18181b, 0 0 0 4px ${c.hex}` : "none" }}
          />
          <button
            onClick={() => setEditingId((id) => (id === c.id ? null : c.id))}
            title="Edit color"
            className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-zinc-800 border border-zinc-600 flex items-center justify-center opacity-0 group-hover:opacity-100"
          >
            <Pencil className="w-2 h-2 text-zinc-300" />
          </button>
          {editingId === c.id && (
            <div
              className="absolute z-20 top-8 left-0 bg-zinc-900 border border-zinc-700 rounded-md p-2 flex items-center gap-1.5 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <input
                type="color"
                value={c.hex}
                onChange={(e) => updateColor(c.id, { hex: e.target.value })}
                className="w-6 h-6 rounded cursor-pointer bg-transparent p-0 border-0"
              />
              <input
                type="text"
                value={c.name}
                onChange={(e) => updateColor(c.id, { name: e.target.value })}
                className="w-24 bg-zinc-800 text-zinc-200 rounded px-1.5 py-1 border border-zinc-700"
                style={{ fontSize: "11px" }}
              />
              <button onClick={() => removeColor(c.id)} title="Delete color" className="text-zinc-500 hover:text-rose-400 p-1">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      ))}
      <button
        onClick={addColor}
        title="Add color"
        className="w-6 h-6 rounded-full border border-dashed border-zinc-600 flex items-center justify-center text-zinc-500 hover:text-amber-400 hover:border-amber-400"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>

      {recentColors && recentColors.length > 0 && (
        <>
          <div className="w-px h-5 bg-zinc-700 mx-1" />
          <span className="text-zinc-600" style={{ fontSize: "10px" }}>Recent</span>
          {recentColors.map((hex, i) => (
            <button
              key={`${hex}-${i}`}
              onClick={() => onSelectColor(hex)}
              title={hex}
              className="w-5 h-5 rounded-full border border-zinc-700"
              style={{ backgroundColor: hex, boxShadow: selectedColor === hex ? "0 0 0 2px #18181b, 0 0 0 4px #a1a1aa" : "none" }}
            />
          ))}
        </>
      )}
    </div>
  );
}
