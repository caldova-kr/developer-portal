import type { TechRadarApi } from '@backstage-community/plugin-tech-radar';

/**
 * The radar's content. Every entry is something an actual repository of the organization uses (or says it is
 * looking at), with a link to where. Change a ring by adding a line to `history`, newest first.
 */
type Ring = 'adopt' | 'trial' | 'assess' | 'hold';
type Quadrant = 'platform' | 'framework' | 'language' | 'practice';
interface Entry {
  title: string;
  quadrant: Quadrant;
  description: string;
  link: string;
  history: { ring: Ring; date: string; note: string }[];
}

const GH = 'https://github.com/caldova-kr';
const now = (ring: Ring, note: string, date = '2026-12-28') => [
  { ring, date, note },
];

const entries: Entry[] = [
  {
    title: 'GitHub Pages',
    quadrant: 'platform',
    description: '모든 사이트를 서버 없이 호스팅합니다.',
    link: 'https://caldova-kr.github.io/microsoft-ignite-2026/site/',
    history: now('adopt', '노트 사이트 전체에서 사용'),
  },
  {
    title: 'GitHub Actions',
    quadrant: 'platform',
    description: '검증, 빌드, 배포와 카탈로그 갱신을 맡습니다.',
    link: `${GH}/microsoft-ignite-2026/tree/main/.github/workflows`,
    history: now('adopt', '노트 사이트 전체에서 사용'),
  },
  {
    title: 'Azure Functions',
    quadrant: 'platform',
    description:
      '사이트 Agent 의 GitHub 로그인 중계(Flex Consumption)에 씁니다.',
    link: `${GH}/microsoft-ignite-2026/tree/main/relay`,
    history: now('trial', 'Ignite 2026 사이트의 로그인 중계'),
  },
  {
    title: 'Azure Container Apps',
    quadrant: 'platform',
    description: '이 포털이 돌아가는 곳입니다.',
    link: 'https://learn.microsoft.com/azure/container-apps/',
    history: now('trial', '포털 배포로 시작'),
  },
  {
    title: 'Azure Front Door',
    quadrant: 'platform',
    description: '포털 앞단의 WAF 와 도메인 · 인증서를 맡습니다.',
    link: 'https://learn.microsoft.com/azure/frontdoor/',
    history: now('trial', '포털 배포로 시작'),
  },
  {
    title: 'Material for MkDocs',
    quadrant: 'framework',
    description: '문서와 노트 사이트의 생성기입니다.',
    link: 'https://squidfunk.github.io/mkdocs-material/',
    history: now('adopt', '문서 · 노트 사이트에서 사용'),
  },
  {
    title: 'Zensical',
    quadrant: 'framework',
    description:
      'Material for MkDocs 팀의 다음 생성기입니다. Ignite 2026 리포지토리의 로드맵에 이전 검토가 적혀 있습니다.',
    link: 'https://zensical.org/',
    history: now('assess', 'MkDocs 이전 후보로 검토'),
  },
  {
    title: 'D3',
    quadrant: 'framework',
    description: '숫자로 보기의 차트와 홈의 키노트 도면을 그립니다.',
    link: 'https://d3js.org/',
    history: now('adopt', 'Ignite 2026 사이트에서 사용'),
  },
  {
    title: 'Backstage',
    quadrant: 'framework',
    description: '이 포털입니다. 리포지토리 생성과 목록을 한곳에 모읍니다.',
    link: 'https://backstage.io/',
    history: now('trial', '포털 시작'),
  },
  {
    title: 'Python',
    quadrant: 'language',
    description: '카탈로그 수집, 페이지 생성, 검증 도구를 씁니다.',
    link: `${GH}/event-notes-template/tree/main/tools`,
    history: now('adopt', '모든 노트 리포지토리의 도구'),
  },
  {
    title: 'JavaScript (프레임워크 없이)',
    quadrant: 'language',
    description: '사이트의 탐색기, Agent, 시각화를 빌드 단계 없이 씁니다.',
    link: `${GH}/event-notes-template/tree/main/docs/javascripts`,
    history: now('adopt', '노트 사이트에서 사용'),
  },
  {
    title: 'TypeScript',
    quadrant: 'language',
    description: '포털의 화면과 백엔드를 씁니다.',
    link: 'https://www.typescriptlang.org/',
    history: now('trial', '포털에서 사용'),
  },
  {
    title: 'Bicep',
    quadrant: 'language',
    description: '포털의 Azure 리소스를 정의합니다.',
    link: 'https://learn.microsoft.com/azure/azure-resource-manager/bicep/',
    history: now('trial', '포털 인프라에서 사용'),
  },
  {
    title: 'Copilot 스킬',
    quadrant: 'practice',
    description:
      '세션 노트 작성과 리뷰, 새 리포지토리 생성을 스킬로 정리해 둡니다.',
    link: `${GH}/event-notes-template/tree/main/.github/skills`,
    history: now('adopt', '노트 리포지토리에서 사용'),
  },
  {
    title: 'Copilot 플러그인 마켓플레이스',
    quadrant: 'practice',
    description: '구성원이 만든 플러그인을 골라 설치하는 공개 카탈로그입니다.',
    link: `${GH}/copilot-marketplace`,
    history: now('trial', '첫 플러그인 공개'),
  },
  {
    title: '템플릿 리포지토리',
    quadrant: 'practice',
    description: '행사마다 새로 만들지 않고 템플릿에서 시작합니다.',
    link: `${GH}/event-notes-template`,
    history: now('trial', '이벤트 노트 템플릿 공개'),
  },
  {
    title: '근거 기반 노트',
    quadrant: 'practice',
    description: '세션 원문으로 확인한 내용만 쓰고 CI 로 검사합니다.',
    link: `${GH}/microsoft-ignite-2026/blob/main/.github/copilot-instructions.md`,
    history: now('adopt', 'Ignite 2026 노트의 규약'),
  },
];

export const radar: Awaited<ReturnType<TechRadarApi['load']>> = {
  quadrants: [
    { id: 'platform', name: '플랫폼 · 인프라' },
    { id: 'framework', name: '프레임워크 · 라이브러리' },
    { id: 'language', name: '언어' },
    { id: 'practice', name: '일하는 방식' },
  ],
  // One colour for both themes: at least 3:1 against the white and the dark surface.
  rings: [
    {
      id: 'adopt',
      name: '사용 중',
      color: '#00a182',
      description: '여러 곳에서 쓰고 있고, 새로 시작할 때도 먼저 고릅니다.',
    },
    {
      id: 'trial',
      name: '시험 중',
      color: '#2a7fff',
      description: '실제 일 하나에 써 보는 중입니다.',
    },
    {
      id: 'assess',
      name: '살펴보는 중',
      color: '#9a62f5',
      description: '아직 쓰지 않지만 알아보고 있습니다.',
    },
    {
      id: 'hold',
      name: '보류',
      color: '#ee5a1c',
      description: '새로 시작하는 데는 쓰지 않습니다.',
    },
  ],
  entries: entries.map(e => ({
    key: e.title,
    id: e.title,
    title: e.title,
    quadrant: e.quadrant,
    description: e.description,
    links: [{ url: e.link, title: '어디서 쓰나' }],
    timeline: e.history.map(h => ({
      ringId: h.ring,
      date: new Date(h.date),
      description: h.note,
    })),
  })),
};
