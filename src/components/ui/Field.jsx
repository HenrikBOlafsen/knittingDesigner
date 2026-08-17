export default function Field({ label, value, onChange, step = 0.25, min = 0, suffix }) {
  return (
    <label className="block">
      <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
        <span>{label}</span>
        {suffix && <span className="text-zinc-600">{suffix}</span>}
      </div>
      <input
        type="number"
        step={step}
        min={min}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        className="w-full bg-zinc-900 border border-zinc-700 rounded-md px-2.5 py-1.5 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600/60 focus:border-amber-600"
      />
    </label>
  );
}
