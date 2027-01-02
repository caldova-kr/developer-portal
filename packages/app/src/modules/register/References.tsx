import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, Progress } from '@backstage/core-components';
import {
  discoveryApiRef,
  fetchApiRef,
  useApi,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import { EntityRefLink } from '@backstage/plugin-catalog-react';
import {
  Alert,
  Button,
  Radio,
  RadioGroup,
  Text,
  TextField,
} from '@backstage/ui';
import { portalTranslationRef, useSourceName } from '../language';

interface Reference {
  repository: string;
  source: string;
  description: string | null;
  missing: boolean;
  entityRef: string | null;
}
interface Listed {
  sources: string[];
  references: Reference[];
}

const REFUSALS = ['address', 'own', 'missing', 'known', 'full'] as const;
type Refusal = (typeof REFUSALS)[number];

/** What the last change came to. */
type Outcome =
  | { kind: 'added'; name: string }
  | { kind: 'removed'; name: string }
  | { kind: 'failed' };

/** Others' repositories in the catalog. Everyone who signs in can change the list, and take a removal back. */
export const References = () => {
  const { t } = useTranslationRef(portalTranslationRef);
  const sourceName = useSourceName();
  const discovery = useApi(discoveryApiRef);
  const { fetch } = useApi(fetchApiRef);
  const [listed, setListed] = useState<Listed | 'failed'>();
  const [address, setAddress] = useState('');
  const [chosen, setChosen] = useState<string>();
  const [refusal, setRefusal] = useState<Refusal>();
  const [outcome, setOutcome] = useState<Outcome>();
  const [busy, setBusy] = useState<string>();
  /** The list could not be read again after a change, and may be an old one. */
  const [stale, setStale] = useState(false);

  const call = useCallback(
    async (path = '', init?: RequestInit) =>
      fetch(`${await discovery.getBaseUrl('catalog')}/references${path}`, init),
    [discovery, fetch],
  );
  const load = useCallback(async () => {
    const reply = await call();
    if (!reply.ok) throw new Error(`The portal answered ${reply.status}`);
    setListed(await reply.json());
    setStale(false);
  }, [call]);
  useEffect(() => {
    load().catch(() => setListed('failed'));
  }, [load]);

  /** One change at a time; the list afterwards is as the server has it. */
  const change = async (
    what: string,
    act: () => Promise<Outcome | Refusal>,
  ) => {
    setBusy(what);
    setRefusal(undefined);
    setOutcome(undefined);
    try {
      const result = await act();
      if (typeof result === 'string') setRefusal(result);
      else setOutcome(result);
      await load().catch(() => setStale(true)); // the change was made all the same
    } catch {
      setOutcome({ kind: 'failed' });
    } finally {
      setBusy(undefined);
    }
  };
  const put = (path: string, init: RequestInit, done = () => {}) =>
    change('add', async () => {
      const reply = await call(path, init);
      const body = await reply.json().catch(() => ({}));
      if (reply.ok) {
        done();
        return { kind: 'added', name: body.repository };
      }
      if (REFUSALS.includes(body.refusal)) return body.refusal as Refusal;
      throw new Error(`The portal answered ${reply.status}`);
    });
  const add = (source: string) =>
    put(
      '',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ address, source }),
      },
      () => setAddress(''),
    );
  const remove = ({ repository }: Reference) =>
    change(repository, async () => {
      const reply = await call(`/${repository}`, { method: 'DELETE' });
      // Someone else may have been first
      if (!reply.ok && reply.status !== 404) {
        throw new Error(`The portal answered ${reply.status}`);
      }
      return { kind: 'removed', name: repository };
    });

  const { sources = [], references = [] } =
    typeof listed === 'object' ? listed : {};
  const source = chosen ?? sources[0];
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!address.trim()) setRefusal('address');
    else if (!busy && source) add(source);
  };

  return (
    <section className="portal-register" aria-labelledby="register-references">
      <Text
        as="h2"
        variant="title-small"
        weight="bold"
        id="register-references"
      >
        {t('references.title')}
      </Text>
      <Text as="p" color="secondary">
        {t('references.lead')}
      </Text>
      {!listed && <Progress />}
      {listed === 'failed' && (
        <Alert status="danger" icon title={t('references.listFailed')} />
      )}
      {typeof listed === 'object' && (
        <>
          <form className="portal-register-form" onSubmit={submit} noValidate>
            <TextField
              label={t('references.address')}
              placeholder="https://github.com/Azure/AKS"
              value={address}
              onChange={value => {
                setAddress(value);
                setRefusal(undefined);
              }}
              maxLength={500}
              isInvalid={Boolean(refusal)}
              autoComplete="off"
              aria-describedby={refusal && 'register-refusal'}
            />
            <RadioGroup
              label={t('references.source')}
              orientation="horizontal"
              value={source}
              onChange={setChosen}
            >
              {sources.map(name => (
                <Radio key={name} value={name}>
                  {sourceName(name)}
                </Radio>
              ))}
            </RadioGroup>
            <Button
              type="submit"
              variant="primary"
              isDisabled={Boolean(busy)}
              isPending={busy === 'add'}
            >
              {t('references.add')}
            </Button>
          </form>
          <div role="status">
            {refusal && (
              <Alert
                id="register-refusal"
                status="warning"
                icon
                title={t(`references.refused.${refusal}`)}
              />
            )}
            {outcome?.kind === 'failed' && (
              <Alert status="danger" icon title={t('references.failed')} />
            )}
            {outcome?.kind === 'added' && (
              <Alert
                status="success"
                icon
                title={t('references.added', { name: outcome.name })}
              />
            )}
            {outcome?.kind === 'removed' && (
              <Alert
                status="info"
                icon
                title={t('references.removed', { name: outcome.name })}
                customActions={
                  <Button
                    size="small"
                    variant="tertiary"
                    isDisabled={Boolean(busy)}
                    onPress={() => put(`/${outcome.name}`, { method: 'PUT' })}
                  >
                    {t('references.undo')}
                  </Button>
                }
              />
            )}
          </div>
          {stale && (
            <Alert status="warning" icon title={t('references.listFailed')} />
          )}
          {!references.length && (
            <Text as="p" color="secondary">
              {t('references.empty')}
            </Text>
          )}
          {sources
            .map(name => ({
              name,
              list: references.filter(r => r.source === name),
            }))
            .filter(({ list }) => list.length)
            .map(({ name, list }) => (
              <div key={name}>
                <h3 className="portal-register-source">
                  {sourceName(name)} <span>{list.length}</span>
                </h3>
                <ul className="portal-register-list">
                  {list.map(reference => (
                    <li key={reference.repository}>
                      <div>
                        {reference.entityRef ? (
                          <EntityRefLink
                            entityRef={reference.entityRef}
                            title={reference.repository}
                            hideIcon
                          />
                        ) : (
                          <Link
                            to={`https://github.com/${reference.repository}`}
                          >
                            {reference.repository}
                          </Link>
                        )}
                        <p title={reference.description ?? undefined}>
                          {reference.missing
                            ? t('references.missing')
                            : reference.description}
                        </p>
                      </div>
                      <Button
                        size="small"
                        variant="secondary"
                        aria-label={t('references.removeOne', {
                          name: reference.repository,
                        })}
                        isDisabled={Boolean(busy)}
                        isPending={busy === reference.repository}
                        onPress={() => remove(reference)}
                      >
                        {t('references.remove')}
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
        </>
      )}
    </section>
  );
};
