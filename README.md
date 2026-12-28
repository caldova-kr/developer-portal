# Tech Notes 포털

`caldova-kr` 조직의 [Backstage](https://backstage.io) 포털입니다. 화면에서 값을 넣고 **Create** 를 누르면 레포와 사이트가 만들어집니다.

지금 있는 템플릿: **Microsoft 이벤트 노트 레포** — [event-notes-template](https://github.com/caldova-kr/event-notes-template) 으로 Build · Ignite 세션 노트 레포를 만듭니다.

## 만든 레포 찾기

만든 레포는 따로 등록하지 않아도 1분 안에 홈과 카탈로그(`/catalog`)에 나타나고, GitHub 에서 지우면 빠집니다(`packages/backend/src/repositories.ts`). 대상은 두 가지입니다.

- `caldova-kr` 의 공개 레포 전부
- 멤버 개인 계정의 공개 레포 중 `caldova-portal` 토픽이 붙은 것 — 포털이 만들 때 붙입니다. 직접 붙여도 됩니다.

## 조직 · 개인 계정

만들기 화면의 **만들 곳**에서 고릅니다. 개인 계정은 로그인한 본인 계정에만, 본인 권한(GitHub 사용자 토큰)으로 만듭니다. 먼저 두 가지가 필요합니다.

1. 조직 관리자가 [App 설정](https://github.com/organizations/caldova-kr/settings/apps/caldova-kr-portal/advanced)에서 App 을 **Public** 으로 바꿉니다(한 번). 포털 로그인은 그대로 조직 멤버만 됩니다.
2. 각자 [App 을 자기 계정에 설치](https://github.com/apps/caldova-kr-portal/installations/new)합니다. **All repositories** 를 골라야 새 레포에 접근할 수 있습니다.

사이트 Agent 의 GitHub 로그인 중계는 `caldova-kr.github.io` 만 받으므로 개인 계정 사이트에는 연결하지 않습니다.

## 화면

- 이름: `packages/app/src/modules/brand/Logo.tsx` 의 `SITE_NAME`, `app-config.yaml` 의 `app.title`, `packages/app/public/manifest.json`
- 로고 · 색: `packages/app/src/modules/brand/`
- 홈(사용법 · 레포 목록 · 자주 묻는 것): `packages/app/src/modules/home/`
- 배포 · 실행 기록: 레포 화면의 GitHub Actions 탭. 로그인한 사람의 GitHub 토큰으로 읽습니다. 다시 실행(Rerun)까지 쓰려면 GitHub App 에 Actions 쓰기 권한을 더해야 합니다.
- 테크 레이더: `packages/app/src/modules/techRadar/radar.ts` 를 고치고 배포합니다. 단계를 바꿀 때는 `history` 맨 앞에 한 줄을 더합니다.

## 구성

```
브라우저 → Front Door Standard (WAF) → Container Apps (Backstage) → PostgreSQL (VNet 안)
                                              └→ GitHub App → caldova-kr 레포
```

## 누가 무엇을 할 수 있나

- 로그인은 GitHub App 인증이고, 카탈로그에 있는 `caldova-kr` 멤버만 됩니다. 멤버 목록은 30분마다 조직에서 가져옵니다.
- 조직에서 GitHub App 은 `event-notes-template` 과 **포털이 만든 레포**에만 접근합니다. 새 템플릿 레포를 추가하면 App 설치 화면에서 그 레포도 선택해야 합니다.
- 포털에서 쓸 수 있는 GitHub 동작은 레포 만들기, Pages 켜기, 레포 변수 하나 넣기뿐입니다(`packages/backend/src/githubActions.ts`).

## Container Apps 의 공개 주소를 막는 방법

Front Door Standard 는 Private Link 를 쓸 수 없어 Container Apps 에 공개 주소가 남습니다. 두 겹으로 막습니다.

1. **IP 제한** — `AzureFrontDoor.Backend` 대역만 허용합니다. 대역이 바뀌므로 `job-portal-ranges` 가 매일 03:00(KST)에 맞춥니다. 이 작업이 멈추면 포털이 안 열릴 수는 있어도 더 열리지는 않습니다.
2. **Front Door ID 확인** — 같은 대역을 다른 Azure 고객의 Front Door 도 쓰므로, 백엔드가 `X-Azure-FDID` 를 확인합니다(`packages/backend/src/frontDoor.ts`).

WAF 는 직접 만든 규칙(허용 메서드, 로그인 분당 60회, 전체 분당 1,000회)만 있습니다. Microsoft 관리형 규칙이 필요하면 Front Door 를 Premium 으로 올립니다.

## 템플릿 추가

`templates/<이름>/template.yaml` 을 만들고 `app-config.yaml` 과 `app-config.production.yaml` 의 `catalog.locations` 에 더한 뒤 배포합니다.

## 배포

```bash
cp portal.env.example portal.env      # 구독 · 주소 · DNS 존 (커밋하지 않음)
set -a; . ./portal.env; set +a
infra/deploy.sh --build               # 레지스트리에서 빌드 · 테스트 후 배포
infra/deploy.sh --image portal:<태그>  # 이전 버전으로 되돌리기
```

비밀값은 Container Apps secret 에만 있고, 다시 배포할 때 그대로 이어집니다. GitHub App 키를 바꿀 때는 새 키를 JSON(`id` · `client_id` · `client_secret` · `pem`)으로 만들어 `--github-app` 으로 넘기고 파일을 지웁니다. 처음 만들 때는 `node infra/github-app.mjs OWNER PORTAL_HOST github-app.json` 을 씁니다.
