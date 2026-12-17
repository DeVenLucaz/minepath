import { Sprite } from './Sprite';
import { PETS } from '../data/pets';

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

  const moodClass =
    mood === 'happy'
      ? 'mp-pet--happy'
      : mood === 'sad'
      ? 'mp-pet--sad'
      : 'mp-pet--idle';

  return (
    <div
      className={`mp-pet-wrap inline-flex items-center justify-center select-none ${moodClass} ${animClass} ${className}`}
      style={{ width: size, height: size }}
    >
      <Sprite
        sheet="pets"
        frame={petId}
        size="100%"
        flipX={flipX}
        className="mp-pet-sprite"
        alt={petId}
      />
    </div>
  );
}
