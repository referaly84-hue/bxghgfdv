import { useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";

const SERVER_SNIPPET = `// Добавить в server_telegram_ai.ts (рядом с /api/admin/telegram/sync-bot-users)
__srvCtx.app.get("/api/admin/telegram/bindings", __srvCtx.admin, async (_req, res) => {
  const token = resolvePersonalBotToken();
  if (!token) return __srvCtx.fail(res, "Токен бота не настроен.");
  try {
    const [meR, whR, cmdR, menuR] = await Promise.all([
      fetch(\`https://api.telegram.org/bot\${token}/getMe\`).then((r) => r.json()),
      fetch(\`https://api.telegram.org/bot\${token}/getWebhookInfo\`).then((r) => r.json()),
      fetch(\`https://api.telegram.org/bot\${token}/getMyCommands\`).then((r) => r.json()),
      fetch(\`https://api.telegram.org/bot\${token}/getChatMenuButton\`).then((r) => r.json()),
    ]);
    const webhookUrl = String(whR?.result?.url || "");
    const provider = /puzzle\\.?bot|puzzlebot/i.test(webhookUrl)
      ? "PuzzleBot"
      : webhookUrl
      ? new URL(webhookUrl).hostname
      : null;

    res.json({
      ok: 1,
      bot: meR?.result || null,
      webhook: whR?.result || null,
      provider,
      commandsCount: Array.isArray(cmdR?.result) ? cmdR.result.length : 0,
      menuButton: menuR?.result || null,
    });
  } catch (err: any) {
    return __srvCtx.fail(res, err?.message || "Ошибка запроса к Telegram API");
  }
});

__srvCtx.app.post("/api/admin/telegram/unbind", __srvCtx.admin, async (req, res) => {
  const token = resolvePersonalBotToken();
  if (!token) return __srvCtx.fail(res, "Токен бота не настроен.");
  const dropPending = Boolean(req.body?.dropPendingUpdates ?? true);
  try {
    await fetch(\`https://api.telegram.org/bot\${token}/deleteWebhook\`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ drop_pending_updates: dropPending }),
    });
    if (req.body?.clearCommands) {
      await fetch(\`https://api.telegram.org/bot\${token}/deleteMyCommands\`, { method: "POST" });
    }
    if (req.body?.resetMenuButton) {
      await fetch(\`https://api.telegram.org/bot\${token}/setChatMenuButton\`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menu_button: { type: "default" } }),
      });
    }
    res.json({ ok: 1, message: "Сторонние привязки удалены, polling разблокирован." });
  } catch (err: any) {
    return __srvCtx.fail(res, err?.message || "Ошибка при отвязке бота");
  }
});`;

const CLIENT_SNIPPET = `// Добавить в src/channels_admin_client.ts для вкладки personal_bot ("📡 Каналы")
async function loadPersonalBotBindings(container: HTMLElement) {
  const resp = await fetch("/api/admin/telegram/bindings");
  const data = await resp.json();
  if (!data.ok) {
    container.innerHTML = \`<div class="text-danger">\${escHtml(data.error || "Ошибка")}</div>\`;
    return;
  }
  const whUrl = data.webhook?.url || "";
  container.innerHTML = \`
    <div class="card" style="padding:12px;margin-top:12px;">
      <div><strong>Привязка бота:</strong> \${whUrl ? escHtml(data.provider + " (" + whUrl + ")") : "Свободен (работает getUpdates)"}</div>
      \${whUrl ? '<button id="btn-unbind-tg" type="button" style="margin-top:8px;">Отвязать сторонний сервис (deleteWebhook)</button>' : ""}
    </div>
  \`;
  container.querySelector("#btn-unbind-tg")?.addEventListener("click", async () => {
    await fetch("/api/admin/telegram/unbind", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dropPendingUpdates: true, clearCommands: true, resetMenuButton: true }),
    });
    await loadPersonalBotBindings(container);
  });
}`;

export function RepoPatchGuide() {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Интеграция в ваш репозиторий GitHub (wekgfbscsasd)
            </h3>
            <p className="text-sm text-slate-600 mt-1">
              В вашем проекте <span className="font-mono text-xs">server_telegram_ai.ts</span> уже использует{" "}
              <span className="font-mono text-xs">getUpdates</span> и в строке 2123 сам сообщает о конфликте с webhook.
              Вы можете очистить привязки прямо в этом приложении (вкладка «Привязки и статус»), а код ниже встроить в
              свой репозиторий, чтобы кнопка отвязки всегда была и в вашей админке «📡 Каналы».
            </p>
          </div>
          <a
            href="https://github.com/referaly84-hue/wekgfbscsasd"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            Открыть репозиторий
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </a>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="text-sm font-semibold text-slate-900 font-mono">
            1. server_telegram_ai.ts
          </div>
          <button
            type="button"
            onClick={() => handleCopy("server", SERVER_SNIPPET)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {copiedId === "server" ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Скопировано
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Копировать код
              </>
            )}
          </button>
        </div>
        <pre className="p-4 text-xs font-mono text-slate-800 bg-slate-50 overflow-x-auto leading-relaxed">
          <code>{SERVER_SNIPPET}</code>
        </pre>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="text-sm font-semibold text-slate-900 font-mono">
            2. src/channels_admin_client.ts
          </div>
          <button
            type="button"
            onClick={() => handleCopy("client", CLIENT_SNIPPET)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {copiedId === "client" ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Скопировано
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Копировать код
              </>
            )}
          </button>
        </div>
        <pre className="p-4 text-xs font-mono text-slate-800 bg-slate-50 overflow-x-auto leading-relaxed">
          <code>{CLIENT_SNIPPET}</code>
        </pre>
      </section>
    </div>
  );
}
