
const BOT_TOKEN = process.env.BOT_TOKEN;
const ADMIN_ID = process.env.ADMIN_ID;

if (!BOT_TOKEN) {
  throw new Error("BOT_TOKEN is missing!");
}

const API = `https://api.telegram.org/bot${BOT_TOKEN}`;

async function telegram(method, data = {}) {
  const response = await fetch(`${API}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });

  const result = await response.json();
  if (!result.ok) throw new Error(result.description);
  return result.result;
}

const replies = new Map();
let offset = 0;

async function handleMessage(message) {
  if (!message || !message.chat) return;

  const chatId = message.chat.id;
  const text = message.text || "";

  if (text === "/id") {
    await telegram("sendMessage", {
      chat_id: chatId,
      text: `Твій Telegram ID: ${chatId}`
    });
    return;
  }

  if (text === "/start") {
    await telegram("sendMessage", {
      chat_id: chatId,
      text: "Вітаю! Напиши своє повідомлення. Його отримає оператор підтримки, який зможе тобі відповісти."
    });
    return;
  }

  if (ADMIN_ID && String(chatId) === String(ADMIN_ID)) {
    const replied = message.reply_to_message;

    if (replied && replies.has(replied.message_id)) {
      const userId = replies.get(replied.message_id);

      await telegram("sendMessage", {
        chat_id: userId,
        text: text || "Оператор надіслав повідомлення."
      });

      await telegram("sendMessage", {
        chat_id: chatId,
        text: "Відповідь надіслано!"
      });
    }

    return;
  }

  if (!ADMIN_ID) {
    await telegram("sendMessage", {
      chat_id: chatId,
      text: "Бот ще налаштовується. Спробуй трохи пізніше."
    });
    return;
  }

  const username = message.from.username
    ? "@" + message.from.username
    : "Без username";

  const content = text || "[Непідтримуваний тип повідомлення]";

  const sent = await telegram("sendMessage", {
    chat_id: ADMIN_ID,
    text:
      `📩 Нове повідомлення\n\n` +
      `👤 ${username}\n` +
      `🆔 ${chatId}\n\n` +
      `${content}\n\n` +
      `↩️ Натисни «Відповісти», щоб написати людині.`
  });

  replies.set(sent.message_id, chatId);
}

async function start() {
  console.log("Dopomoga bot started!");

  while (true) {
    try {
      const updates = await telegram("getUpdates", {
        offset,
        timeout: 30
      });

      for (const update of updates) {
        offset = update.update_id + 1;

        if (update.message) {
          try {
            await handleMessage(update.message);
          } catch (error) {
            console.error("Message error:", error.message);
          }
        }
      }
    } catch (error) {
      console.error("Polling error:", error.message);
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }
}

start();
