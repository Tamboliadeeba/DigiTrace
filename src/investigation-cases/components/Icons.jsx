import React from 'react';

const PATHS = {
  home: <path d="M3 11 12 3l9 8M5 10v10h5v-6h4v6h5V10" />,
  plus: <path d="M12 4v16M4 12h16" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  file: <><path d="M6 3h9l4 4v14H6zM14 3v5h5" /><path d="M9 12h7M9 16h7" /></>,
  play: <path d="M7 4v16l13-8z" />,
  check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  folder: <path d="M3 6h6l2 3h10v11H3zM3 10h8" />,
  list: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 9h1M11 9h6M7 13h1M11 13h6M7 17h1M11 17h6" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7v.5" /></>,
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  shield: <><path d="M12 3 4 6v6c0 5 4 8 8 9 4-1 8-4 8-9V6z" /><path d="m9 12 2 2 4-4" /></>,
  calendar: <><rect x="4" y="5" width="16" height="16" rx="1" /><path d="M4 10h16M8 3v4m8-4v4M8 14h2m4 0h2m-8 3h2m4 0h2" /></>,
};

export default function Icon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}
