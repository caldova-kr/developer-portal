import {
  SidebarItem,
  useSidebarOpenState,
  useSidebarPinState,
} from '@backstage/core-components';
import ChevronLeftIcon from '@material-ui/icons/ChevronLeft';
import ChevronRightIcon from '@material-ui/icons/ChevronRight';

/** Folds the menu to its icons, or keeps it open. The browser remembers the choice; a folded menu opens on hover. */
export const CollapseButton = () => {
  const { isPinned } = useSidebarPinState();
  const { setOpen } = useSidebarOpenState();
  const text = isPinned ? '메뉴 접기' : '메뉴 펼쳐 두기';
  return (
    <SidebarItem
      icon={isPinned ? ChevronLeftIcon : ChevronRightIcon}
      text={text}
      aria-label={text}
      aria-expanded={isPinned}
      onClick={() => setOpen(!isPinned)}
    />
  );
};
