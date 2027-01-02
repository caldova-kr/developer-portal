import { Fragment, PropsWithChildren } from 'react';
import {
  AnnouncementsClient,
  announcementsApiRef,
} from '@backstage-community/plugin-announcements-react';
import announcementsPlugin from '@backstage-community/plugin-announcements/alpha';
import {
  ApiBlueprint,
  AppLanguageApi,
  appLanguageApiRef,
  coreExtensionData,
  createFrontendModule,
  discoveryApiRef,
  fetchApiRef,
  identityApiRef,
  storageApiRef,
} from '@backstage/frontend-plugin-api';
import { portalTranslationRef, useLanguage } from '../language';
import { Announcement, inLanguage } from './inLanguage';

type Options = ConstructorParameters<typeof AnnouncementsClient>[0];
type Filters = Parameters<AnnouncementsClient['announcements']>[0];

/** Gives announcements in the language of the reader, where they have been translated. */
export class TranslatedAnnouncements extends AnnouncementsClient {
  constructor(options: Options, private readonly languageApi: AppLanguageApi) {
    super(options);
  }

  private translate(announcement: Announcement) {
    const { languages } = this.languageApi.getAvailableLanguages();
    const { language } = this.languageApi.getLanguage();
    return announcement && inLanguage(announcement, language, languages);
  }

  async announcements(filters: Filters) {
    const list = await super.announcements(filters);
    // Only the admin page asks for those that are not active too. It edits what it gets, and needs every language.
    if (!filters.active) return list;
    return { ...list, results: list.results.map(one => this.translate(one)) };
  }

  async announcementByID(id: string) {
    return this.translate(await super.announcementByID(id));
  }
}

const api = ApiBlueprint.make({
  params: defineParams =>
    defineParams({
      api: announcementsApiRef,
      deps: {
        discoveryApi: discoveryApiRef,
        fetchApi: fetchApiRef,
        identityApi: identityApiRef,
        languageApi: appLanguageApiRef,
        storageApi: storageApiRef,
      },
      factory: ({ languageApi, ...options }) =>
        new TranslatedAnnouncements(options, languageApi),
    }),
});

/** Pages are read again when one gets to them. The banner is always there. */
const PerLanguage = ({ children }: PropsWithChildren<{}>) => {
  const { language } = useLanguage();
  return <Fragment key={language}>{children}</Fragment>;
};

const banner = announcementsPlugin
  .getExtension('app-root-element:announcements/banner')
  .override({
    *factory(originalFactory) {
      const original = originalFactory();
      yield* original;
      yield coreExtensionData.reactElement(
        <PerLanguage>
          {original.get(coreExtensionData.reactElement)}
        </PerLanguage>,
      );
    },
  });

const page = announcementsPlugin.getExtension('page:announcements').override({
  params: { title: portalTranslationRef('pages.announcements') },
});

export const announcementsModule = createFrontendModule({
  pluginId: 'announcements',
  extensions: [api, banner, page],
});
