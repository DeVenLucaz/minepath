import { gameStore } from '../store/gameStore';
import PetSVG from './PetSVG';
import { Sprite } from './Sprite';
import { BackIcon, HelpIcon } from './Icons';

export default function TopBar({
  title,
  onBack,
  showSeeds = true,
  seeds: seedsProp = null,
  mood = 'normal',
  petOverride = undefined,
  onHelp = null,
}) {
  const seeds = seedsProp !== null ? seedsProp : gameStore.getSeeds();
  const equippedPet = petOverride !== undefined ? petOverride : gameStore.getEquippedPet();

  return (
    <div className="topbar w-full flex items-center justify-between gap-2">
      <div className="flex items-center justify-start min-w-0 shrink-0">
        <button
          type="button"
          className="topbar-back shrink-0"
          onClick={(e) => {
            e.stopPropagation();
            if (onBack) onBack();
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <BackIcon size={16} className="mr-1" />
          <span className="topbar-back-text">Back</span>
        </button>
      </div>

      <div className="flex-1 flex justify-center min-w-0 px-1">
        <div className="topbar-title truncate">{title}</div>
      </div>

      <div className="flex items-center justify-end gap-2 shrink-0">
        {showSeeds && (
          <div className="topbar-seeds">
            <Sprite sheet="items" frame="seed" size={18} />
            <span className="topbar-seeds-val">{seeds}</span>
          </div>
        )}

        {equippedPet && (
          <div className="w-9 h-9 bg-white/15 rounded-full border-2 border-amber-300/40 flex items-center justify-center overflow-hidden shadow-md">
            <PetSVG petId={equippedPet} size={30} mood={mood} />
          </div>
        )}

        {onHelp && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onHelp();
            }}
            onPointerDown={(e) => e.stopPropagation()}
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 border-2 border-white/25 flex items-center justify-center text-white shadow-md active:scale-90 transition-transform"
            aria-label="Help"
          >
            <HelpIcon size={17} />
          </button>
        )}
      </div>
    </div>
  );
}
