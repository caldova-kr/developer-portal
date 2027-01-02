import { ComponentProps } from 'react';
import { FavoriteToggleIcon } from '@backstage/core-components';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import type { CatalogTableRow } from '@backstage/plugin-catalog';
import {
  CatalogIndexPage,
  catalogTranslationRef,
} from '@backstage/plugin-catalog/alpha';
import { useStarredEntities } from '@backstage/plugin-catalog-react';
import GitHubIcon from '@material-ui/icons/GitHub';
import { githubOf } from '../entityPage/links';
import { portalTranslationRef } from '../language';
import { columnsFor } from './columns';

type Props = Omit<ComponentProps<typeof CatalogIndexPage>, 'columns'>;

/** The plugin's page, with our columns, and no buttons for what repositories do not have: a file to view or edit. */
export const CatalogPage = (props: Props) => {
  const { isStarredEntity, toggleStarredEntity } = useStarredEntities();
  const { t } = useTranslationRef(portalTranslationRef);
  const { t: said } = useTranslationRef(catalogTranslationRef);
  const actions: Props['actions'] = [
    ({ entity }: CatalogTableRow) => {
      const url = githubOf(entity);
      return {
        icon: () => <GitHubIcon fontSize="small" />,
        tooltip: t('entity.openGithub'),
        hidden: !url,
        onClick: () => window.open(url, '_blank', 'noopener'),
      };
    },
    ({ entity }: CatalogTableRow) => {
      const starred = isStarredEntity(entity);
      return {
        icon: () => <FavoriteToggleIcon isFavorite={starred} />,
        tooltip: said(
          starred
            ? 'catalogTable.unStarActionTitle'
            : 'catalogTable.starActionTitle',
        ),
        onClick: () => toggleStarredEntity(entity),
      };
    },
  ];
  return <CatalogIndexPage {...props} columns={columnsFor} actions={actions} />;
};
