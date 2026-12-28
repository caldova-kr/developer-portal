import { useEffect, useState } from 'react';
import type { Entity } from '@backstage/catalog-model';
import { Link, Progress } from '@backstage/core-components';
import { useApi } from '@backstage/frontend-plugin-api';
import { catalogApiRef } from '@backstage/plugin-catalog-react';
import { makeStyles } from '@material-ui/core/styles';
import { LogoMark, Wordmark } from '../brand/Logo';

const CREATED = 'portal.caldova-kr/created-at';
const SITE = 'portal.caldova-kr/site';

const STEPS = [
  {
    title: '템플릿 고르기',
    text: '새로 만들기에서 "Microsoft 이벤트 노트 레포"를 고르고 행사와 연도를 넣습니다. 날짜와 장소는 정해지지 않았으면 비워 둡니다.',
    to: '/create',
    link: '새로 만들기',
  },
  {
    title: '만들 곳 고르기',
    text: '조직(caldova-kr) 또는 내 개인 계정을 고릅니다. 개인 계정은 처음 한 번 포털 앱을 설치하고 All repositories 를 골라야 합니다.',
    to: 'https://github.com/apps/caldova-kr-portal/installations/new',
    link: '내 계정에 앱 설치',
  },
  {
    title: '사이트 확인하기',
    text: '1분쯤 뒤 이 화면과 카탈로그에 나타나고, 2분쯤 뒤 사이트가 열립니다. 열리지 않으면 카탈로그에서 레포를 눌러 GitHub Actions 탭을 봅니다.',
    to: '/catalog',
    link: '카탈로그',
  },
  {
    title: '노트 쓰기',
    text: '세션을 이슈로 올리고 담당자를 나로 지정합니다. Copilot 과 함께 노트를 쓴 뒤 PR 을 올리면 사이트에 반영됩니다.',
    to: 'https://github.com/caldova-kr/microsoft-ignite-2026/blob/main/CONTRIBUTING.md',
    link: '기여 방법',
  },
];

const TIPS = [
  {
    title: 'Copilot 으로 만들고 싶어요',
    text: 'event-notes-template 레포를 VS Code 에서 열고 Copilot 에 "Build 2027 레포 만들어줘"라고 하면 됩니다. 결과는 포털에서 만든 것과 같습니다.',
  },
  {
    title: '만든 레포가 안 보여요',
    text: '공개 레포만 나옵니다. 개인 계정의 레포는 caldova-portal 토픽이 있어야 하는데, 포털이나 Copilot 으로 만들면 자동으로 붙습니다.',
  },
  {
    title: '잘못 만들었어요',
    text: 'GitHub 에서 레포를 지우면 1분쯤 뒤 여기에서도 빠집니다. 포털에는 지우는 기능이 없습니다.',
  },
  {
    title: '테크 레이더는 뭔가요',
    text: '우리가 쓰는 기술을 사용 중 · 시험 중 · 살펴보는 중 · 보류로 나눈 지도입니다. 새로 시작할 때 무엇을 고를지 참고하세요.',
  },
];

const useStyles = makeStyles(theme => ({
  page: {
    gridArea: 'pageContent',
    overflowY: 'auto',
    height: '100vh',
    wordBreak: 'keep-all',
    overflowWrap: 'anywhere',
  },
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
  section: { padding: theme.spacing(4, 5, 1) },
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
  number: {
    display: 'grid',
    placeItems: 'center',
    width: 28,
    height: 28,
    marginBottom: theme.spacing(1.25),
    borderRadius: '50%',
    background: '#0b1f3a',
    color: '#48e6c0',
    fontSize: '0.85rem',
    fontWeight: 700,
  },
  tips: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
    gap: theme.spacing(2.5, 4),
    margin: theme.spacing(0, 0, 5),
    '& dt': { fontSize: '0.95rem', fontWeight: 700 },
    '& dd': { marginLeft: 0 },
  },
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
            노트 사이트를 <span className={classes.accent}>클릭 몇 번으로</span>
          </h1>
          <p className={classes.lead}>
            Build · Ignite 세션 노트 레포와 사이트를 만들고, caldova-kr 의
            레포를 한곳에서 찾습니다.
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
        <h2 className={classes.heading}>사용법</h2>
        <ol className={classes.steps}>
          {STEPS.map((step, i) => (
            <li key={step.title} className={classes.step}>
              <span className={classes.number} aria-hidden="true">
                {i + 1}
              </span>
              <h3 className={classes.name}>{step.title}</h3>
              <p className={classes.text}>{step.text}</p>
              <Link to={step.to}>{step.link}</Link>
            </li>
          ))}
        </ol>
      </section>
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
      <section className={classes.section}>
        <h2 className={classes.heading}>자주 묻는 것</h2>
        <dl className={classes.tips}>
          {TIPS.map(tip => (
            <div key={tip.title}>
              <dt>{tip.title}</dt>
              <dd className={classes.text}>{tip.text}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
};
