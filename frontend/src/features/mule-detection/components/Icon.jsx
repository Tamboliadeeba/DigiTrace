import React from 'react';

const P = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  folder: 'M3 6h6l2 2h10v11H3z',
  bars: 'M4 20V11M10 20V5M16 20v-7M22 20H2',
  users: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2 20c0-4 3-6 7-6s7 2 7 6H2zM16 4.5a3.5 3.5 0 010 6.500M18 14.500c2.500.8 4 2.600 4 5.500h-3',
  network: 'M12 12L5 5M12 12l7-7M12 12l-7 7M12 12l7 7M5 7a2 2 0 100-4 2 2 0 000 4zM19 7a2 2 0 100-4 2 2 0 000 4zM5 21a2 2 0 100-4 2 2 0 000 4zM19 21a2 2 0 100-4 2 2 0 000 4zM12 14a2 2 0 100-4 2 2 0 000 4z',
  shield: 'M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5zM8.500 12l2.500 2.500 4.500-5',
  shieldAlert: 'M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5zM12 7v6M12 16.500v.5',
  file: 'M6 2h9l4 4v16H6zM14 2v5h5M9 12h7M9 16h7',
  bell: 'M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4.500 3.500-7 8-7s8 2.500 8 7z',
  gear: 'M12 15.500a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM10 2h4l.5 3 2 1 2.800-1.200 2 3.400L19 10v4l2.300 1.800-2 3.400L16.500 18l-2 1-.5 3h-4l-.5-3-2-1-2.800 1.200-2-3.400L5 14v-4L2.700 8.200l2-3.400L7.500 6l2-1z',
  logout: 'M10 4H4v16h6M9 12h12M17 8l4 4-4 4',
  menu: 'M3 6h18M3 12h18M3 18h18',
  search: 'M10.500 18a7.500 7.500 0 100-15 7.500 7.500 0 000 15zM16 16l5.500 5.500',
  chevron: 'M6 9l6 6 6-6',
  right: 'M9 5l7 7-7 7',
  arrow: 'M3 12h17M14 6l6 6-6 6',
  play: 'M7 4l13 8-13 8z',
  warning: 'M12 3L2 21h20zM12 10v5M12 18v.3',
  chip: 'M6 6h12v12H6zM10 10h4v4h-4zM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4',
  swap: 'M3 8h17M16 4l4 4-4 4M21 16H4M8 12l-4 4 4 4',
  brain: 'M12 4c-2-2.500-6-1-5.500 2C3.500 6.500 3 11 5 12c-2 2 0 6 3 5.500C8 21 11 21.500 12 19c1 2.500 4 2 4-1.500 3 .5 5-3.500 3-5.500 2-1 1.500-5.500-1.500-6 .5-3-3.500-4.500-5.500-2zM12 4v15M8 9.500h4M12 13.500h4',
  link: 'M9 15l6-6M10.500 6.500l2-2a4.200 4.200 0 016 6l-2 2M13.500 17.500l-2 2a4.200 4.200 0 01-6-6l2-2',
  list: 'M3 4h18v16H3zM7 9h10M7 13h10M7 17h6',
  upload: 'M12 16V4M7 9l5-5 5 5M4 17v3h16v-3',
  close: 'M5 5l14 14M19 5L5 19',
  pencil: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4',
  briefcase: 'M3 8h18v12H3zM9 8V4h6v4M3 13h18',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 018 0v4M12 15v2',
  key: 'M8 19a5 5 0 100-10 5 5 0 000 10zM12 11l9-8M17 7l3 3',
  idcard: 'M3 5h18v14H3zM8 12a2 2 0 100-4 2 2 0 000 4zM5 16c0-3 6-3 6 0M14 9h5M14 13h5',
  check: 'M12 22a10 10 0 100-20 10 10 0 000 20zM7.500 12l3 3 6-6',
  clock: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 6v6l4 2',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
  download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  calendar: 'M3 5h18v16H3zM3 10h18M8 2v5M16 2v5',
  filePlus: 'M12 22H5V2h9l5 5v5M14 2v5h5M8 10h6M8 14h4M18 15v8M14 19h8',
  fileArrow: 'M12 22H5V2h9l5 5v6M14 2v5h5M8 11h6M13 18h9M19 15l3 3-3 3',
};

export default function Icon({ name, size = 22, className = '' }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name]} />
    </svg>
  );
}
