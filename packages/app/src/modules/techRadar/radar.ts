import type { TechRadarApi } from '@backstage-community/plugin-tech-radar';
import { inLanguage, Text } from '../language';

/**
 * The radar's content. Every entry is something an actual repository of the organization uses (or says it is
 * looking at), with a link to where. Change a ring by adding a line to `history`, newest first.
 */
type Ring = 'adopt' | 'trial' | 'assess' | 'hold';
type Quadrant = 'platform' | 'framework' | 'language' | 'practice';
interface Entry {
  title: Text;
  quadrant: Quadrant;
  description: Text;
  link: string;
  history: { ring: Ring; date: string; note: Text }[];
}

const GH = 'https://github.com/caldova-kr';
const now = (ring: Ring, note: Text, date = '2026-12-28') => [
  { ring, date, note },
];

const entries: Entry[] = [
  {
    title: 'GitHub Pages',
    quadrant: 'platform',
    description: {
      ko: '모든 사이트를 서버 없이 호스팅합니다.',
      en: 'Hosts all the sites, without a server.',
    },
    link: 'https://caldova-kr.github.io/microsoft-ignite-2026/site/',
    history: now('adopt', {
      ko: '노트 사이트 전체에서 사용',
      en: 'Used by all the note sites',
    }),
  },
  {
    title: 'GitHub Actions',
    quadrant: 'platform',
    description: {
      ko: '검증, 빌드, 배포와 카탈로그 갱신을 맡습니다.',
      en: 'Checks, builds, deploys and refreshes the catalogs.',
    },
    link: `${GH}/microsoft-ignite-2026/tree/main/.github/workflows`,
    history: now('adopt', {
      ko: '노트 사이트 전체에서 사용',
      en: 'Used by all the note sites',
    }),
  },
  {
    title: 'Azure Functions',
    quadrant: 'platform',
    description: {
      ko: '사이트 Agent 의 GitHub 로그인 중계(Flex Consumption)에 씁니다.',
      en: 'Relays the GitHub sign-in of the sites’ Agent (Flex Consumption).',
    },
    link: `${GH}/microsoft-ignite-2026/tree/main/relay`,
    history: now('trial', {
      ko: 'Ignite 2026 사이트의 로그인 중계',
      en: 'Sign-in relay of the Ignite 2026 site',
    }),
  },
  {
    title: 'Azure Container Apps',
    quadrant: 'platform',
    description: {
      ko: '이 포털이 돌아가는 곳입니다.',
      en: 'Where this portal runs.',
    },
    link: 'https://learn.microsoft.com/azure/container-apps/',
    history: now('trial', {
      ko: '포털 배포로 시작',
      en: 'Began with the portal',
    }),
  },
  {
    title: 'Azure Front Door',
    quadrant: 'platform',
    description: {
      ko: '포털 앞단의 WAF 와 도메인 · 인증서를 맡습니다.',
      en: 'The WAF, domain and certificate in front of the portal.',
    },
    link: 'https://learn.microsoft.com/azure/frontdoor/',
    history: now('trial', {
      ko: '포털 배포로 시작',
      en: 'Began with the portal',
    }),
  },
  {
    title: 'Material for MkDocs',
    quadrant: 'framework',
    description: {
      ko: '문서와 노트 사이트의 생성기입니다.',
      en: 'Generates the documentation and note sites.',
    },
    link: 'https://squidfunk.github.io/mkdocs-material/',
    history: now('adopt', {
      ko: '문서 · 노트 사이트에서 사용',
      en: 'Used by the documentation and note sites',
    }),
  },
  {
    title: 'Zensical',
    quadrant: 'framework',
    description: {
      ko: 'Material for MkDocs 팀의 다음 생성기입니다. Ignite 2026 리포지토리의 로드맵에 이전 검토가 적혀 있습니다.',
      en: 'The next generator from the Material for MkDocs team. The roadmap of the Ignite 2026 repository mentions a possible move.',
    },
    link: 'https://zensical.org/',
    history: now('assess', {
      ko: 'MkDocs 이전 후보로 검토',
      en: 'Considered as a successor to MkDocs',
    }),
  },
  {
    title: 'D3',
    quadrant: 'framework',
    description: {
      ko: '숫자로 보기의 차트와 홈의 키노트 도면을 그립니다.',
      en: 'Draws the charts and the keynote map on the site.',
    },
    link: 'https://d3js.org/',
    history: now('adopt', {
      ko: 'Ignite 2026 사이트에서 사용',
      en: 'Used by the Ignite 2026 site',
    }),
  },
  {
    title: 'Backstage',
    quadrant: 'framework',
    description: {
      ko: '이 포털입니다. 리포지토리 생성과 목록을 한곳에 모읍니다.',
      en: 'This portal. Making and finding repositories in one place.',
    },
    link: 'https://backstage.io/',
    history: now('trial', { ko: '포털 시작', en: 'The portal began' }),
  },
  {
    title: 'Python',
    quadrant: 'language',
    description: {
      ko: '카탈로그 수집, 페이지 생성, 검증 도구를 씁니다.',
      en: 'The tools that collect catalogs, generate pages and check them.',
    },
    link: `${GH}/event-notes-template/tree/main/tools`,
    history: now('adopt', {
      ko: '모든 노트 리포지토리의 도구',
      en: 'Tools of all the note repositories',
    }),
  },
  {
    title: {
      ko: 'JavaScript (프레임워크 없이)',
      en: 'JavaScript (no framework)',
    },
    quadrant: 'language',
    description: {
      ko: '사이트의 탐색기, Agent, 시각화를 빌드 단계 없이 씁니다.',
      en: 'The sites’ explorer, Agent and visualizations, without a build step.',
    },
    link: `${GH}/event-notes-template/tree/main/docs/javascripts`,
    history: now('adopt', {
      ko: '노트 사이트에서 사용',
      en: 'Used by the note sites',
    }),
  },
  {
    title: 'TypeScript',
    quadrant: 'language',
    description: {
      ko: '포털의 화면과 백엔드를 씁니다.',
      en: 'The portal’s screens and backend.',
    },
    link: 'https://www.typescriptlang.org/',
    history: now('trial', { ko: '포털에서 사용', en: 'Used by the portal' }),
  },
  {
    title: 'Bicep',
    quadrant: 'language',
    description: {
      ko: '포털의 Azure 리소스를 정의합니다.',
      en: 'Defines the portal’s Azure resources.',
    },
    link: 'https://learn.microsoft.com/azure/azure-resource-manager/bicep/',
    history: now('trial', {
      ko: '포털 인프라에서 사용',
      en: 'Used for the portal’s infrastructure',
    }),
  },
  {
    title: { ko: 'Copilot 스킬', en: 'Copilot skills' },
    quadrant: 'practice',
    description: {
      ko: '세션 노트 작성과 리뷰, 새 리포지토리 생성을 스킬로 정리해 둡니다.',
      en: 'Writing and reviewing session notes and making new repositories, kept as skills.',
    },
    link: `${GH}/event-notes-template/tree/main/.github/skills`,
    history: now('adopt', {
      ko: '노트 리포지토리에서 사용',
      en: 'Used in the note repositories',
    }),
  },
  {
    title: {
      ko: 'Copilot 플러그인 마켓플레이스',
      en: 'Copilot plugin marketplace',
    },
    quadrant: 'practice',
    description: {
      ko: '구성원이 만든 플러그인을 골라 설치하는 공개 카탈로그입니다.',
      en: 'A public catalog of plugins made by members, to choose and install from.',
    },
    link: `${GH}/copilot-marketplace`,
    history: now('trial', {
      ko: '첫 플러그인 공개',
      en: 'First plugin published',
    }),
  },
  {
    title: { ko: '템플릿 리포지토리', en: 'Template repositories' },
    quadrant: 'practice',
    description: {
      ko: '행사마다 새로 만들지 않고 템플릿에서 시작합니다.',
      en: 'Each event starts from a template instead of from nothing.',
    },
    link: `${GH}/event-notes-template`,
    history: now('trial', {
      ko: '이벤트 노트 템플릿 공개',
      en: 'Event notes template published',
    }),
  },
  {
    title: { ko: '근거 기반 노트', en: 'Notes backed by sources' },
    quadrant: 'practice',
    description: {
      ko: '세션 원문으로 확인한 내용만 쓰고 CI 로 검사합니다.',
      en: 'Only what the session itself confirms is written, and CI checks it.',
    },
    link: `${GH}/microsoft-ignite-2026/blob/main/.github/copilot-instructions.md`,
    history: now('adopt', {
      ko: 'Ignite 2026 노트의 규약',
      en: 'A rule of the Ignite 2026 notes',
    }),
  },
];

export function radarIn(
  language: string,
): Awaited<ReturnType<TechRadarApi['load']>> {
  const say = (text: Text) => inLanguage(language, text);
  return {
    quadrants: [
      {
        id: 'platform',
        name: say({ ko: '플랫폼 · 인프라', en: 'Platforms · infrastructure' }),
      },
      {
        id: 'framework',
        name: say({
          ko: '프레임워크 · 라이브러리',
          en: 'Frameworks · libraries',
        }),
      },
      { id: 'language', name: say({ ko: '언어', en: 'Languages' }) },
      { id: 'practice', name: say({ ko: '일하는 방식', en: 'Practices' }) },
    ],
    // One colour for both themes: at least 3:1 against the white and the dark surface.
    rings: [
      {
        id: 'adopt',
        name: say({ ko: '사용 중', en: 'Adopt' }),
        color: '#00a182',
        description: say({
          ko: '여러 곳에서 쓰고 있고, 새로 시작할 때도 먼저 고릅니다.',
          en: 'Used in several places, and the first choice for something new.',
        }),
      },
      {
        id: 'trial',
        name: say({ ko: '시험 중', en: 'Trial' }),
        color: '#2a7fff',
        description: say({
          ko: '실제 일 하나에 써 보는 중입니다.',
          en: 'Being tried on one real piece of work.',
        }),
      },
      {
        id: 'assess',
        name: say({ ko: '살펴보는 중', en: 'Assess' }),
        color: '#9a62f5',
        description: say({
          ko: '아직 쓰지 않지만 알아보고 있습니다.',
          en: 'Not used yet, but being looked into.',
        }),
      },
      {
        id: 'hold',
        name: say({ ko: '보류', en: 'Hold' }),
        color: '#ee5a1c',
        description: say({
          ko: '새로 시작하는 데는 쓰지 않습니다.',
          en: 'Not for anything new.',
        }),
      },
    ],
    entries: entries.map(e => ({
      key: inLanguage('en', e.title),
      id: inLanguage('en', e.title),
      title: say(e.title),
      quadrant: e.quadrant,
      description: say(e.description),
      links: [
        {
          url: e.link,
          title: say({ ko: '어디서 쓰나', en: 'Where it is used' }),
        },
      ],
      timeline: e.history.map(h => ({
        ringId: h.ring,
        date: new Date(h.date),
        description: say(h.note),
      })),
    })),
  };
}
