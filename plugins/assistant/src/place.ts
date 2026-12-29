/** Where the user is, as far as the address tells. */
export interface Place {
  path: string;
  /** What is shown there, for the user. */
  label: string;
  entityRef?: string;
}

const PAGES: Array<[RegExp, string]> = [
  [/^\/$/, '홈'],
  [/^\/catalog\/?$/, '카탈로그'],
  [/^\/create\/tasks\/[^/]+/, '템플릿 실행 기록'],
  [/^\/create/, '만들기'],
  [/^\/api-docs/, 'API 목록'],
  [/^\/catalog-graph/, '관계도'],
  [/^\/tech-radar/, '테크 레이더'],
  [/^\/announcements/, '공지'],
  [/^\/search/, '검색 결과'],
];

function decode(part: string) {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

export function placeOf(pathname: string, search = ''): Place {
  const path = `${pathname}${search}`;
  const [, area, ...parts] = pathname.split('/').map(decode);
  if (area === 'catalog' && parts.length >= 3) {
    const [namespace, kind, name] = parts;
    return { path, label: name, entityRef: `${kind}:${namespace}/${name}` };
  }
  if (area === 'create' && parts[0] === 'templates' && parts.length >= 3) {
    const [, namespace, name] = parts;
    return { path, label: name, entityRef: `template:${namespace}/${name}` };
  }
  const page = PAGES.find(([pattern]) => pattern.test(pathname));
  return { path, label: page?.[1] ?? pathname };
}

type Suggestion = { title: string; message: string };

const OVERVIEW: Suggestion = {
  title: '포털을 한눈에',
  message: '포털에 무엇이 있는지 한눈에 보이는 대시보드를 만들어 줘.',
};
const MINE: Suggestion = {
  title: '내가 만든 리포지토리',
  message: '내가 만든 리포지토리의 최근 활동을 비교해서 보여 줘.',
};
const MAKE: Suggestion = {
  title: '템플릿으로 만들기',
  message: '템플릿으로 새 리포지토리를 만들고 싶어. 무엇을 만들 수 있어?',
};

/** What people are likely to ask where they are. */
export function suggestionsFor({
  path,
  entityRef,
  label,
}: Place): Suggestion[] {
  if (entityRef?.startsWith('template:')) {
    return [
      {
        title: '이 템플릿으로 만들기',
        message: `${label} 템플릿으로 만들고 싶어. 필요한 것을 물어봐 줘.`,
      },
      {
        title: '무엇이 만들어지나',
        message: `${label} 템플릿을 실행하면 어떤 단계로 무엇이 만들어지는지 그림으로 보여 줘.`,
      },
      {
        title: '이걸로 만든 것들',
        message: `${label} 템플릿으로 만든 리포지토리들을 보여 줘.`,
      },
    ];
  }
  if (entityRef?.startsWith('api:')) {
    return [
      {
        title: '이 API 이해하기',
        message: `${label} API 로 무엇을 할 수 있는지, 요청과 응답을 볼 수 있는 화면으로 설명해 줘.`,
      },
      {
        title: '누가 제공하고 쓰나',
        message: `${label} API 를 제공하는 것과 쓰는 것을 그래프로 보여 줘.`,
      },
    ];
  }
  if (entityRef) {
    return [
      {
        title: '요즘 어떤가',
        message: `${label} 의 최근 활동과 언어, 열린 이슈를 시각화해 줘.`,
      },
      {
        title: '무엇과 연결돼 있나',
        message: `${label} 이 무엇과 연결돼 있는지 그래프로 보여 줘.`,
      },
      {
        title: '비슷한 것과 비교',
        message: `${label} 을 비슷한 다른 항목과 비교해 줘.`,
      },
    ];
  }
  if (path.startsWith('/create/tasks/')) {
    return [
      {
        title: '이 실행 설명',
        message:
          '지금 보고 있는 템플릿 실행이 어떻게 됐는지 단계별로 보여 주고, 실패했다면 원인을 알려 줘.',
      },
      MAKE,
    ];
  }
  if (path.startsWith('/create')) return [MAKE, MINE];
  return [
    OVERVIEW,
    {
      title: '무엇이 연결돼 있나',
      message:
        '카탈로그의 항목들이 서로 어떻게 연결돼 있는지 그래프로 보여 줘.',
    },
    MAKE,
    MINE,
  ];
}
