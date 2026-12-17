import { Sprite } from './Sprite';
import { PETS } from '../data/pets';

const PET_RIGS = {
  sparky: {
    bodyClip: 'polygon(0% 0%, 100% 0%, 100% 55%, 69% 55%, 69% 87%, 100% 87%, 100% 100%, 0% 100%)',
    tailClip: 'polygon(67% 54%, 100% 54%, 100% 88%, 67% 88%)',
    tailOrigin: '70% 79%',
    tailClass: 'mp-tail-sparky',
  },
  bunn_bunn: {
    bodyClip: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 87%, 25% 87%, 25% 60%, 0% 60%)',
    tailClip: 'polygon(0% 59%, 28% 59%, 28% 88%, 0% 88%)',
    tailOrigin: '26% 74%',
    tailClass: 'mp-tail-bunn',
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
            <Sprite
              sheet="pets"
              frame={petId}
              size="100%"
              className="mp-pet-sprite mp-rig-layer"
              style={{ clipPath: rig.bodyClip }}
              alt={petId}
            />
            <Sprite
              sheet="pets"
              frame={petId}
              size="100%"
              className={`mp-pet-sprite mp-rig-layer ${rig.tailClass}`}
              style={{ clipPath: rig.tailClip, transformOrigin: rig.tailOrigin }}
            />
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
