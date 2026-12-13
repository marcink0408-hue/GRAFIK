import React from 'react';

/**
 * GlowEffect – abstrakcyjne poświaty w tle, imitujące energię plasma.
 * Można umieszczać za elementami overlay, aby nadać głębi i klimatu.
 */
interface GlowEffectProps {
  className?: string;
  color?: string;
  style?: React.CSSProperties;
}

export const GlowEffect = ({
  className = '',
  color = '#ff003c',
  style,
}: GlowEffectProps): React.JSX.Element => {
  return (
    <div
      className={`absolute rounded-full blur-[120px] opacity-30 animate-plasma-glow ${className}`}
      style={{
        width: '300px',
        height: '300px',
        backgroundColor: color,
        filter: 'blur(80px)',
        ...style,
      }}
    />
  );
};

export default GlowEffect;