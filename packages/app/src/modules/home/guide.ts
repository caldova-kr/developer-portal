/** The home page's guide. Links starting with / are pages of the portal. */
export const HERO = {
  title: '리포지토리 · 템플릿 · API를',
  accent: '한곳에서',
  ask: '예) 이벤트 노트 사이트를 만들고 싶어',
  lead: 'caldova-kr의 리포지토리와 사이트를 찾고, 템플릿으로 새로 만들고, API를 확인하는 포털입니다.',
  links: [
    { to: '/create', title: '템플릿으로 새로 만들기' },
    { to: '/catalog', title: '카탈로그에서 찾기' },
  ],
};

/** The sections in the order visitors need them: find, make, use, register, then how the portal itself works. */
export const SECTIONS = {
  repos: {
    tone: { light: '#1b5cff', dark: '#7db4ff' },
    title: '리포지토리와 사이트',
    lead: '최근에 바뀐 순서입니다. 이름을 선택하면 README, 배포 상태, 이슈를 한 화면에서 확인합니다.',
  },
  templates: {
    tone: { light: '#b84a00', dark: '#ffb066' },
    title: '템플릿',
    lead: '템플릿을 고르고 값을 입력하면 리포지토리와 배포가 함께 준비됩니다. 결과는 위 목록에 나타나고, 진행 상태는 항목 화면의 GitHub Actions 탭에서 확인합니다.',
  },
  apis: {
    tone: { light: '#7440d0', dark: '#c4a7ff' },
    title: 'API',
    lead: '조직이 제공하는 API의 정의(OpenAPI)와 제공하는 리포지토리입니다.',
  },
  register: {
    tone: { light: '#00749e', dark: '#5fdcff' },
    title: '등록 방법',
    lead: '이미 있는 리포지토리, 템플릿, 사이트를 포털에 나타나게 하는 방법입니다.',
  },
  diagrams: {
    tone: { light: '#bd2264', dark: '#ff9ac2' },
    title: '구성도',
    lead: '포털이 동작하는 방식과 등록된 항목의 연결 관계입니다.',
  },
};

export type SectionId = keyof typeof SECTIONS;

export const REGISTER = [
  {
    title: '조직 리포지토리',
    text: 'caldova-kr의 공개 리포지토리는 1분 안에 자동으로 등록됩니다. GitHub 리포지토리의 About에 설명과 Website를 적으면 카드에 함께 나옵니다.',
    to: '/catalog',
    link: '카탈로그',
  },
  {
    title: '개인 리포지토리',
    text: '구성원 개인 계정의 공개 리포지토리는 About에서 caldova-portal 토픽을 추가하면 1분 안에 등록됩니다.',
    to: 'https://docs.github.com/ko/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics',
    link: '토픽 추가 방법',
  },
  {
    title: '템플릿',
    text: '조직 리포지토리에 template.yaml을 추가하고 backstage-template 토픽을 붙이면 몇 분 안에 등록됩니다. 포털의 템플릿 만들기로 만들었다면 자동으로 등록됩니다.',
    to: 'https://backstage.io/docs/features/software-templates/writing-templates',
    link: 'template.yaml 작성 문서',
  },
  {
    title: '그 밖의 사이트와 API',
    text: '아래 예시처럼 catalog-info.yaml을 만들어 공개 GitHub 리포지토리에 올리고, 그 파일의 주소를 입력합니다.',
    to: '/catalog-import',
    link: '기존 항목 등록',
  },
];

export const CATALOG_INFO = `# 사이트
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
`;

export const REFERENCES = [
  {
    title: 'Backstage 개요',
    to: 'https://backstage.io/docs/overview/what-is-backstage',
  },
  {
    title: '템플릿 작성',
    to: 'https://backstage.io/docs/features/software-templates/writing-templates',
  },
  {
    title: 'catalog-info.yaml 형식',
    to: 'https://backstage.io/docs/features/software-catalog/descriptor-format',
  },
  { title: '플러그인 목록', to: 'https://backstage.io/plugins' },
];
