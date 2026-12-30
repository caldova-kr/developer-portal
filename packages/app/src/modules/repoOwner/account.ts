const APP = 'caldova-kr-portal';
export const INSTALL = `https://github.com/apps/${APP}/installations/new`;

/**
 * Who the signed-in person is on GitHub, and whether the portal's GitHub App may create repositories for them.
 * GitHub gives the app access to a personal account only after that person installs it there.
 */
export async function checkPersonalAccount(
  token: string,
): Promise<{ login: string; installed: boolean }> {
  const get = async (path: string) => {
    const reply = await fetch(`https://api.github.com${path}`, {
      headers: {
        authorization: `Bearer ${token}`,
        accept: 'application/vnd.github+json',
      },
    });
    if (!reply.ok) throw new Error(`GitHub answered ${reply.status}`);
    return reply.json();
  };
  const { login } = await get('/user');
  const { installations } = await get('/user/installations?per_page=100');
  return {
    login,
    installed: installations.some(
      (i: any) =>
        i.app_slug === APP &&
        i.account?.login?.toLowerCase() === login.toLowerCase(),
    ),
  };
}
