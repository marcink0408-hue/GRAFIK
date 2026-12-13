import React from 'react';

/**
 * NeonBorder – komponent ramki z czerwonym neonowym obramowaniem i efektem glow.
 * Używany w każdym elemencie overlay dla spójnego wyglądu "RED PLASMA".
 *
 * @param children zawartość wewnątrz ramki
 * @param className dodatkowe klasy Tailwind
 * @param glow intensywność cienia (domyślnie średnia)
 */
interface NeonBorderProps {
  children: React.ReactNode;
  className?: string;
  glow?: 'none' | 'soft' | 'medium' | 'strong';
}

const glowClasses: Record<'none' | 'soft' | 'medium' | 'strong', string> = {
  none: '',
  soft: 'shadow-plasma-red/40',
  medium: 'shadow-plasma-red',
  strong: 'shadow-plasma-red-strong',
};

export const NeonBorder = ({
  children,
  className = '',
  glow = 'medium',
}: NeonBorderProps): React.JSX.Element => {
  return (
    <div
      className={
        'relative border border-red-500/40 bg-black/40 backdrop-blur-sm rounded-lg ' +
        glowClasses[glow] +
        ' ' +
        className
      }
      style={{
        boxShadow: `var(--plasma-glow-shadow, 0 0 20px rgba(255, 0, 60, 0.5))`,
        borderColor: 'var(--plasma-primary, #ff003c)',
        backgroundColor: 'var(--plasma-bg, #050505)',
      }}
    >
      {children}
    </div>
  );
};

export default NeonBorder;