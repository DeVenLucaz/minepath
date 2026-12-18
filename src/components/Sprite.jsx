import { SPRITE_SHEETS } from '../assets/sprites/manifest';

/**
 * Crisp percentage-sliced CSS spritesheet component.
 * Scales smoothly to any container size with zero SVG distortion.
 * @param {{ sheet: string, frame: string, size?: number | string, className?: string, style?: import('react').CSSProperties, alt?: string, flipX?: boolean }} props
 */
export function Sprite({
  sheet,
  frame,
  size = 48,
  className = '',
  style = {},
  alt = '',
  flipX = false,
  ...rest
}) {
  const cfg = SPRITE_SHEETS[sheet];
  if (!cfg) return null;
  const coords = cfg.frames[frame] || Object.values(cfg.frames)[0] || [0, 0];
  const [col, row] = coords;
  const xPct = cfg.cols > 1 ? (col / (cfg.cols - 1)) * 100 : 0;
  const yPct = cfg.rows > 1 ? (row / (cfg.rows - 1)) * 100 : 0;
  const dim = typeof size === 'number' ? `${size}px` : size;

  return (
    <span
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      className={`sprite-cell inline-block shrink-0 select-none ${className}`}
      style={{
        width: dim,
        height: dim,
        aspectRatio: '1 / 1',
        backgroundImage: `url("${cfg.src}")`,
        backgroundSize: `${cfg.cols * 100}% ${cfg.rows * 100}%`,
        backgroundPosition: `${xPct}% ${yPct}%`,
        backgroundRepeat: 'no-repeat',
        transform: flipX ? 'scaleX(-1)' : undefined,
        ...style,
      }}
      {...rest}
    />
  );
}

/**
 * Play Store cartoon title emblem inspired by app-icons/icon.png.
 */
export function MinePathLogo({ size = 'md' }) {
  const isCompact = size === 'sm';
  return (
    <div className={`mp-logo ${isCompact ? 'mp-logo--sm' : ''}`}>
      <div className="mp-logo-crest" aria-hidden="true">
        <svg viewBox="0 0 64 28" width={isCompact ? 38 : 50} height={isCompact ? 17 : 22}>
          <path
            d="M8 25 C4 13, 16 4, 24 11 C27 3, 41 3, 43 12 C51 6, 61 14, 54 25 Z"
            fill="url(#mpCombGrad)"
            stroke="#3B180C"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <defs>
            <linearGradient id="mpCombGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF7A3D" />
              <stop offset="100%" stopColor="#E11D48" />
            </linearGradient>
          </defs>
        </svg>
      </div>
      <h1 className="mp-logo-word" aria-label="MINEPATH">
        MINEPATH
      </h1>
    </div>
  );
}

/**
 * Shared animated iris-glance + top-down eyelid-blink overlay for chicken skins and pets.
 * Uses a fixed iris mask (prevents edge crescent artifacts) and a top-anchored lid inside overflow-hidden bounds.
 * @param {{ sheet: string, frame: string, eyes?: { lidColor: string, irisColor?: string, l: { cx: number, cy: number, rx: number, ry: number, icx: number, icy: number, irx: number, iry: number }, r: { cx: number, cy: number, rx: number, ry: number, icx: number, icy: number, irx: number, iry: number } } | null, isPet?: boolean }} props
 */
export function CharacterEyes({ sheet, frame, eyes, isPet = false }) {
  if (!eyes) return null;
  const irisBack = eyes.irisColor || '#26140C';
  const glanceClass = `mp-rig-layer mp-eye-glance ${isPet ? 'mp-eye-glance--pet' : ''}`;
  const lidClass = `mp-eyelid ${isPet ? 'mp-eyelid--pet' : ''}`;

  return (
    <div className="mp-eyes-layer" aria-hidden="true">
      {[eyes.l, eyes.r].map((eye, idx) => (
        <div
          key={`iris-${idx}`}
          className="mp-rig-layer mp-eye-iris-clip"
          style={{
            clipPath: `ellipse(${eye.irx}% ${eye.iry}% at ${eye.icx}% ${eye.icy}%)`,
            background: irisBack,
            zIndex: 4,
          }}
        >
          <Sprite sheet={sheet} frame={frame} size="100%" className={glanceClass} />
        </div>
      ))}
      {[eyes.l, eyes.r].map((eye, idx) => (
        <div
          key={`lidbox-${idx}`}
          className="mp-eye-lid-box"
          style={{
            left: `${eye.cx}%`,
            top: `${eye.cy}%`,
            width: `${eye.rx * 2.04}%`,
            height: `${eye.ry * 2.04}%`,
          }}
        >
          <span className={lidClass} style={{ background: eyes.lidColor }} />
        </div>
      ))}
    </div>
  );
}
