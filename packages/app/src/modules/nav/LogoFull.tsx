import { LogoMark, Wordmark } from '../brand/Logo';

export const LogoFull = () => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
    <LogoMark size={32} />
    <Wordmark />
  </span>
);
