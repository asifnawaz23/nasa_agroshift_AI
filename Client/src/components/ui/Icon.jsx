/*
  Simple line icons (24×24, stroke = currentColor) used across the dashboard
  instead of emoji, so the UI looks consistent and formal.

  Usage: <Icon name="pin" className="w-4 h-4 text-slate-500" />
*/

const PATHS = {
  // General
  pin: <><path d="M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11Z" /><circle cx="12" cy="10" r="2.5" /></>,
  sprout: <><path d="M12 22V12" /><path d="M12 12C12 7 8 4 3 4c0 5 4 8 9 8Z" /><path d="M12 15c0-4 3-6.5 8-6.5 0 4-3 6.5-8 6.5Z" /></>,
  trendUp: <><path d="m3 17 6-6 4 4 8-8" /><path d="M14 7h7v7" /></>,
  database: <><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5" /><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" /></>,
  satellite: <><path d="m13 7 4-4 4 4-4 4" /><path d="m7 13-4 4 4 4 4-4" /><path d="m9 9 6 6" /><rect x="8" y="8" width="8" height="8" rx="1" transform="rotate(45 12 12)" /></>,
  check: <path d="M20 6 9 17l-5-5" />,
  checkCircle: <><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  alert: <><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4M12 17h.01" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
  chart: <><path d="M3 3v18h18" /><path d="M7 15v3M12 10v8M17 6v12" /></>,
  history: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l3 2" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  trash: <><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M6 6l1 14h10l1-14" /></>,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>,
  speaker: <><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></>,
  stop: <rect x="6" y="6" width="12" height="12" rx="1.5" />,
  save: <><path d="M5 3h11l3 3v15H5Z" /><path d="M8 3v5h7V3M8 21v-7h8v7" /></>,
  lightbulb: <><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z" /></>,
  repeat: <><path d="m17 2 3 3-3 3" /><path d="M4 11V9a4 4 0 0 1 4-4h12" /><path d="m7 22-3-3 3-3" /><path d="M20 13v2a4 4 0 0 1-4 4H4" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  book: <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5Z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></>,
  thumbUp: <><path d="M7 10v11H3V10Z" /><path d="M7 10l4-7a2 2 0 0 1 3 1.7L13 9h6a2 2 0 0 1 2 2.3l-1.3 7.5A2 2 0 0 1 17.7 21H7" /></>,
  star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9Z" />,
  map: <><path d="m9 4-6 2v14l6-2 6 2 6-2V4l-6 2Z" /><path d="M9 4v14M15 6v14" /></>,
  layers: <><path d="m12 3 9 5-9 5-9-5Z" /><path d="m3 13 9 5 9-5" /></>,
  crosshair: <><circle cx="12" cy="12" r="8" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /><circle cx="12" cy="12" r="1.5" /></>,
  cursor: <path d="m4 3 7 17 2.5-7.5L21 10Z" />,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  award: <><circle cx="12" cy="9" r="6" /><path d="m8.5 14-1.5 7 5-3 5 3-1.5-7" /></>,
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,

  // Agronomy / weather
  thermometer: <><path d="M14 4v10.5a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z" /><path d="M12 14v3" /></>,
  droplet: <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" />,
  leaf: <><path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15" /><path d="M5 19 13 11" /></>,
  bug: <><rect x="8" y="7" width="8" height="13" rx="4" /><path d="M12 7V4M9 4l1.5 3M15 4l-1.5 3M4 12h4M16 12h4M4 18l4-2M20 18l-4-2M4 7l4 2M20 7l-4 2" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" />,
  cloudSun: <><path d="M12 3v1M5.6 5.6l.7.7M3 11h1M18.4 5.6l-.7.7" /><path d="M8.5 11a3.5 3.5 0 0 1 6.8-1" /><path d="M17 20a4 4 0 1 0-1.2-7.8A5 5 0 0 0 6.5 14 3 3 0 0 0 7 20Z" /></>,
  cloud: <path d="M17.5 19a4.5 4.5 0 1 0-1.4-8.8A6 6 0 0 0 4.5 12 3.5 3.5 0 0 0 6 19Z" />,
  fog: <><path d="M17.5 14a4.5 4.5 0 1 0-1.4-8.8A6 6 0 0 0 4.5 7" /><path d="M3 14h14M5 18h14M8 22h10" /></>,
  rain: <><path d="M17.5 15a4.5 4.5 0 1 0-1.4-8.8A6 6 0 0 0 4.5 8 3.5 3.5 0 0 0 6 15Z" /><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3" /></>,
  snow: <><path d="M17.5 15a4.5 4.5 0 1 0-1.4-8.8A6 6 0 0 0 4.5 8 3.5 3.5 0 0 0 6 15Z" /><path d="M8 19h.01M12 19h.01M16 19h.01M10 22h.01M14 22h.01" /></>,
  storm: <><path d="M17.5 15a4.5 4.5 0 1 0-1.4-8.8A6 6 0 0 0 4.5 8 3.5 3.5 0 0 0 6 15" /><path d="m13 12-3 5h4l-3 5" /></>,
  flame: <path d="M12 22a7 7 0 0 0 7-7c0-4-3-6-4-9-1 2-2 3-3 3 0-2-1-4-3-6 0 4-4 7-4 12a7 7 0 0 0 7 7Z" />,
  snowflake: <path d="M12 2v20M4.9 7l14.2 10M4.9 17 19.1 7M9 4l3 2 3-2M9 20l3-2 3 2" />,
};

export default function Icon({ name, className = 'w-4 h-4', strokeWidth = 1.8, ...rest }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...rest}
    >
      {PATHS[name] ?? PATHS.info}
    </svg>
  );
}
