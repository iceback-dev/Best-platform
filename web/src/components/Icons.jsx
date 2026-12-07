/* Inline icon set — no external icon dependency. */
const base = {
  width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none',
  stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
};

const make = (paths) => function Icon(props) {
  return <svg {...base} {...props} aria-hidden="true">{paths}</svg>;
};

export const IconHome = make(<><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.8V21h14V9.8" /><path d="M9.5 21v-6h5v6" /></>);
export const IconGrid = make(<><rect x="3" y="3" width="7.5" height="7.5" rx="1.6" /><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6" /><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6" /><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6" /></>);
export const IconSpark = make(<><path d="M12 3v4M12 17v4M3 12h4M17 12h4" /><path d="M6.3 6.3l2.6 2.6M15.1 15.1l2.6 2.6M17.7 6.3l-2.6 2.6M8.9 15.1l-2.6 2.6" /></>);
export const IconUsers = make(<><circle cx="9" cy="8" r="3.2" /><path d="M2.8 20a6.2 6.2 0 0 1 12.4 0" /><path d="M16.5 5.2a3.2 3.2 0 0 1 0 5.6M18.4 20a5.6 5.6 0 0 0-2.2-4.4" /></>);
export const IconBox = make(<><path d="M21 8.2 12 3.5 3 8.2v7.6l9 4.7 9-4.7z" /><path d="M3 8.2 12 13l9-4.8M12 13v7.5" /></>);
export const IconInvoice = make(<><path d="M6 2.8h9l3 3v15.4H6z" /><path d="M9 8.5h6M9 12.5h6M9 16.5h4" /></>);
export const IconChart = make(<><path d="M4 20V9M10 20V4M16 20v-7M22 20H2" /></>);
export const IconWallet = make(<><rect x="2.5" y="6" width="19" height="13" rx="2.6" /><path d="M2.5 10h19" /><circle cx="17" cy="14.5" r="1.2" /></>);
export const IconStore = make(<><path d="M3.5 9.5 5 4h14l1.5 5.5" /><path d="M4 9.5V20h16V9.5" /><path d="M9.5 20v-5.5h5V20" /></>);
export const IconShield = make(<><path d="M12 3 5 6v6c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9V6z" /><path d="m9.2 12.2 2 2 3.6-3.8" /></>);
export const IconSearch = make(<><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>);
export const IconBell = make(<><path d="M18 15.5V10a6 6 0 1 0-12 0v5.5L4.5 18h15z" /><path d="M10 21h4" /></>);
export const IconUser = make(<><circle cx="12" cy="8" r="3.6" /><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" /></>);
export const IconMenu = make(<><path d="M4 7h16M4 12h16M4 17h16" /></>);
export const IconClose = make(<><path d="m6 6 12 12M18 6 6 18" /></>);
export const IconCheck = make(<><path d="m4.5 12.5 5 5L20 6.5" /></>);
export const IconArrow = make(<><path d="M4 12h15M13 6l6 6-6 6" /></>);
export const IconPlus = make(<><path d="M12 5v14M5 12h14" /></>);
export const IconTrash = make(<><path d="M4 7h16M9 7V4.5h6V7M6 7l1 13h10l1-13" /><path d="M10.5 11v5M13.5 11v5" /></>);
export const IconMic = make(<><rect x="9" y="2.8" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.2" /></>);
export const IconSend = make(<><path d="M4 12 20.5 4l-6 17-3.2-7.2z" /><path d="m11.3 13.8 9.2-9.8" /></>);
export const IconVolume = make(<><path d="M11 5 6.5 9H3v6h3.5L11 19z" /><path d="M15 8.5a5 5 0 0 1 0 7M18 6a9 9 0 0 1 0 12" /></>);
export const IconGlobe = make(<><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.3 3.6 8.5S14.4 18.2 12 20.5c-2.4-2.3-3.6-5.3-3.6-8.5S9.6 5.8 12 3.5z" /></>);
export const IconSun = make(<><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19" /></>);
export const IconMoon = make(<><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" /></>);
export const IconPhone = make(<><path d="M6.5 3.5h3l1.6 4-2 1.4a11.5 11.5 0 0 0 6 6l1.4-2 4 1.6v3a2 2 0 0 1-2.2 2A17.5 17.5 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z" /></>);
export const IconMail = make(<><rect x="3" y="5" width="18" height="14" rx="2.4" /><path d="m3.5 7 8.5 6 8.5-6" /></>);
export const IconTruck = make(<><path d="M2.5 6.5h11v10h-11z" /><path d="M13.5 10h4l3 3v3.5h-7z" /><circle cx="6.5" cy="18.5" r="1.8" /><circle cx="17" cy="18.5" r="1.8" /></>);
export const IconPin = make(<><path d="M12 21s7-5.8 7-11a7 7 0 1 0-14 0c0 5.2 7 11 7 11z" /><circle cx="12" cy="10" r="2.6" /></>);
export const IconBook = make(<><path d="M4 4.5h6.5a2 2 0 0 1 2 2V20a2.5 2.5 0 0 0-2.5-2H4z" /><path d="M20 4.5h-6.5a2 2 0 0 0-2 2V20a2.5 2.5 0 0 1 2.5-2H20z" /></>);
export const IconBriefcase = make(<><rect x="3" y="7.5" width="18" height="12.5" rx="2.2" /><path d="M9 7.5V5.5h6v2M3 12.5h18" /></>);
export const IconCode = make(<><path d="m8.5 8.5-4 3.5 4 3.5M15.5 8.5l4 3.5-4 3.5M13.5 5l-3 14" /></>);
export const IconCamera = make(<><rect x="3" y="6.5" width="18" height="13" rx="2.4" /><circle cx="12" cy="13" r="3.6" /><path d="M8.5 6.5 10 4h4l1.5 2.5" /></>);
export const IconLock = make(<><rect x="4.5" y="10" width="15" height="10.5" rx="2.2" /><path d="M8 10V7.5a4 4 0 0 1 8 0V10" /></>);
export const IconBulb = make(<><path d="M9 17.5h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9V17h7v-3.1A6 6 0 0 0 12 3z" /></>);
export const IconPlay = make(<><path d="M7 4.5 19 12 7 19.5z" /></>);
export const IconHeart = make(<><path d="M12 20.5S3.5 15.2 3.5 9.4A4.9 4.9 0 0 1 12 6a4.9 4.9 0 0 1 8.5 3.4c0 5.8-8.5 11.1-8.5 11.1z" /></>);
export const IconChat = make(<><path d="M20.5 11.5a8 8 0 0 1-11.8 7L4 20l1.4-4.6A8 8 0 1 1 20.5 11.5z" /></>);
export const IconBookmark = make(<><path d="M6 3.5h12v17l-6-4-6 4z" /></>);
export const IconShare = make(<><circle cx="18" cy="5.5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="18.5" r="2.5" /><path d="m8.2 10.8 7.6-4M8.2 13.2l7.6 4" /></>);
export const IconMegaphone = make(<><path d="M4 10v4l12 5V5z" /><path d="M16 8.5a3.5 3.5 0 0 1 0 7M4 14h3l1 6h3l-1-6" /></>);
export const IconImage = make(<><rect x="3" y="4.5" width="18" height="15" rx="2.4" /><circle cx="8.5" cy="9.5" r="1.6" /><path d="m4 17 5-5 4 4 3-3 4 4" /></>);
export const IconVerified = make(<><path d="m12 2.8 2.6 1.9 3.2-.2.9 3.1 2.6 1.9-1.4 2.9 1.4 2.9-2.6 1.9-.9 3.1-3.2-.2L12 21.2l-2.6-1.9-3.2.2-.9-3.1-2.6-1.9 1.4-2.9-1.4-2.9 2.6-1.9.9-3.1 3.2.2z" /><path d="m8.8 12.2 2.1 2.1 4.3-4.4" /></>);
export const IconRefresh = make(<><path d="M20 11.5A8 8 0 0 0 6.2 6.2L4 8.5" /><path d="M4 4v4.5h4.5" /><path d="M4 12.5A8 8 0 0 0 17.8 17.8L20 15.5" /><path d="M20 20v-4.5h-4.5" /></>);

export function Logo({ size = 34 }) {
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
      <defs>
        <linearGradient id="iceback-logo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3b7bff" />
          <stop offset="0.55" stopColor="#7c5cff" />
          <stop offset="1" stopColor="#a855f7" />
        </linearGradient>
      </defs>
      <path d="M256 84 400 168v176L256 428 112 344V168z" fill="none" stroke="url(#iceback-logo)" strokeWidth="22" strokeLinejoin="round" />
      <path d="M256 150v212M190 190l132 132M322 190 190 322" stroke="url(#iceback-logo)" strokeWidth="20" strokeLinecap="round" />
      <circle cx="256" cy="256" r="26" fill="#eaf1ff" />
    </svg>
  );
}

export function Wordmark({ size = 34 }) {
  return (
    <span className="logo">
      <Logo size={size} />
      <span className="logo-text">
        <b>ICEBACK</b>
        <span>TECHNOLOGIES</span>
      </span>
    </span>
  );
}
