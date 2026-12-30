import { ComponentType, CSSProperties, useState } from 'react';
import type { Entity } from '@backstage/catalog-model';
import OtherIcon from '@material-ui/icons/Category';
import ApiIcon from '@material-ui/icons/Extension';
import TemplateIcon from '@material-ui/icons/FileCopy';
import WebsiteIcon from '@material-ui/icons/Language';
import RepositoryIcon from '@material-ui/icons/Storage';
import { Look, lookOf } from '../entityPage/looks';
import { Blocks } from './Drawing';
import { blocksOf } from './blocks';
import { previewOf } from './previewOf';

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
  website: '#2fc3f5',
  repository: '#8f6bff',
  api: '#f45fb5',
  template: '#ff9838',
  other: '#38d9f0',
};

/** For who has no picture: blocks as in the ones we make, in the colour and with the sign of the kind. */
function DefaultCover(props: { entity: Entity; className?: string }) {
  const { entity, className } = props;
  const look = lookOf(entity);
  const color = COLORS[look];
  const mix = (part: number, other: string) =>
    `color-mix(in srgb, ${color} ${part}%, ${other})`;
  return (
    <svg
      className={className}
      viewBox="0 0 1280 640"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{ background: mix(24, '#0b1220') }}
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
      <g transform="translate(640 250)">
        <Blocks
          blocks={blocksOf(entity.metadata.name).map(block => {
            const middle = block.x === 1 && block.y === 1;
            return {
              ...block,
              top: middle ? mix(52, '#ffffff') : mix(80, '#0b1220'),
              left: mix(middle ? 78 : 46, '#0b1220'),
              right: mix(middle ? 56 : 30, '#0b1220'),
              edge: mix(60, '#ffffff'),
              icon: middle ? ICONS[look] : undefined,
              ink: mix(38, '#0b1220'),
            };
          })}
        />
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
    site && previewOf(site),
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
