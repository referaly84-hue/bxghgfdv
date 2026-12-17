import { useState } from "react";
import { AlertTriangle, CheckCircle2, Globe, Trash2 } from "lucide-react";
import type { BotInspectionState, UnbindOptions } from "../types/bot";

interface WebhookManagerProps {
  data: BotInspectionState;
  busy: boolean;
  onUnbind: (options: UnbindOptions) => Promise<void>;
  onSetWebhook: (url: string, secretToken: string, dropPendingUpdates: boolean) => Promise<void>;
}

export function WebhookManager({ data, busy, onUnbind, onSetWebhook }: WebhookManagerProps) {
  const [newUrl, setNewUrl] = useState("");
  const [secretToken, setSecretToken] = useState("");
  const [dropPendingOnSet, setDropPendingOnSet] = useState(true);
  const [dropPendingOnDelete, setDropPendingOnDelete] = useState(true);
  const [formError, setFormError] = useState("");

  const lastErrorTime = data.webhook.lastErrorDate
    ? new Date(data.webhook.lastErrorDate * 1000).toLocaleString("ru-RU")
    : "Ошибок не зафиксировано";

  const handleBindSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const trimmed = newUrl.trim();
    if (!trimmed.startsWith("https://")) {
      setFormError("URL webhook должен начинаться с https://");
      return;
    }
    await onSetWebhook(trimmed, secretToken.trim(), dropPendingOnSet);
  };

  return (
    <div className="space-y-6">
      {/* Live getWebhookInfo Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Состояние Webhook (getWebhookInfo)</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Прямые данные с серверов Telegram о том, куда пересылаются входящие сообщения
            </p>
          </div>
          {data.webhook.url ? (
            <div className="flex items-center gap-3 shrink-0">
              <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={dropPendingOnDelete}
                  onChange={(e) => setDropPendingOnDelete(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
                />
                Сбросить очередь
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  onUnbind({
                    deleteWebhook: true,
                    dropPendingUpdates: dropPendingOnDelete,
                    deleteCommands: false,
                    resetMenuButton: false,
                    clearDescription: false,
                    clearShortDescription: false,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-red-600 rounded-md hover:bg-red-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Удалить Webhook
              </button>
            </div>
          ) : null}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <tbody className="divide-y divide-slate-200 text-sm">
              <tr className="hover:bg-slate-50/70">
                <th className="py-3 px-5 font-medium text-slate-500 w-56">Текущий URL</th>
                <td className="py-3 px-5 font-mono text-xs text-slate-900 break-all">
                  {data.webhook.url || "Не установлен (пусто)"}
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70">
                <th className="py-3 px-5 font-medium text-slate-500">Определённый сервис</th>
                <td className="py-3 px-5 text-slate-900">
                  {data.webhook.provider ? data.webhook.provider : "Привязка отсутствует"}
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70">
                <th className="py-3 px-5 font-medium text-slate-500">IP-адрес обработчика</th>
                <td className="py-3 px-5 font-mono tabular-nums text-xs text-slate-900">
                  {data.webhook.ipAddress || "—"}
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70">
                <th className="py-3 px-5 font-medium text-slate-500">В очереди (pending_update_count)</th>
                <td className="py-3 px-5 font-mono tabular-nums text-slate-900">
                  {data.webhook.pendingUpdateCount}
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70">
                <th className="py-3 px-5 font-medium text-slate-500">Последняя ошибка доставки</th>
                <td className="py-3 px-5 text-slate-700">
                  <div className="font-mono text-xs text-slate-500">{lastErrorTime}</div>
                  {data.webhook.lastErrorMessage ? (
                    <div className="mt-0.5 text-xs text-red-700 font-mono">
                      {data.webhook.lastErrorMessage}
                    </div>
                  ) : null}
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70">
                <th className="py-3 px-5 font-medium text-slate-500">Max connections</th>
                <td className="py-3 px-5 font-mono tabular-nums text-slate-900">
                  {data.webhook.maxConnections}
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70">
                <th className="py-3 px-5 font-medium text-slate-500">allowed_updates</th>
                <td className="py-3 px-5 font-mono text-xs text-slate-700">
                  {data.webhook.allowedUpdates.length > 0
                    ? data.webhook.allowedUpdates.join(", ")
                    : "По умолчанию (все основные типы)"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Long Polling Conflict Diagnostic */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex items-start gap-3">
          {data.pollingStatus.conflict409 ? (
            <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
          ) : data.pollingStatus.checked ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
          ) : (
            <Globe className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
          )}
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-900">
              Проверка режима Long Polling (getUpdates)
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">{data.pollingStatus.detail}</p>
          </div>
        </div>
      </section>

      {/* Optional: Bind to user's own server webhook */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-base font-semibold text-slate-900">
          Привязать собственный сервер (опционально)
        </h3>
        <p className="text-xs text-slate-500 mt-1 max-w-2xl">
          Если ваш бот из GitHub работает через polling (<span className="font-mono">startTelegramBotPolling</span>),
          оставьте webhook пустым. Если хотите использовать маршрут{" "}
          <span className="font-mono">/api/telegram/bot-webhook</span>, укажите HTTPS-адрес вашего сервера ниже.
        </p>

        <form onSubmit={handleBindSubmit} className="mt-4 space-y-4 max-w-2xl">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              HTTPS Webhook URL
            </label>
            <input
              type="url"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="https://your-app-domain.com/api/telegram/bot-webhook"
              className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Secret Token (TG_WEBHOOK_SECRET, опционально)
              </label>
              <input
                type="text"
                value={secretToken}
                onChange={(e) => setSecretToken(e.target.value)}
                placeholder="Необязательный заголовок защиты"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={dropPendingOnSet}
                  onChange={(e) => setDropPendingOnSet(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
                />
                Сбросить старую очередь при привязке
              </label>
            </div>
          </div>

          {formError ? (
            <div className="text-xs text-red-700 font-medium">{formError}</div>
          ) : null}

          <button
            type="submit"
            disabled={busy || !newUrl.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            Установить свой Webhook
          </button>
        </form>
      </section>
    </div>
  );
}
