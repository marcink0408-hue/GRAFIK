import { useState, useCallback, useMemo } from 'react';
import type { OverlayConfig } from '@/types';
import { DEFAULT_CONFIG } from '@/types';

/**
 * Hook zarządzający konfiguracją overlay (teksty, kolory, widoczność).
 * Utrzymuje stan w pamięci i udostępnia metody aktualizacji.
 */
export const useOverlayConfig = () => {
  const [config, setConfig] = useState<OverlayConfig>(() => ({ ...DEFAULT_CONFIG }));

  const updateText = useCallback(
    (field: keyof Pick<OverlayConfig, 'streamerName' | 'streamStartingText' | 'followerName' | 'donationName' | 'donationAmount'>, value: string) => {
      setConfig((prev: OverlayConfig) => ({ ...prev, [field]: value }));
    },
    [],
  );

  const updateColor = useCallback(
    (field: keyof Pick<OverlayConfig, 'primaryRed' | 'glowRed' | 'neonRed' | 'bgColor'>, value: string) => {
      setConfig((prev: OverlayConfig) => ({ ...prev, [field]: value }));
    },
    [],
  );

  const toggleVisibility = useCallback(
    (field: keyof Pick<
      OverlayConfig,
      | 'showStreamStarting'
      | 'showGameplay'
      | 'showSmallFrame'
      | 'showFrame16x9'
      | 'showFrame4x3'
      | 'showFrame9x16'
      | 'showAlertFollower'
      | 'showAlertDonation'
      | 'showRecentEvents'
      | 'showLiveChat'
      | 'showButtonPanel'
      | 'showWatermark'
    >) => {
      setConfig((prev: OverlayConfig) => ({ ...prev, [field]: !prev[field] }));
    },
    [],
  );

  const setVisibility = useCallback(
    (field: keyof OverlayConfig, value: boolean) => {
      setConfig((prev: OverlayConfig) => ({ ...prev, [field]: value }));
    },
    [],
  );

  const updateParticles = useCallback((count: number) => {
    setConfig((prev: OverlayConfig) => ({ ...prev, particleCount: count }));
  }, []);

  const updateGlow = useCallback((intensity: number) => {
    setConfig((prev: OverlayConfig) => ({ ...prev, glowIntensity: intensity }));
  }, []);

  const resetConfig = useCallback(() => {
    setConfig({ ...DEFAULT_CONFIG });
  }, []);

  // Obliczone klasy CSS na podstawie kolorów
  const styleVars = useMemo(
    () => ({
      '--plasma-primary': config.primaryRed,
      '--plasma-glow': config.glowRed,
      '--plasma-neon': config.neonRed,
      '--plasma-bg': config.bgColor,
      '--plasma-glow-intensity': String(config.glowIntensity),
    }),
    [config.primaryRed, config.glowRed, config.neonRed, config.bgColor, config.glowIntensity],
  );

  return {
    config,
    updateText,
    updateColor,
    toggleVisibility,
    setVisibility,
    updateParticles,
    updateGlow,
    resetConfig,
    styleVars,
  };
};