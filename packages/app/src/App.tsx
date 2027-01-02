import { createApp } from '@backstage/frontend-defaults';
import catalogPlugin from '@backstage/plugin-catalog/alpha';
import { announcementsModule } from './modules/announcements';
import { assistantLoader } from './modules/assistants';
import { themeModule } from './modules/brand/theme';
import { catalogModule } from './modules/catalog';
import { entityPageModule } from './modules/entityPage';
import { githubAuthModule } from './modules/githubAuth';
import { homePlugin } from './modules/home';
import { koreanModule } from './modules/korean';
import { languageModule } from './modules/language';
import { titleModules } from './modules/language/titles';
import { navModule } from './modules/nav';
import { readmeModule } from './modules/readme';
import { registerModule } from './modules/register';
import { relationsModule } from './modules/relations';
import { repoOwnerModule } from './modules/repoOwner';
import { repositoryChecksModule } from './modules/repositoryChecks';
import { signInModule } from './modules/signIn';
import { techRadarModule } from './modules/techRadar';

export const features = [
  announcementsModule,
  assistantLoader,
  catalogPlugin,
  catalogModule,
  entityPageModule,
  githubAuthModule,
  homePlugin,
  koreanModule,
  languageModule,
  navModule,
  readmeModule,
  registerModule,
  relationsModule,
  repoOwnerModule,
  repositoryChecksModule,
  signInModule,
  techRadarModule,
  themeModule,
  ...titleModules,
];

export default createApp({ features });
