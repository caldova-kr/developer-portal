import { githubAuthApiRef } from '@backstage/frontend-plugin-api';
import {
  SecretsContextProvider,
  useTemplateSecrets,
} from '@backstage/plugin-scaffolder-react';
import {
  renderInTestApp,
  TestApiProvider,
} from '@backstage/frontend-test-utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { RepoOwnerField } from './RepoOwnerField';

const Secrets = () => (
  <output>{JSON.stringify(useTemplateSecrets().secrets)}</output>
);

function show(installedOn: string[]) {
  window.fetch = jest.fn(async (url: string) => {
    const body = url.includes('/user/installations')
      ? {
          installations: installedOn.map(login => ({
            app_slug: 'caldova-kr-portal',
            account: { login },
          })),
        }
      : { login: 'someone' };
    return { ok: true, json: async () => body };
  }) as any;
  const onChange = jest.fn();
  const props: any = {
    formData: 'caldova-kr',
    onChange,
    schema: { title: 'where' },
    uiSchema: { 'ui:options': { org: 'caldova-kr' } },
  };
  renderInTestApp(
    <TestApiProvider
      apis={[[githubAuthApiRef, { getAccessToken: async () => 'tok' } as any]]}
    >
      <SecretsContextProvider>
        <RepoOwnerField {...props} />
        <Secrets />
      </SecretsContextProvider>
    </TestApiProvider>,
  );
  return onChange;
}

describe('RepoOwnerField', () => {
  it('uses the personal account once the app is installed there', async () => {
    const onChange = show(['caldova-kr', 'Someone']);
    fireEvent.click(await screen.findByLabelText('내 개인 계정'));
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith('someone'));
    expect(screen.getByRole('status')).toHaveTextContent(
      '"GITHUB_USER_TOKEN":"tok"',
    );
  });

  it('gives no answer, and no token, while the app is only on the organization', async () => {
    const onChange = show(['caldova-kr']);
    fireEvent.click(await screen.findByLabelText('내 개인 계정'));
    expect(await screen.findByText('설치하기')).toBeInTheDocument();
    expect(onChange).toHaveBeenLastCalledWith(undefined);
    expect(screen.getByRole('status')).not.toHaveTextContent('tok');

    fireEvent.click(screen.getByLabelText(/^조직/));
    expect(onChange).toHaveBeenLastCalledWith('caldova-kr');
  });
});
