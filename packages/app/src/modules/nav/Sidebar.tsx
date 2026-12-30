import {
  Sidebar,
  SidebarDivider,
  SidebarGroup,
  SidebarItem,
  SidebarScrollWrapper,
  SidebarSpace,
} from '@backstage/core-components';
import { useApi, useTranslationRef } from '@backstage/frontend-plugin-api';
import { assistantApiRef } from '@internal/plugin-assistant-react';
import {
  NavContentBlueprint,
  NavContentComponentProps,
} from '@backstage/plugin-app-react';
import { portalTranslationRef, useLanguage } from '../language';
import { CollapseButton } from './CollapseButton';
import { SidebarLogo } from './SidebarLogo';
import ForumIcon from '@material-ui/icons/ForumOutlined';
import HomeIcon from '@material-ui/icons/Home';
import LanguageIcon from '@material-ui/icons/Translate';
import MenuIcon from '@material-ui/icons/Menu';
import SearchIcon from '@material-ui/icons/Search';
import { SidebarSearchModal } from '@backstage/plugin-search';
import { UserSettingsSignInAvatar } from '@backstage/plugin-user-settings';

/** Always in the same place. ⌘I or Ctrl+I does the same. */
const AssistantItem = () => {
  const assistant = useApi(assistantApiRef);
  const { t } = useTranslationRef(portalTranslationRef);
  return (
    <SidebarItem
      icon={ForumIcon}
      text={t('nav.assistant')}
      onClick={() => assistant.toggle()}
    />
  );
};

/** Also in the settings, where nobody looks for it. */
const LanguageItem = () => {
  const { other, otherName, switchToOther } = useLanguage();
  return (
    <SidebarItem
      icon={LanguageIcon}
      text={otherName}
      lang={other}
      onClick={switchToOther}
    />
  );
};

const PortalSidebar = ({ navItems }: NavContentComponentProps) => {
  const { t } = useTranslationRef(portalTranslationRef);
  const nav = navItems.withComponent(item => (
    <SidebarItem icon={() => item.icon} to={item.href} text={item.title} />
  ));

  // Skipped items
  nav.take('page:search'); // Using search modal instead
  nav.take('page:home'); // Backstage leaves out the page at /, so it is written below

  return (
    <Sidebar>
      <SidebarLogo />
      <SidebarGroup label={t('nav.search')} icon={<SearchIcon />} to="/search">
        <SidebarSearchModal />
      </SidebarGroup>
      <AssistantItem />
      <SidebarDivider />
      <SidebarGroup label={t('nav.menu')} icon={<MenuIcon />}>
        <SidebarItem icon={HomeIcon} to="/" text={t('pages.home')} />
        {nav.take('page:catalog')}
        {nav.take('page:scaffolder')}
        {nav.take('page:tech-radar')}
        <SidebarDivider />
        <SidebarScrollWrapper>
          {nav.rest({ sortBy: 'title' })}
        </SidebarScrollWrapper>
      </SidebarGroup>
      <SidebarSpace />
      <LanguageItem />
      <CollapseButton />
      <SidebarDivider />
      <SidebarGroup
        label={t('pages.settings')}
        icon={<UserSettingsSignInAvatar />}
        to="/settings"
      >
        {nav.take('page:user-settings')}
      </SidebarGroup>
    </Sidebar>
  );
};

export const SidebarContent = NavContentBlueprint.make({
  params: { component: PortalSidebar },
});
