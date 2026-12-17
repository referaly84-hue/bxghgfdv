import { useEffect, useState } from "react";
import { CheckCircle2, RotateCcw, Send, Trash2 } from "lucide-react";
import type { BotInspectionState, UnbindOptions } from "../types/bot";

interface ProfileCommandsProps {
  data: BotInspectionState;
  busy: boolean;
  onUnbind: (options: UnbindOptions) => Promise<void>;
  onUpdateProfile: (description: string, shortDescription: string) => Promise<void>;
  onSendTestMessage: (chatId: string, text: string) => Promise<{ ok: boolean; error?: string; messageId?: number | null }>;
}

export function ProfileCommands({
  data,
  busy,
  onUnbind,
  onUpdateProfile,
  onSendTestMessage,
}: ProfileCommandsProps) {
  const [description, setDescription] = useState(data.profile.description);
  const [shortDescription, setShortDescription] = useState(data.profile.shortDescription);
  const [testChatId, setTestChatId] = useState("");
  const [testText, setTestText] = useState("Проверка связи: сторонние конструкторы отключены.");
  const [testFeedback, setTestFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setDescription(data.profile.description);
    setShortDescription(data.profile.shortDescription);
  }, [data.profile.description, data.profile.shortDescription]);

  const scopes: Array<{ key: keyof BotInspectionState["commandsByScope"]; label: string }> = [
    { key: "default", label: "По умолчанию (default)" },
    { key: "all_private_chats", label: "Личные чаты (all_private_chats)" },
    { key: "all_group_chats", label: "Группы (all_group_chats)" },
    { key: "all_chat_administrators", label: "Администраторы (all_chat_administrators)" },
  ];

  const totalCommands = scopes.reduce((sum, s) => sum + data.commandsByScope[s.key].length, 0);

  const handleTestSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestFeedback(null);
    const res = await onSendTestMessage(testChatId.trim(), testText.trim());
    if (res.ok) {
      setTestFeedback({
        ok: true,
        text: `Сообщение отправлено (message_id: ${res.messageId ?? "ok"}).`,
      });
    } else {
      setTestFeedback({
        ok: false,
        text: res.error || "Не удалось отправить сообщение.",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Commands & Menu Button */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Команды меню и кнопка Mini App
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Конструкторы ботов часто прописывают свои команды и кнопку WebApp в левом нижнем углу чата
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={busy || totalCommands === 0}
              onClick={() =>
                onUnbind({
                  deleteWebhook: false,
                  dropPendingUpdates: false,
                  deleteCommands: true,
                  resetMenuButton: false,
                  clearDescription: false,
                  clearShortDescription: false,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-md hover:bg-red-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Очистить все команды
            </button>
            <button
              type="button"
              disabled={busy || data.menuButton.type === "default"}
              onClick={() =>
                onUnbind({
                  deleteWebhook: false,
                  dropPendingUpdates: false,
                  deleteCommands: false,
                  resetMenuButton: true,
                  clearDescription: false,
                  clearShortDescription: false,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Сбросить кнопку меню
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5">
          <div className="flex flex-wrap items-center gap-3 text-sm pb-4 border-b border-slate-200">
            <span className="text-slate-500">Текущая кнопка меню (getChatMenuButton):</span>
            <span className="font-mono text-xs text-slate-900">
              type: {data.menuButton.type || "default"}
            </span>
            {data.menuButton.web_app?.url ? (
              <>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="font-mono text-xs text-amber-700 break-all">
                  {data.menuButton.web_app.url}
                </span>
              </>
            ) : null}
          </div>

          {totalCommands === 0 ? (
            <p className="text-sm text-slate-500">Команды не зарегистрированы ни в одной области видимости.</p>
          ) : (
            <div className="space-y-4">
              {scopes.map((scope) => {
                const list = data.commandsByScope[scope.key];
                if (list.length === 0) return null;
                return (
                  <div key={scope.key}>
                    <h4 className="text-xs font-semibold text-slate-700 mb-2">{scope.label}</h4>
                    <div className="border border-slate-200 rounded-md overflow-hidden">
                      <table className="w-full text-left border-collapse text-sm">
                        <tbody className="divide-y divide-slate-200">
                          {list.map((cmd) => (
                            <tr key={`${scope.key}-${cmd.command}`} className="hover:bg-slate-50">
                              <td className="py-2 px-3 font-mono text-xs text-slate-900 w-44">
                                /{cmd.command}
                              </td>
                              <td className="py-2 px-3 text-xs text-slate-600">
                                {cmd.description}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Description & Short Description */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Тексты профиля («Что умеет бот» и «О боте»)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Проверьте и при необходимости удалите ссылки вида puzzle.bot, оставленные сторонними сервисами
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Описание при открытии чата (setMyDescription)
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Пусто"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Короткое описание «О боте» (setMyShortDescription)
            </label>
            <textarea
              rows={3}
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="Пусто"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => onUpdateProfile(description, shortDescription)}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            Сохранить тексты профиля
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              onUnbind({
                deleteWebhook: false,
                dropPendingUpdates: false,
                deleteCommands: false,
                resetMenuButton: false,
                clearDescription: true,
                clearShortDescription: true,
              })
            }
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            Очистить оба поля
          </button>
        </div>
      </section>

      {/* Send verification test message */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-base font-semibold text-slate-900">Тестовая отправка сообщения</h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Убедитесь, что бот отвечает от своего имени, а на входящие сообщения в Telegram больше не прилетает автоответ PuzzleBot
        </p>

        <form onSubmit={handleTestSend} className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            value={testChatId}
            onChange={(e) => setTestChatId(e.target.value)}
            placeholder="Ваш Telegram ID (например 123456789)"
            className="px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <input
            type="text"
            value={testText}
            onChange={(e) => setTestText(e.target.value)}
            placeholder="Текст проверки"
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <button
            type="submit"
            disabled={busy || !testChatId.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            Отправить тест
          </button>
        </form>

        {testFeedback ? (
          <div
            className={`mt-3 flex items-center gap-2 text-xs font-medium ${
              testFeedback.ok ? "text-emerald-700" : "text-red-700"
            }`}
          >
            {testFeedback.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : null}
            <span>{testFeedback.text}</span>
          </div>
        ) : null}
      </section>
    </div>
  );
}
