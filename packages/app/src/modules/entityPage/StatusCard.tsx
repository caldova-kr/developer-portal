import { ReactNode, useEffect, useState } from 'react';
import { Link } from '@backstage/core-components';
import {
  githubAuthApiRef,
  useApi,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import { useEntity } from '@backstage/plugin-catalog-react';
import { ago } from '../home/ago';
import { portalTranslationRef, useLanguage } from '../language';
import { Activity, readActivity } from './activity';
import { SLUG } from './links';
import { lookOf } from './looks';
import './entityPage.css';

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);

function Tile(props: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  to: string;
  tone?: string;
  wide?: boolean;
  children?: ReactNode;
}) {
  const { label, value, note, to, tone, wide, children } = props;
  return (
    <Link
      to={to}
      className="portal-tile"
      data-tone={tone}
      data-wide={wide || undefined}
      underline="none"
    >
      <span className="portal-tile-label">{label}</span>
      <span className="portal-tile-value">{value}</span>
      {children}
      {note && <span className="portal-tile-label">{note}</span>}
    </Link>
  );
}

const Weeks = ({ weeks }: { weeks: number[] }) => {
  const most = Math.max(...weeks, 1);
  return (
    <span className="portal-weeks" aria-hidden="true">
      {weeks.map((count, week) => (
        <i
          key={week}
          data-empty={!count || undefined}
          style={{ height: count ? `${20 + (80 * count) / most}%` : 3 }}
        />
      ))}
    </span>
  );
};

interface Shown {
  slug: string;
  activity?: Activity;
  failed?: boolean;
}

/** What goes on in the repository, before what it says about itself. */
export function StatusCard() {
  const { entity } = useEntity();
  const { t } = useTranslationRef(portalTranslationRef);
  const { language } = useLanguage();
  const github = useApi(githubAuthApiRef);
  const slug = entity.metadata.annotations![SLUG];
  const [state, setState] = useState<Shown>({ slug });

  useEffect(() => {
    let current = true;
    setState({ slug });
    github
      .getAccessToken()
      .then(token => readActivity(slug, token))
      .then(
        activity => current && setState({ slug, activity }),
        () => current && setState({ slug, failed: true }),
      );
    return () => {
      current = false;
    };
  }, [github, slug]);

  const shown: Shown = state.slug === slug ? state : { slug };
  const { activity, failed } = shown;
  if (failed) {
    return <p className="portal-tile-label">{t('entity.activityFailed')}</p>;
  }
  if (!activity) {
    return <div className="portal-tiles" data-loading="" aria-busy="true" />;
  }
  const url = `https://github.com/${slug}`;
  const { weeks, run, pullRequests, issues, languages } = activity;
  const commits = sum(weeks);
  return (
    <section className="portal-activity" aria-label={t('entity.activity')}>
      <div className="portal-tiles" data-look={lookOf(entity)}>
        <Tile
          wide
          label={t('entity.commits')}
          value={commits}
          to={`${url}/commits`}
        >
          <Weeks weeks={weeks} />
        </Tile>
        {run && (
          <Tile
            label={t('entity.lastRun')}
            value={t(`entity.run.${run.result}`)}
            note={ago(run.at, language)}
            to={run.url}
            tone={run.state}
          />
        )}
        <Tile
          label={t('entity.pullRequests')}
          value={pullRequests}
          to={`${url}/pulls`}
        />
        <Tile label={t('entity.issues')} value={issues} to={`${url}/issues`} />
        {languages.length > 0 && (
          <Tile
            label={t('entity.language')}
            value={languages[0].name}
            note={`${Math.round(languages[0].share * 100)}%`}
            to={url}
          >
            <span className="portal-languages" aria-hidden="true">
              {languages.map(({ name, color, share }) => (
                <i key={name} style={{ background: color, flexGrow: share }} />
              ))}
              <i style={{ flexGrow: 1 - sum(languages.map(l => l.share)) }} />
            </span>
          </Tile>
        )}
      </div>
    </section>
  );
}
