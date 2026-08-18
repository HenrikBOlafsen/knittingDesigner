import { useMemo, useState } from "react";
import { Lock } from "lucide-react";

import { DEFAULT_PALETTE, LOCKED_DEFAULT, DEFAULT_STITCH, REGION_LABELS, CHARTABLE, YARN_WEIGHTS, FIT_OPTIONS } from "./lib/constants";
import { euSizeToFootLengthCm, estimateFootCircCm, computeSpec } from "./lib/sockSpec";
import { createChart, resizeChartCols, resizeRows } from "./lib/chartUtils";

import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import Sock3DViewer from "./components/Sock3DViewer";
import ChartEditorModal from "./components/ChartEditorModal";
import LockedColorPicker from "./components/LockedColorPicker";
import StickerLibrary from "./components/StickerLibrary";
import PrintablePattern from "./components/PrintablePattern";

export default function App() {
  /* ---------------------------------- measurements & gauge ---------------------------------- */

  const [sizeMode, setSizeMode] = useState("size"); // "size" | "custom"
  const [euSize, setEuSize] = useState(46);
  const [customFootLength, setCustomFootLength] = useState(null);
  const [customFootCirc, setCustomFootCirc] = useState(null);

  const derivedFootLength = euSizeToFootLengthCm(euSize);
  const derivedFootCirc = estimateFootCircCm(derivedFootLength);
  const footLength = sizeMode === "custom" && customFootLength != null ? customFootLength : derivedFootLength;
  const footCirc = sizeMode === "custom" && customFootCirc != null ? customFootCirc : derivedFootCirc;

  function enterCustomMode() {
    if (customFootLength == null) setCustomFootLength(Math.round(derivedFootLength * 10) / 10);
    if (customFootCirc == null) setCustomFootCirc(Math.round(derivedFootCirc * 10) / 10);
    setSizeMode("custom");
  }

  const [stsPer10, setStsPer10] = useState(YARN_WEIGHTS[0].sts10);
  const [rowsPer10, setRowsPer10] = useState(YARN_WEIGHTS[0].rows10);
  const [legLength, setLegLength] = useState(15);
  const [cuffLength, setCuffLength] = useState(4);
  const [ease, setEase] = useState(FIT_OPTIONS[1].ease);

  const spec = useMemo(
    () => computeSpec({ footCircCm: footCirc, footLengthCm: footLength, legLengthCm: legLength, cuffLengthCm: cuffLength, stsPer10, rowsPer10, easePct: ease }),
    [footCirc, footLength, legLength, cuffLength, stsPer10, rowsPer10, ease]
  );

  const regionCols = { cuff: spec.castOn, leg: spec.castOn, foot: spec.castOn };
  const regionRowsTotal = {
    cuff: spec.cuffRows,
    leg: spec.legRows,
    ankle: spec.heelFlapRows + spec.heelTurnRows,
    heelFlap: spec.heelFlapRows,
    gusset: spec.gussetRows,
    foot: spec.footStraightRows,
    toe: spec.toeRows,
  };

  /* ---------------------------------- pattern & color state ---------------------------------- */

  const [charts, setCharts] = useState({});
  const [lockedColors, setLockedColors] = useState({
    ankle: LOCKED_DEFAULT, heelFlap: LOCKED_DEFAULT, heelTurn: LOCKED_DEFAULT, gusset: LOCKED_DEFAULT, toe: LOCKED_DEFAULT,
  });
  const [activeRegion, setActiveRegion] = useState(null);
  const [activeLockedPicker, setActiveLockedPicker] = useState(null);
  const [palette, setPalette] = useState(DEFAULT_PALETTE);
  const [selectedColor, setSelectedColor] = useState(DEFAULT_PALETTE[2].hex);
  const [recentColors, setRecentColors] = useState([]);
  const [importError, setImportError] = useState(null);

  function selectColor(hex) {
    setSelectedColor(hex);
    setRecentColors((prev) => [hex, ...prev.filter((h) => h !== hex)].slice(0, 6));
  }

  const [stickers, setStickers] = useState([]); // { id, name, cols, rows, cells }
  const [stickerLibraryOpen, setStickerLibraryOpen] = useState(false);

  function openRegion(key) {
    setCharts((prev) => {
      const cols = regionCols[key];
      const fullRows = regionRowsTotal[key];
      let chart = prev[key];
      if (!chart) chart = createChart(cols, fullRows);
      else {
        if (chart.cols !== cols) chart = resizeChartCols(chart, cols, DEFAULT_STITCH);
        if (chart.fullRows !== fullRows) {
          chart = { ...chart, fullRows, cells: chart.mode === "full" ? resizeRows(chart.cells, fullRows, cols, DEFAULT_STITCH) : chart.cells };
        }
      }
      return { ...prev, [key]: chart };
    });
    setActiveRegion(key);
  }

  /* ---------------------------------- save / load ---------------------------------- */

  function exportDesign() {
    const data = {
      version: 1,
      sizeMode, euSize, customFootLength, customFootCirc,
      stsPer10, rowsPer10, legLength, cuffLength, ease,
      charts, lockedColors, stickers, palette,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sock-design-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function importDesign(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (data.sizeMode === "size" || data.sizeMode === "custom") setSizeMode(data.sizeMode);
        if (typeof data.euSize === "number") setEuSize(data.euSize);
        setCustomFootLength(typeof data.customFootLength === "number" ? data.customFootLength : null);
        setCustomFootCirc(typeof data.customFootCirc === "number" ? data.customFootCirc : null);
        if (typeof data.stsPer10 === "number") setStsPer10(data.stsPer10);
        if (typeof data.rowsPer10 === "number") setRowsPer10(data.rowsPer10);
        if (typeof data.legLength === "number") setLegLength(data.legLength);
        if (typeof data.cuffLength === "number") setCuffLength(data.cuffLength);
        if (typeof data.ease === "number") setEase(data.ease);
        if (data.charts && typeof data.charts === "object") setCharts(data.charts);
        if (data.lockedColors && typeof data.lockedColors === "object") {
          setLockedColors((prev) => ({ ...prev, ...data.lockedColors }));
        }
        if (Array.isArray(data.stickers)) setStickers(data.stickers);
        if (Array.isArray(data.palette) && data.palette.length > 0) setPalette(data.palette);
        setImportError(null);
      } catch (err) {
        setImportError("Couldn't read that file — is it a sock design JSON export?");
      }
    };
    reader.readAsText(file);
  }

  /* ---------------------------------- render ---------------------------------- */

  return (
    <>
      <div className="no-print min-h-screen bg-zinc-950 text-zinc-100 font-sans">
        <Header spec={spec} onExport={exportDesign} onImportFile={importDesign} onOpenStickers={() => setStickerLibraryOpen(true)} />

        {importError && (
          <div className="px-6 py-2 bg-rose-950/50 border-b border-rose-900 text-rose-300 text-xs">{importError}</div>
        )}

        <div className="flex flex-wrap">
          <Sidebar
            sizeMode={sizeMode} setSizeMode={setSizeMode}
            euSize={euSize} setEuSize={setEuSize}
            derivedFootLength={derivedFootLength} derivedFootCirc={derivedFootCirc}
            customFootLength={customFootLength} setCustomFootLength={setCustomFootLength}
            customFootCirc={customFootCirc} setCustomFootCirc={setCustomFootCirc}
            enterCustomMode={enterCustomMode}
            stsPer10={stsPer10} setStsPer10={setStsPer10}
            rowsPer10={rowsPer10} setRowsPer10={setRowsPer10}
            ease={ease} setEase={setEase}
            legLength={legLength} setLegLength={setLegLength}
            cuffLength={cuffLength} setCuffLength={setCuffLength}
          />

          <main className="flex-1 p-8 flex flex-col items-center">
            <Sock3DViewer
              spec={spec}
              cuffLength={cuffLength}
              legLength={legLength}
              charts={charts}
              lockedColors={lockedColors}
              onOpenRegion={openRegion}
              onOpenLocked={setActiveLockedPicker}
            />

            <div className="mt-6 flex flex-wrap gap-2 justify-center max-w-2xl">
              {Object.keys(REGION_LABELS).map((key) => (
                <button
                  key={key}
                  onClick={() => (CHARTABLE.has(key) ? openRegion(key) : setActiveLockedPicker(key))}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-zinc-800 hover:border-amber-500 text-xs text-zinc-300 hover:text-amber-300 transition-colors"
                >
                  {!CHARTABLE.has(key) && <Lock className="w-3 h-3" />}
                  {REGION_LABELS[key]}
                </button>
              ))}
            </div>
          </main>
        </div>

        {activeRegion && charts[activeRegion] && (
          <ChartEditorModal
            key={activeRegion}
            regionKey={activeRegion}
            chart={charts[activeRegion]}
            stickers={stickers}
            palette={palette}
            onChangePalette={setPalette}
            recentColors={recentColors}
            selectedColor={selectedColor}
            onSelectColor={selectColor}
            onChange={(newChart) => setCharts((prev) => ({ ...prev, [activeRegion]: newChart }))}
            onClose={() => setActiveRegion(null)}
          />
        )}

        {activeLockedPicker && (
          <LockedColorPicker
            regionKey={activeLockedPicker}
            palette={palette}
            onSelectColor={(hex) => {
              setLockedColors((prev) => ({ ...prev, [activeLockedPicker]: hex }));
              setActiveLockedPicker(null);
            }}
            onClose={() => setActiveLockedPicker(null)}
          />
        )}

        <StickerLibrary
          open={stickerLibraryOpen}
          onClose={() => setStickerLibraryOpen(false)}
          stickers={stickers}
          setStickers={setStickers}
          palette={palette}
          onChangePalette={setPalette}
          recentColors={recentColors}
          selectedColor={selectedColor}
          onSelectColor={selectColor}
        />
      </div>

      <PrintablePattern
        spec={spec}
        charts={charts}
        lockedColors={lockedColors}
        regionCols={regionCols}
        regionRowsTotal={regionRowsTotal}
        meta={{
          dateStr: new Date().toLocaleDateString(),
          sizeStr: sizeMode === "size"
            ? `EU ${euSize} (≈ ${footLength.toFixed(1)} × ${footCirc.toFixed(1)} cm)`
            : `${footLength.toFixed(1)} × ${footCirc.toFixed(1)} cm (custom)`,
          fitStr: FIT_OPTIONS.find((f) => f.ease === ease)?.label || `${ease}% ease`,
          stsPer10, rowsPer10,
        }}
      />
    </>
  );
}
