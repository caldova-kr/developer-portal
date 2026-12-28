// Creates the portal's GitHub App from a manifest: open the printed address, press the button, confirm on GitHub.
//   node infra/github-app.mjs OWNER PORTAL_HOST OUT.json
// The credentials go to OUT.json (readable only by you) and are never printed. Hand the file to
// infra/deploy.sh --github-app OUT.json, then delete it.
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

const [owner, host, out] = process.argv.slice(2);
if (!owner || !host || !out) {
  console.error('usage: node infra/github-app.mjs OWNER PORTAL_HOST OUT.json');
  process.exit(2);
}
const PORT = 8799;
const state = randomBytes(16).toString('hex');
const manifest = {
  name: `${owner}-portal`,
  url: `https://${host}`,
  redirect_url: `http://127.0.0.1:${PORT}/created`,
  callback_urls: [`https://${host}/api/auth/github/handler/frame`],
  public: false,
  hook_attributes: { url: `https://${host}/unused`, active: false },
  default_events: [],
  default_permissions: {
    administration: 'write', // create repositories
    contents: 'write',
    workflows: 'write', // the template contains workflows
    pages: 'write',
    actions_variables: 'write',
    actions: 'read', // the three GitHub plugins
    issues: 'read',
    pull_requests: 'read',
    metadata: 'read',
    members: 'read', // who may sign in
    emails: 'read',
  },
};
const page = body =>
  `<!doctype html><meta charset="utf-8"><title>GitHub App</title><body style="font:16px/1.7 system-ui;max-width:42rem;margin:4rem auto;padding:0 1rem">${body}`;

createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  res.setHeader('content-type', 'text/html; charset=utf-8');
  if (url.pathname === '/') {
    const value = JSON.stringify(manifest).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    res.end(page(`<h1>포털용 GitHub App 만들기</h1>
      <p><b>${owner}</b> 조직에 <b>${manifest.name}</b> 앱을 만듭니다. 버튼을 누르면 GitHub 화면이 열리고, 거기서 <b>Create GitHub App</b> 을 누르면 됩니다.</p>
      <form method="post" action="https://github.com/organizations/${owner}/settings/apps/new?state=${state}">
      <input type="hidden" name="manifest" value="${value}">
      <button style="font:inherit;padding:.6rem 1.2rem">GitHub 에서 계속</button></form>`));
    return;
  }
  if (url.pathname !== '/created' || url.searchParams.get('state') !== state) {
    res.statusCode = 404;
    res.end();
    return;
  }
  const code = url.searchParams.get('code') ?? '';
  const reply = await fetch(`https://api.github.com/app-manifests/${encodeURIComponent(code)}/conversions`, {
    method: 'POST',
    headers: { accept: 'application/vnd.github+json', 'user-agent': 'caldova-portal-setup' },
  });
  if (!reply.ok) {
    res.statusCode = 502;
    res.end(page(`<p>GitHub 이 앱 정보를 돌려주지 않았습니다 (HTTP ${reply.status}). 처음부터 다시 시도하세요.</p>`));
    return;
  }
  const app = await reply.json();
  writeFileSync(out, JSON.stringify({ id: app.id, slug: app.slug, client_id: app.client_id, client_secret: app.client_secret, pem: app.pem }), { mode: 0o600 });
  console.log(`created ${app.slug} (app id ${app.id}); credentials saved`);
  res.end(page(`<h1>앱을 만들었습니다</h1><p>이제 조직에 설치합니다. <b>Only select repositories</b> 를 고르고 <b>event-notes-template</b> 하나만 선택하세요. 포털이 새로 만드는 레포는 자동으로 추가됩니다.</p>
    <p><a href="https://github.com/organizations/${owner}/settings/apps/${app.slug}/installations">설치 화면 열기</a></p>`));
  setTimeout(() => process.exit(0), 1000);
}).listen(PORT, '127.0.0.1', () => console.log(`open http://127.0.0.1:${PORT}/`));
