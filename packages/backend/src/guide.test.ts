import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import announcementsPlugin from '@backstage-community/plugin-announcements-backend';
import { resolvePackagePath } from '@backstage/backend-plugin-api';
import {
  mockServices,
  startTestBackend,
  TestDatabases,
} from '@backstage/backend-test-utils';
import request from 'supertest';
import guideModule, { publishGuide, readGuide } from './guide';

const databases = TestDatabases.create({ ids: ['SQLITE_3'] });
const text = readFileSync(resolve(__dirname, '../guide.md'), 'utf8');

it('is among the announcements once the portal runs', async () => {
  const { server } = await startTestBackend({
    features: [
      announcementsPlugin,
      guideModule,
      mockServices.rootConfig.factory({
        data: { organization: { name: 'acme' } },
      }),
    ],
  });
  const { body } = await request(server).get(
    '/api/announcements/announcements',
  );
  expect(body.results).toMatchObject([
    {
      id: 'portal-guide',
      title: readGuide(text).title,
      publisher: 'group:default/acme',
      active: 1, // as SQLite has it
    },
  ]);
}, 30000);

it('changes with the repository, and keeps what was decided in the portal', async () => {
  const db = await databases.init('SQLITE_3');
  await db.migrate.latest({
    directory: resolvePackagePath(
      '@backstage-community/plugin-announcements-backend',
      'db/migrations',
    ),
  });
  const guide = { title: 'a', excerpt: 'b', body: 'c' };
  const publish = (body: string, day: string) =>
    publishGuide(db, { ...guide, body }, 'group:default/x', new Date(day));
  await publish('c', '2030-01-01');
  await db('announcements').update({ active: false });
  await publish('c', '2030-01-02');
  const row = () => db('announcements').first();
  expect((await row()).updated_at).toMatch(/^2030-01-01/);
  await publish('new', '2030-01-03');
  expect(await row()).toMatchObject({ body: 'new', active: 0 });
  expect((await row()).created_at).toMatch(/^2030-01-01/);
  expect((await row()).updated_at).toMatch(/^2030-01-03/);
});

it('has the same parts in every language, and only pictures there are', () => {
  const parts = text.split(/^(?=<!-- *[a-z]{2}$)/m).filter(Boolean);
  expect(parts.length).toBeGreaterThan(1);
  const shape = (part: string) => ({
    headings: part.match(/^#+ /gm),
    pictures: part.match(/^!\[.+\]\(.+\)$/gm)?.length,
    links: part.match(/\]\(\/[^)]*\)/g)?.filter(link => !/guide/.test(link)),
  });
  for (const part of parts) {
    expect(shape(part)).toEqual(shape(parts[0]));
    expect(part).toMatch(/^title: .{1,50}$/m); // longer ones are cut in the banner
    expect(part).toMatch(/^excerpt: .{1,50}$/m);
  }
  for (const [, path] of text.matchAll(/!\[.*?\]\((.+?)\)/g)) {
    expect([
      path,
      existsSync(resolve(__dirname, `../../app/public${path}`)),
    ]).toEqual([path, true]);
  }
});
