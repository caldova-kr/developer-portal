import { ComponentType, CSSProperties, useState } from 'react';
import type { Entity } from '@backstage/catalog-model';
import OtherIcon from '@material-ui/icons/Category';
import ApiIcon from '@material-ui/icons/Extension';
import TemplateIcon from '@material-ui/icons/FileCopy';
import WebsiteIcon from '@material-ui/icons/Language';
import RepositoryIcon from '@material-ui/icons/Storage';
import { Look, lookOf } from '../entityPage/looks';
import { blocksOf } from './blocks';

export const ICONS: Record<
  Look,
  ComponentType<{ fontSize?: 'inherit'; style?: CSSProperties }>
> = {
  website: WebsiteIcon,
  repository: RepositoryIcon,
  api: ApiIcon,
  template: TemplateIcon,
  other: OtherIcon,
};

/** Of the drawing, which is dark in both themes like the pictures people upload. */
const COLORS: Record<Look, string> = {
  website: '#3f9bff',
  repository: '#8f6bff',
  api: '#f45fb5',
  template: '#ff9838',
  other: '#4ff0c4',
};

const EDGE = 120;
const [W, H, Z] = [EDGE * 0.866, EDGE * 0.5, EDGE * 0.62];

/** For who has no picture: blocks as in the ones we make, in the colour and with the sign of the kind. */
function DefaultCover(props: { entity: Entity; className?: string }) {
  const { entity, className } = props;
  const look = lookOf(entity);
  const color = COLORS[look];
  const Icon = ICONS[look];
  const mix = (part: number, other: string) =>
    `color-mix(in srgb, ${color} ${part}%, ${other})`;
  return (
    <svg
      className={className}
      viewBox="0 0 1280 640"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{
        background: `radial-gradient(70% 90% at 50% 42%, ${mix(
          42,
          '#0b1220',
        )}, ${mix(9, '#0b1220')})`,
      }}
    >
      <g fill="none" stroke={mix(55, '#0b1220')} strokeWidth={2}>
        <path d="M60 96 210 183v84l118 68M1220 96 1070 183v84l-118 68M112 560l124-72v-60l74-43M1168 560l-124-72v-60l-74-43" />
        {[
          [60, 96],
          [1220, 96],
          [112, 560],
          [1168, 560],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={7} fill={color} />
        ))}
      </g>
      <g strokeLinejoin="round" strokeWidth={2} stroke={mix(60, '#ffffff')}>
        {blocksOf(entity.metadata.name).map(({ x, y, height }) => {
          const left = 640 + (x - y) * W;
          const ground = 250 + (x + y) * H;
          const top = ground - height * Z;
          const middle = x === 1 && y === 1;
          return (
            <g key={`${x}-${y}`} transform={`translate(${left} 0)`}>
              <path
                fill={mix(middle ? 78 : 46, '#0b1220')}
                d={`M${-W} ${top + H}L0 ${top + 2 * H}V${
                  ground + 2 * H
                }L${-W} ${ground + H}Z`}
              />
              <path
                fill={mix(middle ? 56 : 30, '#0b1220')}
                d={`M${W} ${top + H}L0 ${top + 2 * H}V${ground + 2 * H}L${W} ${
                  ground + H
                }Z`}
              />
              <path
                fill={middle ? mix(52, '#ffffff') : mix(80, '#0b1220')}
                d={`M0 ${top}L${W} ${top + H}L0 ${top + 2 * H}L${-W} ${
                  top + H
                }Z`}
              />
              {middle && (
                <g
                  transform={`matrix(.866 .5 -.866 .5 0 ${top})`}
                  color={mix(38, '#0b1220')}
                  stroke="none"
                >
                  <svg x={22} y={22} width={76} height={76}>
                    <Icon style={{ width: 76, height: 76 }} />
                  </svg>
                </g>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

/** The social preview set on GitHub, or else the site's own. */
export function useCover(entity: Entity) {
  const { annotations = {} } = entity.metadata;
  const site = annotations['portal.caldova-kr/site'];
  const sources = [
    annotations['portal.caldova-kr/image'],
    site && `${site.replace(/\/*([?#].*)?$/, '')}/assets/social-preview.png`,
  ].filter(Boolean);
  const [failed, setFailed] = useState<string[]>([]);
  const src = sources.find(source => !failed.includes(source!));
  return { src, onError: () => src && setFailed([...failed, src]) };
}

/** What useCover found, or a drawing in its place. */
export function Cover(props: {
  entity: Entity;
  cover: ReturnType<typeof useCover>;
  className?: string;
  lazy?: boolean;
}) {
  const { entity, cover, className, lazy } = props;
  return cover.src ? (
    <img
      className={className}
      src={cover.src}
      alt=""
      loading={lazy ? 'lazy' : undefined}
      onError={cover.onError}
    />
  ) : (
    <DefaultCover entity={entity} className={className} />
  );
}
