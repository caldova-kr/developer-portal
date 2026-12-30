import { LogoMark, Wordmark } from '../brand/Logo';

export const LogoFull = () => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
    <LogoMark size={28} />
    <Wordmark fontSize={19} />
  </span>
);
