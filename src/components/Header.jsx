import { useRef } from "react";
import { Download, Upload, Sticker, Printer } from "lucide-react";
import Stat from "./ui/Stat";

export default function Header({ spec, onExport, onImportFile, onOpenStickers }) {
  const fileInputRef = useRef(null);

  return (
    <header className="border-b border-zinc-800 px-6 py-4 flex items-center justify-between flex-wrap gap-3">
      <div>
        <h1 className="font-serif text-2xl tracking-tight text-amber-50">Sock Draft</h1>
        <p className="text-xs text-zinc-500 mt-0.5">Rotate the sock, click a region, chart its pattern.</p>
      </div>
      <div className="flex gap-5 font-mono text-xs text-zinc-400">
        <Stat label="Cast on" value={`${spec.castOn} sts`} />
        <Stat label="Heel flap" value={`${spec.heelFlapRows} rows`} />
        <Stat label="Gusset" value={`+${spec.gussetPickupPerSide}/side`} />
        <Stat label="Foot" value={`${spec.footStraightRows} rows`} />
        <Stat label="Toe" value={`${spec.toeRows} rows`} />
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={onExport}
          className="flex items-center gap-1.5 text-xs text-zinc-300 hover:text-amber-300 border border-zinc-700 hover:border-amber-500 rounded-md px-2.5 py-1.5"
        >
          <Download className="w-3.5 h-3.5" /> Save
        </button>
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 text-xs text-zinc-300 hover:text-amber-300 border border-zinc-700 hover:border-amber-500 rounded-md px-2.5 py-1.5"
        >
          <Upload className="w-3.5 h-3.5" /> Load
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.[0]) onImportFile(e.target.files[0]);
            e.target.value = "";
          }}
        />
        <button
          onClick={onOpenStickers}
          className="flex items-center gap-1.5 text-xs text-zinc-300 hover:text-amber-300 border border-zinc-700 hover:border-amber-500 rounded-md px-2.5 py-1.5"
        >
          <Sticker className="w-3.5 h-3.5" /> Stickers
        </button>
        <button
          onClick={() => window.print()}
          className="flex items-center gap-1.5 text-xs text-zinc-950 bg-amber-600 hover:bg-amber-500 rounded-md px-2.5 py-1.5"
        >
          <Printer className="w-3.5 h-3.5" /> Print pattern
        </button>
      </div>
    </header>
  );
}
