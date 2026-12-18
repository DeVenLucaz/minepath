import { Sprite, CharacterEyes } from './Sprite';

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
  classic: {
    bodyClip:
      'polygon(0% 0%, 100% 0%, 100% 100%, 72% 100%, 71% 83.6%, 60% 84.4%, 50% 85.2%, 40% 84.4%, 34% 82.8%, 32% 100%, 0% 100%)',
    legL: { clip: 'polygon(32.8% 80.9%, 51.2% 80.9%, 52.3% 100%, 32% 100%)', origin: '43% 84%' },
    legR: { clip: 'polygon(51.6% 80.9%, 71.9% 80.9%, 71.9% 100%, 52.7% 100%)', origin: '59% 84%' },
    eyes: {
      lidColor: '#F7CC1B',
      irisColor: '#26140C',
      l: { cx: 50.8, cy: 31.3, rx: 4.1, ry: 4.2, icx: 51.0, icy: 31.3, irx: 2.5, iry: 2.8 },
      r: { cx: 66.8, cy: 30.8, rx: 4.0, ry: 4.1, icx: 66.8, icy: 30.8, irx: 2.3, iry: 2.7 },
    },
  },
  space: {
    bodyClip:
      'polygon(0% 0%, 100% 0%, 100% 100%, 72.7% 100%, 71.9% 80.5%, 60.2% 82%, 50% 82.8%, 39.8% 82%, 30.9% 80.5%, 28.9% 100%, 0% 100%)',
    legL: { clip: 'polygon(29.7% 77.7%, 51.2% 77.7%, 52.3% 100%, 28.9% 100%)', origin: '41.4% 81.2%' },
    legR: { clip: 'polygon(51.6% 77.7%, 72.7% 77.7%, 72.7% 100%, 52.7% 100%)', origin: '61.7% 81.2%' },
    eyes: {
      lidColor: '#F2C932',
      irisColor: '#26140C',
      l: { cx: 50.0, cy: 33.8, rx: 4.0, ry: 4.2, icx: 50.6, icy: 34.0, irx: 2.2, iry: 2.7 },
      r: { cx: 64.6, cy: 33.8, rx: 3.8, ry: 4.2, icx: 64.8, icy: 34.0, irx: 2.1, iry: 2.7 },
    },
  },
  ninja: {
    bodyClip:
      'polygon(0% 0%, 100% 0%, 100% 100%, 71.9% 100%, 69.9% 82.4%, 58.6% 84%, 50% 84%, 41% 83.2%, 35.2% 82%, 32.8% 100%, 0% 100%, 0% 42%, 33% 42%, 33% 14%, 0% 14%)',
    tailClip: 'polygon(0% 13%, 36% 13%, 36% 43%, 0% 43%)',
    tailOrigin: '34% 24%',
    tailClass: 'mp-tail-ninja',
    legL: { clip: 'polygon(33.2% 79.7%, 51.2% 79.7%, 52.3% 100%, 32.4% 100%)', origin: '43.8% 83.2%' },
    legR: { clip: 'polygon(51.6% 79.7%, 71.9% 79.7%, 71.9% 100%, 52.7% 100%)', origin: '59.4% 83.2%' },
    eyes: {
      lidColor: '#DDA578',
      irisColor: '#26140C',
      l: { cx: 48.2, cy: 32.0, rx: 3.2, ry: 2.4, icx: 48.8, icy: 32.2, irx: 1.8, iry: 1.9 },
      r: { cx: 66.2, cy: 31.3, rx: 3.0, ry: 2.3, icx: 66.0, icy: 31.4, irx: 1.8, iry: 1.8 },
    },
  },
  royal: {
    bodyClip:
      'polygon(0% 0%, 100% 0%, 100% 100%, 71.9% 100%, 71.1% 83.2%, 59.4% 84.4%, 50% 85.2%, 40.6% 84.4%, 35.2% 82.8%, 33.2% 100%, 0% 100%)',
    legL: { clip: 'polygon(34.8% 80.5%, 53.9% 80.5%, 54.7% 100%, 34% 100%)', origin: '44.5% 84%' },
    legR: { clip: 'polygon(54.3% 80.5%, 71.9% 80.5%, 71.9% 100%, 55.1% 100%)', origin: '60.2% 84%' },
    eyes: {
      lidColor: '#8D54A1',
      irisColor: '#26140C',
      l: { cx: 52.0, cy: 35.6, rx: 3.8, ry: 4.2, icx: 52.6, icy: 35.8, irx: 2.2, iry: 2.7 },
      r: { cx: 67.4, cy: 34.8, rx: 3.8, ry: 4.2, icx: 67.4, icy: 35.0, irx: 2.1, iry: 2.7 },
    },
  },
  ghost: {
    bodyClip: 'polygon(0% 0%, 100% 0%, 100% 100%, 26% 100%, 26% 72%, 0% 72%)',
    tailClip: 'polygon(0% 71%, 29% 71%, 29% 100%, 0% 100%)',
    tailOrigin: '27% 84%',
    tailClass: 'mp-tail-ghost',
    eyes: {
      lidColor: '#9FDDF6',
      irisColor: '#38B6DF',
      l: { cx: 54.0, cy: 33.6, rx: 4.1, ry: 4.5, icx: 54.2, icy: 33.8, irx: 2.6, iry: 3.2 },
      r: { cx: 68.8, cy: 33.4, rx: 4.1, ry: 4.4, icx: 68.8, icy: 33.6, irx: 2.4, iry: 3.0 },
    },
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
  const useRig = !isDefeat && (!isClassic || frame === 'idle');
  const rig = useRig ? CHICKEN_RIGS[skinKey] : null;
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
            {rig.legL && (
              <Sprite
                sheet={sheet}
                frame={frame}
                size="100%"
                className="mp-chicken-sprite mp-rig-layer mp-leg-l"
                style={{ clipPath: rig.legL.clip, transformOrigin: rig.legL.origin, zIndex: 1 }}
              />
            )}
            {rig.legR && (
              <Sprite
                sheet={sheet}
                frame={frame}
                size="100%"
                className="mp-chicken-sprite mp-rig-layer mp-leg-r"
                style={{ clipPath: rig.legR.clip, transformOrigin: rig.legR.origin, zIndex: 1 }}
              />
            )}
            <Sprite
              sheet={sheet}
              frame={frame}
              size="100%"
              className="mp-chicken-sprite mp-rig-layer"
              style={{ clipPath: rig.bodyClip, zIndex: 2 }}
              alt={`${skinKey} chicken`}
            />
            {rig.tailClip && (
              <Sprite
                sheet={sheet}
                frame={frame}
                size="100%"
                className={`mp-chicken-sprite mp-rig-layer ${rig.tailClass}`}
                style={{ clipPath: rig.tailClip, transformOrigin: rig.tailOrigin, zIndex: 3 }}
              />
            )}
            <CharacterEyes sheet={sheet} frame={frame} eyes={rig.eyes} />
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
