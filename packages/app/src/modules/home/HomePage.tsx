import { ReactNode, useEffect, useState } from 'react';
import { Entity, getEntitySourceLocation } from '@backstage/catalog-model';
import { CodeSnippet, Link, Progress } from '@backstage/core-components';
import { useApi } from '@backstage/frontend-plugin-api';
import { catalogApiRef } from '@backstage/plugin-catalog-react';
import { makeStyles } from '@material-ui/core/styles';
import backstage from './icons/backstage.svg';
import { LogoMark, Wordmark } from '../brand/Logo';
import {
  CATALOG_INFO,
  HERO,
  REFERENCES,
  REGISTER,
  SectionId,
  SECTIONS,
} from './guide';
import { PortalDiagrams } from './PortalDiagrams';
import { edgesOf, StructureMap } from './StructureMap';
import { ago } from './ago';

const CREATED = 'portal.caldova-kr/created-at';
const PUSHED = 'portal.caldova-kr/pushed-at';
const OPEN = 'portal.caldova-kr/open-issues';
const SITE = 'portal.caldova-kr/site';
const IMAGE = 'portal.caldova-kr/image';

/** The template that makes templates: listed after the others, and not counted. */
const STARTER = 'new-template';

const useStyles = makeStyles(theme => ({
  page: {
    gridArea: 'pageContent',
    overflowY: 'auto',
    height: '100vh',
    '@media (prefers-reduced-motion: no-preference)': {
      scrollBehavior: 'smooth',
    },
    wordBreak: 'keep-all',
    overflowWrap: 'anywhere',
  },
  hero: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(4),
    padding: theme.spacing(4, 5),
    color: '#fff',
    background:
      'radial-gradient(60% 120% at 88% 40%, rgb(48 168 255 / 28%), transparent 70%), linear-gradient(120deg, #0b1f3a 30%, #12385d)',
  },
  title: {
    margin: theme.spacing(1.5, 0, 1),
    fontSize: 'clamp(1.7rem, 3vw, 2.4rem)',
    fontWeight: 700,
    letterSpacing: '-0.035em',
    lineHeight: 1.15,
  },
  accent: {
    background: 'linear-gradient(90deg, #48e6c0, #30a8ff)',
    backgroundClip: 'text',
    WebkitBackgroundClip: 'text',
    color: 'transparent',
  },
  lead: { margin: 0, color: '#c3d3e6', fontSize: '1rem', lineHeight: 1.6 },
  powered: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    padding: theme.spacing(0.5, 1.5, 0.5, 0.5),
    border: '1px solid rgb(255 255 255 / 30%)',
    borderRadius: 999,
    color: '#fff',
    fontSize: '0.85rem',
    '& span': {
      display: 'grid',
      placeItems: 'center',
      width: 26,
      height: 26,
      borderRadius: '50%',
      background: '#fff',
    },
    '&:hover': {
      background: 'rgb(255 255 255 / 10%)',
      color: '#fff',
      textDecoration: 'none',
    },
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.spacing(1.5),
    marginTop: theme.spacing(2.5),
  },
  primary: {
    padding: theme.spacing(1.25, 2.5),
    borderRadius: 8,
    background: '#48e6c0',
    color: '#0b1f3a',
    fontWeight: 700,
    '&:hover': {
      background: '#7df0d5',
      color: '#0b1f3a',
      textDecoration: 'none',
    },
  },
  secondary: {
    padding: theme.spacing(1.25, 2.5),
    borderRadius: 8,
    border: '1px solid rgb(255 255 255 / 35%)',
    color: '#fff',
    '&:hover': {
      background: 'rgb(255 255 255 / 10%)',
      color: '#fff',
      textDecoration: 'none',
    },
  },
  mark: { [theme.breakpoints.down('sm')]: { display: 'none' } },
  jump: {
    position: 'sticky',
    top: 0,
    zIndex: 1,
    display: 'flex',
    gap: theme.spacing(3),
    overflowX: 'auto',
    padding: theme.spacing(0, 5),
    borderBottom: `1px solid ${theme.palette.border}`,
    background: theme.palette.background.paper,
    '& a': {
      padding: theme.spacing(1.5, 0),
      color: theme.palette.text.primary,
      fontSize: '0.9rem',
      fontWeight: 600,
      whiteSpace: 'nowrap',
      textDecoration: 'none',
      '&:hover, &:focus-visible': {
        color: theme.palette.primary.main,
        textDecoration: 'underline',
        textUnderlineOffset: '6px',
      },
    },
    '& span': {
      marginLeft: theme.spacing(0.75),
      color: theme.palette.text.secondary,
      fontWeight: 400,
    },
  },
  // The heading stops below the links that stay at the top
  section: { padding: theme.spacing(4, 5, 1), scrollMarginTop: '32px' },
  steps: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(205px, 1fr))',
    gap: theme.spacing(2),
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  step: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    padding: theme.spacing(2.5),
    border: `1px solid ${theme.palette.border}`,
    borderRadius: 12,
    background: theme.palette.background.paper,
    '& p': { flex: 1, marginBottom: theme.spacing(1.5) },
    '& a': { fontSize: '0.85rem', fontWeight: 600 },
  },
  details: {
    marginTop: theme.spacing(2),
    '& summary': { cursor: 'pointer', fontSize: '0.9rem', fontWeight: 600 },
  },
  references: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: theme.spacing(1, 3),
    margin: theme.spacing(1.5, 0, 5),
    padding: 0,
    listStyle: 'none',
    fontSize: '0.9rem',
    fontWeight: 600,
  },
  count: {
    marginLeft: 'auto',
    color: theme.palette.text.secondary,
    fontWeight: 400,
  },
  heading: {
    display: 'flex',
    alignItems: 'baseline',
    gap: theme.spacing(2),
    '& h2': { margin: 0, fontSize: '1.25rem', fontWeight: 700 },
    '& a': { fontSize: '0.85rem', fontWeight: 600 },
  },
  sectionLead: {
    margin: theme.spacing(0.5, 0, 2),
    color: theme.palette.text.secondary,
    fontSize: '0.9rem',
    lineHeight: 1.6,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
    gap: theme.spacing(2.5),
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  card: {
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    border: `1px solid ${theme.palette.border}`,
    borderRadius: 12,
    background: theme.palette.background.paper,
  },
  cover: {
    display: 'grid',
    placeItems: 'center',
    aspectRatio: '2 / 1',
    overflow: 'hidden',
    background: 'linear-gradient(120deg, #0b1f3a, #12385d)',
    '& img': { width: '100%', height: '100%', objectFit: 'cover' },
  },
  starter: { borderStyle: 'dashed', background: 'transparent' },
  body: { flex: 1, padding: theme.spacing(2, 2, 1) },
  name: {
    margin: 0,
    fontSize: '1rem',
    fontWeight: 700,
    wordBreak: 'break-word',
  },
  text: {
    margin: theme.spacing(0.75, 0, 0),
    color: theme.palette.text.secondary,
    fontSize: '0.85rem',
    lineHeight: 1.5,
  },
  links: {
    display: 'flex',
    gap: theme.spacing(2),
    padding: theme.spacing(1, 2, 2),
    fontSize: '0.85rem',
    fontWeight: 600,
  },
}));

/** The social preview set on GitHub, or else the site's own, or else the logo. */
const Cover = ({ image, site }: { image?: string; site?: string }) => {
  const [failed, setFailed] = useState(0);
  const sources = [
    image,
    site && new URL('assets/social-preview.png', site).href,
  ].filter(Boolean);
  const classes = useStyles();
  return (
    <div className={classes.cover}>
      {sources[failed] ? (
        <img
          src={sources[failed]}
          alt=""
          loading="lazy"
          onError={() => setFailed(failed + 1)}
        />
      ) : (
        <LogoMark size={56} />
      )}
    </div>
  );
};

const RepoCard = ({ entity }: { entity: Entity }) => {
  const classes = useStyles();
  const { annotations = {}, name, title, description } = entity.metadata;
  const site = annotations[SITE];
  const pushed = annotations[PUSHED];
  const open = Number(annotations[OPEN] ?? 0);
  const github = getEntitySourceLocation(entity).target.replace(
    /\/tree\/.*$/,
    '',
  );
  return (
    <li className={classes.card}>
      <Cover image={annotations[IMAGE]} site={site} />
      <div className={classes.body}>
        <h3 className={classes.name}>
          <Link to={`/catalog/default/component/${name}`}>{title ?? name}</Link>
        </h3>
        <p className={classes.text}>{description}</p>
      </div>
      <div className={classes.links}>
        {site && <Link to={site}>사이트</Link>}
        <Link to={github}>GitHub</Link>
        {open > 0 && <Link to={`${github}/issues`}>이슈 · PR {open}</Link>}
        {pushed && (
          <time
            className={classes.count}
            dateTime={pushed}
            title={new Date(pushed).toLocaleString('ko-KR')}
          >
            {ago(pushed)}
          </time>
        )}
      </div>
    </li>
  );
};

const TemplateCard = ({ entity, used }: { entity: Entity; used?: number }) => {
  const classes = useStyles();
  const { name, title, description } = entity.metadata;
  return (
    <li
      className={
        used === undefined ? `${classes.card} ${classes.starter}` : classes.card
      }
    >
      <div className={classes.body}>
        <h3 className={classes.name}>{title ?? name}</h3>
        <p className={classes.text}>{description}</p>
      </div>
      <div className={classes.links}>
        <Link to={`/create/templates/default/${name}`}>새로 만들기</Link>
        <Link to={`/catalog/default/template/${name}`}>상세 정보</Link>
        {used !== undefined && (
          <span className={classes.count}>재사용 {used}회</span>
        )}
      </div>
    </li>
  );
};

const ApiCard = ({ entity, by }: { entity: Entity; by?: Entity }) => {
  const classes = useStyles();
  const { name, title, description } = entity.metadata;
  return (
    <li className={classes.card}>
      <div className={classes.body}>
        <h3 className={classes.name}>{title ?? name}</h3>
        <p className={classes.text}>{description}</p>
      </div>
      <div className={classes.links}>
        <Link to={`/catalog/default/api/${name}/definition`}>API 정의</Link>
        {by && (
          <span className={classes.count}>
            제공:{' '}
            <Link to={`/catalog/default/component/${by.metadata.name}`}>
              {by.metadata.title ?? by.metadata.name}
            </Link>
          </span>
        )}
      </div>
    </li>
  );
};

const Section = ({
  id,
  all,
  children,
}: {
  id: SectionId;
  /** The page with the full list. */
  all?: string;
  children: ReactNode;
}) => {
  const classes = useStyles();
  const { title, lead } = SECTIONS[id];
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={classes.section}
    >
      <div className={classes.heading}>
        <h2 id={`${id}-title`}>{title}</h2>
        {all && <Link to={all}>전체 보기</Link>}
      </div>
      <p className={classes.sectionLead}>{lead}</p>
      {children}
    </section>
  );
};

export const HomePage = () => {
  const classes = useStyles();
  const catalog = useApi(catalogApiRef);
  const [items, setItems] = useState<Entity[] | Error>();

  useEffect(() => {
    let current = true;
    catalog
      .queryEntities({
        filter: { kind: ['Component', 'Template', 'API'] },
        // Not the API definitions, which are long
        fields: [
          'kind',
          'metadata',
          'spec.type',
          'spec.scaffoldedFrom',
          'spec.providesApis',
        ],
        orderFields: {
          field: `metadata.annotations.${PUSHED}`,
          order: 'desc',
        },
        limit: 500,
      })
      .then(
        found => current && setItems(found.items),
        error => current && setItems(error),
      );
    return () => {
      current = false;
    };
  }, [catalog]);

  const all = Array.isArray(items) ? items : [];
  const templates = all.filter(
    e => e.kind === 'Template' && e.metadata.name !== STARTER,
  );
  const starter = all.find(
    e => e.kind === 'Template' && e.metadata.name === STARTER,
  );
  const repos = all.filter(
    e => e.kind === 'Component' && e.metadata.annotations?.[CREATED],
  );
  const apis = all.filter(e => e.kind === 'API');
  const { made, provided } = edgesOf(repos);
  const used = (template: Entity) =>
    made.filter(e => e.from === template.metadata.name).length;
  const providerOf = (api: Entity) => {
    const edge = provided.find(e => e.to === api.metadata.name);
    return repos.find(e => e.metadata.name === edge?.from);
  };
  const loaded = Array.isArray(items);
  const totals: Partial<Record<SectionId, number>> = loaded
    ? { repos: repos.length, templates: templates.length, apis: apis.length }
    : {};
  const status = (
    <>
      {!items && <Progress />}
      {items instanceof Error && (
        <p>목록을 불러오지 못했습니다: {items.message}</p>
      )}
    </>
  );

  return (
    <main className={classes.page}>
      <header className={classes.hero}>
        <div>
          <Wordmark fontSize={20} />
          <h1 className={classes.title}>
            {HERO.title} <span className={classes.accent}>{HERO.accent}</span>
          </h1>
          <p className={classes.lead}>{HERO.lead}</p>
          <div className={classes.actions}>
            {HERO.links.map((link, n) => (
              <Link
                key={link.to}
                to={link.to}
                className={n === 0 ? classes.primary : classes.secondary}
                underline="none"
              >
                {link.title}
              </Link>
            ))}
            <Link
              to="https://backstage.io"
              className={classes.powered}
              underline="none"
            >
              <span>
                <img src={backstage} alt="" width={16} height={16} />
              </span>
              Powered by&nbsp;Backstage
            </Link>
          </div>
        </div>
        <div className={classes.mark}>
          <LogoMark size={128} />
        </div>
      </header>
      <nav className={classes.jump} aria-label="이 페이지의 내용">
        {(Object.keys(SECTIONS) as SectionId[]).map(id => (
          <a key={id} href={`#${id}`}>
            {SECTIONS[id].title}
            {totals[id] !== undefined && <span>{totals[id]}</span>}
          </a>
        ))}
      </nav>
      <Section id="repos" all="/catalog">
        {status}
        <ul className={classes.grid}>
          {repos.map(e => (
            <RepoCard key={e.metadata.name} entity={e} />
          ))}
        </ul>
      </Section>
      <Section id="templates" all="/create">
        <ul className={classes.grid}>
          {templates.map(e => (
            <TemplateCard key={e.metadata.name} entity={e} used={used(e)} />
          ))}
          {starter && <TemplateCard entity={starter} />}
        </ul>
      </Section>
      <Section id="apis" all="/api-docs">
        <ul className={classes.grid}>
          {apis.map(e => (
            <ApiCard key={e.metadata.name} entity={e} by={providerOf(e)} />
          ))}
        </ul>
      </Section>
      <Section id="register">
        <ul className={classes.steps}>
          {REGISTER.map(item => (
            <li key={item.title} className={classes.step}>
              <h3 className={classes.name}>{item.title}</h3>
              <p className={classes.text}>{item.text}</p>
              <Link to={item.to}>{item.link}</Link>
            </li>
          ))}
        </ul>
        <details className={classes.details}>
          <summary>catalog-info.yaml 예시</summary>
          <CodeSnippet text={CATALOG_INFO} language="yaml" showCopyCodeButton />
        </details>
      </Section>
      <Section id="diagrams">
        <PortalDiagrams>
          {status}
          {loaded && (
            <StructureMap templates={templates} repos={repos} apis={apis} />
          )}
        </PortalDiagrams>
      </Section>
      <section className={classes.section}>
        <div className={classes.heading}>
          <h2>Backstage 참고 자료</h2>
        </div>
        <p className={classes.text}>
          이 포털은 오픈 소스 개발자 포털인 Backstage로 만들었습니다. 템플릿과
          카탈로그 파일은 Backstage 형식을 그대로 씁니다.
        </p>
        <ul className={classes.references}>
          {REFERENCES.map(item => (
            <li key={item.to}>
              <Link to={item.to}>{item.title}</Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
};
