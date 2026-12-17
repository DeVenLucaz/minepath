import { Sprite, CharacterEyes } from './Sprite';
import { PETS } from '../data/pets';

const PET_RIGS = {
  chick_yellow: {
    bodyClip: 'polygon(0% 0%, 100% 0%, 100% 100%, 67% 100%, 67% 83%, 30% 83%, 30% 100%, 0% 100%)',
    legL: { clip: 'polygon(30% 80%, 49% 80%, 49% 100%, 30% 100%)', origin: '39% 83%' },
    legR: { clip: 'polygon(50% 80%, 67% 80%, 67% 100%, 50% 100%)', origin: '56% 83%' },
    eyes: {
      lidColor: '#FDDB59',
      l: { cx: 49.2, cy: 35.2, rx: 6.4, ry: 7.2 },
      r: { cx: 66.5, cy: 35.2, rx: 6.0, ry: 6.8 },
    },
  },
  chick_blue: {
    bodyClip: 'polygon(0% 0%, 100% 0%, 100% 100%, 66% 100%, 66% 82%, 28% 82%, 28% 100%, 0% 100%)',
    legL: { clip: 'polygon(28% 79%, 48% 79%, 48% 100%, 28% 100%)', origin: '40% 82%' },
    legR: { clip: 'polygon(49% 79%, 66% 79%, 66% 100%, 49% 100%)', origin: '54% 82%' },
    eyes: {
      lidColor: '#6BC1EE',
      l: { cx: 36.2, cy: 32.8, rx: 6.5, ry: 7.2 },
      r: { cx: 53.2, cy: 33.2, rx: 6.3, ry: 7.0 },
    },
  },
  chick_ninja: {
    bodyClip: 'polygon(0% 0%, 100% 0%, 100% 100%, 70% 100%, 70% 87%, 31% 87%, 31% 100%, 0% 100%)',
    legL: { clip: 'polygon(31% 84%, 49% 84%, 49% 100%, 31% 100%)', origin: '43% 87%' },
    legR: { clip: 'polygon(50% 84%, 70% 84%, 70% 100%, 50% 100%)', origin: '58% 87%' },
    eyes: {
      lidColor: '#FFFFFF',
      scleraColor: '#FFFFFF',
      l: { cx: 42.5, cy: 34.2, rx: 6.8, ry: 7.6 },
      r: { cx: 62.0, cy: 34.2, rx: 6.6, ry: 7.4 },
    },
  },
  sparky: {
    bodyClip:
      'polygon(0% 0%, 100% 0%, 100% 55%, 69% 55%, 69% 87%, 100% 87%, 100% 100%, 58% 100%, 58% 80%, 26% 80%, 26% 100%, 0% 100%)',
    tailClip: 'polygon(67% 54%, 100% 54%, 100% 88%, 67% 88%)',
    tailOrigin: '70% 79%',
    tailClass: 'mp-tail-sparky',
    legL: { clip: 'polygon(26% 76%, 41% 76%, 41% 100%, 26% 100%)', origin: '34% 80%' },
    legR: { clip: 'polygon(42% 76%, 58% 76%, 58% 100%, 42% 100%)', origin: '48% 80%' },
    eyes: {
      lidColor: '#ECA253',
      l: { cx: 34.2, cy: 34.0, rx: 7.4, ry: 8.2 },
      r: { cx: 53.8, cy: 34.0, rx: 7.4, ry: 8.2 },
    },
  },
  bunn_bunn: {
    bodyClip: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 87%, 25% 87%, 25% 60%, 0% 60%)',
    tailClip: 'polygon(0% 59%, 28% 59%, 28% 88%, 0% 88%)',
    tailOrigin: '26% 74%',
    tailClass: 'mp-tail-bunn',
    eyes: {
      lidColor: '#FDD8D6',
      l: { cx: 47.2, cy: 44.2, rx: 6.0, ry: 6.6 },
      r: { cx: 68.5, cy: 44.2, rx: 5.6, ry: 6.2 },
    },
  },
};

/**
 * @param {{ petId?: string | null, size?: number | string, className?: string, animClass?: string, mood?: string, flipX?: boolean }} props
 */
export default function PetSVG({
  petId,
  size = 60,
  className = '',
  animClass = '',
  mood = 'normal',
  flipX = false,
}) {
  if (!petId) return null;
  const known = PETS.some((p) => p.id === petId);
  if (!known) return null;

  const isDefeat = mood === 'sad';
  const moodClass =
    mood === 'happy'
      ? 'mp-pet--happy'
      : isDefeat
      ? 'mp-pet--sad'
      : `mp-pet--idle mp-live-pet--${petId}`;

  const rig = !isDefeat ? PET_RIGS[petId] : null;

  return (
    <div
      className={`mp-pet-wrap inline-flex items-center justify-center select-none ${moodClass} ${animClass} ${className}`}
      style={{ width: size, height: size }}
    >
      <div
        className="mp-live-stage relative w-full h-full flex items-center justify-center"
        style={{ transform: flipX ? 'scaleX(-1)' : undefined }}
      >
        {rig ? (
          <>
            {rig.legL && (
              <Sprite
                sheet="pets"
                frame={petId}
                size="100%"
                className="mp-pet-sprite mp-rig-layer mp-leg-l"
                style={{ clipPath: rig.legL.clip, transformOrigin: rig.legL.origin, zIndex: 1 }}
              />
            )}
            {rig.legR && (
              <Sprite
                sheet="pets"
                frame={petId}
                size="100%"
                className="mp-pet-sprite mp-rig-layer mp-leg-r"
                style={{ clipPath: rig.legR.clip, transformOrigin: rig.legR.origin, zIndex: 1 }}
              />
            )}
            <Sprite
              sheet="pets"
              frame={petId}
              size="100%"
              className="mp-pet-sprite mp-rig-layer"
              style={{ clipPath: rig.bodyClip, zIndex: 2 }}
              alt={petId}
            />
            {rig.tailClip && (
              <Sprite
                sheet="pets"
                frame={petId}
                size="100%"
                className={`mp-pet-sprite mp-rig-layer ${rig.tailClass}`}
                style={{ clipPath: rig.tailClip, transformOrigin: rig.tailOrigin, zIndex: 3 }}
              />
            )}
            <CharacterEyes sheet="pets" frame={petId} eyes={rig.eyes} isPet />
          </>
        ) : (
          <Sprite
            sheet="pets"
            frame={petId}
            size="100%"
            className="mp-pet-sprite"
            alt={petId}
          />
        )}
      </div>
    </div>
  );
}
