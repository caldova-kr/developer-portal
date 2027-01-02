import {
  ComponentType,
  CSSProperties,
  Fragment,
  ReactNode,
  useEffect,
  useState,
} from 'react';
import type { Entity } from '@backstage/catalog-model';
import { CodeSnippet, Link, Progress } from '@backstage/core-components';
import { useApi, useTranslationRef } from '@backstage/frontend-plugin-api';
import { catalogApiRef } from '@backstage/plugin-catalog-react';
import { assistantApiRef } from '@internal/plugin-assistant-react';
import { makeStyles, useTheme } from '@material-ui/core/styles';
import DiagramsIcon from '@material-ui/icons/AccountTree';
import ApisIcon from '@material-ui/icons/Extension';
import TemplatesIcon from '@material-ui/icons/FileCopy';
import ReferenceIcon from '@material-ui/icons/MenuBook';
import RegisterIcon from '@material-ui/icons/PlaylistAdd';
import ReposIcon from '@material-ui/icons/Storage';
import backstage from './icons/backstage.svg';
import { Wordmark } from '../brand/Logo';
import { PANEL } from '../brand/panel';
import { PortalBlocks } from '../cover/Drawing';
import { Cover, useCover } from '../cover/Cover';
import { githubOf, pathOf, siteOf } from '../entityPage/links';
import { portalTranslationRef, useLanguage } from '../language';
import {
  CATALOG_INFO,
  HERO,
  REFERENCES,
  REGISTER,
  SectionId,
  SECTIONS,
} from './guide';
import { PortalDiagrams } from './PortalDiagrams';
import { edgesOf, refOf, StructureMap } from './StructureMap';
import { ago } from './ago';
import { bySource, PUSHED, readAll, sourceOf } from './readAll';

const OPEN = 'portal.caldova-kr/open-issues';

/** The template that makes templates: listed after the others, and not counted. */
const STARTER = 'new-template';

const ICONS: Record<SectionId, ComponentType<{ fontSize?: 'small' }>> = {
  repos: ReposIcon,
  templates: TemplatesIcon,
  apis: ApisIcon,
  reference: ReferenceIcon,
  register: RegisterIcon,
  diagrams: DiagramsIcon,
};

const useStyles = makeStyles(theme => {
  const dark = theme.palette.type === 'dark';
  const { paper } = theme.palette.background;
  const shadow = dark
    ? 'none'
    : '0 1px 2px rgb(24 48 110 / 5%), 0 8px 24px rgb(24 48 110 / 6%)';
  const gutter = {
    marginLeft: theme.spacing(5),
    marginRight: theme.spacing(5),
    [theme.breakpoints.down('xs')]: {
      marginLeft: theme.spacing(2),
      marginRight: theme.spacing(2),
    },
  };
  const pill = {
    display: 'inline-flex',
    alignItems: 'center',
    borderRadius: 999,
    '&:hover': { textDecoration: 'none' },
  };
  const surface = {
    borderRadius: 20,
    background: paper,
    boxShadow: shadow,
  };
  const list = { margin: 0, padding: 0, listStyle: 'none' };
  return {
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
      ...gutter,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing(4),
      marginTop: theme.spacing(3),
      padding: theme.spacing(4.5, 6),
      borderRadius: 28,
      color: theme.palette.text.primary,
      background: PANEL[theme.palette.type],
      [theme.breakpoints.down('xs')]: {
        margin: theme.spacing(2, 2, 0),
        padding: theme.spacing(4, 3),
      },
    },
    title: {
      margin: theme.spacing(2, 0, 1.5),
      fontSize: 'clamp(1.8rem, 3.3vw, 2.75rem)',
      fontWeight: 700,
      letterSpacing: '-0.035em',
      lineHeight: 1.2,
    },
    accent: { color: theme.palette.primary.main },
    lead: { margin: 0, fontSize: '1.05rem', lineHeight: 1.6 },
    ask: {
      display: 'flex',
      gap: theme.spacing(1),
      maxWidth: 560,
      marginTop: theme.spacing(3),
      padding: theme.spacing(0.75),
      borderRadius: 999,
      background: paper,
      boxShadow: shadow,
      '&:focus-within': { outline: `3px solid ${theme.palette.primary.main}` },
      '& input': {
        flex: 1,
        minWidth: 0,
        padding: theme.spacing(1, 2),
        border: 0,
        outline: 0,
        background: 'none',
        color: 'inherit',
        font: 'inherit',
      },
      '& button': {
        padding: theme.spacing(1, 2.5),
        border: 0,
        borderRadius: 999,
        background: theme.palette.primary.main,
        color: theme.palette.primary.contrastText,
        font: 'inherit',
        fontWeight: 600,
        cursor: 'pointer',
      },
    },
    actions: {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: theme.spacing(1.25),
      marginTop: theme.spacing(3.5),
    },
    primary: {
      ...pill,
      padding: theme.spacing(1.5, 3),
      background: theme.palette.primary.main,
      color: theme.palette.primary.contrastText,
      fontWeight: 700,
      '&:hover': {
        background: theme.palette.linkHover,
        color: theme.palette.primary.contrastText,
        textDecoration: 'none',
      },
    },
    secondary: {
      ...pill,
      padding: theme.spacing(1.5, 3),
      background: dark ? 'rgb(255 255 255 / 12%)' : '#fff',
      color: theme.palette.text.primary,
      fontWeight: 600,
      '&:hover': {
        background: dark ? 'rgb(255 255 255 / 20%)' : 'rgb(255 255 255 / 65%)',
        color: theme.palette.text.primary,
        textDecoration: 'none',
      },
    },
    powered: {
      ...pill,
      gap: theme.spacing(1),
      padding: theme.spacing(0.75, 1.5, 0.75, 0.75),
      color: theme.palette.text.primary,
      fontSize: '0.9rem',
      '& span': {
        display: 'grid',
        placeItems: 'center',
        width: 28,
        height: 28,
        borderRadius: '50%',
        background: '#fff',
      },
      '&:hover': {
        color: theme.palette.text.primary,
        textDecoration: 'underline',
      },
    },
    mark: {
      flex: 'none',
      marginRight: theme.spacing(-2),
      '& svg': { display: 'block' },
      [theme.breakpoints.down('md')]: { display: 'none' },
    },
    jump: {
      ...gutter,
      position: 'sticky',
      top: 12,
      zIndex: 1,
      display: 'flex',
      width: 'fit-content',
      maxWidth: 'calc(100% - 32px)',
      gap: theme.spacing(0.5),
      overflowX: 'auto',
      scrollbarWidth: 'none',
      marginTop: theme.spacing(2),
      padding: theme.spacing(0.75),
      borderRadius: 999,
      background: paper,
      boxShadow: dark
        ? `0 0 0 1px ${theme.palette.border}, 0 8px 24px rgb(0 0 0 / 45%)`
        : '0 1px 2px rgb(24 48 110 / 8%), 0 8px 24px rgb(24 48 110 / 10%)',
      '& a': {
        padding: theme.spacing(1, 2),
        borderRadius: 999,
        color: theme.palette.text.primary,
        fontSize: '0.9rem',
        fontWeight: 600,
        whiteSpace: 'nowrap',
        textDecoration: 'none',
        '&:hover, &:focus-visible': {
          background: 'color-mix(in srgb, var(--tone) 8%, transparent)',
        },
      },
      '& span': {
        marginLeft: theme.spacing(0.75),
        color: 'var(--tone)',
      },
    },
    // The heading stops below the links that stay at the top
    section: {
      ...gutter,
      paddingTop: theme.spacing(6),
      scrollMarginTop: '40px',
    },
    heading: {
      display: 'flex',
      alignItems: 'center',
      gap: theme.spacing(1.5),
      '& h2': {
        margin: 0,
        fontSize: '1.5rem',
        fontWeight: 700,
        letterSpacing: '-0.025em',
      },
      '& a': { fontSize: '0.9rem', fontWeight: 600 },
    },
    icon: {
      display: 'grid',
      placeItems: 'center',
      width: 40,
      height: 40,
      borderRadius: 14,
      background: 'color-mix(in srgb, var(--tone) 16%, transparent)',
      color: 'var(--tone)',
    },
    sectionLead: {
      margin: theme.spacing(1.25, 0, 2.5),
      color: theme.palette.text.secondary,
      fontSize: '0.95rem',
      lineHeight: 1.6,
    },
    source: {
      display: 'flex',
      alignItems: 'baseline',
      gap: theme.spacing(1),
      margin: theme.spacing(0, 0, 1.5),
      fontSize: '0.9rem',
      color: theme.palette.text.secondary,
      '$grid + &': { marginTop: theme.spacing(4) },
      '& h3': {
        margin: 0,
        fontSize: '1.08rem',
        color: theme.palette.text.primary,
      },
      '& a': { marginLeft: 'auto' },
    },
    grid: {
      ...list,
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 290px), 1fr))',
      gap: theme.spacing(2.5),
    },
    steps: {
      ...list,
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
      gap: theme.spacing(2.5),
    },
    step: {
      ...surface,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-start',
      padding: theme.spacing(3),
      '& p': { flex: 1, marginBottom: theme.spacing(2) },
      '& a': { fontSize: '0.88rem', fontWeight: 600 },
    },
    details: {
      marginTop: theme.spacing(2),
      '& summary': { cursor: 'pointer', fontSize: '0.9rem', fontWeight: 600 },
    },
    references: {
      ...list,
      display: 'flex',
      flexWrap: 'wrap',
      gap: theme.spacing(1, 3),
      margin: theme.spacing(1.5, 0, 6),
      fontSize: '0.9rem',
      fontWeight: 600,
    },
    card: {
      ...surface,
      display: 'flex',
      flexDirection: 'column',
      '@media (prefers-reduced-motion: no-preference)': {
        transition: 'transform 160ms',
        '&:hover': { transform: 'translateY(-3px)' },
      },
    },
    starter: {
      border: '2px dashed color-mix(in srgb, var(--tone) 45%, transparent)',
      background: 'transparent',
      boxShadow: 'none',
    },
    cover: {
      display: 'grid',
      placeItems: 'center',
      aspectRatio: '2 / 1',
      overflow: 'hidden',
      margin: theme.spacing(1.25, 1.25, 0),
      borderRadius: 14,
      background: PANEL[theme.palette.type],
      '& > *': { width: '100%', height: '100%', objectFit: 'cover' },
    },
    body: { flex: 1, padding: theme.spacing(2.5, 2.5, 1) },
    name: {
      margin: 0,
      fontSize: '1.08rem',
      fontWeight: 700,
      letterSpacing: '-0.015em',
      wordBreak: 'break-word',
      '& a': { color: theme.palette.text.primary },
    },
    text: {
      margin: theme.spacing(0.75, 0, 0),
      color: theme.palette.text.secondary,
      fontSize: '0.9rem',
      lineHeight: 1.6,
    },
    links: {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: theme.spacing(1),
      padding: theme.spacing(1, 2.5, 2.5),
      fontSize: '0.84rem',
      '& > a': {
        ...pill,
        padding: theme.spacing(0.5, 1.5),
        // Any stronger, and the words on it are hard to read
        background: 'color-mix(in srgb, var(--tone) 8%, transparent)',
        color: 'var(--tone)',
        fontWeight: 600,
        '&:hover': {
          boxShadow: 'inset 0 0 0 1.5px var(--tone)',
          color: 'var(--tone)',
          textDecoration: 'none',
        },
      },
    },
    count: { marginLeft: 'auto', color: theme.palette.text.secondary },
    // Keeps the diagram panel in step with the cards
    panel: { '& > [role=tabpanel]': { boxShadow: shadow } },
  };
});

/** The colour of a section, for everything in it. */
function useTone() {
  const mode = useTheme().palette.type;
  return (id: SectionId) =>
    ({ '--tone': SECTIONS[id].tone[mode] } as CSSProperties);
}

const RepoCard = ({ entity }: { entity: Entity }) => {
  const classes = useStyles();
  const { t } = useTranslationRef(portalTranslationRef);
  const { language } = useLanguage();
  const { annotations = {}, name, title, description } = entity.metadata;
  const cover = useCover(entity);
  const site = siteOf(entity);
  const pushed = annotations[PUSHED];
  const open = Number(annotations[OPEN] ?? 0);
  const github = githubOf(entity);
  return (
    <li className={classes.card}>
      <div className={classes.cover}>
        <Cover entity={entity} cover={cover} lazy />
      </div>
      <div className={classes.body}>
        <h3 className={classes.name}>
          <Link to={pathOf(entity)}>{title ?? name}</Link>
        </h3>
        <p className={classes.text}>{description}</p>
      </div>
      <div className={classes.links}>
        {site && <Link to={site}>{t('home.site')}</Link>}
        {github && <Link to={github}>GitHub</Link>}
        {github && open > 0 && (
          <Link to={`${github}/issues`}>
            {t('home.open', { number: String(open) })}
          </Link>
        )}
        {pushed && (
          <time
            className={classes.count}
            dateTime={pushed}
            title={new Date(pushed).toLocaleString(language)}
          >
            {ago(pushed, language)}
          </time>
        )}
      </div>
    </li>
  );
};

const TemplateCard = ({ entity, used }: { entity: Entity; used?: number }) => {
  const classes = useStyles();
  const { t } = useTranslationRef(portalTranslationRef);
  const { name, namespace = 'default', title, description } = entity.metadata;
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
        <Link to={`/create/templates/${namespace}/${name}`}>
          {t('home.make')}
        </Link>
        <Link to={pathOf(entity)}>{t('home.details')}</Link>
        {used !== undefined && (
          <span className={classes.count}>
            {t('home.used', { number: String(used) })}
          </span>
        )}
      </div>
    </li>
  );
};

const ApiCard = ({ entity, by }: { entity: Entity; by?: Entity }) => {
  const classes = useStyles();
  const { t } = useTranslationRef(portalTranslationRef);
  const { name, title, description } = entity.metadata;
  return (
    <li className={classes.card}>
      <div className={classes.body}>
        <h3 className={classes.name}>{title ?? name}</h3>
        <p className={classes.text}>{description}</p>
      </div>
      <div className={classes.links}>
        <Link to={`${pathOf(entity)}/definition`}>{t('home.definition')}</Link>
        {by && (
          <span className={classes.count}>
            {t('home.providedBy')}{' '}
            <Link to={pathOf(by)}>{by.metadata.title ?? by.metadata.name}</Link>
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
  const tone = useTone();
  const { t } = useTranslationRef(portalTranslationRef);
  const { say } = useLanguage();
  const { title, lead } = SECTIONS[id];
  const Icon = ICONS[id];
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={classes.section}
      style={tone(id)}
    >
      <div className={classes.heading}>
        <span className={classes.icon} aria-hidden="true">
          <Icon fontSize="small" />
        </span>
        <h2 id={`${id}-title`}>{say(title)}</h2>
        {all && <Link to={all}>{t('home.all')}</Link>}
      </div>
      <p className={classes.sectionLead}>{say(lead)}</p>
      {children}
    </section>
  );
};

/** For those who do not know where to begin: straight to the assistant. */
const AskBox = () => {
  const classes = useStyles();
  const assistant = useApi(assistantApiRef);
  const { t } = useTranslationRef(portalTranslationRef);
  const { say } = useLanguage();
  const [question, setQuestion] = useState('');
  return (
    <form
      className={classes.ask}
      onSubmit={event => {
        event.preventDefault();
        assistant.open(question.trim() || undefined);
        setQuestion('');
      }}
    >
      <input
        aria-label={t('home.ask')}
        placeholder={say(HERO.ask)}
        value={question}
        maxLength={2000}
        onChange={event => setQuestion(event.target.value)}
      />
      <button type="submit">{t('home.send')}</button>
    </form>
  );
};

export const HomePage = () => {
  const classes = useStyles();
  const { t } = useTranslationRef(portalTranslationRef);
  const { say } = useLanguage();
  const tone = useTone();
  const catalog = useApi(catalogApiRef);
  const [items, setItems] = useState<Entity[] | Error>();

  useEffect(() => {
    let current = true;
    readAll(catalog).then(
      found => current && setItems(found),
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
  const components = all.filter(e => e.kind === 'Component');
  const repos = components.filter(e => !sourceOf(e));
  const sources = bySource(components);
  const apis = all.filter(e => e.kind === 'API');
  const { made, provided } = edgesOf(repos);
  const used = (template: Entity) =>
    made.filter(e => e.from === refOf(template)).length;
  const providerOf = (api: Entity) => {
    const edge = provided.find(e => e.to === refOf(api));
    return repos.find(e => refOf(e) === edge?.from);
  };
  // Lists are named in the config: a new one goes by that name until it has one in modules/language.
  const nameOf = (source: string) => {
    const key = `home.sources.${source}`;
    const said = t(key as 'home.sources.microsoft');
    return said === key ? source : said;
  };
  const loaded = Array.isArray(items);
  const totals: Partial<Record<SectionId, number>> = loaded
    ? {
        repos: repos.length,
        templates: templates.length,
        apis: apis.length,
        reference: components.length - repos.length,
      }
    : {};
  const sections = (Object.keys(SECTIONS) as SectionId[]).filter(
    id => id !== 'reference' || sources.length > 0,
  );
  const status = (
    <>
      {!items && <Progress />}
      {items instanceof Error && (
        <p>{t('home.failed', { message: items.message })}</p>
      )}
    </>
  );

  return (
    <main className={classes.page}>
      <header className={classes.hero}>
        <div>
          <Wordmark fontSize={20} />
          <h1 className={classes.title}>
            {say(HERO.title)}{' '}
            <span className={classes.accent}>{say(HERO.accent)}</span>
          </h1>
          <p className={classes.lead}>{say(HERO.lead)}</p>
          <AskBox />
          <div className={classes.actions}>
            {HERO.links.map((link, n) => (
              <Link
                key={link.to}
                to={link.to}
                className={n === 0 ? classes.primary : classes.secondary}
                underline="none"
              >
                {say(link.title)}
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
          <PortalBlocks width={380} />
        </div>
      </header>
      <nav className={classes.jump} aria-label={t('home.contents')}>
        {sections.map(id => (
          <a key={id} href={`#${id}`} style={tone(id)}>
            {say(SECTIONS[id].title)}
            {totals[id] !== undefined && <span>{totals[id]}</span>}
          </a>
        ))}
      </nav>
      <Section id="repos" all="/catalog">
        {status}
        <ul className={classes.grid}>
          {repos.map(e => (
            <RepoCard key={refOf(e)} entity={e} />
          ))}
        </ul>
      </Section>
      <Section id="templates" all="/create">
        <ul className={classes.grid}>
          {templates.map(e => (
            <TemplateCard key={refOf(e)} entity={e} used={used(e)} />
          ))}
          {starter && <TemplateCard entity={starter} />}
        </ul>
      </Section>
      <Section id="apis" all="/api-docs">
        <ul className={classes.grid}>
          {apis.map(e => (
            <ApiCard key={refOf(e)} entity={e} by={providerOf(e)} />
          ))}
        </ul>
      </Section>
      {sources.length > 0 && (
        <Section id="reference">
          {sources.map(([source, list]) => (
            <Fragment key={source}>
              <div className={classes.source}>
                <h3>{nameOf(source)}</h3>
                <span>{list.length}</span>
                <Link
                  to={`/catalog?filters[kind]=component&filters[type]=${encodeURIComponent(
                    source,
                  )}`}
                >
                  {t('home.all')}
                </Link>
              </div>
              <ul className={classes.grid}>
                {list.map(e => (
                  <RepoCard key={refOf(e)} entity={e} />
                ))}
              </ul>
            </Fragment>
          ))}
        </Section>
      )}
      <Section id="register">
        <ul className={classes.steps}>
          {REGISTER.map(item => (
            <li key={say(item.to)} className={classes.step}>
              <h3 className={classes.name}>{say(item.title)}</h3>
              <p className={classes.text}>{say(item.text)}</p>
              <Link to={say(item.to)}>{say(item.link)}</Link>
            </li>
          ))}
        </ul>
        <details className={classes.details}>
          <summary>{t('home.example')}</summary>
          <CodeSnippet
            text={say(CATALOG_INFO)}
            language="yaml"
            showCopyCodeButton
          />
        </details>
      </Section>
      <Section id="diagrams">
        <div className={classes.panel}>
          <PortalDiagrams>
            {status}
            {loaded && (
              <StructureMap templates={templates} repos={repos} apis={apis} />
            )}
          </PortalDiagrams>
        </div>
      </Section>
      <section className={classes.section}>
        <div className={classes.heading}>
          <h2>{t('home.references')}</h2>
        </div>
        <p className={classes.text}>{t('home.about')}</p>
        <ul className={classes.references}>
          {REFERENCES.map(item => (
            <li key={item.to}>
              <Link to={item.to}>{say(item.title)}</Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
};
