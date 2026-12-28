const Svg = ({ children, size = 24, ...p }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
    {children}
  </svg>
);
export const User = (p) => <Svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.5-6 8-6s8 2 8 6" /></Svg>;
export const Lock = (p) => <Svg {...p}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /></Svg>;
export const Eye = (p) => <Svg {...p}><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></Svg>;
export const EyeOff = (p) => <Svg {...p}><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" /><circle cx="12" cy="12" r="3" /><path d="M4 4l16 16" /></Svg>;
export const Shield = (p) => <Svg {...p}><path d="M12 3l8 3v5c0 5-3.5 8.5-8 10-4.5-1.500-8-5-8-10V6z" /><path d="M8.500 12l2.500 2.500 4.500-5" /></Svg>;
export const Chip = (p) => <Svg {...p}><rect x="6" y="6" width="12" height="12" rx="2" /><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" /><path d="M9 15l2-6 2 6M9.700 13h2.600M15 9v6" /></Svg>;
export const Network = (p) => <Svg {...p}><circle cx="12" cy="5" r="2.500" /><circle cx="5" cy="18" r="2.500" /><circle cx="19" cy="18" r="2.500" /><circle cx="12" cy="13" r="2" /><path d="M12 7.500V11M10.500 14.500L7 16.500M13.500 14.500l3.500 2" /></Svg>;
export const Report = (p) => <Svg {...p}><path d="M6 3h9l4 4v14H6z" /><path d="M15 3v4h4M9 9h3M9 12h7" /><path d="M9 16.500l2 2 4-4" /></Svg>;
