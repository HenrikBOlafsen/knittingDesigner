export default function Stat({ label, value }) {
  return (
    <div className="text-right">
      <div className="uppercase tracking-wider text-zinc-600" style={{ fontSize: "10px" }}>
        {label}
      </div>
      <div className="text-zinc-200">{value}</div>
    </div>
  );
}
