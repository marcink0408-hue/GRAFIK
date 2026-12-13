import React, { useEffect, useRef } from 'react';

/**
 * PlasmaParticle – pojedyncza cząsteczka energii poruszająca się po ekranie.
 * Używana w tle overlay dla dynamicznego efektu "plasma".
 */
interface PlasmaParticleProps {
  x: number;
  y: number;
  color?: string;
  size?: number;
  duration?: number;
  delay?: number;
}

export const PlasmaParticle = ({
  x,
  y,
  color = '#ff003c',
  size = 4,
  duration = 4,
  delay = 0,
}: PlasmaParticleProps): React.JSX.Element => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Losowy kierunek i odległość ruchu
    const angle = Math.random() * Math.PI * 2;
    const distance = 60 + Math.random() * 100;
    const tx = Math.cos(angle) * distance;
    const ty = Math.sin(angle) * distance;

    el.style.setProperty('--tx', `${tx}px`);
    el.style.setProperty('--ty', `${ty}px`);
    el.style.setProperty('--duration', `${duration}s`);
    el.style.setProperty('--delay', `${delay}s`);
    el.style.setProperty('--size', `${size}px`);
    el.style.setProperty('--color', color);
  }, [x, y, color, size, duration, delay]);

  return (
    <div
      ref={ref}
      className="absolute rounded-full pointer-events-none"
      style={{
        left: `${x}px`,
        top: `${y}px`,
        width: `var(--size)`,
        height: `var(--size)`,
        backgroundColor: 'var(--color)',
        boxShadow: `0 0 10px var(--color)`,
        opacity: '0',
        animation: `plasma-particle var(--duration) ease-out var(--delay) forwards`,
      }}
    />
  );
};

export default PlasmaParticle;

/* CSS keyframes dla cząsteczek – wstrzykiwane przez Tailwind w index.css */
declare global {
  interface Window {
    __plasmaParticleCSSInjected?: boolean;
  }
}

if (typeof window !== 'undefined' && !(window as Window).__plasmaParticleCSSInjected) {
  const style = document.createElement('style');
  style.textContent = `
    @keyframes plasma-particle {
      0% { transform: translate(0, 0) scale(1); opacity: 0; }
      20% { opacity: 1; }
      100% { transform: translate(var(--tx), var(--ty)) scale(0); opacity: 0; }
    }
  `;
  document.head.appendChild(style);
  (window as Window).__plasmaParticleCSSInjected = true;
}