/** The home page's guide. Links starting with / are pages of the portal. */
export const HERO = {
  title: {
    ko: '리포지토리 · 템플릿 · API를',
    en: 'Repositories, templates and APIs',
  },
  accent: { ko: '한곳에서', en: 'in one place' },
  ask: {
    ko: '예) 이벤트 노트 사이트를 만들고 싶어',
    en: 'e.g. I want to make an event notes site',
  },
  lead: {
    ko: 'caldova-kr의 리포지토리와 사이트를 찾고, 템플릿으로 새로 만들고, API를 확인하는 포털입니다.',
    en: 'Find the repositories and sites of caldova-kr, make new ones from templates, and look up APIs.',
  },
  links: [
    {
      to: '/create',
      title: { ko: '템플릿으로 새로 만들기', en: 'Create from a template' },
    },
    {
      to: '/catalog',
      title: { ko: '카탈로그에서 찾기', en: 'Browse the catalog' },
    },
  ],
};

/** The sections in the order visitors need them: find, make, use, register, then how the portal itself works. */
export const SECTIONS = {
  repos: {
    tone: { light: '#1b5cff', dark: '#7db4ff' },
    title: { ko: '리포지토리와 사이트', en: 'Repositories and sites' },
    lead: {
      ko: '최근에 바뀐 순서입니다. 이름을 선택하면 README, 배포 상태, 이슈를 한 화면에서 확인합니다.',
      en: 'Most recently changed first. Select a name to see its README, deployments and issues on one page.',
    },
  },
  templates: {
    tone: { light: '#b84a00', dark: '#ffb066' },
    title: { ko: '템플릿', en: 'Templates' },
    lead: {
      ko: '템플릿을 고르고 값을 입력하면 리포지토리와 배포가 함께 준비됩니다. 결과는 위 목록에 나타나고, 진행 상태는 항목 화면의 GitHub Actions 탭에서 확인합니다.',
      en: 'Choose a template and enter a few values, and you get a repository that is ready to deploy. It appears in the list above, and its progress is on the GitHub Actions tab of its page.',
    },
  },
  apis: {
    tone: { light: '#7440d0', dark: '#c4a7ff' },
    title: { ko: 'API', en: 'APIs' },
    lead: {
      ko: '조직이 제공하는 API의 정의(OpenAPI)와 제공하는 리포지토리입니다.',
      en: 'The definitions (OpenAPI) of the organization’s APIs, and the repositories that provide them.',
    },
  },
  reference: {
    tone: { light: '#0f766e', dark: '#5eead4' },
    title: { ko: '참고 리포지토리', en: 'Reference repositories' },
    lead: {
      ko: '다른 조직이 공개한 예제와 자료입니다. 이름을 선택하면 README를 포털에서 읽을 수 있습니다.',
      en: 'Samples and material other organizations have published. Select a name to read its README here.',
    },
  },
  register: {
    tone: { light: '#00749e', dark: '#5fdcff' },
    title: { ko: '등록 방법', en: 'How to register' },
    lead: {
      ko: '이미 있는 리포지토리, 템플릿, 사이트를 포털에 나타나게 하는 방법입니다.',
      en: 'How to get existing repositories, templates and sites into the portal.',
    },
  },
  diagrams: {
    tone: { light: '#bd2264', dark: '#ff9ac2' },
    title: { ko: '구성도', en: 'Diagrams' },
    lead: {
      ko: '포털이 동작하는 방식과 등록된 항목의 연결 관계입니다.',
      en: 'How the portal works, and how what is registered is linked.',
    },
  },
};

export type SectionId = keyof typeof SECTIONS;

export const REGISTER = [
  {
    title: { ko: '조직 리포지토리', en: 'Repositories of the organization' },
    text: {
      ko: 'caldova-kr의 공개 리포지토리는 1분 안에 자동으로 등록됩니다. GitHub 리포지토리의 About에 설명과 Website를 적으면 카드에 함께 나옵니다.',
      en: 'Public repositories of caldova-kr are registered by themselves within a minute. The description and Website under About on GitHub appear on the card.',
    },
    to: '/catalog',
    link: { ko: '카탈로그', en: 'Catalog' },
  },
  {
    title: { ko: '개인 리포지토리', en: 'Personal repositories' },
    text: {
      ko: '구성원 개인 계정의 공개 리포지토리는 About에서 caldova-portal 토픽을 추가하면 1분 안에 등록됩니다.',
      en: 'A public repository in a member’s own account is registered within a minute once it has the caldova-portal topic under About.',
    },
    to: {
      ko: 'https://docs.github.com/ko/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics',
      en: 'https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics',
    },
    link: { ko: '토픽 추가 방법', en: 'How to add a topic' },
  },
  {
    title: { ko: '템플릿', en: 'Templates' },
    text: {
      ko: '조직 리포지토리에 template.yaml을 추가하고 backstage-template 토픽을 붙이면 몇 분 안에 등록됩니다. 포털의 템플릿 만들기로 만들었다면 자동으로 등록됩니다.',
      en: 'Add a template.yaml and the backstage-template topic to a repository of the organization, and it is registered within minutes. One made in the portal is registered by itself.',
    },
    to: 'https://backstage.io/docs/features/software-templates/writing-templates',
    link: { ko: 'template.yaml 작성 문서', en: 'Writing a template.yaml' },
  },
  {
    title: {
      ko: '다른 조직의 리포지토리',
      en: 'Repositories of other organizations',
    },
    text: {
      ko: '공개 GitHub 리포지토리의 주소만 넣으면 참고 리포지토리로 등록됩니다. 같은 화면에서 언제든 뺄 수 있습니다.',
      en: 'The address of a public GitHub repository is all it takes to have it among the reference repositories. It can be removed on the same page at any time.',
    },
    to: '/catalog-import',
    link: { ko: '추가 · 삭제', en: 'Add or remove' },
  },
  {
    title: { ko: '그 밖의 사이트와 API', en: 'Other sites and APIs' },
    text: {
      ko: '아래 예시처럼 catalog-info.yaml을 만들어 공개 GitHub 리포지토리에 올리고, 그 파일의 주소를 입력합니다.',
      en: 'Put a catalog-info.yaml like the example below in a public GitHub repository, and enter its address.',
    },
    to: '/catalog-import',
    link: { ko: '기존 항목 등록', en: 'Register' },
  },
];

export const CATALOG_INFO = {
  ko: `# 사이트
apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: my-site
  title: 우리 팀 사이트
  description: 사이트 설명
  links:
    - url: https://example.com
      title: 사이트
spec:
  type: website
  lifecycle: production
  owner: caldova-kr
---
# API
apiVersion: backstage.io/v1alpha1
kind: API
metadata:
  name: my-api
  description: API 설명
spec:
  type: openapi
  lifecycle: production
  owner: caldova-kr
  definition:
    $text: https://example.com/openapi.yaml
`,
  en: `# A site
apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: my-site
  title: Our team’s site
  description: What the site is about
  links:
    - url: https://example.com
      title: Site
spec:
  type: website
  lifecycle: production
  owner: caldova-kr
---
# API
apiVersion: backstage.io/v1alpha1
kind: API
metadata:
  name: my-api
  description: What the API does
spec:
  type: openapi
  lifecycle: production
  owner: caldova-kr
  definition:
    $text: https://example.com/openapi.yaml
`,
};

export const REFERENCES = [
  {
    title: { ko: 'Backstage 개요', en: 'What Backstage is' },
    to: 'https://backstage.io/docs/overview/what-is-backstage',
  },
  {
    title: { ko: '템플릿 작성', en: 'Writing templates' },
    to: 'https://backstage.io/docs/features/software-templates/writing-templates',
  },
  {
    title: { ko: 'catalog-info.yaml 형식', en: 'The catalog-info.yaml format' },
    to: 'https://backstage.io/docs/features/software-catalog/descriptor-format',
  },
  {
    title: { ko: '플러그인 목록', en: 'Plugins' },
    to: 'https://backstage.io/plugins',
  },
];
