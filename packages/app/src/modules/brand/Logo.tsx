import { useId } from 'react';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { portalTranslationRef } from '../language';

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
      <circle cx="338" cy="230" r="23.5" fill="currentColor" />
    </svg>
  );
};

/** The name in the style of the sites' preview images, in the colour of the text around it. */
export const Wordmark = ({ fontSize = 21 }: { fontSize?: number }) => {
  const { t } = useTranslationRef(portalTranslationRef);
  return (
    <span
      style={{
        fontSize,
        fontWeight: 700,
        letterSpacing: '-0.03em',
        lineHeight: 1,
        whiteSpace: 'nowrap',
      }}
    >
      {t('siteName')}
      <span style={{ color: '#14c8b0' }}>.</span>
    </span>
  );
};
