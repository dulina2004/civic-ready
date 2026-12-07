import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  MessageSquare,
  MessageSquarePlus,
  Send,
} from 'lucide-react';
import { WorkspaceShell } from '@/src/components/layout/AppShell';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/primitives';
import { useAppState } from '@/src/features/store/AppStateContext';
import { CivicApiError } from '@/src/lib/api/civicApi';
import { useI18n } from '@/src/lib/i18n';
import { findService, serviceRegistry } from '@/src/data/services/registry';
import { cn } from '@/src/lib/utils';

const SUGGESTED_PROMPTS = serviceRegistry.map((definition) => definition.suggestedQuestion);

export default function AssistantPage() {
  const { t, language } = useI18n();
  const [searchParams] = useSearchParams();
  const {
    conversations,
    createConversation,
    sendChatMessage,
  } = useAppState();

  const [activeConvId, setActiveConvId] = useState<string>(() => conversations[0]?.id || '');
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [autoReply, setAutoReply] = useState(false);
  const [sendError, setSendError] = useState('');
  const messagesRef = useRef<HTMLDivElement>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeConvId) ?? conversations[0];

  useEffect(() => {
    const requested = findService(searchParams.get('service') ?? undefined);
    if (requested && !activeConversation?.messages.length) {
      setInputText(requested.suggestedQuestion);
    }
  }, [searchParams, activeConversation]);

  useEffect(() => {
    if (messagesRef.current) messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
  }, [activeConversation?.id, activeConversation?.messages.length, sending]);

  const handleNewConversation = () => {
    const created = createConversation(language);
    setActiveConvId(created.id);
    setInputText('');
    setSendError('');
  };

  const handleSend = async (promptOverride?: string) => {
    const text = (promptOverride ?? inputText).trim();
    if (!text || sending) return;

    let targetId = activeConversation?.id;
    if (!targetId) {
      const created = createConversation(language);
      targetId = created.id;
      setActiveConvId(created.id);
    }

    setSending(true);
    setSendError('');
    try {
      await sendChatMessage(targetId, text, autoReply ? undefined : language);
      setInputText('');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The assistant could not respond.';
      setSendError(error instanceof CivicApiError && error.code === 'ORIGIN_DENIED'
        ? message : `${message} Send the question again to retry.`);
      setInputText(text);
    } finally {
      setSending(false);
    }
  };

  return (
    <WorkspaceShell
      title={t('assistant.title')}
      breadcrumbs={[{ label: t('nav.home'), to: '/' }, { label: t('nav.assistant') }]}
      actions={
        <Button size="sm" variant="outline" onClick={handleNewConversation} disabled={sending}>
          <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
          {t('assistant.newChat')}
        </Button>
      }
    >
      <div className="mx-auto max-w-4xl space-y-3">
        {conversations.length > 1 && (
          <details className="rounded-xl border border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900">
            <summary className="cursor-pointer py-3 text-sm font-semibold">{t('assistant.conversations')}</summary>
            <div className="flex flex-wrap gap-2 pb-3">
              {conversations.map((conv) => (
                <Button key={conv.id} size="sm" variant={conv.id === activeConversation?.id ? 'default' : 'outline'}
                  aria-pressed={conv.id === activeConversation?.id} disabled={sending}
                  onClick={() => { setActiveConvId(conv.id); setInputText(''); setSendError(''); }}>
                  {conv.title}
                </Button>
              ))}
            </div>
          </details>
        )}
        <section aria-label={t('assistant.title')} className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div ref={messagesRef} role="log" aria-label="Chat messages" className="max-h-[55dvh] min-h-40 space-y-4 overflow-y-auto overscroll-contain p-4 sm:max-h-[60dvh] sm:p-6">
            {!activeConversation || activeConversation.messages.length === 0 ? (
              <div className="flex flex-col items-start py-3 sm:items-center sm:py-8 sm:text-center">
                <MessageSquare size={26} className="mb-3 text-blue-700 dark:text-blue-300" aria-hidden="true" />
                <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                  What are you applying for?
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
                  Ask about passports, birth certificate copies, or first-time driving licences.
                </p>
                <div className="mt-4 grid w-full gap-2 sm:w-auto">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <Button
                      key={prompt}
                      size="sm"
                      variant="outline"
                      onClick={() => void handleSend(prompt)}
                    >
                      {prompt}
                    </Button>
                  ))}
                </div>
              </div>
            ) : (
              activeConversation.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    'flex flex-col gap-2',
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  )}
                >
                  <div
                    className={cn(
                      'w-fit max-w-full rounded-xl px-4 py-3 text-sm leading-relaxed [overflow-wrap:anywhere] sm:max-w-2xl',
                      msg.role === 'user'
                        ? 'bg-blue-700 text-white dark:bg-blue-600'
                        : 'border border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100'
                    )}
                  >
                    {msg.content && <p>{msg.content}</p>}
                    {msg.claims?.map((claim, index) => (
                      <div key={index} className="mb-2 last:mb-0">
                        <p>{claim.text}</p>
                        <div className="mt-1 flex flex-wrap gap-2 text-xs">
                          {msg.sources?.filter((source) => claim.sourceIds.includes(source.id)).map((source) => (
                            <a key={source.id} href={source.url} target="_blank" rel="noreferrer" className="underline">{source.title}</a>
                          ))}
                        </div>
                      </div>
                    ))}
                    {msg.role === 'assistant' && msg.claims && msg.language !== 'en' && (
                      <p className="mt-2 text-xs opacity-70">{t('workflow.translatedReply')}</p>
                    )}
                  </div>

                  {msg.role === 'assistant' && msg.structuredCard && (
                    <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                      <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                        {msg.structuredCard.title}
                      </p>
                      {msg.structuredCard.subtitle && (
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {msg.structuredCard.subtitle}
                        </p>
                      )}

                      {msg.structuredCard.items && msg.structuredCard.items.length > 0 && (
                        <ul className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                          {msg.structuredCard.items.map((item) => (
                            <li key={item.label} className="flex items-start gap-2 text-xs">
                              <CheckCircle2
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-700 dark:text-blue-400"
                                aria-hidden="true"
                              />
                              <div>
                                <span className="font-medium text-slate-900 dark:text-slate-100">
                                  {item.label}
                                </span>
                                {item.detail && (
                                  <span className="block text-slate-500 dark:text-slate-400">
                                    {item.detail}
                                  </span>
                                )}
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}

                      {msg.structuredCard.followUpOptions && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {msg.structuredCard.followUpOptions.map((opt) => (
                            <Button
                              key={opt.label}
                              size="sm"
                              variant="outline"
                              onClick={() => void handleSend(opt.prompt)}
                              className="h-auto max-w-full whitespace-normal text-left [overflow-wrap:anywhere]"
                            >
                              {opt.label}
                            </Button>
                          ))}
                        </div>
                      )}

                      {msg.structuredCard.primaryAction && (
                        <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                          <Link to={msg.structuredCard.primaryAction.route}>
                            <Button size="sm" variant="default">
                              {msg.structuredCard.primaryAction.label}
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </Link>
                        </div>
                      )}
                    </div>
                  )}

                  {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                    <details className="w-full max-w-2xl rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                      <summary className="cursor-pointer font-medium text-slate-700 dark:text-slate-300">
                        {t('assistant.sourcesLabel')} ({msg.sources.length})
                      </summary>
                      <div className="mt-2 space-y-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                        {msg.sources.map((src) => (
                          <div key={src.id} className="flex flex-wrap items-center justify-between gap-2">
                            <span>
                              {src.title} · {src.department}
                            </span>
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline dark:text-blue-400"
                            >
                              Source
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              ))
            )}
            {sending && <p role="status" className="text-sm text-slate-600 dark:text-slate-300">Looking up guidance…</p>}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="rounded-b-2xl border-t border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="mb-2 text-xs text-slate-600 dark:text-slate-400">{t('workflow.chatPrivacy')}</p>
            <label className="mb-2 flex items-center gap-2 text-xs">
              <input type="checkbox" checked={autoReply} onChange={(event) => setAutoReply(event.target.checked)} />
              {t('workflow.autoReply')}
            </label>
            {sendError && <p role="alert" className="mb-2 text-sm text-red-700 dark:text-red-300">{sendError}</p>}
            <div className="flex items-center gap-2">
              <Input
                aria-label="Ask AI Assistant"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={t('workflow.askService')}
                className="min-h-11 min-w-0 flex-1 text-base"
                disabled={sending}
                maxLength={1200}
              />
              <Button type="submit" aria-label={t('assistant.send')} disabled={sending || !inputText.trim()}>
                <Send className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">{t('assistant.send')}</span>
              </Button>
            </div>
          </form>
        </section>
      </div>
    </WorkspaceShell>
  );
}
