/**
 * Pomocnicze funkcje do pracy z kolorami w trybie RED PLASMA.
 */

export const hexToRgb = (hex: string): { r: number; g: number; b: number } | null => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : null;
};

export const rgbToHex = (r: number, g: number, b: number): string => {
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase()}`;
};

/* Generuje wartość rgba z koloru hex i alphy */
export const hexToRgba = (hex: string, alpha: number): string | null => {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
};

/* Generuje cień glow dla podanego koloru */
export const getGlowShadow = (hex: string, intensity: number = 0.6): string => {
  const rgba = hexToRgba(hex, intensity);
  if (!rgba) return '0 0 20px rgba(255, 0, 60, 0.5)';
  return `0 0 20px ${rgba}, 0 0 40px ${rgba}`;
};

/* Paleta kolorów RED PLASMA - gotowe presety */
export const PLASMA_PALETTES = {
  DEFAULT: {
    primary: '#ff003c',
    glow: '#ff4d55',
    neon: '#ff0055',
    bg: '#050505',
  },
  DEEP_RED: {
    primary: '#cc002e',
    glow: '#e63946',
    neon: '#ff1a4d',
    bg: '#030303',
  },
  NEON_PINK: {
    primary: '#ff0077',
    glow: '#ff4da6',
    neon: '#ff3399',
    bg: '#050505',
  },
  BLOOD_RED: {
    primary: '#8b0000',
    glow: '#b22222',
    neon: '#dc143c',
    bg: '#020202',
  },
} as const;