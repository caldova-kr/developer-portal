<!-- ko
title: 포털 사용법
excerpt: 카탈로그, 템플릿, 대화형 AI 에이전트
-->

조직이 만든 것을 **카탈로그**에 모아 찾고, **템플릿**으로 새로 만들고, **AI 에이전트**와 대화하며 일하는 포털입니다.

## 1. 카탈로그에 등록하고 찾기

등록해 두면 누구나 찾아서 다시 쓸 수 있습니다.

- **조직의 공개 리포지토리**: 자동으로 등록됩니다.
- **개인 리포지토리**: GitHub에서 `caldova-portal` 토픽을 붙이면 등록됩니다.
- **다른 조직의 공개 리포지토리**: [기존 항목 등록](/catalog-import)에 GitHub 주소만 넣습니다. 같은 화면에서 뺄 수도 있습니다.
- **그 밖의 사이트와 API**: `catalog-info.yaml`을 만들어 [기존 항목 등록](/catalog-import)에 주소를 넣습니다.

찾을 때는 메뉴의 **검색**이나 [카탈로그](/catalog)를 씁니다. 이름을 누르면 설명, 상태, 이슈가 한 화면에 나오고, 서로 어떻게 이어졌는지는 [관계도](/catalog-graph)에서 봅니다.

![등록된 리포지토리와 사이트가 나온 카탈로그 목록](/guide/catalog-ko.webp)

## 2. 템플릿으로 만들기

반복되는 준비를 템플릿이 대신합니다.

1. [만들기](/create)에서 템플릿을 고릅니다.
2. 이름 같은 값을 입력합니다.
3. 마지막 단계에서 확인하고 만듭니다.

새 리포지토리는 카탈로그에도 자동으로 등록됩니다. 자주 만드는 것이 있다면 **템플릿 만들기**로 직접 템플릿을 만들어 나눌 수 있습니다.

![템플릿의 값을 단계별로 입력하는 화면](/guide/template-ko.webp)

## 3. AI 에이전트와 대화하기

메뉴의 **어시스턴트**에게 평소 말투로 말하세요. 카탈로그를 읽고 글로 답하거나, **누르고 고를 수 있는 화면**을 그 자리에서 만들어 줍니다.

- "리포지토리들의 최근 활동을 비교해 줘"
- "이번엔 다른 모양으로 보여 줘"
- "이벤트 노트 사이트를 만들고 싶어"

템플릿 실행도 대화로 할 수 있고, 실제로 만들기 전에는 꼭 확인을 받습니다. 답이 틀릴 수도 있으니 중요한 내용은 원본을 확인하세요.

![에이전트가 질문에 답하며 만든, 누르고 고를 수 있는 차트](/guide/agent-ko.webp)

<!-- en
title: How to use the portal
excerpt: Catalog, templates and a conversational AI agent
-->

Find what the organization has made in the **catalog**, make new things from **templates**, and work in conversation with an **AI agent**.

## 1. Register in the catalog, and find

What is registered can be found and used again by everyone.

- **Public repositories of the organization**: registered by themselves.
- **Personal repositories**: registered once they have the `caldova-portal` topic on GitHub.
- **Public repositories of other organizations**: enter the GitHub address under [register](/catalog-import). They can be removed there too.
- **Other sites and APIs**: write a `catalog-info.yaml` and enter its address under [register](/catalog-import).

To find something, use **Search** in the menu or the [catalog](/catalog). Select a name to see its description, state and issues on one page. [Relations](/catalog-graph) shows how things are connected.

![The catalog, with the repositories and sites that are registered](/guide/catalog-en.webp)

## 2. Make something from a template

Templates do the preparation that is the same every time.

1. Choose a template under [create](/create).
2. Fill in values such as a name.
3. Check them in the last step, and create.

A new repository is registered in the catalog by itself. If you make the same kind of thing often, make a template of it with the template for templates, and share it.

![Filling in the values of a template, step by step](/guide/template-en.webp)

## 3. Talk with the AI agent

Tell the **Assistant** in the menu what you need, in your own words. It reads the catalog, and answers in text or makes **a screen you can click and choose in**, on the spot.

- “Compare the recent activity of our repositories”
- “Now show it in another way”
- “I want to make an event notes site”

It can run templates in the conversation too, and always asks before it makes anything. It can be wrong, so check the source when it matters.

![A chart the agent made to answer a question, where you can click and choose](/guide/agent-en.webp)
