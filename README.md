# 개발자 포털

`caldova-kr` 의 리포지토리를 관리하고, 템플릿으로 재사용하고, API 를 모아 보는 [Backstage](https://backstage.io) 포털입니다.

## 템플릿

| 하려는 일 | 방법 |
|---|---|
| 새 템플릿 | 포털의 **템플릿 만들기**. 예제가 든 `<이름>-template` 리포지토리가 조직에 만들어지고 자동으로 등록됩니다 |
| 기존 리포지토리를 템플릿으로 | 루트에 `template.yaml` 을 추가하고 `backstage-template` 토픽을 붙입니다 |
| 등록 해제 | `backstage-template` 토픽을 지웁니다 |
| 재사용 현황 | 만들어진 리포지토리에 `from-<템플릿 이름>` 토픽이 있으면 템플릿과 연결되고 횟수가 집계됩니다 |

템플릿은 포털의 GitHub App 권한으로 실행되므로 `caldova-kr` 리포지토리에 있는 것만 등록됩니다(`app-config.yaml` 의 `catalog.rules`). 포털에 들어 있는 템플릿은 `templates/` 의 두 개입니다: 템플릿 만들기, Microsoft 이벤트 노트.

## 카탈로그 등록

- `caldova-kr` 의 공개 리포지토리: 1분 안에 자동 등록, 지우면 자동으로 빠짐(`packages/backend/src/repositories.ts`)
- 구성원 개인 계정의 공개 리포지토리: `caldova-portal` 토픽을 붙이면 등록. 포털에서 만들면 자동으로 붙습니다
- 그 밖의 사이트와 API: `catalog-info.yaml` 의 주소를 **기존 항목 등록**에 입력. 홈과 항목 화면에 자동 등록된 것과 똑같이 나옵니다. 사이트 같은 Component 는 `github.com/project-slug` 주석을 적으면 현황 타일도 나옵니다
- 다른 조직의 공개 리포지토리: **기존 항목 등록** 화면에 GitHub 주소와 출처(`microsoft`: Microsoft 가 공개한 것, `external`: 그 밖)를 넣습니다. 로그인한 사람은 누구나 추가하고 뺄 수 있고 배포는 필요 없습니다. 목록은 카탈로그 데이터베이스의 `portal_references` 에 있습니다(`packages/backend/src/references.ts`, 최대 100개). 설명, 토픽, 마지막 변경은 10분마다 GitHub 에서 읽습니다. `app-config.yaml` 의 `portal.references` 는 시작 목록입니다: 새로 적은 것은 배포할 때 더해지지만, 화면에서 뺀 것은 돌아오지 않고, 여기서 지워도 목록에서 빠지지 않습니다. 로드맵처럼 GitHub 이 알려 주지 않는 주소(`links`)와 새 출처는 여기에만 적을 수 있습니다. 적어 둔 `links` 는 배포할 때마다 반영되고, 화면에서 추가한 것에도 적용됩니다. 출처 이름이 카탈로그의 유형이 되고(우리말 이름은 `language/` 의 `home.sources`), 홈에는 **참고 리포지토리** 아래에 출처별로 나옵니다. SSO 를 쓰는 조직은 보는 사람의 GitHub 로그인을 거절하므로 현황 타일과 이슈 탭은 나오지 않습니다
- 비공개 리포지토리는 자동으로 등록되지 않습니다
- 종류: GitHub Pages 나 홈페이지 주소가 있으면 웹사이트, 없으면 리포지토리입니다. 홈페이지가 다른 리포지토리의 GitHub Pages 이면 웹사이트로 보지 않고 링크로만 보여 줍니다
- 카탈로그에 보일 이름을 바꾸려면 `app-config.yaml` 의 `portal.components` 에 `title` 을 적습니다
- 조직의 API: `catalog/apis.yaml` 에 정의하고, 제공하는 리포지토리는 `app-config.yaml` 의 `portal.components` 에 적습니다

## 조직 · 개인 계정

만들기 화면의 **만들 곳**에서 고릅니다. 개인 계정은 로그인한 본인 계정에만, 본인 권한(GitHub 사용자 토큰)으로 만듭니다. 먼저 두 가지가 필요합니다.

1. 조직 관리자가 [App 설정](https://github.com/organizations/caldova-kr/settings/apps/caldova-kr-portal/advanced)에서 App 을 **Public** 으로 바꿉니다(한 번). 포털 로그인은 그대로 조직 구성원만 됩니다.
2. 각자 [App 을 자기 계정에 설치](https://github.com/apps/caldova-kr-portal/installations/new)합니다. **All repositories** 를 골라야 새 리포지토리에 접근할 수 있습니다.

사이트 Agent 의 GitHub 로그인 중계는 `caldova-kr.github.io` 만 받으므로 개인 계정 사이트에는 연결하지 않습니다.

## 화면

- 이름: `packages/app/src/modules/language/` 의 `siteName`, `app-config.yaml` 의 `app.title`, `packages/app/public/manifest.json`
- 로고 · 색: `packages/app/src/modules/brand/`. 색은 `theme.tsx` 의 `COLORS` 에서 밝은 테마와 어두운 테마를 함께 고치고, 같은 값을 `brand.css` 에도 적습니다(Backstage UI 구성 요소용). 링크와 선택은 파랑, 화면마다 하나인 큰 버튼도 같은 파랑입니다. 면은 모두 단색이고, 홈과 로그인 화면의 바탕은 `panel.ts` 에 있습니다. 데이터베이스를 켜는 동안의 화면은 `packages/backend/src/database.ts` 에 색이 따로 있습니다
- 항목 화면: `packages/app/src/modules/entityPage/`. 머리글에는 카드와 같은 표지 이미지가 나오고, 바탕은 종류의 색을 옅게 씁니다. 표지가 없으면 종류의 색(웹사이트 하늘, 리포지토리 보라, 템플릿 주황, API 분홍)과 아이콘으로 블록 그림을 그리고, 배치는 이름마다 다릅니다(`modules/cover/`). 그 아래 타일의 커밋, 마지막 실행, PR, 이슈, 언어는 보는 사람의 GitHub 로그인으로 그 자리에서 읽습니다(`activity.ts`). 색은 `entityPage.css`, 어떤 항목이 어느 종류인지는 `looks.ts` 에 있습니다
- 카탈로그 목록: `packages/app/src/modules/catalog/`. 설명은 이름 아래에 한 줄로, 태그는 두 개까지만 보여 줍니다. 열은 알려 줄 것이 있을 때만 나옵니다. 예를 들어 수명 주기는 항목마다 다를 때만 나옵니다(`columns.tsx`)
- 글꼴: [Pretendard](https://github.com/orioncactus/pretendard) 1.3.9(SIL OFL 1.1). `brand/pretendard/` 에 넣어 두었고, 화면에 쓰인 글자의 조각만 내려받습니다
- 홈: `packages/app/src/modules/home/`. 안내 문구와 구역 순서(찾기 → 새로 만들기 → API → 참고 → 등록 → 구성도)는 `guide.ts`, 구성도의 내용(영역 · 노드 · 연결 · 설명)은 `views.ts`, 그리는 방법은 `PortalDiagrams.tsx`, 카탈로그 데이터로 그리는 연결 관계는 `StructureMap.tsx`. 이 코드는 로그인 없이도 내려받을 수 있으므로 리소스 이름이나 주소를 넣지 않습니다
- 구성도 아이콘: `packages/app/src/modules/home/icons/`. `azure-*` 는 [Azure 아키텍처 아이콘](https://learn.microsoft.com/azure/architecture/icons/)(다이어그램 · 문서 용도로만 사용, 모양 변경 금지), 제품 로고는 [devicon](https://github.com/devicons/devicon)(MIT)과 [simple-icons](https://github.com/simple-icons/simple-icons)(CC0), 나머지는 Material Icons(Apache 2.0)
- 카드 이미지: GitHub 의 **Settings → General → Social preview** 에 올린 이미지를 씁니다. 없으면 사이트의 `assets/social-preview.png`, 그것도 없으면 포털이 그린 기본 표지가 나옵니다. 이 포털의 이미지는 `packages/app/public/assets/social-preview.png` 이며, 포털 링크를 Teams 등에 붙였을 때도 이 이미지가 나옵니다(`packages/app/public/index.html` 의 `og:image`)
- 공지: 본문 뒤에 `<!-- en` 으로 시작하는 주석과 번역을 이어 적으면 보는 사람의 언어로 나옵니다(형식은 `packages/app/src/modules/announcements/inLanguage.ts`). 번역이 없으면 원래 글이 나옵니다. **포털 사용법** 공지는 `packages/backend/guide.md` 에서 고치고 배포할 때 반영됩니다. 포털에서 고친 제목과 본문은 다음 배포 때 이 파일로 돌아가지만, 내린 것은 그대로 내려가 있습니다
- 관계도: `packages/app/src/modules/relations/`. 카탈로그에 있는 항목을 점으로, 종류를 점이 모인 원으로 그립니다. 끌어서 옮기고 휠로 확대합니다. 멀리서 종류 이름이 겹치면 지도의 마커처럼 하나로 묶고, 누르면 나뉠 만큼 다가갑니다. 자리는 이어진 것끼리 가깝게 계산하고(`d3-force`), 카탈로그가 같으면 늘 같은 모양입니다. 다른 조직의 리포지토리는 종류 대신 출처(Microsoft 공개, 외부)별 원에 모입니다. 종류와 관계는 코드에 적지 않고 카탈로그에서 읽으므로, 새로 생기면 그대로 나옵니다. 우리말 이름은 `language/` 의 `graph.kinds` 와 `graph.relations` 에 있고, 없으면 카탈로그의 이름이 나옵니다. 소유자와 구성원처럼 거의 모든 항목에 있어 항목마다 긋지 않고 원과 원 사이의 옅은 띠로만 보일 관계는 `app-config.yaml` 의 `page:catalog-graph` → `background` 에서 정합니다. **이 항목을 중심으로 보기**는 플러그인의 그래프를 엽니다
- 언어: 한국어와 영어. 처음에는 한국어이고(`app-config.yaml` 의 `api:app/app-language`), **설정 → 일반**이나 로그인 화면 오른쪽 위에서 바꿉니다. 고른 언어는 브라우저가 기억합니다
  - 포털이 만든 화면의 문구와 메뉴 이름: `packages/app/src/modules/language/` 의 `ref.ts`(영어)와 `ko.ts`(한국어). `ko.ts` 에 빠진 문구는 타입 검사에서 걸리지만, 내용이 서로 다른지는 검사하지 않으므로 두 파일을 함께 고칩니다. 메뉴 이름을 `app-config.yaml` 의 `title` 로 적으면 두 언어에서 똑같이 나오므로 `titles.ts` 에 적습니다
  - 홈 안내, 구성도, 테크 레이더처럼 긴 내용: 그 파일 안에 `{ ko, en }` 으로 나란히 적습니다
  - 어시스턴트: `plugins/assistant/src/translation.ts` 와 `translation.ko.ts`, 생성된 화면의 틀은 `plugins/screens/src/` 의 같은 파일. 답은 질문한 언어로 합니다
  - 리포지토리 점검: 한국어는 `app-config.yaml`, 영어는 `packages/app/src/modules/repositoryChecks/`
  - 리포지토리 설명, README, 템플릿, API 설명은 쓴 그대로 나옵니다. 브라우저 탭의 포털 이름(`app.title`)도 하나입니다. GitHub Issues · Actions 같은 일부 플러그인은 번역을 지원하지 않아 영어로 나옵니다
- Backstage 기본 화면의 한국어: `packages/app/src/modules/korean/messages.ts`. 없는 문구는 영어로 나옵니다. 문체는 `writing-korean-tech-decks` 스킬의 `korean-style.md` 를 따릅니다
- 테크 레이더: `packages/app/src/modules/techRadar/radar.ts` 를 고치고 배포합니다. 단계를 바꿀 때는 `history` 맨 앞에 한 줄을 더합니다.

## 어시스턴트

옆 패널은 오른쪽 아래 버튼이나 `⌘I`(`Ctrl+I`), 홈의 입력창, 항목 화면의 **어시스턴트에게 묻기**로 엽니다. 왼쪽 메뉴의 **어시스턴트**는 지난 대화가 함께 있는 전체 화면입니다. 카탈로그를 읽고, 화면을 옮기고, 템플릿을 실행하고, 결과를 그 자리에서 만든 화면으로 보여 줍니다. 설계와 이유는 [docs/design/2026-12-29-assistant.md](docs/design/2026-12-29-assistant.md)에 있습니다. 채팅은 [AI Assistants 로 옮겼고](docs/design/2027-01-01-assistants-migration.md), 옛 어시스턴트는 되돌릴 때를 위해 당분간 남겨 둡니다.

할 수 있는 일은 프롬프트가 아니라 코드가 정합니다.

- 서버에서 쓰는 도구는 읽기 전용 액션뿐입니다(`plugins/assistant-backend/src/tools.ts`).
- 템플릿 실행과 리포지토리 삭제는 포털의 확인 창에서 승인해야 합니다. 삭제는 이름을 직접 입력합니다.
- 리포지토리는 **포털에서 본인이 만든 것만** 지울 수 있습니다. 누가 만들었는지는 만들 때 기록하므로(`packages/backend/src/ownRepositories.ts`), 이 기능보다 먼저 만든 것은 지울 수 없습니다.
- 템플릿은 누구도 포털에서 지울 수 없습니다(`packages/backend/src/permissionPolicy.ts`).
- 생성된 화면은 네트워크가 막힌 샌드박스에서 돌고(`plugins/screens`, `plugins/screens-backend`), 대화는 시작한 사람만 볼 수 있습니다. 30일 동안 쓰지 않은 대화는 지웁니다.

기능을 더하려면:

- 읽는 도구: 백엔드 플러그인에서 `actionsRegistry` 에 액션을 `readOnly: true, destructive: false` 로 등록하고(둘 다 적어야 합니다), `app-config.assistant.yaml` 의 `pluginSources` 에 플러그인을, `packages/backend/src/assistantAccess.ts` 의 목록에 액션을 적습니다. 포털은 이 목록에 있는 것만 어시스턴트에게 허용합니다.
- 브라우저에서 하는 일: `@internal/plugin-assistant-react` 의 `AssistantToolBlueprint`. 예는 `packages/app/src/modules/assistantTools/`. `webmcp: true` 로 둔 도구는 WebMCP 를 지원하는 브라우저의 에이전트도 쓸 수 있습니다(어시스턴트를 한 번 연 뒤부터).
- 여는 곳: `useApi(assistantApiRef).open('질문')`

배포하면 AI Assistants 가 켜집니다. 옛 어시스턴트로 되돌리려면 `ASSISTANTS_ON=false infra/deploy.sh` 로 다시 배포합니다. 이미지는 그대로 씁니다. 로컬에서는 포털과 어시스턴트의 백엔드에 모두 `ASSISTANTS_ON=true` 를 주어야 켜집니다. 화면의 연결은 `packages/app/src/modules/assistants/` 에 있습니다. 프롬프트와 도구는 `packages/backend-assistant/src/assistants/definition.ts` 에 있고, 시작할 때마다 데이터베이스에 덮어씁니다. 생성된 화면에서 쓸 수 있는 것과 디자인은 `plugins/screens/src/design.ts` 와 `kit.ts` 에 있습니다.

로컬에서는 포털과 따로 띄웁니다. 모델은 `az login` 한 계정이 쓸 수 있는 Azure OpenAI 입니다.

```bash
ASSISTANT_ENDPOINT=https://<리소스>.openai.azure.com/openai/v1 ASSISTANT_DEPLOYMENT=<배포 이름> yarn start:assistant
```

## 구성

```
브라우저 → Front Door Standard (WAF) ─┬→ Container Apps (Backstage) → PostgreSQL (VNet 안)
                                      │                          └→ GitHub App → caldova-kr 리포지토리
                                      └ /api/assistant → Container Apps (어시스턴트) → Azure OpenAI
```

## 누가 무엇을 할 수 있나

- 로그인은 GitHub App 인증이고, 카탈로그에 있는 `caldova-kr` 구성원만 됩니다. 구성원 목록은 30분마다 조직에서 가져옵니다.
- 조직에서 GitHub App 은 `event-notes-template` 과 **포털이 만든 리포지토리**에만 쓸 수 있습니다. 다른 공개 리포지토리는 읽기만 합니다.
- 포털에서 쓸 수 있는 GitHub 동작은 리포지토리 만들기, Pages 켜기, 리포지토리 변수 하나 넣기(`packages/backend/src/githubActions.ts`), 본인이 만든 리포지토리 지우기(`packages/backend/src/ownRepositories.ts`)뿐입니다.
- 어시스턴트의 백엔드는 GitHub App 키와 포털의 데이터베이스 없이 따로 돕니다. 쓸 수 있는 것은 Azure OpenAI 모델과, 묻는 사람의 권한으로 읽는 것, AI Assistants 의 대화를 담는 자기 데이터베이스뿐입니다. 그 계정은 포털이 시작할 때 만들고, 다른 데이터베이스에는 접속하지 못합니다(`packages/backend/src/assistantsDatabase.ts`).

## Container Apps 의 공개 주소를 막는 방법

Front Door Standard 는 Private Link 를 쓸 수 없어 Container Apps 에 공개 주소가 남습니다. 두 겹으로 막습니다.

1. **IP 제한** — `AzureFrontDoor.Backend` 대역만 허용합니다. 대역이 바뀌므로 `job-portal-ranges` 가 매일 03:00(KST)에 맞춥니다. 이 작업이 멈추면 포털이 안 열릴 수는 있어도 더 열리지는 않습니다.
2. **Front Door ID 확인** — 같은 대역을 다른 Azure 고객의 Front Door 도 쓰므로, 백엔드가 `X-Azure-FDID` 를 확인합니다(`packages/front-door/`).

WAF 는 직접 만든 규칙(허용 메서드, 로그인 분당 60회, 전체 분당 1,000회)만 있습니다. Microsoft 관리형 규칙이 필요하면 Front Door 를 Premium 으로 올립니다.

## 데이터베이스가 꺼져 있을 때

비용 관리 자동화가 밤에 PostgreSQL 을 중지할 수 있습니다. 포털은 그대로 떠 있고, 누군가 **로그인** 버튼을 누르면 데이터베이스를 켭니다(`packages/backend/src/database.ts`).

- 로그인 창에 준비 중 화면이 나오고, 1~2분 뒤 GitHub 로그인으로 자동으로 넘어갑니다.
- 로그인 버튼만 신호로 씁니다. 열어 둔 탭이나 첫 화면 접속으로는 켜지지 않습니다.
- 컨테이너가 다시 시작될 때 데이터베이스가 꺼져 있으면 먼저 켜고 기다립니다. Backstage 는 데이터베이스 없이 시작할 수 없습니다.
- 앱의 관리 ID 에는 이 서버를 시작하는 권한만 있습니다. 중지 · 변경 · 삭제는 할 수 없습니다.

## 플러그인

| 플러그인 | 보이는 곳 | GitHub App 권한 |
|---|---|---|
| GitHub Actions | 항목 화면 | 공개 리포지토리는 불필요. 다시 실행은 Actions 쓰기 |
| GitHub Issues | 항목 화면 | Issues 읽기 |
| GitHub Pull Requests Board | 조직 그룹 화면 | Pull requests 읽기 |
| GitHub Insights | 항목 화면의 기여자 카드(언어는 위쪽 타일에 있어 껐습니다) | 추가 권한 불필요 |
| Tech Insights | 조직 리포지토리 화면의 점검 카드 | 추가 권한 불필요 |
| README | 항목 화면. 상대 주소의 이미지와 링크는 GitHub 주소로 바꿔 보여 줍니다(`modules/readme/`). 배지처럼 다른 사이트에 있는 이미지는 GitHub 의 이미지 프록시(`camo.githubusercontent.com`)를 거칩니다. 모든 사이트를 허용하면 이미지 주소에 실려 데이터가 새어 나갈 수 있어서입니다. 프록시 주소도 미리 만들어 둘 수는 있으므로, 어시스턴트의 답에서는 이미지를 불러오지 않고 링크로 보여 주고 Mermaid 도표는 글로 둡니다(`.yarn/patches` 의 AI Assistants 패치. 플러그인 버전을 올릴 때 다시 만들어야 합니다) | - |
| Announcements | 공지 메뉴, 상단 배너 | - |
| Scaffolder Relation | 항목의 관계 | - |
| Tech Radar | 테크 레이더 메뉴 | - |

- README · GitHub Insights · Tech Insights 플러그인은 이전 버전의 Backstage 패키지를 요구해 `package.json` 의 `resolutions` 로 현재 버전에 맞춥니다. 플러그인이 새 버전을 지원하면 지웁니다.
- Tech Insights 는 조직의 공개 리포지토리에 LICENSE, CODEOWNERS, Dependabot 설정이 있는지 10분마다 봅니다. 점검의 이름과 조건은 `app-config.yaml` 의 `techInsights`, 파일을 찾는 방법은 `packages/backend/src/repositoryChecks.ts` 에 있습니다. 플러그인의 전체 목록 화면은 처음에 모두 통과한 항목만 보여 줘서 껐습니다.
- 실시간 알림(signals · notifications)은 넣지 않았습니다. signals 의 WebSocket 은 Front Door ID 확인을 거치지 않을 수 있습니다. 공지는 화면을 새로 고치면 보입니다.
- GitHub 로그인은 한 번만 합니다. GitHub App 에는 OAuth 범위가 없어 플러그인이 요구하는 범위를 무시합니다(`packages/app/src/modules/githubAuth/`).

## 배포

```bash
cp portal.env.example portal.env      # 구독 · 주소 · DNS 존 (커밋하지 않음)
set -a; . ./portal.env; set +a
infra/deploy.sh --build               # 레지스트리에서 빌드 · 테스트 후 배포
infra/deploy.sh --image portal:<태그>  # 이전 버전으로 되돌리기
```

`--build` 는 포털과 어시스턴트의 이미지를 같은 태그로 만들고(`acr-build.yaml`), `--image` 는 둘을 함께 되돌립니다. 어시스턴트가 없던 때의 이미지로 되돌리면 Front Door 가 어시스턴트로 요청을 보내지 않습니다. 어시스턴트의 모델은 `infra/portal.bicep` 의 `assistantModel` 에 적습니다.

비밀값은 Container Apps secret 에만 있고, 다시 배포할 때 그대로 이어집니다. GitHub App 키를 바꿀 때는 새 키를 JSON(`id` · `client_id` · `client_secret` · `pem`)으로 만들어 `--github-app` 으로 넘기고 파일을 지웁니다. 처음 만들 때는 `node infra/github-app.mjs OWNER PORTAL_HOST github-app.json` 을 씁니다.
