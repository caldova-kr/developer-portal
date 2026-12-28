import { useId } from 'react';

/** The portal's name. Also in app.title (app-config.yaml) and public/manifest.json. */
export const SITE_NAME = 'Tech Notes';

/** The caldova-kr mark (the organization's avatar), redrawn as a vector: an open ring and a dot. */
export const LogoMark = ({ size = 28 }: { size?: number }) => {
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="84 86 288 288"
      aria-hidden="true"
      style={{ flex: 'none' }}
    >
      <defs>
        <linearGradient
          id={id}
          gradientUnits="userSpaceOnUse"
          x1="135"
          y1="110"
          x2="330"
          y2="330"
        >
          <stop offset="0" stopColor="#40db98" />
          <stop offset="0.5" stopColor="#36bfcb" />
          <stop offset="1" stopColor="#30a8ff" />
        </linearGradient>
      </defs>
      <path
        d="M 317 149 A 115 115 0 1 0 317 311"
        fill="none"
        stroke={`url(#${id})`}
        strokeWidth="50"
        strokeLinecap="round"
      />
      <circle cx="338" cy="230" r="23.5" fill="#fff" />
    </svg>
  );
};

/** The name in the style of the sites' preview images. For dark backgrounds. */
export const Wordmark = ({ fontSize = 21 }: { fontSize?: number }) => (
  <span
    style={{
      color: '#fff',
      fontSize,
      fontWeight: 700,
      letterSpacing: '-0.03em',
      lineHeight: 1,
      whiteSpace: 'nowrap',
    }}
  >
    {SITE_NAME}
    <span style={{ color: '#48e6c0' }}>.</span>
  </span>
);
