import React from 'react';
import { useOverlayConfig } from '@/hooks/useOverlayConfig';

/**
 * App – pusty kontener ze stored settings kolorystycznymi.
 * Strona jest pusta (tylko tło RED PLASMA), kolory są zapisane jako CSS custom properties
 * i pozostają dostępne w pamięci dla ewentualnego dalszego rozwoju.
 */
export const App = (): React.JSX.Element => {
  const { styleVars } = useOverlayConfig();

  return (
    <div className="flex h-screen bg-[#050505]">
      {/* Zmienne CSS kolorów RED PLASMA - dostępne w pamięci, niewidoczne na ekranie */}
      <div className="inset-0 fixed pointer-events-none" style={styleVars as React.CSSProperties} />
    </div>
  );
};

export default App;