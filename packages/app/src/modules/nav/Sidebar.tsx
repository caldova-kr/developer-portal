import {
  Sidebar,
  SidebarDivider,
  SidebarGroup,
  SidebarItem,
  SidebarScrollWrapper,
  SidebarSpace,
} from '@backstage/core-components';
import { useApi } from '@backstage/frontend-plugin-api';
import { assistantApiRef } from '@internal/plugin-assistant-react';
import { NavContentBlueprint } from '@backstage/plugin-app-react';
import { CollapseButton } from './CollapseButton';
import { SidebarLogo } from './SidebarLogo';
import ForumIcon from '@material-ui/icons/ForumOutlined';
import HomeIcon from '@material-ui/icons/Home';
import MenuIcon from '@material-ui/icons/Menu';
import SearchIcon from '@material-ui/icons/Search';
import { SidebarSearchModal } from '@backstage/plugin-search';
import { UserSettingsSignInAvatar } from '@backstage/plugin-user-settings';

/** Always in the same place. ⌘I or Ctrl+I does the same. */
const AssistantItem = () => {
  const assistant = useApi(assistantApiRef);
  return (
    <SidebarItem
      icon={ForumIcon}
      text="어시스턴트"
      onClick={() => assistant.toggle()}
    />
  );
};

export const SidebarContent = NavContentBlueprint.make({
  params: {
    component: ({ navItems }) => {
      const nav = navItems.withComponent(item => (
        <SidebarItem icon={() => item.icon} to={item.href} text={item.title} />
      ));

      // Skipped items
      nav.take('page:search'); // Using search modal instead
      nav.take('page:home'); // Backstage leaves out the page at /, so it is written below

      return (
        <Sidebar>
          <SidebarLogo />
          <SidebarGroup label="검색" icon={<SearchIcon />} to="/search">
            <SidebarSearchModal />
          </SidebarGroup>
          <AssistantItem />
          <SidebarDivider />
          <SidebarGroup label="메뉴" icon={<MenuIcon />}>
            <SidebarItem icon={HomeIcon} to="/" text="홈" />
            {nav.take('page:catalog')}
            {nav.take('page:scaffolder')}
            {nav.take('page:tech-radar')}
            <SidebarDivider />
            <SidebarScrollWrapper>
              {nav.rest({ sortBy: 'title' })}
            </SidebarScrollWrapper>
          </SidebarGroup>
          <SidebarSpace />
          <CollapseButton />
          <SidebarDivider />
          <SidebarGroup
            label="설정"
            icon={<UserSettingsSignInAvatar />}
            to="/settings"
          >
            {nav.take('page:user-settings')}
          </SidebarGroup>
        </Sidebar>
      );
    },
  },
});
