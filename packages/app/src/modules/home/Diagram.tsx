import { ReactNode } from 'react';
import { useTheme } from '@material-ui/core/styles';

/** Horizontal, vertical, horizontal (or the other way round), with rounded corners. */
export function elbow(
  from: [number, number],
  to: [number, number],
  via: number,
  first: 'h' | 'v' = 'h',
): string {
  const [x1, y1] = from;
  const [x2, y2] = to;
  if (first === 'h') {
    if (y1 === y2) return `M ${x1} ${y1} H ${x2}`;
    const r = Math.min(8, Math.abs(y2 - y1) / 2);
    const down = y2 > y1 ? 1 : -1;
    return [
      `M ${x1} ${y1} H ${via - r}`,
      `Q ${via} ${y1} ${via} ${y1 + r * down}`,
      `V ${y2 - r * down}`,
      `Q ${via} ${y2} ${via + r} ${y2}`,
      `H ${x2}`,
    ].join(' ');
  }
  if (x1 === x2) return `M ${x1} ${y1} V ${y2}`;
  const r = Math.min(8, Math.abs(x2 - x1) / 2);
  const down = y2 > y1 ? 1 : -1;
  const right = x2 > x1 ? 1 : -1;
  return [
    `M ${x1} ${y1} V ${via - r * down}`,
    `Q ${x1} ${via} ${x1 + r * right} ${via}`,
    `H ${x2 - r * right}`,
    `Q ${x2} ${via} ${x2} ${via + r * down}`,
    `V ${y2}`,
  ].join(' ');
}

export function useDiagramColors() {
  const { palette } = useTheme();
  return {
    paper: palette.background.paper,
    page: palette.background.default,
    ink: palette.text.primary,
    muted: palette.text.secondary,
    rule: palette.type === 'dark' ? '#384463' : '#cdd8ee',
    accent: palette.primary.main,
  };
}

/** Accessible frame; scrolls sideways on narrow screens rather than shrinking the text. */
export const Diagram = ({
  id,
  title,
  description,
  width,
  height,
  children,
}: {
  id: string;
  title: string;
  description: string;
  width: number;
  height: number;
  children: ReactNode;
}) => {
  const color = useDiagramColors();
  return (
    <div style={{ overflowX: 'auto' }}>
      <svg
        role="img"
        aria-labelledby={`${id}-title ${id}-desc`}
        viewBox={`0 0 ${width} ${height}`}
        style={{
          display: 'block',
          width: '100%',
          minWidth: 760,
          maxWidth: 1200,
          margin: '0 auto',
          fontFamily: 'inherit',
        }}
      >
        <title id={`${id}-title`}>{title}</title>
        <desc id={`${id}-desc`}>{description}</desc>
        <defs>
          {(['muted', 'accent'] as const).map(name => (
            <marker
              key={name}
              id={`${id}-${name}`}
              markerWidth="8"
              markerHeight="6"
              refX="7"
              refY="3"
              orient="auto"
              markerUnits="userSpaceOnUse"
            >
              <polygon points="0 0, 8 3, 0 6" fill={color[name]} />
            </marker>
          ))}
        </defs>
        {children}
      </svg>
    </div>
  );
};
