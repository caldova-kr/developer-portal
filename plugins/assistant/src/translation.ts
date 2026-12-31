import {
  createTranslationRef,
  TranslationFunction,
} from '@backstage/frontend-plugin-api';

/** The assistant's words in English. Their Korean is in translation.ko.ts, which has to have every one of them. */
export const assistantTranslationRef = createTranslationRef({
  id: 'plugin.assistant',
  messages: {
    title: 'Assistant',
    newConversation: 'New conversation',
    beside: 'Dock to the side',
    full: 'Full screen',
    close: 'Close',
    cancel: 'Cancel',
    typeToContinue: 'Type {{text}} to continue',
    ask: 'Ask the assistant',
    askAbout:
      'Show me {{name}}, which I am looking at, in a way that is easy to understand: what it is, what it is linked with, and how it has been doing lately.',
    working: 'Answering…',
    sharing: 'Tell it what I am looking at:',
    failure: {
      connect:
        'The assistant could not be reached. Reload the page in a moment.',
      limit:
        'That was a lot of questions in a short time. Try again in a few minutes.',
      answer: 'No answer came back. Try again in a moment.',
    },
    screen: {
      title: 'A screen made by the assistant',
      making: 'Making the screen…',
      back: 'Back to the conversation',
      enlarge: 'Enlarge',
      broken: 'Part of this screen does not work.',
      askToFix: 'Ask for a fix',
      fix: 'The screen you just made has an error. Correct it and make it again, in the language that screen is in: {{error}}',
    },
    chat: {
      placeholder: 'How can I help?',
      send: 'Send',
      stop: 'Stop',
      copy: 'Copy',
      copied: 'Copied',
      again: 'Answer again',
      edit: 'Edit',
      toBottom: 'To the bottom',
      connecting: 'Connecting…',
      thinking: 'Thinking…',
      welcome: 'Tell me what you want to do in the portal',
      disclaimer:
        'It can be wrong. Nothing is made or deleted until you approve it in a dialog.',
    },
    step: {
      queryCatalog: 'Searching the catalog',
      readEntity: 'Reading a catalog item',
      readModel: 'Checking how the catalog is built',
      search: 'Searching',
      myRepositories: 'Checking your repositories',
      activity: 'Reading a repository’s activity',
      tasks: 'Checking the runs',
      logs: 'Reading a run’s log',
      readScreen: 'Reading this page',
      openPage: 'Opening a page',
      fillForm: 'Filling in the template form',
      runTemplate: 'Running a template',
      watchTask: 'Watching the run',
      deleteRepository: 'Deleting a repository',
      companyDocs: 'Searching company documents',
      retry: 'trying again',
    },
    place: {
      home: 'Home',
      catalog: 'Catalog',
      tasks: 'Template run',
      create: 'Create',
      apis: 'APIs',
      graph: 'Relations',
      radar: 'Tech radar',
      announcements: 'News',
      search: 'Search results',
    },
    suggest: {
      overview: {
        title: 'The portal at a glance',
        message:
          'Make a dashboard that shows at a glance what is in the portal.',
      },
      mine: {
        title: 'Repositories I made',
        message: 'Compare the recent activity of the repositories I made.',
      },
      make: {
        title: 'Create from a template',
        message:
          'I want to make a new repository from a template. What can I make?',
      },
      links: {
        title: 'What is linked',
        message: 'Show in a graph how the items in the catalog are linked.',
      },
      useTemplate: {
        title: 'Use this template',
        message:
          'I want to use the template {{name}}. Ask me for what it needs.',
      },
      whatItMakes: {
        title: 'What it makes',
        message:
          'Draw what the template {{name}} makes when it runs, and in which steps.',
      },
      madeWithIt: {
        title: 'Made with it',
        message: 'Show me the repositories made with the template {{name}}.',
      },
      understandApi: {
        title: 'Understand this API',
        message:
          'Explain what I can do with the API {{name}} on a screen that shows its requests and responses.',
      },
      whoUsesApi: {
        title: 'Who provides and uses it',
        message:
          'Show in a graph what provides the API {{name}} and what uses it.',
      },
      lately: {
        title: 'How it is doing',
        message:
          'Visualize the recent activity, languages and open issues of {{name}}.',
      },
      linkedWith: {
        title: 'What it is linked with',
        message: 'Show in a graph what {{name}} is linked with.',
      },
      compare: {
        title: 'Compare with similar',
        message: 'Compare {{name}} with other items like it.',
      },
      explainRun: {
        title: 'Explain this run',
        message:
          'Show step by step how the template run I am looking at went, and if it failed, tell me why.',
      },
    },
  },
  translations: { ko: () => import('./translation.ko') },
});

/** For what is not a component. */
export type Translate = TranslationFunction<typeof assistantTranslationRef.T>;
