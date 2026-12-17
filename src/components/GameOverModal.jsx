import { motion } from 'framer-motion';
import ChickenSVG from './ChickenSVG';
import { Sprite } from './Sprite';
import { FeatIcon, ReloadIcon, HomeIcon } from './Icons';

export default function GameOverModal({
  level,
  seeds,
  onRetry,
  onHome,
  skinId = 'classic',
  isNewRecord = false,
  reason = 'mine',
  isDaily = false,
}) {
  return (
    <motion.div
      className="modal-backdrop modal-backdrop--visible"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div
        className="modal-card modal-card--gameover"
        initial={{ scale: 0.85, opacity: 0, y: 36 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.85, opacity: 0 }}
        transition={{ type: 'spring', bounce: 0.35, duration: 0.45 }}
      >
        <div className="mo-title">
          {reason === 'timeout' ? "TIME'S UP!" : 'BOOM! OH NO!'}
        </div>

        <div className="mo-art-panel">
          <div className="mo-art-bg" />
          <ChickenSVG skinId={skinId} mood="sad" size={128} className="mo-chicken" />
          {isNewRecord && (
            <div className="mo-record-badge">
              <FeatIcon size={12} className="inline mr-1" /> NEW BEST LEVEL!
            </div>
          )}
        </div>

        <div className="mo-stats">
          <div className="flex flex-col gap-2">
            <div className="flex justify-between items-center text-sm">
              <span className="text-secondary font-bold">LEVEL REACHED</span>
              <span className="font-black text-primary">Lv. {level}</span>
            </div>
            <div className="h-px bg-white/15 my-0.5" />
            <div className="flex justify-between items-center text-sm">
              <span className="text-secondary font-bold">RUN SEEDS</span>
              <span className="font-black text-gold flex items-center gap-1.5">
                {seeds} <Sprite sheet="items" frame="seed" size={18} />
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 w-full px-5 pb-5">
          {!isDaily && (
            <button type="button" className="mo-btn mo-btn--retry" onClick={onRetry}>
              <ReloadIcon size={18} />
              <span>RETRY</span>
            </button>
          )}
          <button type="button" className="mo-btn mo-btn--home" onClick={() => onHome()}>
            <HomeIcon size={18} />
            <span>HOME</span>
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
