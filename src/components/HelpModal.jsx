import { motion } from 'framer-motion';

export default function HelpModal({ title, content = [], onClose }) {
  return (
    <motion.div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-5 bg-black/75 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="mp-help-card w-full max-w-sm overflow-hidden flex flex-col max-h-[80dvh]"
        initial={{ scale: 0.88, opacity: 0, y: 24 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.88, opacity: 0, y: 24 }}
        transition={{ type: 'spring', damping: 24, stiffness: 300 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pt-6 px-6 pb-3 border-b border-white/15">
          <h2 className="text-2xl font-display text-gold text-center uppercase tracking-wide m-0">
            {title}
          </h2>
        </div>

        <div className="px-6 py-5 space-y-4 overflow-y-auto">
          {content.map((item, idx) => (
            <div key={idx} className="space-y-1">
              <h3 className="text-xs font-black uppercase tracking-wider text-gold">
                {item.heading}
              </h3>
              <p className="text-primary/90 text-sm leading-relaxed font-medium m-0">
                {item.text}
              </p>
            </div>
          ))}
        </div>

        <div className="p-5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="mo-btn mo-btn--retry"
          >
            GOT IT!
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
