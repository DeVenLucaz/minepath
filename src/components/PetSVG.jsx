import { Sprite, CharacterEyes } from './Sprite';
import { PETS } from '../data/pets';

const PET_RIGS = {
  chick_yellow: {
    bodyClip:
      'polygon(0% 0%, 100% 0%, 100% 100%, 70.3% 100%, 68.8% 82.4%, 58.6% 84%, 50% 84%, 39.8% 83.6%, 32.8% 82.4%, 30.5% 100%, 0% 100%)',
    legL: { clip: 'polygon(32% 80.1%, 52.7% 80.1%, 53.1% 100%, 31.2% 100%)', origin: '43% 83.2%' },
    legR: { clip: 'polygon(53.1% 80.1%, 70.3% 80.1%, 70.3% 100%, 53.9% 100%)', origin: '58.6% 83.2%' },
    eyes: {
      lidColor: '#F6CB4E',
      irisColor: '#2A160D',
      l: { cx: 52.0, cy: 35.8, rx: 4.8, ry: 5.0, icx: 52.2, icy: 35.8, irx: 3.6, iry: 4.0 },
      r: { cx: 68.8, cy: 35.6, rx: 4.5, ry: 4.9, icx: 68.6, icy: 35.6, irx: 3.4, iry: 3.9 },
    },
  },
  chick_blue: {
    bodyClip:
      'polygon(0% 0%, 100% 0%, 100% 100%, 68.8% 100%, 67.2% 81.6%, 56.2% 83.2%, 47.7% 83.2%, 37.1% 82%, 28.9% 81.6%, 26.6% 100%, 0% 100%)',
    legL: { clip: 'polygon(28.1% 78.5%, 51.2% 78.5%, 52% 100%, 27.3% 100%)', origin: '40.6% 82.4%' },
    legR: { clip: 'polygon(51.6% 78.5%, 68.8% 78.5%, 68.8% 100%, 52.3% 100%)', origin: '56.6% 82.4%' },
    eyes: {
      lidColor: '#6CB8DC',
      irisColor: '#163D5C',
      l: { cx: 31.8, cy: 33.0, rx: 3.8, ry: 4.5, icx: 32.0, icy: 33.2, irx: 2.7, iry: 3.4 },
      r: { cx: 47.8, cy: 33.8, rx: 4.4, ry: 4.7, icx: 47.6, icy: 34.0, irx: 3.1, iry: 3.5 },
    },
  },
  chick_ninja: {
    bodyClip:
      'polygon(0% 0%, 100% 0%, 100% 100%, 74.2% 100%, 72.7% 86.7%, 59.4% 87.9%, 50% 87.9%, 38.7% 87.5%, 28.9% 86.3%, 27.3% 100%, 0% 100%)',
    legL: { clip: 'polygon(28.1% 84%, 51.6% 84%, 52.3% 100%, 27.3% 100%)', origin: '42.2% 87.5%' },
    legR: { clip: 'polygon(52% 84%, 74.2% 84%, 74.2% 100%, 52.7% 100%)', origin: '60.2% 87.5%' },
    eyes: {
      lidColor: '#DCE4EE',
      irisColor: '#1F2937',
      l: { cx: 45.2, cy: 33.2, rx: 4.9, ry: 5.1, icx: 45.6, icy: 33.4, irx: 3.4, iry: 3.9 },
      r: { cx: 64.4, cy: 32.8, rx: 4.6, ry: 5.0, icx: 64.4, icy: 33.0, irx: 3.3, iry: 3.8 },
    },
  },
  sparky: {
    bodyClip: 'polygon(0% 0%, 100% 0%, 100% 55%, 69% 55%, 69% 87%, 100% 87%, 100% 100%, 0% 100%)',
    tailClip: 'polygon(67% 54%, 100% 54%, 100% 88%, 67% 88%)',
    tailOrigin: '70% 79%',
    tailClass: 'mp-tail-sparky',
    eyes: {
      lidColor: '#E09850',
      irisColor: '#2E170D',
      l: { cx: 32.8, cy: 34.2, rx: 4.8, ry: 5.0, icx: 33.2, icy: 34.4, irx: 3.4, iry: 3.8 },
      r: { cx: 51.4, cy: 34.0, rx: 5.0, ry: 5.0, icx: 51.2, icy: 34.2, irx: 3.5, iry: 3.8 },
    },
  },
  bunn_bunn: {
    bodyClip: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 87%, 25% 87%, 25% 60%, 0% 60%)',
    tailClip: 'polygon(0% 59%, 28% 59%, 28% 88%, 0% 88%)',
    tailOrigin: '26% 74%',
    tailClass: 'mp-tail-bunn',
    eyes: {
      lidColor: '#F3C4B2',
      irisColor: '#2E1510',
      l: { cx: 49.4, cy: 44.6, rx: 4.7, ry: 5.1, icx: 49.8, icy: 44.6, irx: 3.1, iry: 3.7 },
      r: { cx: 68.4, cy: 44.2, rx: 4.7, ry: 5.1, icx: 68.2, icy: 44.2, irx: 3.1, iry: 3.7 },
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
