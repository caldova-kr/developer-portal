import { ComponentType, CSSProperties } from 'react';
import ApiIcon from '@material-ui/icons/Extension';
import TemplateIcon from '@material-ui/icons/FileCopy';
import WebsiteIcon from '@material-ui/icons/Language';
import RepositoryIcon from '@material-ui/icons/Storage';
import type { Block } from './blocks';

type Icon = ComponentType<{ fontSize?: 'inherit'; style?: CSSProperties }>;

export interface PaintedBlock extends Block {
  top: string;
  left: string;
  right: string;
  edge: string;
  icon?: Icon;
  ink?: string;
}

const EDGE = 120;
const [W, H, Z] = [EDGE * 0.866, EDGE * 0.5, EDGE * 0.62];

/** Blocks on a ground whose farthest corner is at 0, 0. In the order given: the ones behind come first. */
export const Blocks = ({ blocks }: { blocks: PaintedBlock[] }) => (
  <g strokeLinejoin="round" strokeWidth={2}>
    {blocks.map(({ x, y, height, top, left, right, edge, icon: Sign, ink }) => {
      const ground = (x + y) * H;
      const roof = ground - height * Z;
      return (
        <g
          key={`${x}-${y}`}
          transform={`translate(${(x - y) * W} 0)`}
          stroke={edge}
        >
          <path
            fill={left}
            d={`M${-W} ${roof + H}L0 ${roof + 2 * H}V${ground + 2 * H}L${-W} ${
              ground + H
            }Z`}
          />
          <path
            fill={right}
            d={`M${W} ${roof + H}L0 ${roof + 2 * H}V${ground + 2 * H}L${W} ${
              ground + H
            }Z`}
          />
          <path
            fill={top}
            d={`M0 ${roof}L${W} ${roof + H}L0 ${roof + 2 * H}L${-W} ${
              roof + H
            }Z`}
          />
          {Sign && (
            <g
              transform={`matrix(.866 .5 -.866 .5 0 ${roof})`}
              color={ink}
              stroke="none"
            >
              <svg x={22} y={22} width={76} height={76}>
                <Sign style={{ width: 76, height: 76 }} />
              </svg>
            </g>
          )}
        </g>
      );
    })}
  </g>
);

const paint = (color: string): Omit<PaintedBlock, keyof Block> => ({
  top: color,
  left: `color-mix(in srgb, ${color} 80%, #10183a)`,
  right: `color-mix(in srgb, ${color} 62%, #10183a)`,
  edge: `color-mix(in srgb, ${color} 55%, #ffffff)`,
  ink: '#10183a',
});

const EVERYTHING: PaintedBlock[] = [
  { x: 0, y: 0, height: 3, ...paint('#a48bff'), icon: RepositoryIcon },
  { x: 0, y: 1, height: 2, ...paint('#ff7cc4'), icon: ApiIcon },
  { x: 1, y: 0, height: 2, ...paint('#45ccff'), icon: WebsiteIcon },
  { x: 0, y: 2, height: 0.7, ...paint('#ffd447') },
  { x: 1, y: 1, height: 1, ...paint('#ff9c4a'), icon: TemplateIcon },
  { x: 2, y: 0, height: 0.7, ...paint('#4d8bff') },
];

/** What the portal holds, in the colours these things have everywhere in it. */
export const PortalBlocks = ({ width }: { width: number | string }) => (
  <svg viewBox="-320 -232 640 478" style={{ width }} aria-hidden="true">
    <Blocks blocks={EVERYTHING} />
  </svg>
);
