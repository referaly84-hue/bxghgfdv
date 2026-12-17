import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Unlink,
} from "lucide-react";
import type { BotInspectionState, UnbindActionResult, UnbindOptions } from "../types/bot";

interface BindingsOverviewProps {
  data: BotInspectionState;
  busy: boolean;
  lastResults: UnbindActionResult[] | null;
  onRefresh: () => void;
  onUnbind: (options: UnbindOptions) => Promise<void>;
  onNavigateTab: (tab: "overview" | "webhook" | "profile" | "repo") => void;
}

export function BindingsOverview({
  data,
  busy,
  lastResults,
  onRefresh,
  onUnbind,
  onNavigateTab,
}: BindingsOverviewProps) {
  const [dropPendingUpdates, setDropPendingUpdates] = useState(true);
  const [alsoClearCommands, setAlsoClearCommands] = useState(true);
  const [alsoResetMenu, setAlsoResetMenu] = useState(true);
  const [alsoClearDesc, setAlsoClearDesc] = useState(true);
  const [confirmFullReset, setConfirmFullReset] = useState(false);

  const criticalCount = data.bindings.filter((b) => b.severity === "critical").length;
  const totalBindings = data.bindings.length;
  const totalCommands =
    data.commandsByScope.default.length +
    data.commandsByScope.all_private_chats.length +
    data.commandsByScope.all_group_chats.length +
    data.commandsByScope.all_chat_administrators.length;

  const handleFullUnbind = async () => {
    setConfirmFullReset(false);
    await onUnbind({
      deleteWebhook: true,
      dropPendingUpdates,
      deleteCommands: alsoClearCommands,
      resetMenuButton: alsoResetMenu,
      clearDescription: alsoClearDesc,
      clearShortDescription: alsoClearDesc,
    });
  };

  return (
    <div className="space-y-6">
      {/* Bot identity summary bar */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono tabular-nums">ID: {data.bot.id}</span>
              <span aria-hidden="true">·</span>
              <span>@{data.bot.username || "без username"}</span>
              <span aria-hidden="true">·</span>
              <span>
                Проверено:{" "}
                <span className="font-mono tabular-nums">
                  {new Date(data.inspectedAt).toLocaleTimeString("ru-RU")}
                </span>
              </span>
            </div>
            <h2 className="text-xl font-semibold text-slate-900 truncate">
              {data.bot.displayName || data.bot.firstName}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {data.bot.username ? (
              <a
                href={`https://t.me/${data.bot.username}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Открыть в Telegram
                <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
              </a>
            ) : null}
            <button
              type="button"
              onClick={onRefresh}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
              Перепроверить
            </button>
          </div>
        </div>

        {/* 4-column structured stat strip */}
        <div className="mt-5 pt-5 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <div className="text-xs text-slate-500">Обнаружено привязок</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
              {totalBindings}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Активный Webhook</div>
            <div className="mt-1 text-sm font-medium text-slate-900 truncate">
              {data.webhook.url ? data.webhook.provider || "Установлен" : "Нет (свободен)"}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Очередь обновлений</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
              {data.webhook.pendingUpdateCount}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Команд в меню</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
              {totalCommands}
            </div>
          </div>
        </div>
      </section>

      {/* Action results banner if an unbind just ran */}
      {lastResults && lastResults.length > 0 ? (
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900">Результат последней очистки</h3>
          <ul className="mt-3 divide-y divide-slate-200">
            {lastResults.map((item) => (
              <li key={item.step} className="py-2.5 flex items-start justify-between gap-4 text-sm">
                <div className="flex items-start gap-2.5 min-w-0">
                  {item.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <span className="font-mono text-xs text-slate-500">{item.step}</span>
                    <p className="text-slate-800">{item.detail}</p>
                  </div>
                </div>
                <span className={`text-xs font-medium shrink-0 ${item.ok ? "text-emerald-700" : "text-red-700"}`}>
                  {item.ok ? "Выполнено" : "Ошибка"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* One-click full unbind block */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <h3 className="text-base font-semibold text-slate-900">
              Полная отвязка сторонних сервисов (PuzzleBot и др.)
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Удаляет активный webhook конструктора, сбрасывает застрявшую очередь сообщений, очищает навязанные команды,
              кнопку WebApp-меню и рекламные ссылки из описания профиля. После этого ваш собственный бот из репозитория{" "}
              <span className="font-mono text-xs text-slate-800">wekgfbscsasd</span> сможет принимать сообщения без
              ошибки <span className="font-mono text-xs text-slate-800">409 Conflict</span>.
            </p>
          </div>

          <div className="shrink-0">
            {!confirmFullReset ? (
              <button
                type="button"
                onClick={() => setConfirmFullReset(true)}
                disabled={busy}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-4 h-4" />
                Удалить все привязки
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleFullUnbind}
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Подтвердить очистку
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmFullReset(false)}
                  disabled={busy}
                  className="px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Отмена
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dropPendingUpdates}
              onChange={(e) => setDropPendingUpdates(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            Сбросить очередь (drop_pending)
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={alsoClearCommands}
              onChange={(e) => setAlsoClearCommands(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            Удалить все команды меню
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={alsoResetMenu}
              onChange={(e) => setAlsoResetMenu(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            Сбросить кнопку Mini App
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={alsoClearDesc}
              onChange={(e) => setAlsoClearDesc(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            Очистить описание профиля
          </label>
        </div>
      </section>

      {/* Detected Bindings Table/List */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Куда сейчас привязан бот</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Все активные внешние точки перехвата, команды и настройки профиля из Telegram Bot API
            </p>
          </div>
          {criticalCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap shrink-0">
              <ShieldAlert className="w-4 h-4" />
              Критических привязок: <span className="font-mono tabular-nums">{criticalCount}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap shrink-0">
              <CheckCircle2 className="w-4 h-4" />
              Внешних webhook-перехватчиков нет
            </span>
          )}
        </div>

        {data.bindings.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
            <h4 className="text-sm font-semibold text-slate-900">Сторонние привязки не обнаружены</h4>
            <p className="text-sm text-slate-600 max-w-lg mx-auto">
              У бота нет активного webhook, конфликтов <span className="font-mono text-xs">getUpdates</span>,
              сторонних кнопок меню или рекламного текста PuzzleBot. Можете запускать свой сервер или настроить свой
              webhook.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {data.bindings.map((binding) => (
              <div key={binding.id} className="p-5 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {binding.severity === "critical" ? (
                      <span className="inline-flex items-center gap-1 font-medium text-red-700">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Критично
                      </span>
                    ) : binding.severity === "warning" ? (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Предупреждение
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                        <Info className="w-3.5 h-3.5" />
                        Информация
                      </span>
                    )}
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-slate-500">{binding.provider}</span>
                  </div>

                  <h4 className="text-sm font-semibold text-slate-900">{binding.title}</h4>
                  <div className="font-mono text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 break-all">
                    {binding.target}
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">{binding.explanation}</p>
                </div>

                <div className="shrink-0 flex items-center gap-2">
                  {binding.canUnbindViaApi ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (binding.kind === "webhook") {
                          void onUnbind({
                            deleteWebhook: true,
                            dropPendingUpdates: true,
                            deleteCommands: false,
                            resetMenuButton: false,
                            clearDescription: false,
                            clearShortDescription: false,
                          });
                        } else if (binding.kind === "commands") {
                          void onUnbind({
                            deleteWebhook: false,
                            dropPendingUpdates: false,
                            deleteCommands: true,
                            resetMenuButton: false,
                            clearDescription: false,
                            clearShortDescription: false,
                          });
                        } else if (binding.kind === "menu_button") {
                          void onUnbind({
                            deleteWebhook: false,
                            dropPendingUpdates: false,
                            deleteCommands: false,
                            resetMenuButton: true,
                            clearDescription: false,
                            clearShortDescription: false,
                          });
                        } else if (binding.kind === "description") {
                          void onUnbind({
                            deleteWebhook: false,
                            dropPendingUpdates: false,
                            deleteCommands: false,
                            resetMenuButton: false,
                            clearDescription: true,
                            clearShortDescription: false,
                          });
                        } else if (binding.kind === "short_description") {
                          void onUnbind({
                            deleteWebhook: false,
                            dropPendingUpdates: false,
                            deleteCommands: false,
                            resetMenuButton: false,
                            clearDescription: false,
                            clearShortDescription: true,
                          });
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-md hover:bg-red-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                      Отвязать
                    </button>
                  ) : (
                    <a
                      href="https://t.me/BotFather"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      /revoke в @BotFather
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Important explanation about BotFather /revoke when polling or PuzzleBot persists */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-900">
              Если после удаления webhook сторонний сервис всё равно отвечает
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Некоторые сервисы (или забытые деплои) используют не webhook, а фоновый опрос{" "}
              <span className="font-mono text-xs text-slate-800">getUpdates</span>, либо повторно ставят webhook по
              таймеру. Чтобы гарантированно отрезать все старые сервисы разом, выполните команду{" "}
              <span className="font-mono text-xs text-slate-800">/revoke</span> в{" "}
              <span className="font-mono text-xs text-slate-800">@BotFather</span> и вставьте новый токен в свой
              сервер.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab("repo")}
            className="px-4 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
          >
            Встроить это в админку GitHub-репо
          </button>
        </div>
      </section>
    </div>
  );
}
