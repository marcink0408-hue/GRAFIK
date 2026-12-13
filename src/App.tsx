import React, { useCallback } from 'react';
import { useOverlayConfig } from '@/hooks/useOverlayConfig';
import { ControlsPanel } from '@/components/layout/ControlsPanel';
import { Sidebar } from '@/components/layout/Sidebar';
import { PreviewCanvas } from '@/components/layout/PreviewCanvas';

/**
 * App – główny komponent aplikacji Generatora Pakietu Graficznego RED PLASMA.
 * Łączy konfigurację, podgląd i panel sterowania.
 */
export const App = (): React.JSX.Element => {
  const {
    config,
    updateText,
    updateColor,
    toggleVisibility,
    resetConfig,
    styleVars,
  } = useOverlayConfig();

  const handleReset = useCallback(() => {
    resetConfig();
  }, [resetConfig]);

  return (
    <div className="flex h-screen bg-[#050505] text-white">
      {/* Zmienne CSS dla kolorów - aplikowane na głównym kontenerze */}
      <div className="inset-0 fixed pointer-events-none" style={styleVars as React.CSSProperties} />

      {/* Górny pasek sterowania */}
      <ControlsPanel onReset={handleReset} />

      <div className="flex-1 flex overflow-hidden">
        {/* Lewy panel sterowania */}
        <Sidebar
          config={config}
          updateText={updateText as (field: string, value: string) => void}
          updateColor={updateColor as (field: string, value: string) => void}
          toggleVisibility={toggleVisibility as (field: string) => void}
        />

        {/* Główny podgląd (preview) */}
        <PreviewCanvas config={config} />
      </div>
    </div>
  );
};

export default App;