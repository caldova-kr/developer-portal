import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  Entity,
  RELATION_OWNED_BY,
  RELATION_PART_OF,
  stringifyEntityRef,
} from '@backstage/catalog-model';
import {
  AppNode,
  ExtensionBoundary,
  useApi,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import { catalogTranslationRef } from '@backstage/plugin-catalog/alpha';
import {
  catalogApiRef,
  EntityRefLinks,
  getEntityRelations,
  useEntity,
  useEntityPresentation,
  useEntityRefLink,
  useStarredEntity,
} from '@backstage/plugin-catalog-react';
import {
  catalogReactTranslationRef,
  EntityContextMenuItemData,
  EntityHeaderLayoutProps,
} from '@backstage/plugin-catalog-react/alpha';
import {
  ButtonIcon,
  ButtonLink,
  Header,
  HeaderMetadataStatus,
  HeaderMetadataUsers,
  Menu,
  MenuItem,
  MenuTrigger,
} from '@backstage/ui';
import OpenIcon from '@material-ui/icons/OpenInNew';
import MoreIcon from '@material-ui/icons/MoreVert';
import StarIcon from '@material-ui/icons/Star';
import NoStarIcon from '@material-ui/icons/StarBorder';
import { Cover, ICONS, useCover } from '../cover/Cover';
import { portalTranslationRef } from '../language';
import { siteOf, SLUG } from './links';
import { lookOf, statusOf } from './looks';
import './entityPage.css';

export interface MenuEntry {
  node: AppNode;
  data: EntityContextMenuItemData;
  filter: (entity: Entity) => boolean;
}

/** A header layout is not told what is in the page's menu, so the page says it here. */
export const MenuContext = createContext<MenuEntry[]>([]);

function Entry({ data }: { data: EntityContextMenuItemData }) {
  const { title, disabled, onClick, ...rest } = data.useProps();
  return (
    <MenuItem
      iconStart={data.icon}
      isDisabled={disabled}
      onAction={() => {
        Promise.resolve(onClick?.()).catch(() => {});
      }}
      {...('href' in rest ? { href: rest.href } : {})}
    >
      {title}
    </MenuItem>
  );
}

function Actions({ entity }: { entity: Entity }) {
  const { t } = useTranslationRef(catalogTranslationRef);
  const { t: tReact } = useTranslationRef(catalogReactTranslationRef);
  const { isStarredEntity, toggleStarredEntity } = useStarredEntity(entity);
  const entries = useContext(MenuContext).filter(e => e.filter(entity));
  return (
    <>
      <MainAction entity={entity} />
      <ButtonIcon
        variant="secondary"
        aria-label={tReact(
          isStarredEntity
            ? 'favoriteEntity.removeFromFavorites'
            : 'favoriteEntity.addToFavorites',
        )}
        icon={isStarredEntity ? <StarIcon /> : <NoStarIcon />}
        onPress={toggleStarredEntity}
      />
      <MenuTrigger>
        <ButtonIcon
          variant="secondary"
          icon={<MoreIcon />}
          aria-label={t('entityContextMenu.moreButtonAriaLabel')}
        />
        <Menu placement="bottom end">
          {entries.map(({ node, data }) => (
            <ExtensionBoundary
              key={node.spec.id}
              node={node}
              errorPresentation="error-api"
            >
              <Entry data={data} />
            </ExtensionBoundary>
          ))}
        </Menu>
      </MenuTrigger>
    </>
  );
}

/** The one thing most people come here for. */
function MainAction({ entity }: { entity: Entity }) {
  const { annotations, name, namespace } = entity.metadata;
  const { t } = useTranslationRef(portalTranslationRef);
  const site = siteOf(entity);
  const slug = annotations?.[SLUG];
  if (entity.kind.toLowerCase() === 'template') {
    return (
      <ButtonLink href={`/create/templates/${namespace ?? 'default'}/${name}`}>
        {t('entity.useTemplate')}
      </ButtonLink>
    );
  }
  if (!site && !slug) return null;
  return (
    <ButtonLink
      href={site ?? `https://github.com/${slug}`}
      target="_blank"
      rel="noopener"
      iconEnd={<OpenIcon />}
    >
      {site ? t('entity.openSite') : t('entity.openGithub')}
    </ButtonLink>
  );
}

function useOwners(entity: Entity) {
  const catalog = useApi(catalogApiRef);
  const linkTo = useEntityRefLink();
  const refs = useMemo(
    () => getEntityRelations(entity, RELATION_OWNED_BY),
    [entity],
  );
  const [found, setFound] = useState<Array<Entity | undefined>>([]);
  useEffect(() => {
    let current = true;
    setFound([]);
    if (refs.length) {
      catalog
        .getEntitiesByRefs({ entityRefs: refs.map(stringifyEntityRef) })
        .then(
          ({ items }) => current && setFound(items),
          () => {}, // the names are enough
        );
    }
    return () => {
      current = false;
    };
  }, [catalog, refs]);
  return refs.map((ref, i) => ({
    name: found[i]?.metadata.title ?? ref.name,
    src: (found[i]?.spec?.profile as { picture?: string } | undefined)?.picture,
    href: linkTo(ref),
  }));
}

/** The catalog's own header, with the kind and the state of the entity to be seen at a glance. */
export function EntityHeader({ tabs, activeTabId }: EntityHeaderLayoutProps) {
  const { entity } = useEntity();
  const { t } = useTranslationRef(catalogTranslationRef);
  const { primaryTitle } = useEntityPresentation(entity);
  const owners = useOwners(entity);
  const partOf = getEntityRelations(entity, RELATION_PART_OF);
  const lifecycle = entity.spec?.lifecycle?.toString();
  const type = entity.spec?.type?.toString();
  const look = lookOf(entity);
  const Icon = ICONS[look];
  const cover = useCover(entity);
  return (
    <div className="portal-entity" data-look={look}>
      <div className="portal-entity-hero">
        {look !== 'other' && ( // people and teams have no cover
          <Cover
            className="portal-entity-cover"
            entity={entity}
            cover={cover}
          />
        )}
        <span className="portal-entity-icon" aria-hidden="true">
          <Icon fontSize="inherit" />
        </span>
        <Header
          title={primaryTitle}
          description={entity.metadata.description}
          tags={[{ label: entity.kind }, ...(type ? [{ label: type }] : [])]}
          tabs={tabs}
          activeTabId={activeTabId}
          metadata={[
            ...(lifecycle
              ? [
                  {
                    label: t('entityLabels.lifecycleLabel'),
                    value: (
                      <HeaderMetadataStatus
                        label={lifecycle}
                        color={statusOf(lifecycle)}
                      />
                    ),
                  },
                ]
              : []),
            ...(owners.length
              ? [
                  {
                    label: t('entityLabels.ownerLabel'),
                    value: <HeaderMetadataUsers users={owners} />,
                  },
                ]
              : []),
            ...(partOf.length
              ? [
                  {
                    label: t('entityLabels.partOfLabel'),
                    value: <EntityRefLinks entityRefs={partOf} />,
                  },
                ]
              : []),
          ]}
          customActions={<Actions entity={entity} />}
        />
      </div>
    </div>
  );
}
