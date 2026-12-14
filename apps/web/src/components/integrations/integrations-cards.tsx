'use client';

import { useTranslations } from 'next-intl';
import { type SubmitEvent, useState } from 'react';
import { useAgentPrompt } from '@/lib/agent-prompt';
import { DEFAULT_KEY_LIFETIME, KEY_LIFETIMES } from '@/lib/api-tokens';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';
import { useLabels } from '@/lib/labels';
import type { ApiToken, CreatedApiToken } from '@/lib/types';
import { useNow } from '@/lib/use-now';
import { Icon } from '../icon';
import { Button, Card, cx, ErrorNote, Field, IconButton, Input, Segmented, Skeleton } from '../ui';
import { useShell } from '../shell/shell-context';
import type { CopiedItem, TokenListProps } from './integrations.types';

const TokenList = ({ tokens, busy, onRevoke }: TokenListProps) => {
  const t = useTranslations('integrations');
  const format = useFormat();
  const now = useNow();

  // A personal key lives for one sitting: how long it has left, or that it has ended.
  const expiry = (expiresAt: string) => {
    const left = format.countdown(expiresAt, new Date(now));
    return left
      ? t('expiresIn', { left, when: format.when(expiresAt) })
      : t('expired', { when: format.when(expiresAt) });
  };

  return (
    <ul className="flex flex-col divide-y divide-divider">
      {tokens.map((token) => (
        <li key={token.id} className="flex items-center gap-3 py-2.5">
          <span className="relative flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-chip text-muted-foreground">
            <Icon name={token.viaOAuth ? 'link' : 'key'} size={16} />
            {token.lastUsedAt && (
              <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full border-2 border-surface bg-success" />
            )}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[14px] font-bold">
              {token.name} <span className="font-mono text-muted-foreground">…{token.hint}</span>
            </span>
            {token.expiresAt && (
              <span
                className={cx(
                  'text-[12.5px] font-bold',
                  Date.parse(token.expiresAt) > now ? 'text-accent-text' : 'text-muted-foreground',
                )}
              >
                {expiry(token.expiresAt)}
              </span>
            )}
            <span className="text-[12.5px] text-muted-foreground">
              {token.lastUsedAt ? t('used', { ago: format.ago(token.lastUsedAt) }) : t('unused')}
            </span>
          </span>
          <IconButton
            icon="trash"
            label={t('revoke', { name: token.name })}
            variant="ghost"
            size="sm"
            disabled={busy === token.id}
            onClick={() => {
              onRevoke(token);
            }}
          />
        </li>
      ))}
    </ul>
  );
};

// Copying to the clipboard and revoking a token, shared by both cards.
const useTokenActions = () => {
  const { refreshAgents } = useShell();
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState<CopiedItem>(null);
  const [error, setError] = useState<unknown>(null);
  const t = useTranslations('integrations');

  const copy = async (item: Exclude<CopiedItem, null>, text: string) => {
    setError(null);

    try {
      await navigator.clipboard.writeText(text);
      setCopied(item);
    } catch (caught) {
      setError(caught);
    }
  };

  const revoke = async (token: ApiToken, after?: () => void) => {
    if (!window.confirm(t('confirmRevoke', { name: token.name }))) {
      return;
    }

    setBusy(token.id);
    setError(null);

    try {
      await api(`/api-tokens/${token.id}`, { method: 'DELETE' });
      after?.();
      refreshAgents();
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(null);
    }
  };

  return { busy, setBusy, copied, setCopied, error, setError, copy, revoke, refreshAgents };
};

// The MCP connector: Claude and ChatGPT sign in through Jobtrove and «Дозволити», no key copied.
// The apps connected so show under it.
export const ConnectorCard = () => {
  const { agents } = useShell();
  const { busy, copied, error, copy, revoke } = useTokenActions();
  const t = useTranslations('integrations');
  const { errorMessage } = useLabels();
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const mcpUrl = `${origin}/api/v1/mcp`;
  const connected = agents?.filter((token) => token.viaOAuth);

  return (
    <Card title={t('mcpTitle')} subtitle={t('mcpSubtitle')}>
      <span className="text-[13.5px] leading-relaxed text-secondary-foreground">
        {t('mcpText')}
      </span>
      <div className="flex flex-col gap-2 rounded-2xl border border-border bg-sunken p-3">
        <code className="font-mono text-[13px] break-all">{mcpUrl}</code>
        <Button
          variant="primary"
          size="sm"
          icon={copied === 'mcp' ? 'check' : 'copy'}
          className="self-start"
          onClick={() => void copy('mcp', mcpUrl)}
        >
          {copied === 'mcp' ? t('copied') : t('copyAddress')}
        </Button>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-[12px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">
          {t('connectedApps')}
        </span>
        {!connected ? (
          <Skeleton className="h-14 rounded-xl" />
        ) : connected.length > 0 ? (
          <TokenList tokens={connected} busy={busy} onRevoke={(token) => void revoke(token)} />
        ) : (
          <span className="py-2 text-[13.5px] text-muted-foreground">{t('noApps')}</span>
        )}
      </div>
      {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
    </Card>
  );
};

// Personal keys for any other agent that can make web requests: it works with the person's
// vacancies through one, following the instruction copied from here. A key lives only for the
// sitting the person picks (30 minutes to 8 hours); then the agent asks for a new one.
export const KeysCard = () => {
  const { agents } = useShell();
  const { busy, setBusy, copied, setCopied, error, setError, copy, revoke, refreshAgents } =
    useTokenActions();
  const [name, setName] = useState('');
  const [lifetime, setLifetime] = useState<number>(DEFAULT_KEY_LIFETIME);
  const [created, setCreated] = useState<CreatedApiToken | null>(null);
  const t = useTranslations('integrations');
  const agentPrompt = useAgentPrompt();
  const format = useFormat();
  const { errorMessage, fieldError } = useLabels();
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const keys = agents?.filter((token) => !token.viaOAuth);

  const create = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy('create');
    setError(null);
    setCopied(null);

    try {
      const token = await api<CreatedApiToken>('/api-tokens', {
        method: 'POST',
        body: { ...(name.trim() && { name: name.trim() }), lifetimeMinutes: lifetime },
      });
      setCreated(token);
      setName('');
      refreshAgents();
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card title={t('keyTitle')} subtitle={t('keySubtitle')}>
      <ol className="flex flex-col gap-2.5">
        {[t('keyStep1'), t('keyStep2'), t('keyStep3'), t('keyStep4')].map((step, index) => (
          <li key={step} className="flex gap-3 text-[13.5px] leading-relaxed">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[12px] font-extrabold text-accent-text">
              {index + 1}
            </span>
            <span className="text-secondary-foreground">{step}</span>
          </li>
        ))}
      </ol>

      {created && (
        <div className="flex flex-col gap-2.5 rounded-2xl border border-accent-border bg-accent-soft p-3.5">
          <span className="text-[13.5px] font-extrabold text-accent-ink">
            {t('created', { name: created.name })}
          </span>
          {created.expiresAt && (
            <span className="text-[13px] font-semibold text-accent-ink-2">
              {t('createdUntil', { when: format.when(created.expiresAt) })}
            </span>
          )}
          <code className="rounded-xl bg-surface px-3 py-2 font-mono text-[12.5px] break-all text-foreground">
            {created.token}
          </code>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              size="sm"
              icon={copied === 'prompt' ? 'check' : 'sparkle'}
              onClick={() =>
                void copy(
                  'prompt',
                  agentPrompt(origin, { key: created.token, expiresAt: created.expiresAt }),
                )
              }
            >
              {copied === 'prompt' ? t('promptCopied') : t('copyPrompt')}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={copied === 'key' ? 'check' : 'copy'}
              onClick={() => void copy('key', created.token)}
            >
              {copied === 'key' ? t('copied') : t('keyOnly')}
            </Button>
          </div>
        </div>
      )}

      {!keys ? (
        <Skeleton className="h-14 rounded-xl" />
      ) : (
        keys.length > 0 && (
          <TokenList
            tokens={keys}
            busy={busy}
            onRevoke={(token) =>
              void revoke(token, () => {
                if (created?.id === token.id) {
                  setCreated(null);
                }
              })
            }
          />
        )
      )}

      <form onSubmit={(event) => void create(event)} className="flex flex-col gap-3">
        <Field label={t('nameLabel')} error={fieldError(error, 'name')}>
          {(id) => (
            <Input
              id={id}
              maxLength={60}
              autoComplete="off"
              placeholder={t('namePlaceholder')}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
              }}
            />
          )}
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold text-secondary-foreground">
            {t('lifetimeLabel')}
          </span>
          <Segmented
            label={t('lifetimeLabel')}
            size="sm"
            value={String(lifetime)}
            options={KEY_LIFETIMES.map((minutes) => ({
              id: String(minutes),
              label: t(`lifetimes.${minutes}`),
            }))}
            onChange={(value) => {
              setLifetime(Number(value));
            }}
          />
          <span className="text-[12.5px] leading-relaxed text-muted-foreground">
            {t('lifetimeHint')}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="primary" size="sm" icon="key" busy={busy === 'create'}>
            {t('create')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            icon={copied === 'template' ? 'check' : 'copy'}
            onClick={() => void copy('template', agentPrompt(origin))}
          >
            {copied === 'template' ? t('copied') : t('promptWithoutKey')}
          </Button>
        </div>
      </form>
      {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
    </Card>
  );
};
