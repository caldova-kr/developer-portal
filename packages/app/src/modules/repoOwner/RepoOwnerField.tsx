import { useEffect, useRef, useState } from 'react';
import { Link } from '@backstage/core-components';
import {
  githubAuthApiRef,
  useApi,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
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
import { portalTranslationRef } from '../language';
import { checkPersonalAccount, INSTALL } from './account';

type Personal =
  | { state: 'idle' | 'checking' }
  | { state: 'ready' | 'not-installed'; login: string }
  | { state: 'failed'; message: string };

export const RepoOwnerField = ({
  formData,
  onChange,
  rawErrors,
  schema,
  uiSchema,
}: FieldExtensionComponentProps<string, { org: string }>) => {
  const org = uiSchema['ui:options']?.org ?? '';
  const github = useApi(githubAuthApiRef);
  const { t } = useTranslationRef(portalTranslationRef);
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

  const tryAgain = (text: string) => (
    <Link
      to="#"
      onClick={e => {
        e.preventDefault();
        choosePersonal();
      }}
    >
      {text}
    </Link>
  );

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
          label={t('repoOwner.organization', { name: org })}
        />
        <FormControlLabel
          value="personal"
          control={<Radio color="primary" />}
          label={
            'login' in personal
              ? t('repoOwner.personal', { name: personal.login })
              : t('repoOwner.mine')
          }
        />
      </RadioGroup>
      {personal.state === 'checking' && (
        <FormHelperText error={false}>
          <CircularProgress size={12} /> {t('repoOwner.checking')}
        </FormHelperText>
      )}
      {personal.state === 'ready' && (
        <FormHelperText error={false}>{t('repoOwner.ready')}</FormHelperText>
      )}
      {personal.state === 'not-installed' && (
        <FormHelperText error>
          {t('repoOwner.install', {
            login: personal.login,
            install: <Link to={INSTALL}>{t('repoOwner.installLink')}</Link>,
            again: tryAgain(t('repoOwner.again')),
          })}
        </FormHelperText>
      )}
      {personal.state === 'failed' && (
        <FormHelperText error>
          {t('repoOwner.failed', {
            message: personal.message,
            retry: tryAgain(t('repoOwner.retry')),
          })}
        </FormHelperText>
      )}
    </FormControl>
  );
};
