import { Sprite } from './Sprite';

const HERO_FRAME_BY_MOOD = {
  normal: 'idle',
  idle: 'idle',
  moving: 'hop',
  hop: 'hop',
  happy: 'celebrate',
  celebrate: 'celebrate',
  sad: 'dizzy',
  scared: 'dizzy',
  explode: 'dizzy',
  death: 'dizzy',
};

/**
 * @param {{ skinId?: string, mood?: string, size?: number | string, className?: string, animClass?: string, focus?: string | null, isGolden?: boolean }} props
 */
export default function ChickenSVG({
  skinId = 'classic',
  mood = 'normal',
  size = 64,
  className = '',
  animClass = '',
  focus = null,
  isGolden = false,
}) {
  const isClassic = !skinId || skinId === 'classic';
  const sheet = isClassic ? 'hero' : 'skins';
  const frame = isClassic ? HERO_FRAME_BY_MOOD[mood] || 'idle' : skinId;

  const moodClass =
    mood === 'scared'
      ? 'mp-sprite--scared'
      : mood === 'happy' || mood === 'celebrate'
      ? 'mp-sprite--happy'
      : mood === 'sad'
      ? 'mp-sprite--sad'
      : '';

  const flipX = focus === 'left';

  return (
    <div
      className={`mp-chicken-wrap relative inline-flex items-center justify-center select-none ${animClass} ${moodClass} ${isGolden ? 'mp-golden-aura' : ''} ${className}`}
      style={{ width: size, height: size }}
    >
      <Sprite
        sheet={sheet}
        frame={frame}
        size="100%"
        flipX={flipX}
        className="mp-chicken-sprite"
        alt={`${skinId} chicken`}
      />

      {mood === 'scared' && (
        <span className="mp-sweat-drop" aria-hidden="true">
          💧
        </span>
      )}

      {isGolden && (
        <>
          <span className="mp-aura-star mp-aura-star--1" aria-hidden="true">✦</span>
          <span className="mp-aura-star mp-aura-star--2" aria-hidden="true">✦</span>
          <span className="mp-aura-star mp-aura-star--3" aria-hidden="true">✧</span>
        </>
      )}
    </div>
  );
}
