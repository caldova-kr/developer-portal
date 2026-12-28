/** The home page's guide. Links starting with / are pages of the portal. */
export const HERO = {
  title: '템플릿 등록과',
  accent: '재사용',
  lead: '반복해서 만드는 리포지토리와 사이트를 템플릿으로 등록하고, 필요할 때 골라 새로 만듭니다.',
  links: [
    { to: '/create', title: '템플릿으로 새로 만들기' },
    { to: '/create/templates/default/new-template', title: '템플릿 만들기' },
    { to: '/catalog-import', title: '기존 항목 등록' },
  ],
};

export const STEPS = [
  {
    title: '템플릿 만들기',
    text: '이름과 설명을 입력하면 예제가 든 템플릿 리포지토리가 조직에 만들어집니다. 예제 파일을 실제로 쓰는 파일로 바꾸면 됩니다.',
    to: '/create/templates/default/new-template',
    link: '템플릿 만들기',
  },
  {
    title: '템플릿 등록',
    text: '위에서 만든 템플릿은 몇 분 안에 자동으로 등록됩니다. 이미 있는 조직 리포지토리는 template.yaml을 추가하고 backstage-template 토픽을 붙이면 등록됩니다.',
    to: 'https://backstage.io/docs/features/software-templates/writing-templates',
    link: 'template.yaml 작성 문서',
  },
  {
    title: '템플릿 재사용',
    text: '템플릿을 고르고 값을 입력하면 새 리포지토리가 만들어집니다. 결과는 카탈로그에 나타나고, 배포 상태는 항목 화면의 GitHub Actions 탭에서 확인합니다.',
    to: '/create',
    link: '템플릿 고르기',
  },
];

export const REGISTER = [
  {
    title: '조직 리포지토리',
    text: 'caldova-kr의 공개 리포지토리는 1분 안에 자동으로 등록됩니다. GitHub 리포지토리의 About에 Website를 적으면 사이트 링크도 함께 나옵니다.',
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
