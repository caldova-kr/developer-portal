import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { CLOSE, createFrameRouter } from './frame';

describe('createFrameRouter', () => {
  let server: Server | undefined;
  afterEach(() => {
    server?.close();
  });

  it('serves the frame with a policy that lets nothing out', async () => {
    const app = express();
    app.use(
      createFrameRouter({
        baseUrl: 'https://p.example/api/screens',
        appOrigin: 'https://p.example',
      }),
    );
    server = await new Promise<Server>(resolve => {
      const s = app.listen(0, () => resolve(s));
    });
    const base = `http://localhost:${(server.address() as AddressInfo).port}`;
    const frame = await fetch(`${base}/frame`);
    const policy = frame.headers.get('content-security-policy') ?? '';
    expect(policy).toMatch(/^sandbox allow-scripts;/);
    expect(policy).not.toContain('allow-same-origin');
    expect(policy).toContain("connect-src 'none'");
    expect(policy).toContain('frame-ancestors https://p.example');
    const page = await frame.text();
    // Before the first library, so before anything generated
    expect(page.indexOf(CLOSE)).toBeGreaterThan(0);
    expect(page.indexOf(CLOSE)).toBeLessThan(page.indexOf('/lib/'));
    for (const [, name] of page.matchAll(/\/lib\/([a-z0-9.]+)"/g)) {
      expect((await fetch(`${base}/lib/${name}`)).status).toBe(200);
    }
    expect((await fetch(`${base}/lib/..%2f..%2fpackage.json`)).status).toBe(
      404,
    );
  });
});
