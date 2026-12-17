import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TOKEN_REGEX = /^\d{5,15}:[A-Za-z0-9_-]{25,60}$/;

interface TgResponse<T = unknown> {
  ok: boolean;
  result?: T;
  description?: string;
  error_code?: number;
}

interface BotBindingItem {
  id: string;
  kind: "webhook" | "polling" | "menu_button" | "commands" | "description" | "short_description";
  provider: string;
  severity: "critical" | "warning" | "info";
  title: string;
  target: string;
  explanation: string;
  canUnbindViaApi: boolean;
}

function resolveBotToken(body: Record<string, unknown> | undefined): string {
  const useEnv = Boolean(body?.useEnvToken);
  const raw = useEnv
    ? String(process.env.TELEGRAM_BOT_TOKEN || "").trim()
    : String(body?.token || "").trim();
  if (!raw || !TOKEN_REGEX.test(raw)) {
    return "";
  }
  return raw;
}

async function callTelegramApi<T = unknown>(
  token: string,
  method: string,
  payload?: Record<string, unknown>,
  timeoutMs = 10000
): Promise<{ httpStatus: number; data: TgResponse<T> }> {
  const url = `https://api.telegram.org/bot${token}/${method}`;
  const init: RequestInit = payload
    ? {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      }
    : {
        method: "GET",
        signal: AbortSignal.timeout(timeoutMs),
      };

  const resp = await fetch(url, init);
  const data = (await resp.json().catch(() => ({
    ok: false,
    description: `HTTP ${resp.status}`,
    error_code: resp.status,
  }))) as TgResponse<T>;
  return { httpStatus: resp.status, data };
}

interface ServiceSignature {
  name: string;
  patterns: RegExp[];
  note: string;
}

const KNOWN_SERVICES: ServiceSignature[] = [
  {
    name: "PuzzleBot",
    patterns: [/puzzle\.?bot/i, /puzzlebot/i, /faf7157e1d878d50/i],
    note: "Конструктор PuzzleBot ставит свой webhook и при паузе/неоплате отвечает «This bot is currently paused / The bot is made in PuzzleBot».",
  },
  {
    name: "Salebot",
    patterns: [/salebot\.(pro|ru|ai)/i, /salebot/i],
    note: "Платформа Salebot перехватывает все входящие сообщения через webhook.",
  },
  {
    name: "Chatforma",
    patterns: [/chatforma/i],
    note: "Конструктор Chatforma подключён через webhook.",
  },
  {
    name: "ManyBot / ManyChat",
    patterns: [/manybot/i, /manychat/i],
    note: "Сторонний конструктор ManyBot / ManyChat.",
  },
  {
    name: "BotMother",
    patterns: [/botmother/i],
    note: "Конструктор BotMother подключён к вашему боту.",
  },
  {
    name: "BotHelp",
    patterns: [/bothelp/i],
    note: "Сервис рассылок и воронок BotHelp.",
  },
  {
    name: "LeadTeh",
    patterns: [/leadteh/i],
    note: "Конструктор чат-ботов LeadTeh.",
  },
  {
    name: "SmartSender",
    patterns: [/smartsender/i],
    note: "Платформа автоматизации SmartSender.",
  },
  {
    name: "SendPulse",
    patterns: [/sendpulse/i],
    note: "Конструктор чат-ботов SendPulse.",
  },
  {
    name: "Make (Integromat)",
    patterns: [/make\.com/i, /integromat\.com/i],
    note: "Сценарий автоматизации Make перехватывает обновления по webhook.",
  },
  {
    name: "Zapier",
    patterns: [/zapier\.com/i],
    note: "Интеграция Zapier подключена через webhook.",
  },
  {
    name: "n8n",
    patterns: [/n8n\.cloud/i, /\/webhook(?:-test)?\/[a-f0-9-]{8,}/i],
    note: "Workflow-автоматизация n8n подключена через webhook.",
  },
  {
    name: "Pipedream",
    patterns: [/pipedream\.net/i],
    note: "Обработчик Pipedream подключён через webhook.",
  },
  {
    name: "Cloudflare Workers",
    patterns: [/workers\.dev/i],
    note: "Webhook указывает на Cloudflare Worker.",
  },
  {
    name: "Vercel / Railway / Render",
    patterns: [/vercel\.app/i, /railway\.app/i, /onrender\.com/i, /herokuapp\.com/i],
    note: "Webhook указывает на облачный хостинг.",
  },
];

function identifyService(text: string): { provider: string; note: string } {
  const value = String(text || "").trim();
  if (!value) return { provider: "Не задано", note: "" };
  for (const sig of KNOWN_SERVICES) {
    if (sig.patterns.some((re) => re.test(value))) {
      return { provider: sig.name, note: sig.note };
    }
  }
  try {
    const parsed = new URL(value);
    return {
      provider: `Сторонний сервер (${parsed.hostname})`,
      note: `Бот отправляет все обновления на домен ${parsed.hostname}.`,
    };
  } catch {
    return {
      provider: "Сторонний сервис",
      note: "Обнаружена сторонняя конфигурация.",
    };
  }
}

async function inspectBotState(token: string) {
  const [
    meRes,
    webhookRes,
    cmdDefaultRes,
    cmdPrivateRes,
    cmdGroupRes,
    cmdAdminRes,
    menuRes,
    descRes,
    shortDescRes,
    nameRes,
  ] = await Promise.all([
    callTelegramApi<Record<string, unknown>>(token, "getMe"),
    callTelegramApi<Record<string, unknown>>(token, "getWebhookInfo"),
    callTelegramApi<Array<{ command: string; description: string }>>(token, "getMyCommands", {
      scope: { type: "default" },
    }),
    callTelegramApi<Array<{ command: string; description: string }>>(token, "getMyCommands", {
      scope: { type: "all_private_chats" },
    }),
    callTelegramApi<Array<{ command: string; description: string }>>(token, "getMyCommands", {
      scope: { type: "all_group_chats" },
    }),
    callTelegramApi<Array<{ command: string; description: string }>>(token, "getMyCommands", {
      scope: { type: "all_chat_administrators" },
    }),
    callTelegramApi<Record<string, unknown>>(token, "getChatMenuButton"),
    callTelegramApi<{ description?: string }>(token, "getMyDescription"),
    callTelegramApi<{ short_description?: string }>(token, "getMyShortDescription"),
    callTelegramApi<{ name?: string }>(token, "getMyName"),
  ]);

  if (!meRes.data.ok || !meRes.data.result) {
    return {
      ok: false as const,
      status: meRes.httpStatus === 401 || meRes.httpStatus === 404 ? 401 : 400,
      error: meRes.data.description || "Неверный токен бота или Telegram API недоступен.",
    };
  }

  const webhook = (webhookRes.data.result || {}) as Record<string, unknown>;
  const webhookUrl = String(webhook.url || "").trim();

  // Safe non-consuming polling conflict probe when no webhook is active
  let pollingStatus: {
    checked: boolean;
    conflict409: boolean;
    detail: string;
    pendingPreviewCount: number;
  } = {
    checked: false,
    conflict409: false,
    detail: "Проверка getUpdates пропущена, пока активен webhook (Telegram блокирует getUpdates при активном webhook).",
    pendingPreviewCount: 0,
  };

  if (!webhookUrl) {
    const updRes = await callTelegramApi<Array<unknown>>(
      token,
      "getUpdates",
      { limit: 1, timeout: 0 },
      8000
    );
    if (!updRes.data.ok) {
      const desc = String(updRes.data.description || "");
      const isConflict = updRes.httpStatus === 409 || /terminated by other getUpdates|conflict/i.test(desc);
      pollingStatus = {
        checked: true,
        conflict409: isConflict,
        detail: isConflict
          ? `Конфликт 409: сторонний сервер или конструктор прямо сейчас опрашивает getUpdates с этим токеном (${desc}).`
          : `Ошибка getUpdates: ${desc}`,
        pendingPreviewCount: 0,
      };
    } else {
      const list = Array.isArray(updRes.data.result) ? updRes.data.result : [];
      pollingStatus = {
        checked: true,
        conflict409: false,
        detail: "Конфликтов getUpdates не обнаружено — сторонние поллеры не перехватывают сообщения.",
        pendingPreviewCount: list.length,
      };
    }
  }

  const commandsByScope = {
    default: Array.isArray(cmdDefaultRes.data.result) ? cmdDefaultRes.data.result : [],
    all_private_chats: Array.isArray(cmdPrivateRes.data.result) ? cmdPrivateRes.data.result : [],
    all_group_chats: Array.isArray(cmdGroupRes.data.result) ? cmdGroupRes.data.result : [],
    all_chat_administrators: Array.isArray(cmdAdminRes.data.result) ? cmdAdminRes.data.result : [],
  };

  const menuButton = (menuRes.data.result || { type: "default" }) as Record<string, unknown>;
  const description = String(descRes.data.result?.description || "");
  const shortDescription = String(shortDescRes.data.result?.short_description || "");
  const botName = String(nameRes.data.result?.name || meRes.data.result.first_name || "");

  const bindings: BotBindingItem[] = [];

  if (webhookUrl) {
    const detected = identifyService(webhookUrl);
    bindings.push({
      id: "webhook-primary",
      kind: "webhook",
      provider: detected.provider,
      severity: "critical",
      title: `Активный Webhook → ${detected.provider}`,
      target: webhookUrl,
      explanation: `${detected.note} Пока этот webhook активен, все сообщения пользователей уходят туда, а ваш код из GitHub (getUpdates) получает ошибку 409 Conflict.`,
      canUnbindViaApi: true,
    });
  }

  if (pollingStatus.conflict409) {
    bindings.push({
      id: "polling-conflict",
      kind: "polling",
      provider: "Сторонний поллер (getUpdates)",
      severity: "critical",
      title: "Обнаружен сторонний Long-Polling перехватчик",
      target: "Telegram getUpdates (409 Conflict)",
      explanation:
        "Даже без webhook другой сервис (например PuzzleBot или забытый сервер) активно вызывает getUpdates с вашим токеном. Telegram API не позволяет отключить чужой getUpdates программно — нужно перевыпустить токен через /revoke в @BotFather.",
      canUnbindViaApi: false,
    });
  }

  const menuType = String(menuButton.type || "default");
  if (menuType === "web_app") {
    const webAppObj = (menuButton.web_app || {}) as Record<string, unknown>;
    const webAppUrl = String(webAppObj.url || "");
    const detected = identifyService(webAppUrl);
    bindings.push({
      id: "menu-webapp",
      kind: "menu_button",
      provider: detected.provider,
      severity: "warning",
      title: `Кнопка меню Mini App («${String(menuButton.text || "Menu")}»)`,
      target: webAppUrl || "WebApp URL",
      explanation: "В левом нижнем углу чата закреплена кнопка запуска стороннего WebApp. Можно сбросить в default.",
      canUnbindViaApi: true,
    });
  } else if (menuType === "commands") {
    bindings.push({
      id: "menu-commands",
      kind: "menu_button",
      provider: "Меню команд",
      severity: "info",
      title: "Кнопка меню настроена на список команд",
      target: "type: commands",
      explanation: "Отображает список зарегистрированных команд бота.",
      canUnbindViaApi: true,
    });
  }

  const totalCommands =
    commandsByScope.default.length +
    commandsByScope.all_private_chats.length +
    commandsByScope.all_group_chats.length +
    commandsByScope.all_chat_administrators.length;

  if (totalCommands > 0) {
    const preview = commandsByScope.default
      .slice(0, 5)
      .map((c) => `/${c.command}`)
      .join(", ");
    bindings.push({
      id: "commands-registered",
      kind: "commands",
      provider: "Зарегистрированные команды",
      severity: "info",
      title: `Установлено команд: ${totalCommands}`,
      target: preview || "См. вкладку команд",
      explanation: "Конструкторы ботов часто добавляют свои команды меню (/start, /menu, /help). Их можно полностью очистить.",
      canUnbindViaApi: true,
    });
  }

  if (description && /puzzle\.?bot|manybot|salebot|chatforma|botmother|created with|сделан в/i.test(description)) {
    const detected = identifyService(description);
    bindings.push({
      id: "profile-description",
      kind: "description",
      provider: detected.provider,
      severity: "warning",
      title: "Рекламный текст конструктора в описании бота",
      target: description,
      explanation: "В разделе «Что умеет этот бот» найдена ссылка или упоминание стороннего конструктора.",
      canUnbindViaApi: true,
    });
  }

  if (shortDescription && /puzzle\.?bot|manybot|salebot|chatforma|botmother|created with|сделан в/i.test(shortDescription)) {
    const detected = identifyService(shortDescription);
    bindings.push({
      id: "profile-short-description",
      kind: "short_description",
      provider: detected.provider,
      severity: "warning",
      title: "Рекламный текст в коротком описании («О боте»)",
      target: shortDescription,
      explanation: "В профиле бота («About») присутствует ссылка или упоминание стороннего сервиса.",
      canUnbindViaApi: true,
    });
  }

  return {
    ok: true as const,
    inspectedAt: new Date().toISOString(),
    bot: {
      id: meRes.data.result.id,
      username: meRes.data.result.username || "",
      firstName: meRes.data.result.first_name || "",
      displayName: botName,
      canJoinGroups: Boolean(meRes.data.result.can_join_groups),
      canReadAllGroupMessages: Boolean(meRes.data.result.can_read_all_group_messages),
      supportsInlineQueries: Boolean(meRes.data.result.supports_inline_queries),
      hasMainWebApp: Boolean(meRes.data.result.has_main_web_app),
    },
    webhook: {
      url: webhookUrl,
      provider: webhookUrl ? identifyService(webhookUrl).provider : null,
      hasCustomCertificate: Boolean(webhook.has_custom_certificate),
      pendingUpdateCount: Number(webhook.pending_update_count || 0),
      ipAddress: String(webhook.ip_address || ""),
      lastErrorDate: Number(webhook.last_error_date || 0),
      lastErrorMessage: String(webhook.last_error_message || ""),
      maxConnections: Number(webhook.max_connections || 40),
      allowedUpdates: Array.isArray(webhook.allowed_updates) ? webhook.allowed_updates : [],
    },
    pollingStatus,
    commandsByScope,
    menuButton,
    profile: {
      description,
      shortDescription,
    },
    bindings,
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "256kb" }));

  app.get("/api/bot/env-status", (_req: Request, res: Response) => {
    const hasEnvToken = Boolean(
      process.env.TELEGRAM_BOT_TOKEN && TOKEN_REGEX.test(process.env.TELEGRAM_BOT_TOKEN.trim())
    );
    res.json({ ok: true, hasEnvToken });
  });

  app.post("/api/bot/inspect", async (req: Request, res: Response) => {
    const token = resolveBotToken(req.body);
    if (!token) {
      return res.status(400).json({
        ok: false,
        error: "Укажите корректный Telegram Bot Token (формат 123456789:ABCdef...).",
      });
    }
    try {
      const result = await inspectBotState(token);
      if (!result.ok) {
        return res.status(result.status).json(result);
      }
      return res.json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Ошибка сети при обращении к Telegram API";
      return res.status(502).json({ ok: false, error: message });
    }
  });

  app.post("/api/bot/unbind", async (req: Request, res: Response) => {
    const token = resolveBotToken(req.body);
    if (!token) {
      return res.status(400).json({
        ok: false,
        error: "Укажите корректный Telegram Bot Token.",
      });
    }

    const actions = (req.body?.actions || {}) as Record<string, unknown>;
    const results: Array<{ step: string; ok: boolean; detail: string }> = [];

    try {
      if (actions.deleteWebhook !== false) {
        const dropPending = Boolean(actions.dropPendingUpdates ?? true);
        const r = await callTelegramApi(token, "deleteWebhook", {
          drop_pending_updates: dropPending,
        });
        results.push({
          step: "deleteWebhook",
          ok: Boolean(r.data.ok),
          detail: r.data.ok
            ? dropPending
              ? "Webhook удалён, накопившаяся очередь обновлений сброшена."
              : "Webhook удалён."
            : r.data.description || "Не удалось удалить webhook",
        });
      }

      if (actions.deleteCommands) {
        const scopes = [
          { scope: { type: "default" } },
          { scope: { type: "default" }, language_code: "ru" },
          { scope: { type: "default" }, language_code: "en" },
          { scope: { type: "all_private_chats" } },
          { scope: { type: "all_group_chats" } },
          { scope: { type: "all_chat_administrators" } },
        ];
        const cmdResList = await Promise.all(
          scopes.map((s) => callTelegramApi(token, "deleteMyCommands", s))
        );
        const allOk = cmdResList.every((item) => item.data.ok);
        results.push({
          step: "deleteMyCommands",
          ok: allOk,
          detail: allOk
            ? "Команды бота очищены во всех областях видимости."
            : "Часть областей команд не удалось очистить.",
        });
      }

      if (actions.resetMenuButton) {
        const r = await callTelegramApi(token, "setChatMenuButton", {
          menu_button: { type: "default" },
        });
        results.push({
          step: "setChatMenuButton",
          ok: Boolean(r.data.ok),
          detail: r.data.ok
            ? "Кнопка меню сброшена в стандартное состояние (default)."
            : r.data.description || "Не удалось сбросить кнопку меню",
        });
      }

      if (actions.clearDescription) {
        const r = await callTelegramApi(token, "setMyDescription", { description: "" });
        results.push({
          step: "setMyDescription",
          ok: Boolean(r.data.ok),
          detail: r.data.ok
            ? "Описание профиля бота очищено."
            : r.data.description || "Не удалось очистить описание",
        });
      }

      if (actions.clearShortDescription) {
        const r = await callTelegramApi(token, "setMyShortDescription", { short_description: "" });
        results.push({
          step: "setMyShortDescription",
          ok: Boolean(r.data.ok),
          detail: r.data.ok
            ? "Короткое описание («О боте») очищено."
            : r.data.description || "Не удалось очистить короткое описание",
        });
      }

      const fresh = await inspectBotState(token);
      return res.json({
        ok: true,
        actionResults: results,
        state: fresh.ok ? fresh : null,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Сетевая ошибка при отвязке";
      return res.status(502).json({ ok: false, error: message, actionResults: results });
    }
  });

  app.post("/api/bot/set-webhook", async (req: Request, res: Response) => {
    const token = resolveBotToken(req.body);
    if (!token) {
      return res.status(400).json({ ok: false, error: "Укажите корректный Telegram Bot Token." });
    }
    const rawUrl = String(req.body?.url || "").trim();
    const secretToken = String(req.body?.secretToken || "").trim();
    const dropPending = Boolean(req.body?.dropPendingUpdates ?? true);

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return res.status(400).json({ ok: false, error: "Укажите корректный HTTPS URL для webhook." });
    }

    if (parsed.protocol !== "https:") {
      return res.status(400).json({ ok: false, error: "Telegram принимает webhook только по HTTPS." });
    }

    const payload: Record<string, unknown> = {
      url: parsed.toString(),
      drop_pending_updates: dropPending,
    };
    if (secretToken) {
      payload.secret_token = secretToken;
    }

    try {
      const r = await callTelegramApi(token, "setWebhook", payload);
      if (!r.data.ok) {
        return res.status(400).json({
          ok: false,
          error: r.data.description || "Telegram отклонил установку webhook.",
        });
      }
      const fresh = await inspectBotState(token);
      return res.json({ ok: true, state: fresh.ok ? fresh : null });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Ошибка сети при установке webhook";
      return res.status(502).json({ ok: false, error: message });
    }
  });

  app.post("/api/bot/update-profile", async (req: Request, res: Response) => {
    const token = resolveBotToken(req.body);
    if (!token) {
      return res.status(400).json({ ok: false, error: "Укажите корректный Telegram Bot Token." });
    }
    const description = typeof req.body?.description === "string" ? req.body.description : undefined;
    const shortDescription =
      typeof req.body?.shortDescription === "string" ? req.body.shortDescription : undefined;

    try {
      if (description !== undefined) {
        const r = await callTelegramApi(token, "setMyDescription", { description });
        if (!r.data.ok) {
          return res.status(400).json({ ok: false, error: r.data.description || "Ошибка обновления описания." });
        }
      }
      if (shortDescription !== undefined) {
        const r = await callTelegramApi(token, "setMyShortDescription", {
          short_description: shortDescription,
        });
        if (!r.data.ok) {
          return res.status(400).json({
            ok: false,
            error: r.data.description || "Ошибка обновления короткого описания.",
          });
        }
      }
      const fresh = await inspectBotState(token);
      return res.json({ ok: true, state: fresh.ok ? fresh : null });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Ошибка сети при обновлении профиля";
      return res.status(502).json({ ok: false, error: message });
    }
  });

  app.post("/api/bot/test-message", async (req: Request, res: Response) => {
    const token = resolveBotToken(req.body);
    if (!token) {
      return res.status(400).json({ ok: false, error: "Укажите корректный Telegram Bot Token." });
    }
    const chatId = String(req.body?.chatId || "").trim();
    const text = String(req.body?.text || "").trim() || "Проверка связи: сторонние конструкторы отключены.";
    if (!/^(?:-?\d{4,20}|@[A-Za-z0-9_]{5,32})$/.test(chatId)) {
      return res.status(400).json({
        ok: false,
        error: "Укажите числовой Telegram Chat ID (например 123456789) или @username канала/чата.",
      });
    }
    try {
      const r = await callTelegramApi(token, "sendMessage", {
        chat_id: chatId,
        text,
      });
      if (!r.data.ok) {
        return res.status(400).json({ ok: false, error: r.data.description || "Не удалось отправить сообщение." });
      }
      return res.json({ ok: true, messageId: (r.data.result as Record<string, unknown>)?.message_id || null });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Ошибка отправки сообщения";
      return res.status(502).json({ ok: false, error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
