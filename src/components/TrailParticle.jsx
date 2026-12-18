import { TRAIL_EFFECTS } from '../data/skins';

export function TrailParticle({ x, y, trailId, index, total, particleIndex = 0 }) {
  const trailData = TRAIL_EFFECTS.find((t) => t.id === trailId);
  const colors = trailData?.particleColors || ['#FFD700', '#FFF'];
  const color = colors[(index + particleIndex) % colors.length];

  const isSparkle = trailId === 'sparkle';
  const isRainbow = trailId === 'rainbow';
  const isBubble = trailId === 'bubble';
  const isFlower = trailId === 'flower';
  const isMusic = trailId === 'music';

  const ageFactor = Math.max(0.2, index / (total || 1));
  const opacity = Math.max(0, ageFactor * 0.85);
  const baseSize = isFlower || isMusic ? 15 : isBubble ? 13 : 10;
  const size = baseSize * ageFactor;
  const rotation = (index * 20 + particleIndex * 45) % 360;

  let content = null;
  let customStyle = {};

  if (isFlower) {
    content = (
      <svg viewBox="0 0 24 24" style={{ width: size, height: size, fill: 'none', stroke: color, strokeWidth: 1.8 }}>
        <path d="M12 2 Q12 12 2 12 Q12 12 12 22 Q12 12 22 12 Q12 12 12 2 Z" />
      </svg>
    );
    customStyle = { background: 'none', transform: `rotate(${rotation}deg)` };
  } else if (isMusic) {
    content = (
      <svg viewBox="0 0 24 24" style={{ width: size, height: size, fill: 'none', stroke: color, strokeWidth: 2 }}>
        <path d="M9 17 V3 M6 17a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M9 7 C14 7 15 3 15 3" />
      </svg>
    );
    customStyle = { background: 'none', transform: `rotate(${rotation}deg)` };
  } else if (isSparkle) {
    content = (
      <svg viewBox="0 0 24 24" style={{ width: size, height: size, fill: '#FFF176' }}>
        <polygon points="12,2 14,10 22,12 14,14 12,22 10,14 2,12 10,10" />
      </svg>
    );
    customStyle = { background: 'none', transform: `rotate(${rotation}deg)` };
  } else if (isBubble) {
    customStyle = {
      background: 'rgba(255,255,255,0.18)',
      border: `1.5px solid ${color}`,
    };
  } else if (isRainbow) {
    customStyle = {
      background: color,
      boxShadow: `0 0 8px ${color}`,
    };
  } else {
    customStyle = { background: color };
  }

  return (
    <div
      className={`trail-particle trail-particle--${trailId}`}
      style={{
        left: `${x}%`,
        top: `${y}%`,
        opacity,
        width: size,
        height: size,
        borderRadius: isMusic || isFlower || isSparkle ? '0' : '50%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        ...customStyle,
      }}
    >
      {content}
    </div>
  );
}
