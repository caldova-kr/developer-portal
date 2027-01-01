import { mockServices, startTestBackend } from '@backstage/backend-test-utils';
import request from 'supertest';
import screensPlugin from './index';

it('serves the page and its libraries to anyone, at its own address', async () => {
  const { server } = await startTestBackend({
    features: [
      screensPlugin,
      mockServices.rootConfig.factory({
        data: {
          app: { baseUrl: 'https://p.example' },
          backend: { baseUrl: 'https://p.example' },
        },
      }),
    ],
  });
  const frame = await request(server).get('/api/screens/frame');
  expect(frame.status).toBe(200);
  expect(frame.headers['content-security-policy']).toContain(
    '/api/screens/lib/',
  );
  expect((await request(server).get('/api/screens/lib/d3.js')).status).toBe(
    200,
  );
});
