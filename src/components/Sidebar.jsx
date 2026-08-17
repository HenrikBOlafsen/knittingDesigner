import { Ruler } from "lucide-react";
import Field from "./ui/Field";
import { YARN_WEIGHTS, FIT_OPTIONS } from "../lib/constants";

export default function Sidebar({
  sizeMode, setSizeMode,
  euSize, setEuSize,
  derivedFootLength, derivedFootCirc,
  customFootLength, setCustomFootLength,
  customFootCirc, setCustomFootCirc,
  enterCustomMode,
  stsPer10, setStsPer10,
  rowsPer10, setRowsPer10,
  ease, setEase,
  legLength, setLegLength,
  cuffLength, setCuffLength,
}) {
  return (
    <aside className="w-72 border-r border-zinc-800 p-5 space-y-6 overflow-y-auto">
      <div>
        <h2 className="font-serif text-sm text-amber-100/90 mb-3">Foot size</h2>
        {sizeMode === "size" ? (
          <>
            <Field label="EU shoe size" value={euSize} onChange={setEuSize} step={1} min={20} />
            <p className="text-zinc-600 mt-1.5 leading-relaxed" style={{ fontSize: "11px" }}>
              ≈ {derivedFootLength.toFixed(1)} cm long · {derivedFootCirc.toFixed(1)} cm around. Approximate — foot shape varies.
            </p>
            <button onClick={enterCustomMode} className="text-amber-500 hover:text-amber-400 mt-1.5" style={{ fontSize: "11px" }}>
              Enter my own measurements instead
            </button>
          </>
        ) : (
          <>
            <div className="space-y-3">
              <Field label="Foot length (cm)" value={customFootLength ?? 0} onChange={setCustomFootLength} step={0.5} />
              <Field label="Foot circumference (cm)" value={customFootCirc ?? 0} onChange={setCustomFootCirc} step={0.5} />
            </div>
            <button onClick={() => setSizeMode("size")} className="text-amber-500 hover:text-amber-400 mt-1.5" style={{ fontSize: "11px" }}>
              Use a shoe size instead
            </button>
          </>
        )}
      </div>

      <div>
        <h2 className="font-serif text-sm text-amber-100/90 mb-3 flex items-center gap-2">
          <Ruler className="w-3.5 h-3.5" /> Yarn &amp; gauge
        </h2>
        <div className="flex flex-wrap gap-1.5 mb-2.5">
          {YARN_WEIGHTS.map((w) => (
            <button
              key={w.name}
              onClick={() => { setStsPer10(w.sts10); setRowsPer10(w.rows10); }}
              className={`px-2 py-1 rounded text-xs border ${
                stsPer10 === w.sts10 && rowsPer10 === w.rows10
                  ? "border-amber-500 text-amber-300 bg-amber-500/10"
                  : "border-zinc-700 text-zinc-400 hover:border-zinc-500"
              }`}
            >
              {w.name}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Sts / 10cm" value={stsPer10} onChange={setStsPer10} step={1} />
          <Field label="Rows / 10cm" value={rowsPer10} onChange={setRowsPer10} step={1} />
        </div>
        <p className="text-zinc-600 mt-1.5" style={{ fontSize: "11px" }}>
          This is usually printed on your yarn's label as a gauge swatch measurement.
        </p>
      </div>

      <div>
        <h2 className="font-serif text-sm text-amber-100/90 mb-3">Fit</h2>
        <div className="flex rounded-md overflow-hidden border border-zinc-700">
          {FIT_OPTIONS.map((f) => (
            <button
              key={f.label}
              onClick={() => setEase(f.ease)}
              className={`flex-1 px-2 py-1.5 text-xs ${ease === f.ease ? "bg-amber-600 text-zinc-950" : "bg-zinc-900 text-zinc-400 hover:text-zinc-200"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h2 className="font-serif text-sm text-amber-100/90 mb-3">Leg</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Leg length (cm)" value={legLength} onChange={setLegLength} step={1} />
          <Field label="Cuff length (cm)" value={cuffLength} onChange={setCuffLength} step={0.5} />
        </div>
      </div>

      <div>
        <h2 className="font-serif text-sm text-amber-100/90 mb-3">Construction</h2>
        <select disabled className="w-full bg-zinc-900 border border-zinc-700 rounded-md px-2.5 py-1.5 text-sm text-zinc-300">
          <option>Cuff-down · heel flap &amp; gusset</option>
        </select>
        <p className="text-zinc-600 mt-1.5" style={{ fontSize: "11px" }}>Toe-up and short-row heel coming later.</p>
      </div>

      <div className="pt-2 border-t border-zinc-800">
        <p className="text-zinc-600 leading-relaxed" style={{ fontSize: "11px" }}>
          Shaping math uses rule-of-thumb sock formulas — good for exploring a design.
          Always swatch and check fit before knitting for real.
        </p>
      </div>
    </aside>
  );
}
