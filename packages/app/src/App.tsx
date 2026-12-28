import { createApp } from '@backstage/frontend-defaults';
import catalogPlugin from '@backstage/plugin-catalog/alpha';
import { themeModule } from './modules/brand/theme';
import { githubActionsModule } from './modules/githubActions';
import { homePlugin } from './modules/home';
import { navModule } from './modules/nav';
import { repoOwnerModule } from './modules/repoOwner';
import { signInModule } from './modules/signIn';
import { techRadarModule } from './modules/techRadar';

export const features = [
  catalogPlugin,
  githubActionsModule,
  homePlugin,
  navModule,
  repoOwnerModule,
  signInModule,
  techRadarModule,
  themeModule,
];

export default createApp({ features });
