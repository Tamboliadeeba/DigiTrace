const paths = {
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
