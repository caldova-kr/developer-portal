import {
  AuditorService,
  coreServices,
  createBackendModule,
  DatabaseService,
  LoggerService,
} from '@backstage/backend-plugin-api';
import type { Entity } from '@backstage/catalog-model';
import { InputError, NotAllowedError, NotFoundError } from '@backstage/errors';
import {
  CatalogService,
  catalogProcessingExtensionPoint,
  catalogServiceRef,
} from '@backstage/plugin-catalog-node';
import express from 'express';
import Router from 'express-promise-router';
import { z } from 'zod';
import {
  addressOf,
  Get,
  githubFor,
  homepageOf,
  ReadImages,
  Repo,
  RepositoryProvider,
  SOURCE,
  TAG,
  toGroup,
  toName,
} from './repositories';

const TABLE = 'portal_references';
/** Each is a request to GitHub every ten minutes. */
const MOST = 100;
const AT_ONCE = 20;
/** The address of anything in a repository, or owner/name. */
const ADDRESS =
  /^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/)?([a-z0-9][a-z0-9-]{0,38})\/([a-z0-9._-]{1,100}?)(?:\.git)?(?:[/?#].*)?$/i;

type Database = Awaited<ReturnType<DatabaseService['getClient']>>;

/** A repository of someone else worth finding here. */
export interface Reference {
  /** owner/name on GitHub */
  repository: string;
  /** Pages that belong to it and that GitHub does not tell about, such as a roadmap. */
  links?: { url: string; title: string }[];
}

/** From portal.references in the config: lists by where they come from, such as microsoft. */
export type ReferenceLists = Record<string, Reference[]>;

/** What the catalog calls it. */
const nameOf = (repo: Repo) => toName(`${repo.owner.login}.${repo.name}`);

/**
 * Without github.com/project-slug: what goes by that reads GitHub with the visitor's own sign-in, and organizations
 * with single sign-on refuse it even for public repositories.
 */
export function toReference(
  repo: Repo,
  source: string,
  { links = [] }: Pick<Reference, 'links'> = {},
  image?: string,
): Entity {
  const location = `url:${repo.html_url}`;
  const homepage = homepageOf(repo);
  return {
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'Component',
    metadata: {
      name: nameOf(repo),
      title: repo.full_name,
      description: repo.description ?? undefined,
      tags: (repo.topics ?? []).filter(t => TAG.test(t)),
      annotations: {
        'backstage.io/managed-by-location': location,
        'backstage.io/managed-by-origin-location': location,
        'backstage.io/source-location': `${location}/tree/${repo.default_branch}/`,
        [SOURCE]: source,
        'portal.caldova-kr/created-at': repo.created_at,
        'portal.caldova-kr/pushed-at': repo.pushed_at ?? repo.created_at,
        ...(image && { 'portal.caldova-kr/image': image }),
      },
      links: [
        ...links,
        ...(homepage
          ? [{ url: homepage, title: addressOf(homepage), icon: 'docs' }]
          : []),
        { url: repo.html_url, title: 'GitHub', icon: 'github' },
      ],
    },
    spec: {
      type: source,
      lifecycle: repo.archived ? 'deprecated' : 'production',
      owner: `group:default/${repo.owner.login}`,
    },
  };
}

interface Row {
  /** owner/name in lower case: GitHub does not tell them apart by case */
  id: string;
  repository: string;
  source: string;
  links: string;
  /** Nobody, for what the config came with */
  added_by: string | null;
  added_at: string;
  removed_at: string | null;
  /** What GitHub last said of it. 'null': that it is not there, or not public. Nothing: it was not asked yet. */
  answer: string | null;
}

/** Why one cannot be added. The portal's pages have the words for these. */
export type Refusal = 'address' | 'own' | 'missing' | 'known' | 'full';

/** For the audit log, where an addition that was refused is not one that was made. */
class RefusedError extends Error {
  constructor(readonly refusal: Refusal) {
    super(`Refused: ${refusal}`);
  }
}

const answerOf = ({ answer }: Row): Repo | null =>
  answer ? JSON.parse(answer) : null;

/** Everyone who signs in sees the catalog, whatever the portal itself may read. */
const toAnswer = (repo: Repo | undefined) => {
  if (!repo || repo.private) return 'null';
  const { node_id, name, full_name, html_url, description, homepage } = repo;
  const { has_pages, archived, topics, created_at, pushed_at } = repo;
  const { default_branch, owner } = repo;
  const kept: Repo = {
    ...{ node_id, name, full_name, html_url, description, homepage },
    ...{ has_pages, archived, topics, created_at, pushed_at, default_branch },
    owner: { login: owner.login },
  };
  return JSON.stringify(kept);
};

/** Why one cannot be on the list next to what is there already. */
function refusalFor(
  rows: Row[],
  id: string,
  repo: Repo | null,
): Refusal | undefined {
  // Also by the number GitHub knows it by, which a new name does not change, and by what the catalog calls them: names
  // that are too long are cut, and two can come to the same
  const isSame = (known: Repo | null) =>
    known &&
    repo &&
    ((known.node_id && known.node_id === repo.node_id) ||
      nameOf(known).toLowerCase() === nameOf(repo).toLowerCase());
  if (rows.some(row => row.id === id || isSame(answerOf(row)))) return 'known';
  return rows.length >= MOST ? 'full' : undefined;
}

/** The list of others' repositories: people add to it and take from it in the portal. */
export class References {
  private turn: Promise<unknown> = Promise.resolve();
  private adding: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly db: Database,
    private readonly get: Get,
    private readonly org: string,
    private readonly logger: Pick<LoggerService, 'warn'>,
    private readonly readImages: ReadImages = async () => new Map(),
  ) {}

  /** What is in the config is there from the start. What was taken off the list in the portal does not come back. */
  async start(listed: ReferenceLists) {
    if (!(await this.db.schema.hasTable(TABLE))) {
      await this.db.schema.createTable(TABLE, table => {
        table.string('id').primary();
        table.string('repository').notNullable();
        table.string('source').notNullable();
        table.text('links').notNullable();
        table.string('added_by');
        table.string('added_at').notNullable();
        table.string('removed_at');
        table.text('answer');
      });
    }
    const rows = Object.entries(listed).flatMap(([source, list]) =>
      list.map(({ repository, links = [] }) => ({
        id: repository.toLowerCase(),
        repository,
        source,
        links: JSON.stringify(links),
        added_at: new Date().toISOString(),
      })),
    );
    if (rows.length) {
      await this.db<Row>(TABLE).insert(rows).onConflict('id').ignore();
    }
    // Links are written in the config only, so those there count, also for what was added in the portal
    for (const { id, links } of rows) {
      if (links !== '[]') {
        await this.db<Row>(TABLE).where({ id }).update({ links });
      }
    }
  }

  async list(): Promise<Row[]> {
    return this.db<Row>(TABLE).whereNull('removed_at').orderBy('id');
  }

  /** `isTaken`: whether the catalog has it, or something by its name, from elsewhere than this list. */
  async add(
    address: string,
    source: string,
    addedBy: string,
    isTaken: (repo: Repo) => Promise<boolean>,
  ): Promise<{ refusal: Refusal } | { repository: string }> {
    const [, owner, name] = ADDRESS.exec(address.trim()) ?? [];
    if (!owner) return { refusal: 'address' };
    const repo: Repo | undefined = await this.get(`/repos/${owner}/${name}`);
    const answer = toAnswer(repo);
    if (!repo || answer === 'null') return { refusal: 'missing' };
    // As it is called now: GitHub answers for earlier names too
    const repository = repo.full_name;
    const id = repository.toLowerCase();
    if (this.isOwn(repo)) return { refusal: 'own' };
    return this.alone(async () => {
      const refusal = refusalFor(await this.list(), id, repo);
      if (refusal) return { refusal };
      if (await isTaken(repo)) return { refusal: 'known' };
      const row = {
        ...{ id, repository, source, answer, added_by: addedBy },
        added_at: new Date().toISOString(),
        removed_at: null,
      };
      await this.db<Row>(TABLE)
        .insert({ ...row, links: '[]' })
        .onConflict('id')
        .merge(row); // and not the links: one that comes back has those it had
      return { repository };
    });
  }

  /** Whether it was on the list. */
  async remove(repository: string) {
    const changed = await this.db<Row>(TABLE)
      .where({ id: repository.toLowerCase() })
      .whereNull('removed_at')
      .update({ removed_at: new Date().toISOString() });
    return changed > 0;
  }

  /** Takes a removal back: all is as it was, and GitHub does not have to answer. Nothing, if it was not removed. */
  async restore(
    repository: string,
  ): Promise<{ refusal: Refusal } | { repository: string } | undefined> {
    return this.alone(async () => {
      const removed = this.db<Row>(TABLE)
        .where({ id: repository.toLowerCase() })
        .whereNotNull('removed_at');
      const row: Row | undefined = await removed.clone().first();
      if (!row) return undefined;
      const refusal = refusalFor(await this.list(), row.id, answerOf(row));
      if (refusal) return { refusal };
      await removed.update({ removed_at: null });
      return { repository: row.repository };
    });
  }

  /** One addition after the other, so that each sees what the one before it did. */
  private async alone<T>(act: () => Promise<T>): Promise<T> {
    const mine = this.adding.then(act);
    this.adding = mine.catch(() => {});
    return mine;
  }

  /** Asks GitHub about all of them. One it does not answer for stays as it was. */
  async refresh() {
    const unread = await this.askAll(await this.list());
    // It would go from the catalog, if it was there
    if (unread.length) throw new Error(`Could not read ${unread.join(', ')}`);
  }

  /** Those nothing is known of afterwards. */
  private async askAll(rows: Row[]): Promise<string[]> {
    for (let i = 0; i < rows.length; i += AT_ONCE) {
      await Promise.all(
        rows.slice(i, i + AT_ONCE).map(row =>
          this.ask(row).catch(error => {
            this.logger.warn(`Could not read ${row.repository}: ${error}`);
          }),
        ),
      );
    }
    return rows.filter(row => !row.answer).map(row => row.repository);
  }

  /** Gives `apply` what the catalog should have, one after the other, so that an older list never comes last. */
  async publish(apply: (entities: Entity[]) => Promise<void>) {
    const mine = this.turn.then(async () => apply(await this.entities()));
    this.turn = mine.catch(() => {});
    return mine;
  }

  async entities(): Promise<Entity[]> {
    const rows = await this.list();
    // One that cannot be read comes with a later refresh, and does not stand in the way of the others
    await this.askAll(rows.filter(row => !row.answer));
    const found = rows.flatMap(row => {
      const repo = answerOf(row);
      // One that has moved into the organization is there already, and its group is not ours to write
      return repo && !this.isOwn(repo) ? [{ row, repo }] : [];
    });
    const images = await this.readImages(
      found.flatMap(({ repo }) => repo.node_id ?? []),
    );
    // By name: a repository can be on the list by an earlier name too
    const entities = new Map<string, Entity>();
    for (const { row, repo } of found) {
      const owner = toGroup(repo.owner.login, [], row.source);
      const links = JSON.parse(row.links);
      const image = images.get(repo.node_id ?? '');
      for (const entity of [
        owner,
        toReference(repo, row.source, { links }, image),
      ]) {
        entities.set(
          `${entity.kind} ${entity.metadata.name}`.toLowerCase(),
          entity,
        );
      }
    }
    return [...entities.values()];
  }

  private async ask(row: Row) {
    const answer = toAnswer(await this.get(`/repos/${row.repository}`));
    if (answer === 'null') {
      this.logger.warn(`There is no public repository ${row.repository}`);
    }
    await this.db<Row>(TABLE).where({ id: row.id }).update({ answer });
    row.answer = answer;
  }

  private isOwn({ owner }: Repo) {
    return owner.login.toLowerCase() === this.org.toLowerCase();
  }
}

/** Where the portal's page reads and changes the list. `onChange` brings the catalog up to date. */
export function createRouter(deps: {
  references: References;
  sources: string[];
  onChange: () => Promise<void>;
  catalog: Pick<CatalogService, 'getEntities'>;
  httpAuth: typeof coreServices.httpAuth.T;
  auditor: Pick<AuditorService, 'createEvent'>;
  logger: Pick<LoggerService, 'warn'>;
}) {
  const { references, catalog, httpAuth, auditor } = deps;
  const router = Router();
  router.use('/references', express.json({ limit: '10kb' }));

  /** A plugin acting for someone is not that person. */
  const personOf = async (req: express.Request) => {
    const credentials = await httpAuth.credentials(req, { allow: ['user'] });
    if (credentials.principal.actor) {
      throw new NotAllowedError('References are changed by people only');
    }
    return credentials;
  };
  const audited = async <T>(
    req: express.Request,
    eventId: string,
    repository: string,
    change: () => Promise<T>,
  ) => {
    const event = await auditor.createEvent({
      eventId,
      request: req,
      severityLevel: 'medium',
      meta: { repository },
    });
    try {
      const result = await change();
      await event.success();
      return result;
    } catch (error) {
      await event.fail({ error: error as Error });
      throw error;
    }
  };
  /** The list has changed already: the next refresh does what does not work now. */
  const changed = () =>
    deps
      .onChange()
      .catch(error =>
        deps.logger.warn(`Could not update the references: ${error}`),
      );

  const sourcesOf = async (rows?: Row[]) => [
    ...new Set([
      ...deps.sources,
      ...(rows ?? (await references.list())).map(row => row.source),
    ]),
  ];

  router.get('/references', async (req, res) => {
    await httpAuth.credentials(req, { allow: ['user'] });
    const rows = await references.list();
    res.json({
      sources: await sourcesOf(rows),
      references: rows.map(row => {
        const repo = answerOf(row);
        return {
          repository: row.repository,
          source: row.source,
          addedBy: row.added_by,
          description: repo?.description ?? null,
          /** On GitHub, as far as is known */
          missing: row.answer === 'null',
          entityRef: repo ? `component:default/${nameOf(repo)}` : null,
        };
      }),
    });
  });

  router.post('/references', async (req, res) => {
    const credentials = await personOf(req);
    const body = z
      .object({
        address: z.string().max(500),
        source: z.string(),
      })
      .safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ refusal: 'address' satisfies Refusal });
      return;
    }
    const { address, source } = body.data;
    // A new one starts in the config: it is a type in the catalog, and a part of the home page
    if (!(await sourcesOf()).includes(source)) {
      throw new InputError('There is no such source');
    }
    try {
      const added = await audited(req, 'reference-add', address, async () => {
        const result = await references.add(
          address,
          source,
          credentials.principal.userEntityRef,
          async repo => {
            const { items } = await catalog.getEntities(
              {
                filter: [
                  {
                    kind: 'Component',
                    'metadata.namespace': 'default',
                    'metadata.name': nameOf(repo),
                  },
                  // Registered with a file, which can give it any name
                  {
                    kind: 'Component',
                    'metadata.annotations.github.com/project-slug':
                      repo.full_name,
                  },
                ],
                fields: ['metadata.annotations'],
              },
              { credentials },
            );
            // One just taken off the list may still be there for a moment
            return items.some(e => !e.metadata.annotations?.[SOURCE]);
          },
        );
        if ('refusal' in result) throw new RefusedError(result.refusal);
        return result;
      });
      await changed();
      res.status(201).json(added);
    } catch (error) {
      if (!(error instanceof RefusedError)) throw error;
      res.status(400).json({ refusal: error.refusal });
    }
  });

  /** Takes a removal back. */
  router.put('/references/:owner/:name', async (req, res) => {
    await personOf(req);
    const repository = `${req.params.owner}/${req.params.name}`;
    try {
      const restored = await audited(
        req,
        'reference-restore',
        repository,
        async () => {
          const result = await references.restore(repository);
          if (!result) {
            throw new NotFoundError(`${repository} was not on the list`);
          }
          if ('refusal' in result) throw new RefusedError(result.refusal);
          return result;
        },
      );
      await changed();
      res.json(restored);
    } catch (error) {
      if (!(error instanceof RefusedError)) throw error;
      res.status(400).json({ refusal: error.refusal });
    }
  });

  router.delete('/references/:owner/:name', async (req, res) => {
    await personOf(req);
    const repository = `${req.params.owner}/${req.params.name}`;
    await audited(req, 'reference-remove', repository, async () => {
      if (!(await references.remove(repository))) {
        throw new NotFoundError(`${repository} is not on the list`);
      }
    });
    await changed();
    res.status(204).end();
  });

  return router;
}

export default createBackendModule({
  pluginId: 'catalog',
  moduleId: 'caldova-references',
  register({ registerInit }) {
    registerInit({
      deps: {
        auditor: coreServices.auditor,
        catalog: catalogServiceRef,
        config: coreServices.rootConfig,
        database: coreServices.database,
        httpAuth: coreServices.httpAuth,
        httpRouter: coreServices.httpRouter,
        logger: coreServices.logger,
        processing: catalogProcessingExtensionPoint,
        scheduler: coreServices.scheduler,
      },
      async init({ config, database, processing, scheduler, ...deps }) {
        const { getPublic, readImages } = githubFor(config, deps.logger);
        const listed =
          config.getOptional<ReferenceLists>('portal.references') ?? {};
        const references = new References(
          await database.getClient(),
          getPublic,
          config.getString('organization.name'),
          deps.logger,
          readImages,
        );
        await references.start(listed);
        const provider = new RepositoryProvider('caldova-references');
        processing.addEntityProvider(provider);
        const publish = () =>
          references.publish(entities => provider.apply(entities));
        deps.httpRouter.use(
          createRouter({
            ...deps,
            references,
            sources: Object.keys(listed),
            onChange: publish,
          }),
        );
        await scheduler.scheduleTask({
          id: 'caldova-references-refresh',
          frequency: { minutes: 10 },
          timeout: { minutes: 5 },
          initialDelay: { seconds: 10 },
          fn: async () => {
            await references.refresh();
            await publish();
          },
        });
      },
    });
  },
});
