import { createApp } from '@backstage/frontend-defaults';
import catalogPlugin from '@backstage/plugin-catalog/alpha';
import { assistantToolsModule } from './modules/assistantTools';
import { themeModule } from './modules/brand/theme';
import { githubAuthModule } from './modules/githubAuth';
import { homePlugin } from './modules/home';
import { koreanModule } from './modules/korean';
import { navModule } from './modules/nav';
import { repoOwnerModule } from './modules/repoOwner';
import { signInModule } from './modules/signIn';
import { techRadarModule } from './modules/techRadar';

export const features = [
  assistantToolsModule,
  catalogPlugin,
  githubAuthModule,
  homePlugin,
  koreanModule,
  navModule,
  repoOwnerModule,
  signInModule,
  techRadarModule,
  themeModule,
];

export default createApp({ features });
