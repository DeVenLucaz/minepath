import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sprite } from './Sprite';
import { GiftIcon, GemIcon } from './Icons';

function RewardIcon({ emoji, size = 72 }) {
  if (!emoji) {
    return <GiftIcon size={size} className="text-gold mx-auto" />;
  }
  if (React.isValidElement(emoji)) {
    return emoji;
  }
  if (emoji === '🌾') {
    return <Sprite sheet="items" frame="golden_seed" size={size} />;
  }
  if (emoji === '🎁') {
    return <GiftIcon size={size} className="text-gold mx-auto" />;
  }
  if (emoji === '💎') {
    return <GemIcon size={size} className="text-accent-blue mx-auto" />;
  }
  return <span style={{ fontSize: size * 0.8 }}>{emoji}</span>;
}

export default function RewardModal({ isOpen, title, message, rewardEmoji, onConfirm }) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="modal-backdrop modal-backdrop--visible" style={{ zIndex: 1000 }}>
          <motion.div
            initial={{ scale: 0.72, opacity: 0, y: 30 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.72, opacity: 0, y: 30 }}
            transition={{ type: 'spring', bounce: 0.4, duration: 0.4 }}
            className="modal-card p-6 text-center gap-4"
          >
            <div className="flex justify-center">
              <RewardIcon emoji={rewardEmoji} size={76} />
            </div>
            <h2 className="text-2xl font-display text-gold uppercase tracking-wide m-0">
              {title || 'REWARD!'}
            </h2>
            <p className="text-sm text-primary leading-relaxed m-0 font-bold px-3">
              {message}
            </p>
            <button type="button" className="mo-btn mo-btn--retry" onClick={onConfirm}>
              AWESOME!
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
