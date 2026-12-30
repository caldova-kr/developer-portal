import announcement from './icons/announcement.svg';
import browser from './icons/azure-browser.svg';
import containerApps from './icons/azure-container-apps.svg';
import registry from './icons/azure-container-registry.svg';
import dns from './icons/azure-dns.svg';
import frontDoor from './icons/azure-front-door.svg';
import logs from './icons/azure-log-analytics.svg';
import identity from './icons/azure-managed-identity.svg';
import azurePostgres from './icons/azure-postgresql.svg';
import users from './icons/azure-users.svg';
import vnet from './icons/azure-vnet.svg';
import waf from './icons/azure-waf.svg';
import backstage from './icons/backstage.svg';
import docker from './icons/docker.svg';
import github from './icons/github.svg';
import actions from './icons/githubactions.svg';
import home from './icons/home.svg';
import markdown from './icons/markdown.svg';
import nodejs from './icons/nodejs.svg';
import openapi from './icons/openapi.svg';
import permission from './icons/permission.svg';
import postgres from './icons/postgresql.svg';
import radar from './icons/radar.svg';
import react from './icons/react.svg';
import scaffolder from './icons/scaffolder.svg';
import script from './icons/script.svg';
import search from './icons/search.svg';
import signIn from './icons/sign-in.svg';
import site from './icons/site.svg';
import typescript from './icons/typescript.svg';
import type { Text } from '../language';

/*
 * The three diagrams of the portal. This page's code can be downloaded without signing in, so no resource names,
 * addresses, limits or details of how the origin is guarded.
 */

export interface Zone {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  name: Text;
  color: string;
  icon?: string;
}

export interface Node {
  id: string;
  x: number;
  y: number;
  w: number;
  h?: number;
  icon: string;
  name: Text;
  sub: Text;
  /** What it is made of; two to a row under the name. */
  parts?: { icon: string; name: Text }[];
}

export interface Edge {
  id: string;
  d: string;
  /** auto: happens by itself. deploy: only when the portal is deployed. */
  kind?: 'auto' | 'deploy';
  /** Belongs to, rather than flows to. */
  plain?: boolean;
}

export interface Step {
  title: Text;
  text: Text;
  /** Where the number sits in the diagram. */
  at: [number, number];
  /** Ids of zones, nodes and edges this step is about. */
  on: string[];
}

export interface View {
  id: string;
  tab: Text;
  icon: string;
  color: string;
  title: Text;
  lead: Text;
  height: number;
  zones: Zone[];
  nodes: Node[];
  edges: Edge[];
  labels?: { x: number; y: number; text: Text }[];
  steps: Step[];
}

export const WIDTH = 1080;

const PEOPLE = '#536174';
const PORTAL = '#007f73';
const AZURE = '#0f6cbd';
const NETWORK = '#254c78';
const GITHUB = '#6b3fa0';
const OWN = '#b45309';

const workflow: View = {
  id: 'workflow',
  tab: { ko: '작업 흐름', en: 'Workflow' },
  icon: actions,
  color: PORTAL,
  title: {
    ko: '템플릿 등록에서 재사용까지',
    en: 'From registering a template to reusing it',
  },
  lead: {
    ko: '한 번 만든 구성을 템플릿으로 등록하고, 값만 바꿔 새 리포지토리로 만드는 과정입니다.',
    en: 'How a setup made once becomes a template, and then new repositories with other values.',
  },
  height: 432,
  zones: [
    {
      id: 'people',
      x: 16,
      y: 16,
      w: 200,
      h: 400,
      name: { ko: '조직 구성원', en: 'Members' },
      color: PEOPLE,
    },
    {
      id: 'portal',
      x: 264,
      y: 16,
      w: 232,
      h: 400,
      name: { ko: '개발자 포털', en: 'Developer Portal' },
      color: PORTAL,
    },
    {
      id: 'github',
      x: 568,
      y: 16,
      w: 496,
      h: 400,
      name: 'GitHub',
      color: GITHUB,
    },
  ],
  nodes: [
    {
      id: 'author',
      x: 28,
      y: 72,
      w: 176,
      icon: users,
      name: { ko: '템플릿 작성자', en: 'Author' },
      sub: { ko: '예제를 교체', en: 'Edits the example' },
    },
    {
      id: 'viewer',
      x: 28,
      y: 196,
      w: 176,
      icon: browser,
      name: { ko: '운영 담당자', en: 'Operator' },
      sub: { ko: '상태를 확인', en: 'Checks the state' },
    },
    {
      id: 'maker',
      x: 28,
      y: 320,
      w: 176,
      icon: users,
      name: { ko: '템플릿 사용자', en: 'User' },
      sub: { ko: '값을 입력', en: 'Enters the values' },
    },
    {
      id: 'starter',
      x: 276,
      y: 72,
      w: 208,
      icon: scaffolder,
      name: { ko: '템플릿 만들기', en: 'New template' },
      sub: 'Scaffolder',
    },
    {
      id: 'catalog',
      x: 276,
      y: 196,
      w: 208,
      icon: backstage,
      name: { ko: '카탈로그', en: 'Catalog' },
      sub: { ko: '리포지토리 · 템플릿', en: 'Repos · templates' },
    },
    {
      id: 'form',
      x: 276,
      y: 320,
      w: 208,
      icon: scaffolder,
      name: { ko: '새로 만들기', en: 'Create' },
      sub: 'Scaffolder',
    },
    {
      id: 'template',
      x: 580,
      y: 72,
      w: 212,
      icon: github,
      name: { ko: '템플릿 리포지토리', en: 'Template repo' },
      sub: 'template.yaml',
    },
    {
      id: 'topic',
      x: 840,
      y: 72,
      w: 212,
      icon: github,
      name: { ko: '리포지토리 토픽', en: 'Repository topic' },
      sub: 'backstage-template',
    },
    {
      id: 'repo',
      x: 580,
      y: 320,
      w: 212,
      icon: github,
      name: { ko: '새 리포지토리', en: 'New repository' },
      sub: { ko: '조직 또는 개인 계정', en: 'Organization or personal' },
    },
    {
      id: 'actions',
      x: 840,
      y: 320,
      w: 212,
      icon: actions,
      name: 'GitHub Actions',
      sub: { ko: '검증 · 빌드 · 배포', en: 'Check · build · deploy' },
    },
    {
      id: 'pages',
      x: 840,
      y: 196,
      w: 212,
      icon: site,
      name: 'GitHub Pages',
      sub: { ko: '공개 사이트', en: 'Public site' },
    },
  ],
  edges: [
    { id: 'write', d: 'M 204 104 H 276' },
    { id: 'publish', d: 'M 484 104 H 580' },
    { id: 'mark', d: 'M 792 104 H 840', plain: true },
    {
      id: 'register',
      d: 'M 686 136 V 206 Q 686 214 678 214 H 484',
      kind: 'auto',
    },
    { id: 'fill', d: 'M 204 352 H 276' },
    { id: 'choose', d: 'M 380 260 V 320' },
    { id: 'create', d: 'M 484 352 H 580' },
    { id: 'run', d: 'M 792 352 H 840', kind: 'auto' },
    { id: 'serve', d: 'M 946 320 V 260', kind: 'auto' },
    {
      id: 'collect',
      d: 'M 686 320 V 250 Q 686 242 678 242 H 484',
      kind: 'auto',
    },
    { id: 'look', d: 'M 204 228 H 276' },
  ],
  labels: [
    { x: 700, y: 233, text: { ko: '1분마다 수집', en: 'Read every minute' } },
  ],
  steps: [
    {
      title: { ko: '템플릿 만들기', en: 'New template' },
      text: {
        ko: '이름과 설명을 입력하면 예제가 든 템플릿 리포지토리가 조직에 만들어집니다. 예제 파일을 실제로 쓰는 파일로 바꾸면 됩니다.',
        en: 'Enter a name and a description, and the organization gets a template repository with an example in it. Replace the example with the files you really use.',
      },
      at: [240, 104],
      on: ['author', 'starter', 'template', 'write', 'publish'],
    },
    {
      title: { ko: '자동 등록', en: 'Registered by itself' },
      text: {
        ko: '포털은 backstage-template 토픽이 붙은 조직 리포지토리를 찾아 몇 분 안에 템플릿으로 등록합니다. 기존 리포지토리도 토픽과 template.yaml만 추가하면 됩니다.',
        en: 'The portal finds repositories of the organization with the backstage-template topic and registers them within minutes. An existing repository only needs the topic and a template.yaml.',
      },
      at: [532, 214],
      on: ['template', 'topic', 'catalog', 'mark', 'register'],
    },
    {
      title: { ko: '템플릿 선택과 값 입력', en: 'Choose and fill in' },
      text: {
        ko: '템플릿을 고르고 이름, 만들 위치 같은 값을 입력합니다. 만들 위치는 조직과 개인 계정 가운데 선택합니다.',
        en: 'Choose a template and enter values such as the name and where to make it: in the organization or in your personal account.',
      },
      at: [240, 352],
      on: ['maker', 'catalog', 'form', 'fill', 'choose'],
    },
    {
      title: { ko: '리포지토리 생성', en: 'Repository made' },
      text: {
        ko: '조직에는 GitHub App 권한으로, 개인 계정에는 본인 권한으로 만듭니다. 어떤 템플릿에서 만들었는지도 토픽으로 남깁니다.',
        en: 'In the organization the GitHub App makes it, in a personal account you do. A topic records which template it came from.',
      },
      at: [532, 352],
      on: ['form', 'repo', 'create'],
    },
    {
      title: { ko: '사이트 배포', en: 'Site deployed' },
      text: {
        ko: '템플릿에 든 워크플로가 첫 실행부터 동작합니다. 사이트 템플릿이면 검증과 빌드를 거쳐 GitHub Pages에 공개됩니다.',
        en: 'The workflows in the template work from the first run. A site template is checked, built and published to GitHub Pages.',
      },
      at: [946, 290],
      on: ['repo', 'actions', 'pages', 'run', 'serve'],
    },
    {
      title: { ko: '카탈로그에서 운영', en: 'Run from the catalog' },
      text: {
        ko: '새 리포지토리는 등록 절차 없이 카탈로그에 나타납니다. README, 배포 상태, 이슈, Pull Request를 항목 화면 하나에서 확인합니다.',
        en: 'The new repository appears in the catalog without registering it. Its README, deployments, issues and pull requests are on one page.',
      },
      at: [532, 242],
      on: ['repo', 'catalog', 'viewer', 'collect', 'look'],
    },
  ],
};

const system: View = {
  id: 'system',
  tab: { ko: '시스템 아키텍처', en: 'System architecture' },
  icon: containerApps,
  color: AZURE,
  title: {
    ko: 'Azure 구성과 요청 경로',
    en: 'The Azure setup and the path of a request',
  },
  lead: {
    ko: '모든 요청은 Front Door의 WAF를 거쳐 Container Apps의 Backstage로 들어갑니다. 전체 구성은 Bicep으로 정의합니다.',
    en: 'Every request passes the WAF of Front Door on its way to Backstage in Container Apps. All of it is defined in Bicep.',
  },
  height: 576,
  zones: [
    {
      id: 'people',
      x: 16,
      y: 16,
      w: 200,
      h: 392,
      name: { ko: '사용자와 운영자', en: 'Users and operators' },
      color: PEOPLE,
    },
    {
      id: 'azure',
      x: 264,
      y: 16,
      w: 800,
      h: 392,
      name: 'Azure',
      color: AZURE,
    },
    {
      id: 'vnet',
      x: 528,
      y: 64,
      w: 520,
      h: 196,
      name: 'Virtual Network',
      color: NETWORK,
      icon: vnet,
    },
    {
      id: 'github',
      x: 264,
      y: 448,
      w: 800,
      h: 112,
      name: 'GitHub',
      color: GITHUB,
    },
  ],
  nodes: [
    {
      id: 'browser',
      x: 28,
      y: 152,
      w: 176,
      icon: browser,
      name: { ko: '브라우저', en: 'Browser' },
      sub: { ko: '조직 구성원', en: 'Members' },
    },
    {
      id: 'deployer',
      x: 28,
      y: 328,
      w: 176,
      icon: script,
      name: { ko: '배포 스크립트', en: 'Deploy script' },
      sub: 'Bicep · Azure CLI',
    },
    {
      id: 'dns',
      x: 280,
      y: 64,
      w: 200,
      icon: dns,
      name: 'Azure DNS',
      sub: { ko: '포털 도메인', en: 'Portal domain' },
    },
    {
      id: 'door',
      x: 280,
      y: 152,
      w: 200,
      icon: frontDoor,
      name: 'Front Door',
      sub: { ko: 'Standard · 인증서', en: 'Standard · certificate' },
    },
    {
      id: 'waf',
      x: 280,
      y: 240,
      w: 200,
      icon: waf,
      name: { ko: 'WAF 정책', en: 'WAF policy' },
      sub: { ko: '메서드 · 요청 수 제한', en: 'Methods · rate limit' },
    },
    {
      id: 'app',
      x: 544,
      y: 108,
      w: 224,
      h: 136,
      icon: containerApps,
      name: 'Container Apps',
      sub: { ko: '개발자 포털', en: 'Developer Portal' },
      parts: [
        { icon: backstage, name: 'Backstage' },
        { icon: nodejs, name: 'Node.js' },
        { icon: docker, name: 'Docker' },
        { icon: identity, name: { ko: '관리 ID', en: 'Identity' } },
      ],
    },
    {
      id: 'database',
      x: 832,
      y: 152,
      w: 204,
      icon: azurePostgres,
      name: 'PostgreSQL',
      sub: 'Flexible Server',
    },
    {
      id: 'registry',
      x: 280,
      y: 328,
      w: 200,
      icon: registry,
      name: 'Container Registry',
      sub: { ko: '이미지 빌드 · 보관', en: 'Builds, keeps images' },
    },
    {
      id: 'logs',
      x: 832,
      y: 328,
      w: 204,
      icon: logs,
      name: 'Log Analytics',
      sub: { ko: '접근 · 실행 로그', en: 'Access, app logs' },
    },
    {
      id: 'githubApp',
      x: 280,
      y: 486,
      w: 200,
      icon: github,
      name: 'GitHub App',
      sub: { ko: '로그인 · 권한', en: 'Sign-in · access' },
    },
    {
      id: 'api',
      x: 544,
      y: 486,
      w: 224,
      icon: github,
      name: 'GitHub API',
      sub: { ko: '조회 · 생성', en: 'Read · create' },
    },
    {
      id: 'repos',
      x: 832,
      y: 486,
      w: 204,
      icon: actions,
      name: { ko: '조직 리포지토리', en: 'Org repositories' },
      sub: 'Actions · Pages',
    },
  ],
  edges: [
    { id: 'https', d: 'M 204 184 H 280' },
    { id: 'name', d: 'M 380 128 V 152', plain: true },
    { id: 'policy', d: 'M 380 216 V 240', plain: true },
    { id: 'forward', d: 'M 480 184 H 544' },
    { id: 'sql', d: 'M 768 184 H 832' },
    { id: 'upload', d: 'M 204 360 H 280', kind: 'deploy' },
    {
      id: 'image',
      d: 'M 480 360 H 584 Q 592 360 592 352 V 244',
      kind: 'deploy',
    },
    { id: 'call', d: 'M 656 244 V 448' },
    {
      id: 'log',
      d: 'M 720 244 V 352 Q 720 360 728 360 H 832',
      kind: 'auto',
    },
    { id: 'grant', d: 'M 480 518 H 544' },
    { id: 'use', d: 'M 768 518 H 832' },
  ],
  steps: [
    {
      title: { ko: '접속', en: 'Connect' },
      text: {
        ko: '포털 도메인은 Azure DNS에서 Front Door로 연결됩니다. 인증서는 Front Door가 발급하고 갱신합니다.',
        en: 'Azure DNS points the portal’s domain to Front Door, which issues and renews the certificate.',
      },
      at: [240, 184],
      on: ['browser', 'dns', 'door', 'https', 'name'],
    },
    {
      title: { ko: 'WAF 검사', en: 'WAF check' },
      text: {
        ko: '허용한 HTTP 메서드만 통과시키고, 짧은 시간에 요청이 몰리면 차단합니다.',
        en: 'Only allowed HTTP methods pass, and too many requests in a short time are blocked.',
      },
      at: [480, 240],
      on: ['door', 'waf', 'policy'],
    },
    {
      title: { ko: '포털 실행', en: 'The portal runs' },
      text: {
        ko: 'Backstage는 컨테이너 하나에서 화면과 API를 함께 제공합니다. 로그인한 조직 구성원만 데이터를 볼 수 있습니다.',
        en: 'One Backstage container serves both the screens and the API. Only signed-in members of the organization see the data.',
      },
      at: [505, 184],
      on: ['door', 'app', 'vnet', 'forward'],
    },
    {
      title: { ko: '데이터 저장', en: 'Data is stored' },
      text: {
        ko: '카탈로그, 템플릿 실행 기록, 검색 색인을 PostgreSQL에 저장합니다. 데이터베이스는 Virtual Network 안에서만 연결됩니다.',
        en: 'PostgreSQL keeps the catalog, the template runs and the search index. The database can only be reached inside the Virtual Network.',
      },
      at: [800, 184],
      on: ['app', 'database', 'vnet', 'sql'],
    },
    {
      title: { ko: 'GitHub 연동', en: 'GitHub' },
      text: {
        ko: '로그인과 조직 리포지토리 작업은 GitHub App 하나로 처리합니다. 장기 토큰 대신 짧게 유효한 토큰을 그때그때 발급받습니다.',
        en: 'One GitHub App handles sign-in and work on the organization’s repositories, with short-lived tokens instead of a long-lived one.',
      },
      at: [656, 428],
      on: ['app', 'githubApp', 'api', 'repos', 'call', 'grant', 'use'],
    },
    {
      title: { ko: '빌드와 배포', en: 'Build and deploy' },
      text: {
        ko: '이미지는 Container Registry에서 빌드하며, 타입 검사와 테스트를 통과해야 완성됩니다. Container Apps는 관리 ID로 이미지를 가져옵니다.',
        en: 'Container Registry builds the image, and only if type checks and tests pass. Container Apps fetches it with a managed identity.',
      },
      at: [240, 360],
      on: ['deployer', 'registry', 'app', 'upload', 'image'],
    },
    {
      title: { ko: '로그 수집', en: 'Logs' },
      text: {
        ko: 'Front Door의 접근 · 차단 로그와 컨테이너 로그를 Log Analytics에 모읍니다.',
        en: 'Log Analytics collects what Front Door let in and blocked, and the container’s logs.',
      },
      at: [776, 360],
      on: ['app', 'door', 'logs', 'log'],
    },
  ],
};

const column = (n: number) => 34 + n * 254;
const third = (n: number) => 32 + n * 204;

const application: View = {
  id: 'application',
  tab: { ko: '애플리케이션 아키텍처', en: 'Application architecture' },
  icon: backstage,
  color: GITHUB,
  title: { ko: 'Backstage 플러그인 구성', en: 'The Backstage plugins' },
  lead: {
    ko: 'Backstage의 기본 기능에 플러그인을 더하고, 조직에 맞춘 부분만 직접 작성했습니다.',
    en: 'Backstage with a few more plugins, and code of our own only where the organization needs it.',
  },
  height: 624,
  zones: [
    {
      id: 'frontend',
      x: 16,
      y: 16,
      w: 1048,
      h: 200,
      name: { ko: '프런트엔드 · React', en: 'Frontend · React' },
      color: PORTAL,
      icon: react,
    },
    {
      id: 'backend',
      x: 16,
      y: 256,
      w: 628,
      h: 200,
      name: { ko: '백엔드 · Node.js', en: 'Backend · Node.js' },
      color: NETWORK,
      icon: nodejs,
    },
    {
      id: 'own',
      x: 700,
      y: 256,
      w: 332,
      h: 200,
      name: {
        ko: '직접 작성한 모듈 · TypeScript',
        en: 'Our own modules · TypeScript',
      },
      color: OWN,
      icon: typescript,
    },
    {
      id: 'data',
      x: 16,
      y: 496,
      w: 628,
      h: 112,
      name: { ko: '저장소', en: 'Storage' },
      color: AZURE,
    },
    {
      id: 'github',
      x: 700,
      y: 496,
      w: 364,
      h: 112,
      name: 'GitHub',
      color: GITHUB,
    },
  ],
  nodes: [
    {
      id: 'home',
      x: column(0),
      y: 60,
      w: 238,
      icon: home,
      name: { ko: '홈', en: 'Home' },
      sub: { ko: '현황 · 구성도 · 안내', en: 'Overview · diagrams · guide' },
    },
    {
      id: 'catalogPage',
      x: column(1),
      y: 60,
      w: 238,
      icon: backstage,
      name: { ko: '카탈로그', en: 'Catalog' },
      sub: { ko: '리포지토리 · 관계도', en: 'Repositories · relations' },
    },
    {
      id: 'createPage',
      x: column(2),
      y: 60,
      w: 238,
      icon: scaffolder,
      name: { ko: '만들기', en: 'Create' },
      sub: { ko: '템플릿 입력 폼', en: 'Template forms' },
    },
    {
      id: 'apiPage',
      x: column(3),
      y: 60,
      w: 238,
      icon: openapi,
      name: 'API',
      sub: { ko: 'OpenAPI 정의 · 호출', en: 'OpenAPI definitions, calls' },
    },
    {
      id: 'githubTabs',
      x: column(0),
      y: 136,
      w: 238,
      icon: actions,
      name: { ko: 'GitHub 탭', en: 'GitHub tabs' },
      sub: 'Actions · Issues · PR',
    },
    {
      id: 'readmeCard',
      x: column(1),
      y: 136,
      w: 238,
      icon: markdown,
      name: 'README',
      sub: { ko: '항목 화면에 표시', en: 'On the item’s page' },
    },
    {
      id: 'radarPage',
      x: column(2),
      y: 136,
      w: 238,
      icon: radar,
      name: { ko: '테크 레이더', en: 'Tech radar' },
      sub: { ko: '기술 채택 단계', en: 'What we use and try' },
    },
    {
      id: 'newsPage',
      x: column(3),
      y: 136,
      w: 238,
      icon: announcement,
      name: { ko: '공지', en: 'News' },
      sub: { ko: '작성 · 목록', en: 'Writing · list' },
    },
    {
      id: 'auth',
      x: third(0),
      y: 300,
      w: 188,
      icon: signIn,
      name: 'Auth',
      sub: { ko: 'GitHub 로그인', en: 'GitHub sign-in' },
    },
    {
      id: 'search',
      x: third(1),
      y: 300,
      w: 188,
      icon: search,
      name: 'Search',
      sub: { ko: '카탈로그 · 공지', en: 'Catalog, news' },
    },
    {
      id: 'catalog',
      x: third(2),
      y: 300,
      w: 188,
      icon: backstage,
      name: 'Catalog',
      sub: { ko: '항목 · 관계', en: 'Items · relations' },
    },
    {
      id: 'permission',
      x: third(0),
      y: 376,
      w: 188,
      icon: permission,
      name: 'Permission',
      sub: { ko: '권한 확인', en: 'Checks access' },
    },
    {
      id: 'readme',
      x: third(1),
      y: 376,
      w: 188,
      icon: markdown,
      name: { ko: 'README · 공지', en: 'README, news' },
      sub: { ko: '커뮤니티 플러그인', en: 'Community plugins' },
    },
    {
      id: 'scaffolder',
      x: third(2),
      y: 376,
      w: 188,
      icon: scaffolder,
      name: 'Scaffolder',
      sub: { ko: '템플릿 실행', en: 'Runs templates' },
    },
    {
      id: 'repositories',
      x: 716,
      y: 300,
      w: 300,
      icon: typescript,
      name: { ko: '리포지토리 수집', en: 'Repository reader' },
      sub: {
        ko: '리포지토리를 카탈로그 항목으로 변환',
        en: 'Turns repositories into catalog items',
      },
    },
    {
      id: 'githubActions',
      x: 716,
      y: 376,
      w: 300,
      icon: typescript,
      name: { ko: 'GitHub 액션', en: 'GitHub steps' },
      sub: {
        ko: '리포지토리 생성 · Pages 설정',
        en: 'Makes repositories · sets up Pages',
      },
    },
    {
      id: 'postgres',
      x: 32,
      y: 534,
      w: 596,
      icon: postgres,
      name: 'PostgreSQL',
      sub: {
        ko: '플러그인마다 별도 데이터베이스 · 검색 색인',
        en: 'A database for each plugin · search index',
      },
    },
    {
      id: 'api',
      x: 716,
      y: 534,
      w: 332,
      icon: github,
      name: 'GitHub API',
      sub: { ko: 'REST · GraphQL · 로그인', en: 'REST · GraphQL · sign-in' },
    },
  ],
  edges: [
    { id: 'rest', d: 'M 330 216 V 256' },
    { id: 'provide', d: 'M 716 332 H 628' },
    { id: 'extend', d: 'M 716 408 H 628' },
    { id: 'store', d: 'M 330 456 V 496' },
    { id: 'ask', d: 'M 882 456 V 496' },
    { id: 'direct', d: 'M 1048 216 V 496' },
  ],
  steps: [
    {
      title: { ko: '화면', en: 'Screens' },
      text: {
        ko: '기능마다 플러그인 하나가 화면을 맡습니다. 홈, 한국어 표시, 로그인 화면, 테마는 직접 작성했습니다.',
        en: 'Each feature’s screens come from one plugin. The home page, the Korean texts, the sign-in page and the theme are our own.',
      },
      at: [240, 32],
      on: [
        'frontend',
        'home',
        'catalogPage',
        'createPage',
        'apiPage',
        'githubTabs',
        'readmeCard',
        'radarPage',
        'newsPage',
      ],
    },
    {
      title: { ko: '화면과 백엔드 연결', en: 'Screens and backend' },
      text: {
        ko: '화면은 플러그인별 REST API를 호출합니다. 로그인 후 받은 토큰을 요청마다 함께 보내고, 백엔드가 확인합니다.',
        en: 'The screens call each plugin’s REST API. Every request carries the token from signing in, and the backend checks it.',
      },
      at: [330, 236],
      on: ['frontend', 'backend', 'auth', 'permission', 'rest'],
    },
    {
      title: { ko: '직접 작성한 모듈', en: 'Our own modules' },
      text: {
        ko: 'Backstage 확장 지점에 연결합니다. 하나는 1분마다 리포지토리를 읽어 카탈로그에 넣고, 다른 하나는 템플릿 실행 단계에서 GitHub 작업을 맡습니다.',
        en: 'They attach to Backstage’s extension points. One reads the repositories into the catalog every minute, the other does the GitHub steps of a template.',
      },
      at: [672, 332],
      on: [
        'own',
        'repositories',
        'githubActions',
        'catalog',
        'scaffolder',
        'provide',
        'extend',
      ],
    },
    {
      title: { ko: '저장과 검색', en: 'Storage and search' },
      text: {
        ko: '검색 전용 서버를 따로 두지 않고 PostgreSQL의 전문 검색을 씁니다.',
        en: 'Search uses PostgreSQL’s full-text search instead of a server of its own.',
      },
      at: [330, 476],
      on: ['backend', 'search', 'catalog', 'data', 'postgres', 'store'],
    },
    {
      title: { ko: '포털 권한으로 GitHub 호출', en: 'GitHub as the portal' },
      text: {
        ko: '리포지토리 수집과 조직 리포지토리 생성에는 GitHub App 권한을 씁니다. 개인 계정에 만들 때는 로그인한 사람의 권한을 씁니다.',
        en: 'Reading repositories and making them in the organization uses the GitHub App. In a personal account it uses the access of the person signed in.',
      },
      at: [882, 476],
      on: ['own', 'repositories', 'githubActions', 'github', 'api', 'ask'],
    },
    {
      title: { ko: '본인 권한으로 GitHub 조회', en: 'GitHub as yourself' },
      text: {
        ko: 'GitHub 탭은 백엔드를 거치지 않고 로그인한 사람의 권한으로 직접 읽습니다. 그 사람이 볼 수 없는 정보는 탭에도 나오지 않습니다.',
        en: 'The GitHub tabs read directly, with the access of the person signed in. What they may not see is not shown there either.',
      },
      at: [1048, 236],
      on: ['githubTabs', 'github', 'api', 'direct'],
    },
  ],
};

export const VIEWS = [workflow, system, application];
