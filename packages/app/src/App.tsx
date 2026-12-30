import { createApp } from '@backstage/frontend-defaults';
import catalogPlugin from '@backstage/plugin-catalog/alpha';
import { assistantToolsModule } from './modules/assistantTools';
import { themeModule } from './modules/brand/theme';
import { entityPageModule } from './modules/entityPage';
import { githubAuthModule } from './modules/githubAuth';
import { homePlugin } from './modules/home';
import { koreanModule } from './modules/korean';
import { languageModule } from './modules/language';
import { titleModules } from './modules/language/titles';
import { navModule } from './modules/nav';
import { readmeModule } from './modules/readme';
import { repoOwnerModule } from './modules/repoOwner';
import { repositoryChecksModule } from './modules/repositoryChecks';
import { signInModule } from './modules/signIn';
import { techRadarModule } from './modules/techRadar';

export const features = [
  assistantToolsModule,
  catalogPlugin,
  entityPageModule,
  githubAuthModule,
  homePlugin,
  koreanModule,
  languageModule,
  navModule,
  readmeModule,
  repoOwnerModule,
  repositoryChecksModule,
  signInModule,
  techRadarModule,
  themeModule,
  ...titleModules,
];

export default createApp({ features });
