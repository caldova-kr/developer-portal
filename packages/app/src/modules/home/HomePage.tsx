import { useEffect, useState } from 'react';
import type { Entity } from '@backstage/catalog-model';
import { Link, Progress } from '@backstage/core-components';
import { useApi } from '@backstage/frontend-plugin-api';
import { catalogApiRef } from '@backstage/plugin-catalog-react';
import { makeStyles } from '@material-ui/core/styles';
import { LogoMark, Wordmark } from '../brand/Logo';

const CREATED = 'portal.caldova-kr/created-at';
const SITE = 'portal.caldova-kr/site';

const useStyles = makeStyles(theme => ({
  page: { gridArea: 'pageContent', overflowY: 'auto', height: '100vh' },
  hero: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(4),
    padding: theme.spacing(6, 5),
    color: '#fff',
    background:
      'radial-gradient(60% 120% at 88% 40%, rgb(48 168 255 / 28%), transparent 70%), linear-gradient(120deg, #0b1f3a 30%, #12385d)',
  },
  title: {
    margin: theme.spacing(2, 0, 1),
    fontSize: 'clamp(1.8rem, 3.4vw, 2.7rem)',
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
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: theme.spacing(1.5),
    marginTop: theme.spacing(3),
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
  section: { padding: theme.spacing(4, 5, 6) },
  heading: {
    margin: theme.spacing(0, 0, 2),
    fontSize: '1.15rem',
    fontWeight: 700,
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

const Cover = ({ site }: { site?: string }) => {
  const [failed, setFailed] = useState(false);
  const classes = useStyles();
  return (
    <div className={classes.cover}>
      {site && !failed ? (
        <img
          src={new URL('assets/social-preview.png', site).href}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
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
  return (
    <li className={classes.card}>
      <Cover site={site} />
      <div className={classes.body}>
        <h3 className={classes.name}>
          <Link to={`/catalog/default/component/${name}`}>{title ?? name}</Link>
        </h3>
        <p className={classes.text}>{description}</p>
      </div>
      <div className={classes.links}>
        {site && <Link to={site}>사이트</Link>}
        <Link
          to={`https://github.com/${annotations['github.com/project-slug']}`}
        >
          GitHub
        </Link>
      </div>
    </li>
  );
};

export const HomePage = () => {
  const classes = useStyles();
  const catalog = useApi(catalogApiRef);
  const [repos, setRepos] = useState<Entity[] | Error>();

  useEffect(() => {
    let current = true;
    catalog
      .queryEntities({
        filter: { kind: 'Component' },
        orderFields: {
          field: `metadata.annotations.${CREATED}`,
          order: 'desc',
        },
        limit: 200,
      })
      .then(
        ({ items }) =>
          current &&
          setRepos(items.filter(e => e.metadata.annotations?.[CREATED])),
        error => current && setRepos(error),
      );
    return () => {
      current = false;
    };
  }, [catalog]);

  return (
    <main className={classes.page}>
      <header className={classes.hero}>
        <div>
          <Wordmark fontSize={20} />
          <h1 className={classes.title}>
            만들고, 모으고, <span className={classes.accent}>다시 찾는 곳</span>
          </h1>
          <p className={classes.lead}>
            템플릿으로 새 노트 사이트를 만들고, caldova-kr 의 레포와 사이트를
            한곳에서 찾습니다.
          </p>
          <div className={classes.actions}>
            <Link to="/create" className={classes.primary} underline="none">
              새로 만들기
            </Link>
            <Link to="/catalog" className={classes.secondary} underline="none">
              카탈로그
            </Link>
            <Link
              to="/tech-radar"
              className={classes.secondary}
              underline="none"
            >
              테크 레이더
            </Link>
          </div>
        </div>
        <div className={classes.mark}>
          <LogoMark size={190} />
        </div>
      </header>
      <section className={classes.section}>
        <h2 className={classes.heading}>사이트와 레포 — 최근에 만든 순</h2>
        {!repos && <Progress />}
        {repos instanceof Error && (
          <p>목록을 불러오지 못했습니다: {repos.message}</p>
        )}
        {Array.isArray(repos) && (
          <ul className={classes.grid}>
            {repos.map(e => (
              <RepoCard key={e.metadata.name} entity={e} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
};
