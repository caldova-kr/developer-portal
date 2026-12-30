import type { Entity } from '@backstage/catalog-model';

/** What a kind of entity is recognised by. The colours are in entityPage.css. */
export type Look = 'website' | 'repository' | 'api' | 'template' | 'other';

export function lookOf({ kind, spec }: Entity): Look {
  switch (kind.toLowerCase()) {
    case 'api':
      return 'api';
    case 'template':
      return 'template';
    case 'component':
      if (spec?.type === 'website') return 'website';
      if (spec?.type === 'template-repository') return 'template';
      return 'repository';
    default:
      return 'other';
  }
}

/** Colour with a meaning: whether something can be relied on. */
export function statusOf(
  lifecycle: string,
): 'success' | 'warning' | 'danger' | 'info' {
  switch (lifecycle.toLowerCase()) {
    case 'production':
      return 'success';
    case 'experimental':
      return 'warning';
    case 'deprecated':
      return 'danger';
    default:
      return 'info';
  }
}
