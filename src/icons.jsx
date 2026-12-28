const paths = {
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM12 7v6M12 16h.01',
  home: 'M3 11l9-8 9 8M5 10v11h14V10M10 21v-6h4v6',
  bell: 'M6 17V10a6 6 0 0 1 12 0v7l2 1H4zM10 21h4',
  help: 'M4 14v-2a8 8 0 0 1 16 0v6c0 2-2 3-6 3M4 12h3v6H4zM17 12h3v6h-3z',
  gear: 'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3',
  logout: 'M10 4H4v16h6M9 12h12M17 8l4 4-4 4',
  check: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM8 12l3 3 5-6',
  alert: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  menu: 'M4 6h16M4 12h16M4 18h16',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  eyeOff: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM4 3l16 18',
  shieldLock: 'M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5zM8.500 11h7v6h-7zM10 11V9a2 2 0 0 1 4 0v2',
  docSearch: 'M11 21H4V3h10l4 4v3M8 8h5M8 12h3M19 15.500a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0zM18 18l3 3',
  shield: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5zM8 12l3 3 5-6',
  search: 'M12 2l9 3v6c0 5-4 9-9 11-5-2-9-6-9-11V5zM14 10.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM13 13l4 4',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21c0-5 3.5-8 8-8s8 3 8 8z',
  chip: 'M6 6h12v12H6zM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4M9 15l1.8-6 1.8 6M9.5 13h2.6M15 9v6',
  network: 'M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M12 9V4M9.5 13.5L5 18M14.5 13.5L19 18M12 3h.01M4 19h.01M20 19h.01',
  report: 'M5 3h10l4 4v5M5 3v18h7M8 8h6M8 12h6M8 16h3M14 18l2.5 2.5L21 16',
  plus: 'M6 2h8l5 5v15H6zM14 2v5h5M12.5 11v7M9 14.5h7',
  upload: 'M7 18H6a4 4 0 0 1-.5-8A6.500 6.500 0 0 1 18 9a4.500 4.500 0 0 1 0 9h-1M12 21v-9M8.500 15L12 11.500l3.500 3.500',
  clock: 'M21 12a9 9 0 1 1-3-6.700M18 2v4h-4M12 7v5l4 2',
};
export default function Icon({ name, className = '' }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
