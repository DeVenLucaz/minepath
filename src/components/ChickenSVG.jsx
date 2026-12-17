import { Sprite } from './Sprite';

const HERO_FRAME_BY_MOOD = {
  normal: 'idle',
  idle: 'idle',
  moving: 'hop',
  hop: 'hop',
  happy: 'celebrate',
  celebrate: 'celebrate',
  scared: 'idle',
  sad: 'dizzy',
  explode: 'dizzy',
  death: 'dizzy',
};

const CHICKEN_RIGS = {
  ghost: {
    bodyClip: 'polygon(0% 0%, 100% 0%, 100% 100%, 26% 100%, 26% 72%, 0% 72%)',
    tailClip: 'polygon(0% 71%, 29% 71%, 29% 100%, 0% 100%)',
    tailOrigin: '27% 84%',
    tailClass: 'mp-tail-ghost',
  },
  ninja: {
    bodyClip: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 42%, 33% 42%, 33% 14%, 0% 14%)',
    tailClip: 'polygon(0% 13%, 36% 13%, 36% 43%, 0% 43%)',
    tailOrigin: '34% 24%',
    tailClass: 'mp-tail-ninja',
  },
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
  const skinKey = skinId || 'classic';
  const isClassic = skinKey === 'classic';
  const sheet = isClassic ? 'hero' : 'skins';
  const frame = isClassic ? HERO_FRAME_BY_MOOD[mood] || 'idle' : skinKey;

  const isDefeat = mood === 'sad' || mood === 'explode' || mood === 'death';
  const moodClass =
    mood === 'scared'
      ? 'mp-sprite--scared'
      : mood === 'happy' || mood === 'celebrate'
      ? 'mp-sprite--happy'
      : isDefeat
      ? 'mp-sprite--sad'
      : '';

  const flipX = focus === 'left';
  const rig = !isDefeat ? CHICKEN_RIGS[skinKey] : null;
  const rigSkinClass = !isDefeat ? `mp-live-chicken--${skinKey}` : '';

  return (
    <div
      className={`mp-chicken-wrap relative inline-flex items-center justify-center select-none ${animClass} ${moodClass} ${isGolden ? 'mp-golden-aura' : ''} ${className}`}
      style={{ width: size, height: size }}
    >
      <div
        className={`mp-live-stage relative w-full h-full flex items-center justify-center ${rigSkinClass}`}
        style={{ transform: flipX ? 'scaleX(-1)' : undefined }}
      >
        {rig ? (
          <>
            <Sprite
              sheet={sheet}
              frame={frame}
              size="100%"
              className="mp-chicken-sprite mp-rig-layer"
              style={{ clipPath: rig.bodyClip }}
              alt={`${skinKey} chicken`}
            />
            <Sprite
              sheet={sheet}
              frame={frame}
              size="100%"
              className={`mp-chicken-sprite mp-rig-layer ${rig.tailClass}`}
              style={{ clipPath: rig.tailClip, transformOrigin: rig.tailOrigin }}
            />
          </>
        ) : (
          <Sprite
            sheet={sheet}
            frame={frame}
            size="100%"
            className="mp-chicken-sprite"
            alt={`${skinKey} chicken`}
          />
        )}

        {!isDefeat && skinKey === 'ghost' && (
          <div className="mp-ghost-wisps" aria-hidden="true">
            <span className="mp-ghost-wisp mp-ghost-wisp--1" />
            <span className="mp-ghost-wisp mp-ghost-wisp--2" />
          </div>
        )}

        {!isDefeat && skinKey === 'space' && (
          <div className="mp-space-glint" aria-hidden="true" />
        )}

        {!isDefeat && skinKey === 'royal' && (
          <span className="mp-royal-glint" aria-hidden="true">✦</span>
        )}
      </div>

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
