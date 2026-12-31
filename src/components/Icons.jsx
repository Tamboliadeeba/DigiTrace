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
export const Home = (p) => <Svg {...p}><path d="M3 11l9-8 9 8M5 10v11h5v-6h4v6h5V10" /></Svg>;
export const Doc = (p) => <Svg {...p}><path d="M6 3h9l4 4v14H6zM15 3v4h4M9 11h7M9 14h7M9 17h5" /></Svg>;
export const Cloud = (p) => <Svg {...p}><path d="M7 18a5 5 0 01-.5-10A6 6 0 0118 9a4.500 4.500 0 010 9h-2M12 21v-9M8.500 15.500L12 12l3.500 3.500" /></Svg>;
export const Bell = (p) => <Svg {...p}><path d="M6 10a6 6 0 0112 0c0 6 2 7 2 7H4s2-1 2-7M10 21h4" /></Svg>;
export const Help = (p) => <Svg {...p}><path d="M4 14v-2a8 8 0 0116 0v2" /><rect x="3" y="13" width="4" height="6" rx="1.500" /><rect x="17" y="13" width="4" height="6" rx="1.500" /><path d="M19 19c0 2-3 2.500-6 2.500" /></Svg>;
export const Gear = (p) => <Svg {...p}><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" /><circle cx="12" cy="12" r="7" /></Svg>;
export const Logout = (p) => <Svg {...p}><path d="M14 4H5v16h9M10 12h11M18 8l4 4-4 4" /></Svg>;
export const Menu = (p) => <Svg {...p}><path d="M4 6h16M4 12h16M4 18h16" /></Svg>;
export const Search = (p) => <Svg {...p}><circle cx="11" cy="11" r="7" /><path d="M16 16l5 5" /></Svg>;
export const Card = (p) => <Svg {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h4" /></Svg>;
export const Rupee = (p) => <Svg {...p}><path d="M7 4h11M7 9h11M7 4h3c6 0 6 10 0 10H7l9 7" /></Svg>;
export const Calendar = (p) => <Svg {...p}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></Svg>;
export const Bank = (p) => <Svg {...p}><path d="M3 9l9-6 9 6zM5 11v7M10 11v7M14 11v7M19 11v7M3 21h18" /></Svg>;
export const Save = (p) => <Svg {...p}><path d="M4 4h13l3 3v13H4zM8 4v5h7V4M8 20v-6h8v6" /></Svg>;
export const Send = (p) => <Svg {...p}><path d="M21 3L3 10l7 3 3 8zM10 13l11-10" /></Svg>;
export const Clock = (p) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.500 2" /></Svg>;
export const Check = (p) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M8 12.500l3 3 5-6" /></Svg>;
export const Cross = (p) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M9 9l6 6M15 9l-6 6" /></Svg>;
export const Warning = (p) => <Svg {...p}><path d="M12 3l10 18H2zM12 10v5M12 18v.500" /></Svg>;
export const Image = (p) => <Svg {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.500" cy="10" r="1.500" /><path d="M4 18l6-6 4 4 3-3 4 4" /></Svg>;
export const Folder = (p) => <Svg {...p}><path d="M3 6h6l2 3h10v10H3z" /></Svg>;
export const Layers = (p) => <Svg {...p}><path d="M12 3l9 5-9 5-9-5zM3 12.500l9 5 9-5M3 16.500l9 5 9-5" /></Svg>;
