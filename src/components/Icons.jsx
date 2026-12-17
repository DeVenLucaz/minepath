const baseProps = {
  xmlns: 'http://www.w3.org/2000/svg',
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.2,
  strokeLinecap: /** @type {'round'} */ ('round'),
  strokeLinejoin: /** @type {'round'} */ ('round'),
  className: 'w-6 h-6 inline-block shrink-0',
};

function makeIcon(renderPaths) {
  return function Icon({ className = '', size = 24, style = {}, ...rest }) {
    return (
      <svg
        {...baseProps}
        className={`${baseProps.className} ${className}`}
        style={{ width: size, height: size, ...style }}
        {...rest}
      >
        {renderPaths()}
      </svg>
    );
  };
}

export const SeedIcon = makeIcon(() => (
  <>
    <path d="M12 2c0 0-4 4.5-4 8.5c0 3 2.5 5.5 4 5.5s4-2.5 4-5.5C16 6.5 12 2 12 2z" />
    <path d="M12 2v14" />
    <path d="M12 6c1.5 1.5 3 2 3 3" />
    <path d="M12 9c-1.5 1.5-3 2-3 3" />
    <path d="M12 12c1.5 1.5 3 2 3 3" />
    <path d="M12 16v6" />
  </>
));

export const SettingsIcon = makeIcon(() => (
  <>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </>
));

export const PlayIcon = makeIcon(() => <polygon points="5 3 19 12 5 21 5 3" />);

export const DailyIcon = makeIcon(() => (
  <>
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
    <circle cx="8" cy="14" r="1" />
    <circle cx="12" cy="14" r="1" />
    <circle cx="16" cy="14" r="1" />
    <circle cx="8" cy="18" r="1" />
    <circle cx="12" cy="18" r="1" />
    <circle cx="16" cy="18" r="1" />
  </>
));

export const EndlessIcon = makeIcon(() => (
  <>
    <path d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8z" />
  </>
));

export const HubIcon = makeIcon(() => (
  <>
    <path d="M3 21h18" />
    <path d="M5 21V7l7-4 7 4v14" />
    <path d="M9 21v-6a3 3 0 0 1 6 0v6" />
    <line x1="9" y1="7" x2="15" y2="7" />
    <line x1="9" y1="11" x2="15" y2="11" />
  </>
));

export const ShopIcon = makeIcon(() => (
  <>
    <circle cx="9" cy="21" r="1" />
    <circle cx="20" cy="21" r="1" />
    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
  </>
));

export const SkillIcon = makeIcon(() => (
  <>
    <circle cx="12" cy="5" r="3" />
    <circle cx="5" cy="19" r="3" />
    <circle cx="19" cy="19" r="3" />
    <path d="M12 8v8M12 16l-7 3M12 16l7 3" />
  </>
));

export const FeatIcon = makeIcon(() => (
  <>
    <path d="M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z" />
    <path d="M8.21 13.89L7 23l5-3 5 3-1.21-9.12" />
  </>
));

export const BackIcon = makeIcon(() => (
  <>
    <line x1="19" y1="12" x2="5" y2="12" />
    <polyline points="12 19 5 12 12 5" />
  </>
));

export const ClockIcon = makeIcon(() => (
  <>
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </>
));

export const ShieldIcon = makeIcon(() => (
  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
));

export const MagnetIcon = makeIcon(() => (
  <path d="M18 10a6 6 0 0 0-12 0v8a2 2 0 0 0 2 2h2V12H8v-2a4 4 0 0 1 8 0v2h-2v8h2a2 2 0 0 0 2-2v-8z" />
));

export const SlowMoIcon = makeIcon(() => (
  <>
    <circle cx="12" cy="12" r="10" />
    <path d="M8 12h8" />
    <path d="M12 8v8" />
    <circle cx="12" cy="12" r="6" strokeDasharray="3,3" />
  </>
));

export const RevealIcon = makeIcon(() => (
  <>
    <circle cx="12" cy="12" r="10" />
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </>
));

export const DoubleScoreIcon = makeIcon(() => (
  <>
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    <path d="M9.5 13.5l5-3" />
  </>
));

export const LockIcon = makeIcon(() => (
  <>
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </>
));

export const HelpIcon = makeIcon(() => (
  <>
    <circle cx="12" cy="12" r="10" />
    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </>
));

export const ReloadIcon = makeIcon(() => (
  <>
    <path d="M23 4v6h-6" />
    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
  </>
));

export const HomeIcon = makeIcon(() => (
  <>
    <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </>
));

export const CrownIcon = makeIcon(() => (
  <>
    <path d="M2 4l3 12h14l3-12-6 7-4-7-4 7-6-7z" />
    <path d="M5 20h14" />
  </>
));

export const MineIcon = makeIcon(() => (
  <>
    <circle cx="12" cy="12" r="7" />
    <line x1="12" y1="1" x2="12" y2="4" />
    <line x1="12" y1="20" x2="12" y2="23" />
    <line x1="1" y1="12" x2="4" y2="12" />
    <line x1="20" y1="12" x2="23" y2="12" />
    <line x1="4.22" y1="4.22" x2="6.34" y2="6.34" />
    <line x1="17.66" y1="17.66" x2="19.78" y2="19.78" />
    <line x1="4.22" y1="19.78" x2="6.34" y2="17.66" />
    <line x1="17.66" y1="4.22" x2="19.78" y2="6.34" />
  </>
));

export const GoalIcon = makeIcon(() => (
  <>
    <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
    <line x1="4" y1="22" x2="4" y2="15" />
  </>
));

export const SkullIcon = makeIcon(() => (
  <>
    <circle cx="9" cy="12" r="1.5" />
    <circle cx="15" cy="12" r="1.5" />
    <path d="M12 2a8 8 0 0 0-8 8v3a4 4 0 0 0 4 4h8a4 4 0 0 0 4-4v-3a8 8 0 0 0-8-8z" />
    <path d="M16 22v-2a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v2" />
  </>
));

export const AlertIcon = makeIcon(() => (
  <>
    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
    <line x1="12" y1="9" x2="12" y2="13" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </>
));

export const CheckIcon = makeIcon(() => <polyline points="20 6 9 17 4 12" />);

export const TorchIcon = makeIcon(() => (
  <>
    <path d="M12 2a4 4 0 0 0-4 4c0 3 4 6 4 6s4-3 4-6a4 4 0 0 0-4-4z" />
    <path d="M9 16h6v4H9z" />
    <path d="M12 12v4" />
  </>
));

export const DiskIcon = makeIcon(() => (
  <>
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="3" />
  </>
));

export const FoxIcon = makeIcon(() => (
  <>
    <path d="M20 9v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9M12 13V9" />
    <path d="M4 9l8 4 8-4-4-5H8L4 9z" />
  </>
));

export const ScrambleIcon = makeIcon(() => (
  <>
    <path d="M18 8h-4a5 5 0 0 0-5 5v3a5 5 0 0 1-5 5H3" />
    <path d="M6 8h4a5 5 0 0 1 5 5v3a5 5 0 0 0 5 5h1" />
    <polyline points="15 5 18 8 15 11" />
    <polyline points="9 21 6 18 9 15" />
  </>
));

export const MusicIcon = makeIcon(() => (
  <>
    <path d="M9 18V5l12-2v13M9 9l12-2" />
    <circle cx="6" cy="18" r="3" />
    <circle cx="18" cy="16" r="3" />
  </>
));

export const SfxIcon = makeIcon(() => (
  <>
    <rect x="2" y="9" width="4" height="6" rx="1" />
    <path d="M6 9l8-5v16l-8-5" />
    <path d="M18 8c1 1.5 1 6.5 0 8" />
  </>
));

export const BellIcon = makeIcon(() => (
  <>
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
  </>
));

export const VibeIcon = makeIcon(() => (
  <>
    <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
    <line x1="12" y1="18" x2="12.01" y2="18" />
    <path d="M1 8c.5 1 1 2.5.5 4S.5 14.5 1 16M23 8c-.5 1-1 2.5-.5 4s.5 2.5-.5 4" />
  </>
));

export const GraduationIcon = makeIcon(() => (
  <>
    <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
    <path d="M6 12v5c0 2 2.7 3.5 6 3.5s6-1.5 6-3.5v-5" />
  </>
));

export const TrashIcon = makeIcon(() => (
  <>
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    <line x1="10" y1="11" x2="10" y2="17" />
    <line x1="14" y1="11" x2="14" y2="17" />
  </>
));

export const PawIcon = makeIcon(() => (
  <>
    <circle cx="12" cy="14" r="4" />
    <circle cx="6.5" cy="8.5" r="2.5" />
    <circle cx="10" cy="5" r="2" />
    <circle cx="14" cy="5" r="2" />
    <circle cx="17.5" cy="8.5" r="2.5" />
  </>
));

export const StarIcon = makeIcon(() => (
  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
));

export const EggIcon = makeIcon(() => (
  <path d="M12 2C8 2 5 7 5 12s3 10 7 10 7-5 7-10S16 2 12 2z" />
));

export const GemIcon = makeIcon(() => (
  <>
    <polygon points="6 3 18 3 22 8 12 21 2 8 6 3" />
    <line x1="2" y1="8" x2="22" y2="8" />
    <line x1="12" y1="21" x2="6" y2="3" />
    <line x1="12" y1="21" x2="18" y2="3" />
  </>
));

export const GiftIcon = makeIcon(() => (
  <>
    <rect x="3" y="8" width="18" height="4" />
    <path d="M12 8V22M19 12v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-8" />
    <path d="M12 8H7.5a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8z" />
    <path d="M12 8h4.5a2.5 2.5 0 0 0 0-5C13 3 12 8 12 8z" />
  </>
));

export const CarouselIcon = makeIcon(() => (
  <>
    <path d="M3 21h18M12 2v19" />
    <path d="M5 7h14l-2-4H7L5 7z" />
    <circle cx="7" cy="14" r="2" />
    <circle cx="17" cy="14" r="2" />
  </>
));

export const FeatherIcon = makeIcon(() => (
  <>
    <path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z" />
    <line x1="16" y1="8" x2="2" y2="22" />
    <line x1="17.5" y1="15" x2="9" y2="15" />
  </>
));

export const FlameIcon = makeIcon(() => (
  <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
));

export const SmokeIcon = makeIcon(() => (
  <>
    <path d="M9.66 16.03a4 4 0 0 1-2.66-3.83c0-2 1.5-3.5 3.5-3.5a4.3 4.3 0 0 1 1-.1A5 5 0 0 1 21 12c0 2.2-1.8 4-4 4H9.66z" />
    <path d="M5.5 18a3 3 0 0 1-2.5-3c0-1.4 1-2.5 2.3-2.9A4 4 0 0 1 11 11.5" />
  </>
));
