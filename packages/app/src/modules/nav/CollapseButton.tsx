import {
  SidebarItem,
  useSidebarOpenState,
  useSidebarPinState,
} from '@backstage/core-components';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import ChevronLeftIcon from '@material-ui/icons/ChevronLeft';
import ChevronRightIcon from '@material-ui/icons/ChevronRight';
import { portalTranslationRef } from '../language';

/** Folds the menu to its icons, or keeps it open. The browser remembers the choice; a folded menu opens on hover. */
export const CollapseButton = () => {
  const { t } = useTranslationRef(portalTranslationRef);
  const { isPinned } = useSidebarPinState();
  const { setOpen } = useSidebarOpenState();
  const text = t(isPinned ? 'nav.fold' : 'nav.keepOpen');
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
