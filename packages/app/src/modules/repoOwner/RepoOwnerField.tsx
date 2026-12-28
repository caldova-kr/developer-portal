import { useEffect, useRef, useState } from 'react';
import { Link } from '@backstage/core-components';
import { githubAuthApiRef, useApi } from '@backstage/frontend-plugin-api';
import {
  FieldExtensionComponentProps,
  useTemplateSecrets,
} from '@backstage/plugin-scaffolder-react';
import CircularProgress from '@material-ui/core/CircularProgress';
import FormControl from '@material-ui/core/FormControl';
import FormControlLabel from '@material-ui/core/FormControlLabel';
import FormHelperText from '@material-ui/core/FormHelperText';
import FormLabel from '@material-ui/core/FormLabel';
import Radio from '@material-ui/core/Radio';
import RadioGroup from '@material-ui/core/RadioGroup';

const APP = 'caldova-kr-portal';
const INSTALL = `https://github.com/apps/${APP}/installations/new`;

type Personal =
  | { state: 'idle' | 'checking' }
  | { state: 'ready' | 'not-installed'; login: string }
  | { state: 'failed'; message: string };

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
    if (!reply.ok) throw new Error(`GitHub 응답 ${reply.status}`);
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

export const RepoOwnerField = ({
  formData,
  onChange,
  rawErrors,
  schema,
  uiSchema,
}: FieldExtensionComponentProps<string, { org: string }>) => {
  const org = uiSchema['ui:options']?.org ?? '';
  const github = useApi(githubAuthApiRef);
  const { setSecrets } = useTemplateSecrets();
  const [personal, setPersonal] = useState<Personal>({ state: 'idle' });
  const [choice, setChoice] = useState<'org' | 'personal'>(
    formData && formData !== org ? 'personal' : 'org',
  );
  const attempt = useRef(0);

  const choosePersonal = async () => {
    const mine = ++attempt.current;
    setChoice('personal');
    setPersonal({ state: 'checking' });
    onChange(undefined); // not a valid answer until the account is known to work
    try {
      const token = await github.getAccessToken();
      const { login, installed } = await checkPersonalAccount(token);
      if (mine !== attempt.current) return;
      if (!installed) {
        setPersonal({ state: 'not-installed', login });
        return;
      }
      setSecrets({ GITHUB_USER_TOKEN: token });
      setPersonal({ state: 'ready', login });
      onChange(login);
    } catch (e) {
      if (mine !== attempt.current) return;
      setPersonal({ state: 'failed', message: (e as Error).message });
    }
  };

  const chooseOrg = () => {
    attempt.current++;
    setChoice('org');
    setPersonal({ state: 'idle' });
    onChange(org);
  };

  // Coming back to this step with a personal account chosen: the token may have been renewed since.
  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current) return;
    resumed.current = true;
    if (choice === 'personal') choosePersonal();
  });

  return (
    <FormControl component="fieldset" error={!!rawErrors?.length}>
      <FormLabel component="legend">{schema.title}</FormLabel>
      <RadioGroup
        value={choice}
        onChange={(_e, value) =>
          value === 'org' ? chooseOrg() : choosePersonal()
        }
      >
        <FormControlLabel
          value="org"
          control={<Radio color="primary" />}
          label={`조직 — ${org}`}
        />
        <FormControlLabel
          value="personal"
          control={<Radio color="primary" />}
          label={
            'login' in personal
              ? `개인 계정 — ${personal.login}`
              : '내 개인 계정'
          }
        />
      </RadioGroup>
      {personal.state === 'checking' && (
        <FormHelperText error={false}>
          <CircularProgress size={12} /> GitHub 계정을 확인하는 중…
        </FormHelperText>
      )}
      {personal.state === 'ready' && (
        <FormHelperText error={false}>
          본인 계정에 만들어집니다. 사이트 Agent 로그인은 조직 사이트에서만
          됩니다.
        </FormHelperText>
      )}
      {personal.state === 'not-installed' && (
        <FormHelperText error>
          개인 계정에 포털 앱을 한 번 설치해야 합니다.{' '}
          <Link to={INSTALL}>설치하기</Link> — 계정은 {personal.login}, 범위는
          All repositories 를 고른 뒤 돌아와{' '}
          <Link
            to="#"
            onClick={e => {
              e.preventDefault();
              choosePersonal();
            }}
          >
            다시 확인
          </Link>
          을 누르세요.
        </FormHelperText>
      )}
      {personal.state === 'failed' && (
        <FormHelperText error>
          계정을 확인하지 못했습니다 ({personal.message}).{' '}
          <Link
            to="#"
            onClick={e => {
              e.preventDefault();
              choosePersonal();
            }}
          >
            다시 시도
          </Link>
        </FormHelperText>
      )}
    </FormControl>
  );
};
