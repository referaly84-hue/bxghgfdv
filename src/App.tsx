import { useEffect, useState } from "react";
import {
  AlertCircle,
  Code2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  LayoutDashboard,
  RefreshCw,
  SlidersHorizontal,
  Unlink,
} from "lucide-react";
import { BindingsOverview } from "./components/BindingsOverview";
import { WebhookManager } from "./components/WebhookManager";
import { ProfileCommands } from "./components/ProfileCommands";
import { RepoPatchGuide } from "./components/RepoPatchGuide";
import type { BotInspectionState, UnbindActionResult, UnbindOptions } from "./types/bot";

type TabId = "overview" | "webhook" | "profile" | "repo";

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> = [
  { id: "overview", label: "Привязки и статус", icon: LayoutDashboard },
  { id: "webhook", label: "Webhook и Polling", icon: Globe },
  { id: "profile", label: "Команды и профиль", icon: SlidersHorizontal },
  { id: "repo", label: "Код для GitHub-репо", icon: Code2 },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [token, setToken] = useState("");
  const [useEnvToken, setUseEnvToken] = useState(false);
  const [hasEnvToken, setHasEnvToken] = useState(false);
  const [showToken, setShowToken] = useState(false);

  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [botState, setBotState] = useState<BotInspectionState | null>(null);
  const [lastResults, setLastResults] = useState<UnbindActionResult[] | null>(null);

  useEffect(() => {
    fetch("/api/bot/env-status")
      .then((r) => r.json())
      .then((d) => {
        if (d?.hasEnvToken) {
          setHasEnvToken(true);
        }
      })
      .catch(() => {
        /* ignore env check errors */
      });
  }, []);

  const authPayload = (forceEnv?: boolean) => {
    const useEnv = forceEnv ?? useEnvToken;
    return useEnv ? { useEnvToken: true } : { token: token.trim(), useEnvToken: false };
  };

  const inspectBot = async (forceEnv?: boolean) => {
    const isEnv = forceEnv ?? useEnvToken;
    if (!isEnv && !token.trim()) {
      setError("Вставьте токен бота от @BotFather, чтобы проверить его привязки.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const resp = await fetch("/api/bot/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(authPayload(isEnv)),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setError(data.error || "Не удалось получить данные бота из Telegram API.");
        setBotState(null);
      } else {
        setBotState(data as BotInspectionState);
        if (isEnv) setUseEnvToken(true);
      }
    } catch {
      setError("Сетевая ошибка при обращении к серверу проверки.");
    } finally {
      setLoading(false);
    }
  };

  const handleUnbind = async (options: UnbindOptions) => {
    setError("");
    setBusy(true);
    try {
      const resp = await fetch("/api/bot/unbind", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...authPayload(),
          actions: options,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setError(data.error || "Не удалось выполнить отвязку.");
      }
      if (Array.isArray(data.actionResults)) {
        setLastResults(data.actionResults);
      }
      if (data.state) {
        setBotState(data.state as BotInspectionState);
      }
    } catch {
      setError("Сетевая ошибка при отвязке сервисов.");
    } finally {
      setBusy(false);
    }
  };

  const handleSetWebhook = async (
    url: string,
    secretToken: string,
    dropPendingUpdates: boolean
  ) => {
    setError("");
    setBusy(true);
    try {
      const resp = await fetch("/api/bot/set-webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...authPayload(),
          url,
          secretToken,
          dropPendingUpdates,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setError(data.error || "Не удалось установить webhook.");
        return;
      }
      if (data.state) {
        setBotState(data.state as BotInspectionState);
      }
    } catch {
      setError("Сетевая ошибка при установке webhook.");
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateProfile = async (description: string, shortDescription: string) => {
    setError("");
    setBusy(true);
    try {
      const resp = await fetch("/api/bot/update-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...authPayload(),
          description,
          shortDescription,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setError(data.error || "Не удалось обновить описание бота.");
        return;
      }
      if (data.state) {
        setBotState(data.state as BotInspectionState);
      }
    } catch {
      setError("Сетевая ошибка при сохранении профиля.");
    } finally {
      setBusy(false);
    }
  };

  const handleSendTestMessage = async (chatId: string, text: string) => {
    setBusy(true);
    try {
      const resp = await fetch("/api/bot/test-message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...authPayload(),
          chatId,
          text,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        return { ok: false, error: data.error || "Ошибка Telegram API" };
      }
      return { ok: true, messageId: data.messageId ?? null };
    } catch {
      return { ok: false, error: "Сетевая ошибка при отправке сообщения." };
    } finally {
      setBusy(false);
    }
  };

  const handleClearSession = () => {
    setToken("");
    setUseEnvToken(false);
    setBotState(null);
    setLastResults(null);
    setError("");
  };

  const activeNav = NAV_ITEMS.find((item) => item.id === activeTab) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 bg-white border-r border-slate-200">
        <div className="h-14 px-5 border-b border-slate-200 flex items-center">
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            TG Bot Inspector
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Разделы админки">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  isActive
                    ? "bg-slate-100 text-slate-900"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-blue-600" : "text-slate-400"}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
          <div className="font-medium text-slate-700">Проект GitHub</div>
          <a
            href="https://github.com/referaly84-hue/wekgfbscsasd"
            target="_blank"
            rel="noreferrer"
            className="block font-mono text-slate-600 hover:text-blue-600 truncate"
          >
            referaly84-hue/wekgfbscsasd
          </a>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (3-zone clean header) */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-8 shrink-0">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="font-display font-semibold text-slate-900 lg:hidden whitespace-nowrap">
              TG Bot Inspector
            </span>
            <span className="text-slate-300 lg:hidden" aria-hidden="true">/</span>
            <span className="text-slate-500 hidden lg:inline whitespace-nowrap">Админка бота</span>
            <span className="text-slate-300 hidden lg:inline" aria-hidden="true">/</span>
            <span className="font-medium text-slate-900 truncate">{activeNav.label}</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {botState ? (
              <button
                type="button"
                onClick={handleClearSession}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Сменить бота
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab("repo")}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Патч для GitHub
              </button>
            )}
          </div>
        </header>

        {/* Mobile Tab Strip (compact, non-sticky) */}
        <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center gap-1 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Main Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-5xl w-full mx-auto space-y-6">
          {/* Token Input Bar (shown on diagnostic tabs) */}
          {activeTab !== "repo" ? (
            <section className="bg-white border border-slate-200 rounded-lg p-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setUseEnvToken(false);
                  void inspectBot(false);
                }}
                className="space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <label htmlFor="bot-token-input" className="text-sm font-semibold text-slate-900">
                    Токен Telegram-бота (из @BotFather)
                  </label>
                  <span className="text-xs text-slate-500">
                    Хранится только в памяти текущей вкладки и никуда не записывается
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <div className="relative flex-1 min-w-0">
                    <input
                      id="bot-token-input"
                      type={showToken ? "text" : "password"}
                      value={useEnvToken ? "•••••••••••••••••••••••••••••• (из TELEGRAM_BOT_TOKEN)" : token}
                      onChange={(e) => {
                        setUseEnvToken(false);
                        setToken(e.target.value);
                      }}
                      placeholder="1234567890:AAH..."
                      autoComplete="off"
                      className="w-full pl-3 pr-10 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowToken((v) => !v)}
                      aria-label={showToken ? "Скрыть токен" : "Показать токен"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    >
                      {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || busy || (!token.trim() && !useEnvToken)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                    {loading ? "Проверка..." : "Проверить привязки"}
                  </button>

                  {hasEnvToken ? (
                    <button
                      type="button"
                      disabled={loading || busy}
                      onClick={() => {
                        setUseEnvToken(true);
                        void inspectBot(true);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Из .env
                    </button>
                  ) : null}
                </div>
              </form>

              {error ? (
                <div className="mt-3 flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2.5">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}
            </section>
          ) : null}

          {/* Tab Content */}
          {activeTab === "repo" ? (
            <RepoPatchGuide />
          ) : loading ? (
            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div className="h-5 w-48 bg-slate-200 rounded animate-pulse" />
              <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-5/6 bg-slate-100 rounded animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-200">
                <div className="h-12 bg-slate-100 rounded animate-pulse" />
                <div className="h-12 bg-slate-100 rounded animate-pulse" />
                <div className="h-12 bg-slate-100 rounded animate-pulse" />
                <div className="h-12 bg-slate-100 rounded animate-pulse" />
              </div>
            </section>
          ) : botState ? (
            <>
              {activeTab === "overview" ? (
                <BindingsOverview
                  data={botState}
                  busy={busy}
                  lastResults={lastResults}
                  onRefresh={() => void inspectBot()}
                  onUnbind={handleUnbind}
                  onNavigateTab={setActiveTab}
                />
              ) : null}

              {activeTab === "webhook" ? (
                <WebhookManager
                  data={botState}
                  busy={busy}
                  onUnbind={handleUnbind}
                  onSetWebhook={handleSetWebhook}
                />
              ) : null}

              {activeTab === "profile" ? (
                <ProfileCommands
                  data={botState}
                  busy={busy}
                  onUnbind={handleUnbind}
                  onUpdateProfile={handleUpdateProfile}
                  onSendTestMessage={handleSendTestMessage}
                />
              ) : null}
            </>
          ) : (
            /* Clean Empty / Onboarding State explaining PuzzleBot issue */
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Unlink className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Откуда берётся «This bot is currently paused / PuzzleBot»</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Когда вы подключали бота к стороннему конструктору (например, PuzzleBot), сервис зарегистрировал в
                  Telegram свой <span className="font-mono text-xs text-slate-800">Webhook</span> и мог добавить
                  команды или кнопку меню. Из-за этого все сообщения пользователей до сих пор уходят на сервер
                  PuzzleBot, а не в ваш код из GitHub.
                </p>
                <div className="bg-slate-50 border border-slate-200 rounded-md p-3 text-xs text-slate-600 font-mono leading-relaxed">
                  ⏸️ This bot is currently paused
                  <br />
                  The bot is made in PuzzleBot (...)
                </div>
              </section>

              <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Что сделает панель после ввода токена
                </h3>
                <ul className="space-y-2.5 text-sm text-slate-600">
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-xs text-slate-400 mt-0.5">01.</span>
                    <span>
                      Покажет точный URL, IP и название сервиса, к которому сейчас привязан бот (
                      <span className="font-mono text-xs">getWebhookInfo</span>).
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-xs text-slate-400 mt-0.5">02.</span>
                    <span>
                      Проверит, не перехватывает ли токен другой сервер через{" "}
                      <span className="font-mono text-xs">getUpdates</span> (конфликт 409).
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-xs text-slate-400 mt-0.5">03.</span>
                    <span>
                      В один клик удалит webhook, сбросит очередь, очистит навязанные команды, кнопку Mini App и
                      рекламные описания профиля.
                    </span>
                  </li>
                </ul>
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
