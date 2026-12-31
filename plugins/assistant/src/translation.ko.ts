const messages = {
  title: '어시스턴트',
  newConversation: '새 대화',
  beside: '옆에 두기',
  full: '전체 화면',
  close: '닫기',
  cancel: '취소',
  typeToContinue: '계속하려면 {{text}} 를 입력하세요',
  ask: '어시스턴트에게 묻기',
  askAbout:
    '지금 보고 있는 {{name}} 을 알기 쉽게 보여 줘. 무엇이고, 무엇과 연결돼 있고, 요즘 어떤지.',
  working: '답하는 중…',
  sharing: '지금 화면 함께 알려 주기:',
  'failure.connect':
    '어시스턴트에 연결하지 못했습니다. 잠시 뒤 새로 고쳐 주세요.',
  'failure.limit':
    '짧은 시간에 너무 많이 물었습니다. 몇 분 뒤에 다시 물어봐 주세요.',
  'failure.answer': '답을 받지 못했습니다. 잠시 뒤 다시 물어봐 주세요.',
  'screen.title': '어시스턴트가 만든 화면',
  'screen.making': '화면을 만드는 중…',
  'screen.back': '대화로 돌아가기',
  'screen.enlarge': '크게 보기',
  'screen.broken': '이 화면의 일부가 동작하지 않습니다.',
  'screen.askToFix': '고쳐 달라고 하기',
  'screen.fix':
    '방금 만든 화면에서 오류가 났어. 그 화면에 쓴 언어 그대로, 고쳐서 다시 만들어 줘: {{error}}',
  'chat.placeholder': '무엇을 도와드릴까요?',
  'chat.send': '보내기',
  'chat.stop': '멈추기',
  'chat.copy': '복사',
  'chat.copied': '복사됨',
  'chat.again': '다시 답하기',
  'chat.edit': '고치기',
  'chat.toBottom': '맨 아래로',
  'chat.connecting': '연결하는 중…',
  'chat.thinking': '생각하는 중…',
  'chat.welcome': '포털에서 하려는 일을 말해 보세요',
  'chat.disclaimer':
    '틀릴 수 있습니다. 만들기와 지우기는 확인 창에서 승인해야 실행됩니다.',
  'step.queryCatalog': '카탈로그 조회',
  'step.readEntity': '카탈로그 항목 읽기',
  'step.readModel': '카탈로그 구조 확인',
  'step.search': '검색',
  'step.myRepositories': '내 리포지토리 확인',
  'step.activity': '리포지토리 활동 읽기',
  'step.tasks': '실행 기록 확인',
  'step.logs': '실행 로그 읽기',
  'step.readScreen': '지금 화면 읽기',
  'step.openPage': '화면 열기',
  'step.fillForm': '템플릿 양식 채우기',
  'step.runTemplate': '템플릿 실행',
  'step.watchTask': '진행 지켜보기',
  'step.deleteRepository': '리포지토리 삭제',
  'step.companyDocs': '사내 문서 검색',
  'step.retry': '다시 시도',
  'place.home': '홈',
  'place.catalog': '카탈로그',
  'place.tasks': '템플릿 실행 기록',
  'place.create': '만들기',
  'place.apis': 'API 목록',
  'place.graph': '관계도',
  'place.radar': '테크 레이더',
  'place.announcements': '공지',
  'place.search': '검색 결과',
  'suggest.overview.title': '포털을 한눈에',
  'suggest.overview.message':
    '포털에 무엇이 있는지 한눈에 보이는 대시보드를 만들어 줘.',
  'suggest.mine.title': '내가 만든 리포지토리',
  'suggest.mine.message':
    '내가 만든 리포지토리의 최근 활동을 비교해서 보여 줘.',
  'suggest.make.title': '템플릿으로 만들기',
  'suggest.make.message':
    '템플릿으로 새 리포지토리를 만들고 싶어. 무엇을 만들 수 있어?',
  'suggest.links.title': '무엇이 연결돼 있나',
  'suggest.links.message':
    '카탈로그의 항목들이 서로 어떻게 연결돼 있는지 그래프로 보여 줘.',
  'suggest.useTemplate.title': '이 템플릿으로 만들기',
  'suggest.useTemplate.message':
    '{{name}} 템플릿으로 만들고 싶어. 필요한 것을 물어봐 줘.',
  'suggest.whatItMakes.title': '무엇이 만들어지나',
  'suggest.whatItMakes.message':
    '{{name}} 템플릿을 실행하면 어떤 단계로 무엇이 만들어지는지 그림으로 보여 줘.',
  'suggest.madeWithIt.title': '이걸로 만든 것들',
  'suggest.madeWithIt.message':
    '{{name}} 템플릿으로 만든 리포지토리들을 보여 줘.',
  'suggest.understandApi.title': '이 API 이해하기',
  'suggest.understandApi.message':
    '{{name}} API 로 무엇을 할 수 있는지, 요청과 응답을 볼 수 있는 화면으로 설명해 줘.',
  'suggest.whoUsesApi.title': '누가 제공하고 쓰나',
  'suggest.whoUsesApi.message':
    '{{name}} API 를 제공하는 것과 쓰는 것을 그래프로 보여 줘.',
  'suggest.lately.title': '요즘 어떤가',
  'suggest.lately.message':
    '{{name}} 의 최근 활동과 언어, 열린 이슈를 시각화해 줘.',
  'suggest.linkedWith.title': '무엇과 연결돼 있나',
  'suggest.linkedWith.message':
    '{{name}} 이 무엇과 연결돼 있는지 그래프로 보여 줘.',
  'suggest.compare.title': '비슷한 것과 비교',
  'suggest.compare.message': '{{name}} 을 비슷한 다른 항목과 비교해 줘.',
  'suggest.explainRun.title': '이 실행 설명',
  'suggest.explainRun.message':
    '지금 보고 있는 템플릿 실행이 어떻게 됐는지 단계별로 보여 주고, 실패했다면 원인을 알려 줘.',
};

export default messages;
