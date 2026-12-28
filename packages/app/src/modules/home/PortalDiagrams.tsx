import { CSSProperties, KeyboardEvent, ReactNode, useState } from 'react';
import { makeStyles, useTheme } from '@material-ui/core/styles';
import links from './icons/github.svg';
import { Diagram, useDiagramColors } from './Diagram';
import { Node, View, VIEWS, WIDTH } from './views';

const HEADER = 28;
const ROW = 64;
const TILE = 40;

const useStyles = makeStyles(theme => ({
  tabs: { display: 'flex', flexWrap: 'wrap', gap: theme.spacing(1) },
  tab: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    padding: theme.spacing(1, 2, 1, 1),
    border: `1px solid ${theme.palette.border}`,
    borderRadius: 10,
    background: theme.palette.background.paper,
    color: theme.palette.text.primary,
    font: 'inherit',
    fontSize: '0.9rem',
    fontWeight: 600,
    cursor: 'pointer',
    '& span': {
      display: 'grid',
      placeItems: 'center',
      width: 28,
      height: 28,
      borderRadius: 7,
      background: '#fff',
    },
    '&[aria-selected=true]': {
      borderColor: 'var(--view)',
      background: 'var(--view)',
      color: '#fff',
    },
    '&:focus-visible': {
      outline: `2px solid ${theme.palette.primary.main}`,
      outlineOffset: 2,
    },
  },
  panel: {
    marginTop: theme.spacing(1.5),
    padding: theme.spacing(2.5),
    border: `1px solid ${theme.palette.border}`,
    borderTop: '4px solid var(--view)',
    borderRadius: 12,
    background: theme.palette.background.paper,
  },
  title: { margin: 0, fontSize: '1.05rem', fontWeight: 700 },
  lead: {
    margin: theme.spacing(0.5, 0, 2),
    color: theme.palette.text.secondary,
    fontSize: '0.9rem',
    lineHeight: 1.6,
  },
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: theme.spacing(0.5, 2.5),
    margin: theme.spacing(1, 0, 0),
    color: theme.palette.text.secondary,
    fontSize: '0.8rem',
    '& svg': { marginRight: 6, verticalAlign: 'middle' },
  },
  steps: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: theme.spacing(1.25),
    margin: theme.spacing(2, 0, 0),
    padding: 0,
    listStyle: 'none',
  },
  step: {
    display: 'grid',
    gridTemplateColumns: '24px 1fr',
    gap: theme.spacing(0.5, 1.25),
    alignContent: 'start',
    width: '100%',
    height: '100%',
    padding: theme.spacing(1.5),
    border: `1px solid ${theme.palette.border}`,
    borderRadius: 10,
    background: 'transparent',
    color: theme.palette.text.primary,
    font: 'inherit',
    textAlign: 'left',
    wordBreak: 'keep-all',
    cursor: 'pointer',
    '& b': {
      display: 'grid',
      placeItems: 'center',
      width: 24,
      height: 24,
      borderRadius: '50%',
      background: 'var(--view)',
      color: '#fff',
      fontSize: '0.8rem',
    },
    '& strong': { fontSize: '0.92rem', lineHeight: '24px' },
    '& span': {
      gridColumn: 2,
      color: theme.palette.text.secondary,
      fontSize: '0.84rem',
      lineHeight: 1.55,
    },
    '&:hover, &:focus-visible, &[aria-pressed=true]': {
      borderColor: 'var(--view)',
      boxShadow: 'inset 0 0 0 1px var(--view)',
      outline: 'none',
    },
  },
}));

const LINES = { flow: '요청', auto: '자동 처리', deploy: '배포할 때' };

function useLineColors() {
  const dark = useTheme().palette.type === 'dark';
  return {
    flow: dark ? '#a9b8cb' : '#475467',
    auto: dark ? '#3ccf9f' : '#0b7d5f',
    deploy: dark ? '#f5a04c' : '#c2570c',
  };
}

const Legend = ({ view }: { view: View }) => {
  const classes = useStyles();
  const stroke = useLineColors();
  const kinds = (['flow', 'auto', 'deploy'] as const).filter(kind =>
    view.edges.some(e => (e.kind ?? 'flow') === kind),
  );
  if (kinds.length < 2) return null;
  return (
    <p className={classes.legend}>
      {kinds.map(kind => (
        <span key={kind}>
          <svg width={28} height={8} aria-hidden="true">
            <path
              d="M 0 4 H 28"
              stroke={stroke[kind]}
              strokeWidth={2}
              strokeDasharray={kind === 'auto' ? '6 4' : undefined}
            />
          </svg>
          {LINES[kind]}
        </span>
      ))}
    </p>
  );
};

const Figure = ({
  view,
  active,
  onHover,
  onPick,
}: {
  view: View;
  active?: number;
  onHover: (step?: number) => void;
  onPick: (step: number) => void;
}) => {
  const color = useDiagramColors();
  const dark = useTheme().palette.type === 'dark';
  const lit = active === undefined ? undefined : new Set(view.steps[active].on);
  const fade = (id: string) => ({
    opacity: !lit || lit.has(id) ? 1 : 0.22,
    transition: 'opacity 150ms',
  });
  const stroke = useLineColors();
  const icon = (href: string, x: number, y: number, size: number) => (
    <image href={href} x={x} y={y} width={size} height={size} />
  );
  // Logos are drawn for a light background, so they keep one in the dark theme.
  const node = (n: Node) => {
    const h = n.h ?? ROW;
    const step = view.steps.findIndex(s => s.on.includes(n.id));
    return (
      <g
        key={n.id}
        style={{ ...fade(n.id), cursor: step < 0 ? undefined : 'pointer' }}
        onMouseEnter={() => step >= 0 && onHover(step)}
        onMouseLeave={() => onHover()}
        onClick={() => step >= 0 && onPick(step)}
      >
        <rect
          x={n.x}
          y={n.y}
          width={n.w}
          height={h}
          rx={8}
          fill={color.paper}
          stroke={lit?.has(n.id) ? view.color : color.rule}
          strokeWidth={lit?.has(n.id) ? 2 : 1}
        />
        <rect
          x={n.x + 10}
          y={n.y + 12}
          width={TILE}
          height={TILE}
          rx={8}
          fill="#fff"
          stroke={color.rule}
        />
        {icon(n.icon, n.x + 16, n.y + 18, 28)}
        <text
          x={n.x + 60}
          y={n.y + 28}
          fontSize={14}
          fontWeight={700}
          fill={color.ink}
        >
          {n.name}
        </text>
        <text x={n.x + 60} y={n.y + 47} fontSize={12} fill={color.muted}>
          {n.sub}
        </text>
        {n.parts?.map((part, i) => {
          const x = n.x + 12 + (i % 2) * 104;
          const y = n.y + 66 + Math.floor(i / 2) * 32;
          return (
            <g key={part.name}>
              <rect
                x={x}
                y={y}
                width={96}
                height={26}
                rx={6}
                fill="#fff"
                stroke={color.rule}
              />
              {icon(part.icon, x + 6, y + 5, 16)}
              <text x={x + 27} y={y + 17} fontSize={12} fill="#182230">
                {part.name}
              </text>
            </g>
          );
        })}
      </g>
    );
  };

  return (
    <Diagram
      id={`portal-${view.id}`}
      title={view.title}
      description={`${view.lead} ${view.steps
        .map((s, i) => `${i + 1}. ${s.title}`)
        .join(' ')}`}
      width={WIDTH}
      height={view.height}
    >
      <defs>
        {(['flow', 'auto', 'deploy'] as const).map(kind => (
          <marker
            key={kind}
            id={`${view.id}-${kind}`}
            markerWidth="9"
            markerHeight="8"
            refX="8"
            refY="4"
            orient="auto"
            markerUnits="userSpaceOnUse"
          >
            <polygon points="0 0, 9 4, 0 8" fill={stroke[kind]} />
          </marker>
        ))}
      </defs>
      {view.zones.map(z => (
        <g key={z.id}>
          <rect
            x={z.x}
            y={z.y}
            width={z.w}
            height={z.h}
            rx={10}
            fill={z.color}
            fillOpacity={dark ? 0.2 : 0.07}
            stroke={z.color}
            strokeOpacity={0.55}
          />
          <path
            d={`M ${z.x} ${z.y + HEADER} V ${z.y + 10} Q ${z.x} ${z.y} ${
              z.x + 10
            } ${z.y} H ${z.x + z.w - 10} Q ${z.x + z.w} ${z.y} ${z.x + z.w} ${
              z.y + 10
            } V ${z.y + HEADER} Z`}
            fill={z.color}
          />
          {z.icon && (
            <>
              <rect
                x={z.x + 10}
                y={z.y + 4}
                width={20}
                height={20}
                rx={5}
                fill="#fff"
              />
              {icon(z.icon, z.x + 13, z.y + 7, 14)}
            </>
          )}
          <text
            x={z.x + (z.icon ? 38 : 14)}
            y={z.y + 19}
            fontSize={13}
            fontWeight={700}
            fill="#fff"
          >
            {z.name}
          </text>
        </g>
      ))}
      {view.edges.map(edge => {
        const kind = edge.kind ?? 'flow';
        return (
          <path
            key={edge.id}
            d={edge.d}
            fill="none"
            stroke={stroke[kind]}
            strokeWidth={lit?.has(edge.id) ? 2.5 : 1.5}
            strokeDasharray={kind === 'auto' ? '6 4' : undefined}
            markerEnd={edge.plain ? undefined : `url(#${view.id}-${kind})`}
            style={fade(edge.id)}
          />
        );
      })}
      {view.labels?.map(l => (
        <text key={l.text} x={l.x} y={l.y} fontSize={12} fill={color.muted}>
          {l.text}
        </text>
      ))}
      {view.nodes.map(node)}
      {view.steps.map((step, i) => (
        <g
          key={step.title}
          style={{
            opacity: active === undefined || active === i ? 1 : 0.22,
            transition: 'opacity 150ms',
            cursor: 'pointer',
          }}
          onMouseEnter={() => onHover(i)}
          onMouseLeave={() => onHover()}
          onClick={() => onPick(i)}
        >
          <circle
            cx={step.at[0]}
            cy={step.at[1]}
            r={11}
            fill={view.color}
            stroke={color.paper}
            strokeWidth={2}
          />
          <text
            x={step.at[0]}
            y={step.at[1] + 4}
            textAnchor="middle"
            fontSize={12}
            fontWeight={700}
            fill="#fff"
          >
            {i + 1}
          </text>
        </g>
      ))}
    </Diagram>
  );
};

const Explained = ({ view }: { view: View }) => {
  const classes = useStyles();
  const [picked, setPicked] = useState<number>();
  const [hovered, setHovered] = useState<number>();
  const pick = (step: number) =>
    setPicked(now => (now === step ? undefined : step));
  return (
    <>
      <h3 className={classes.title}>{view.title}</h3>
      <p className={classes.lead}>{view.lead}</p>
      <Figure
        view={view}
        active={hovered ?? picked}
        onHover={setHovered}
        onPick={pick}
      />
      <Legend view={view} />
      <ol className={classes.steps}>
        {view.steps.map((step, i) => (
          <li key={step.title}>
            <button
              type="button"
              className={classes.step}
              aria-pressed={picked === i}
              onClick={() => pick(i)}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(undefined)}
              onFocus={() => setHovered(i)}
              onBlur={() => setHovered(undefined)}
            >
              <b>{i + 1}</b>
              <strong>{step.title}</strong>
              <span>{step.text}</span>
            </button>
          </li>
        ))}
      </ol>
    </>
  );
};

/** The portal's diagrams, one tab each. `children` is the last tab: what is in the catalog right now. */
export const PortalDiagrams = ({ children }: { children: ReactNode }) => {
  const classes = useStyles();
  const [selected, setSelected] = useState(0);
  const tabs = [
    ...VIEWS.map(v => ({
      id: v.id,
      name: v.tab,
      icon: v.icon,
      color: v.color,
    })),
    { id: 'links', name: '리포지토리 연결', icon: links, color: '#b4236a' },
  ];
  const move = (event: KeyboardEvent) => {
    const last = tabs.length - 1;
    const next = {
      ArrowRight: selected === last ? 0 : selected + 1,
      ArrowLeft: selected === 0 ? last : selected - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setSelected(next);
    document.getElementById(`tab-${tabs[next].id}`)?.focus();
  };
  const current = tabs[selected];
  const colored = (color: string) => ({ '--view': color } as CSSProperties);
  return (
    <>
      <div role="tablist" aria-label="구성도" className={classes.tabs}>
        {tabs.map((tab, i) => (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={i === selected}
            aria-controls="portal-diagram"
            tabIndex={i === selected ? 0 : -1}
            className={classes.tab}
            style={colored(tab.color)}
            onClick={() => setSelected(i)}
            onKeyDown={move}
          >
            <span>
              <img src={tab.icon} alt="" width={20} height={20} />
            </span>
            {tab.name}
          </button>
        ))}
      </div>
      <div
        id="portal-diagram"
        role="tabpanel"
        aria-labelledby={`tab-${current.id}`}
        className={classes.panel}
        style={colored(current.color)}
      >
        {selected < VIEWS.length ? (
          <Explained key={current.id} view={VIEWS[selected]} />
        ) : (
          <>
            <h3 className={classes.title}>
              템플릿 · 리포지토리 · API의 연결 관계
            </h3>
            <p className={classes.lead}>
              카탈로그에 등록된 항목으로 그립니다. 항목을 선택하면 상세 화면으로
              이동합니다.
            </p>
            {children}
          </>
        )}
      </div>
    </>
  );
};
