import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { gameStore } from '../store/gameStore';
import ChickenSVG from './ChickenSVG';
import { Sprite } from './Sprite';

export default function TutorialOverlay({ onComplete, onClose }) {
  const [step, setStep] = useState(0);

  const steps = [
    {
      title: 'Welcome, Chick!',
      text: 'The meadow is packed with hidden TNT mines! Hop safely to the checkered flag before time runs out.',
      icon: <ChickenSVG skinId="classic" mood="happy" size={88} />,
    },
    {
      title: 'Tap Adjacent & Read Numbers',
      text: 'Tap, swipe, or use Arrow / WASD keys onto adjacent stone tiles. Safe tiles show how many mines hide in the 8 surrounding tiles!',
      icon: <Sprite sheet="tiles" frame="meadow" size={80} />,
    },
    {
      title: 'Long-Press to Peek',
      text: 'Unsure about a tile? Long-press any adjacent tile to peek (-2s, or -1s with Quick Eyes) without breaking combo!',
      icon: <Sprite sheet="items" frame="reveal" size={76} />,
    },
    {
      title: 'Watch the Clock',
      text: 'Reach the flag checkpoint to earn wheat seeds, level up Feathers, and hatch companion pets in your Sanctuary!',
      icon: <Sprite sheet="items" frame="flag" size={76} />,
    },
  ];

  const finish = () => {
    gameStore.setTutorialComplete(true);
    onComplete();
  };

  const nextStep = () => {
    if (step < steps.length - 1) {
      setStep((s) => s + 1);
    } else {
      finish();
    }
  };

  return (
    <div className="tutorial-overlay">
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, scale: 0.9, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: -18 }}
          className="tutorial-card"
        >
          {onClose && (
            <button
              type="button"
              onClick={finish}
              className="self-end text-xs font-black uppercase tracking-wider text-secondary hover:text-primary mb-1"
            >
              Skip →
            </button>
          )}
          <div className="tutorial-icon flex items-center justify-center" style={{ minHeight: '92px' }}>
            {steps[step].icon}
          </div>
          <div className="tutorial-title">{steps[step].title}</div>
          <div className="tutorial-text">{steps[step].text}</div>

          <button type="button" className="mo-btn mo-btn--retry mt-4" onClick={nextStep}>
            {step === steps.length - 1 ? "LET'S PLAY!" : 'NEXT'}
          </button>

          <div className="tutorial-dots mt-5">
            {steps.map((_, i) => (
              <div key={i} className={`dot ${i === step ? 'active' : ''}`} />
            ))}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
