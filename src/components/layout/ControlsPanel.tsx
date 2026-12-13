import React from 'react';
import { Download, RotateCcw, HelpCircle } from 'lucide-react';
import { useExport } from '@/hooks/useExport';

/**
 * ControlsPanel – pasek narzędziowy na górze z przyciskami eksportu i akcji.
 */
interface ControlsPanelProps {
  onReset: () => void;
}

export const ControlsPanel = ({ onReset }: ControlsPanelProps): React.JSX.Element => {
  const { exportPNG, exportZIP } = useExport();

  const handleExportSingle = (elementId: string, fileName: string) => {
    exportPNG(elementId as any, fileName);
  };

  return (
    <header className="bg-[#0a0a0a] border-b border-red-500/20 px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded bg-gradient-to-br from-red-600 to-red-900 flex items-center justify-center shadow-[0_0_15px_rgba(255,0,60,0.6)]">
          <span className="text-xs font-bold text-white">SP</span>
        </div>
        <div>
          <h1 className="text-lg font-bold text-white tracking-tight">STREAM PACKAGE</h1>
          <p className="text-[11px] text-red-500/80 font-mono uppercase tracking-widest">RED PLASMA OVERLAY GENERATOR</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-col sm:flex-row gap-2">
          {/* Eksport pojedynczych elementów */}
          <div className="flex gap-2">
            <button
              onClick={() => handleExportSingle('stream-starting', 'stream-is-starting')}
              className="flex items-center gap-2 px-3 py-2 bg-red-900/40 border border-red-500/40 rounded hover:bg-red-500/20 hover:text-white transition-all text-xs text-red-300 font-bold uppercase tracking-wider"
            >
              <Download className="w-3 h-3" /> PNG: START
            </button>
            <button
              onClick={() => handleExportSingle('gameplay-frame', 'gameplay-frame')}
              className="flex items-center gap-2 px-3 py-2 bg-red-900/40 border border-red-500/40 rounded hover:bg-red-500/20 hover:text-white transition-all text-xs text-red-300 font-bold uppercase tracking-wider"
            >
              <Download className="w-3 h-3" /> PNG: GAMEPLAY
            </button>
            <button
              onClick={() => handleExportSingle('alert-follower', 'alert-new-follower')}
              className="flex items-center gap-2 px-3 py-2 bg-red-900/40 border border-red-500/40 rounded hover:bg-red-500/20 hover:text-white transition-all text-xs text-red-300 font-bold uppercase tracking-wider"
            >
              <Download className="w-3 h-3" /> PNG: FOLLOWER
            </button>
            <button
              onClick={() => handleExportSingle('alert-donation', 'alert-new-donation')}
              className="flex items-center gap-2 px-3 py-2 bg-red-900/40 border border-red-500/40 rounded hover:bg-red-500/20 hover:text-white transition-all text-xs text-red-300 font-bold uppercase tracking-wider"
            >
              <Download className="w-3 h-3" /> PNG: DONATION
            </button>
          </div>
        </div>

        <div className="h-6 w-px bg-red-500/20 mx-2" />

        {/* Eksport całego pakietu */}
        <button
          onClick={exportZIP}
          className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-red-600 to-red-900 border border-red-500/60 rounded-lg shadow-[0_0_20px_rgba(255,0,60,0.4)] hover:from-red-500 hover:to-red-800 hover:shadow-[0_0_30px_rgba(255,0,60,0.6)] transition-all duration-200 text-white font-bold text-sm uppercase tracking-wider"
        >
          <Download className="w-4 h-4" /> EKSPORT CAŁEGO PAKIETU (ZIP)
        </button>

        <div className="h-6 w-px bg-red-500/20 mx-2" />

        {/* Inne akcje */}
        <button
          onClick={onReset}
          className="flex items-center gap-2 px-4 py-2 bg-black/40 border border-red-500/30 rounded-lg hover:bg-red-500/10 hover:text-red-400 transition-all text-xs text-gray-400 font-bold uppercase tracking-wider"
        >
          <RotateCcw className="w-3 h-3" /> RESET
        </button>
        <button
          className="flex items-center gap-2 px-4 py-2 bg-black/40 border border-red-500/30 rounded-lg hover:bg-red-500/10 hover:text-red-400 transition-all text-xs text-gray-400 font-bold uppercase tracking-wider"
        >
          <HelpCircle className="w-3 h-3" /> POMOC
        </button>
      </div>
    </header>
  );
};

export default ControlsPanel;