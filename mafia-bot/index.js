const { Telegraf, Markup } = require('telegraf');
const fs = require('fs');
const path = require('path');

const BOT_TOKEN = '8443676087:AAF_0yyxSddnWy9ksHCNUSFO_dC8-VDbNH8';
const bot = new Telegraf(BOT_TOKEN);

let MAX_PLAYERS = 16; // Начальный лимит игроков
const DATA_FILE = path.join(__dirname, 'players.json');

// Список админов (Telegram user_id)
const ADMINS = [461197511]; // <--- сюда впиши свой user_id

// Загрузка данных
let data = { players: [], reserve: [] };
if (fs.existsSync(DATA_FILE)) {
  try {
    data = JSON.parse(fs.readFileSync(DATA_FILE));
  } catch (err) {
    console.log('Ошибка чтения players.json, используем пустой список');
  }
}

// Сохраняем данные
function saveData() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// Проверка админа
function isAdmin(ctx) {
  return ADMINS.includes(ctx.from.id);
}

// /start
bot.start((ctx) => {
  ctx.reply(
    '🕵️ Бот записи на игру «Мафия»\n\nВыбери действие:',
    {
      reply_markup: {
        inline_keyboard: [
          [{ text: '🕵️ Записаться на игру', callback_data: 'join' }],
          [{ text: '❌ Отменить запись', callback_data: 'leave' }],
          [{ text: '📋 Список игроков', callback_data: 'list' }],
          [{ text: '📖 Правила игры', callback_data: 'rules' }],
          [{ text: '💰 Предоплата', callback_data: 'pay' }] 
        ]
      }
    }
  );
});



// Запись на игру
bot.action('join', (ctx) => {
  const username = ctx.from.username || ctx.from.first_name;
  const chatId = ctx.from.id;

  // Проверяем, есть ли игрок
  if (data.players.some(p => p.username === username) || data.reserve.some(r => r.username === username)) {
    return ctx.answerCbQuery('Ты уже записан 😉');
  }

  const playerObj = { username, chatId, paid: false };

  if (data.players.length < MAX_PLAYERS) {
    data.players.push(playerObj);
    ctx.answerCbQuery('Ты записан на игру ✅');
  } else {
    data.reserve.push(playerObj);
    ctx.answerCbQuery('Места закончились, ты в резерве 📝');
  }

  saveData();
});


// Отмена записи
bot.action('leave', (ctx) => {
  const username = ctx.from.username || ctx.from.first_name;

  if (data.players.includes(username)) {
    data.players = data.players.filter(p => p !== username);
    if (data.reserve.length > 0) {
      const next = data.reserve.shift();
      data.players.push(next);
    }
    ctx.answerCbQuery('Ты удален из игры ✅');
  } else if (data.reserve.includes(username)) {
    data.reserve = data.reserve.filter(r => r !== username);
    ctx.answerCbQuery('Ты удален из резерва ✅');
  } else {
    ctx.answerCbQuery('Тебя нет в списке 😅');
  }

  saveData();
});

// Список игроков
bot.action('list', (ctx) => {
  if (data.players.length === 0) return ctx.answerCbQuery('Нет игроков');

  const msg = data.players.map((p, i) => {
    const paidStatus = p.paid ? '✅ Оплатил' : '❌ Не оплатил';
    return `${i + 1}. ${p.username} — ${paidStatus}`;
  }).join('\n');

  ctx.reply(`👥 Основные игроки:\n${msg}`);
});


//Правила игры
bot.action('rules', (ctx) => {
  const rulesText = `
🎲 Правила игры «Мафия»:

1. В игре участвуют Мафия, Мирные жители и специальные роли (Доктор, Шериф).
2. Цель Мафии — уничтожить всех мирных жителей.
3. Цель Мирных жителей — вычислить и исключить всех мафиози.
4. Игра делится на ДЕНЬ и НОЧЬ:
   🌞 Днем игроки обсуждают и голосуют за подозреваемого.
   🌙 Ночью Мафия выбирает жертву, Доктор может спасти одного игрока, Шериф проверяет игрока.
5. Игра продолжается, пока не выполнится одна из целей.

Удачи и внимательности! 🕵️
  `;
  ctx.reply(rulesText);
});

//Предоплата
bot.action('pay', async (ctx) => {
  const username = ctx.from.username || ctx.from.first_name;

  const player = data.players.find(p => p.username === username);
  if (!player) {
    return ctx.answerCbQuery('Сначала запишись на игру!');
  }

  await ctx.reply(
    '💳 *Предоплата за игру*\n\n' +
    'Сумма: *300 грн*\n' +
    'Карта: `5375 4112 3456 7890`\n' +
    'Получатель: Иван И.\n\n' +
    'Выбери действие:',
    {
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: [
          [{ text: '✅ Я оплатил', callback_data: 'paid_confirm' }],
          [{ text: '⏳ Оплатить позже', callback_data: 'pay_later' }],
          [{ text: '🔙 Назад', callback_data: 'back_to_menu' }]
        ]
      }
    }
  );
});



bot.action('paid_confirm', (ctx) => {
  const username = ctx.from.username || ctx.from.first_name;

  const player = data.players.find(p => p.username === username);
  if (!player) return ctx.answerCbQuery('Сначала запишись на игру!');

  player.paid = true;
  saveData();
  ctx.answerCbQuery('Отметка предоплаты сохранена ✅');
});
bot.action('pay_later', (ctx) => {
  const username = ctx.from.username || ctx.from.first_name;

  const player = data.players.find(p => p.username === username);
  if (!player) return ctx.answerCbQuery('Сначала запишись на игру!');

  player.paid = false;
  saveData();
  ctx.answerCbQuery('Вы выбрали «Оплатить позже» ⏳');
});
bot.action('back_to_menu', (ctx) => {
  ctx.deleteMessage(); // удаляем текущее сообщение с оплатой
  ctx.reply(
    '🕵️ Бот записи на игру «Мафия»\n\nВыбери действие:',
    {
      reply_markup: {
        inline_keyboard: [
          [{ text: '🕵️ Записаться на игру', callback_data: 'join' }],
          [{ text: '❌ Отменить запись', callback_data: 'leave' }],
          [{ text: '📋 Список игроков', callback_data: 'list' }],
          [{ text: '📖 Правила игры', callback_data: 'rules' }],
          [{ text: '💰 Предоплата', callback_data: 'pay' }]
        ]
      }
    }
  );
});





// ======================
// Админские команды
// ======================

// /clear - очистка всех игроков
bot.command('clear', (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('❌ У тебя нет прав администратора');
  data.players = [];
  data.reserve = [];
  saveData();
  ctx.reply('✅ Все игроки и резерв очищены');
});

// /setlimit <число> - изменить лимит игроков
bot.command('setlimit', (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('❌ У тебя нет прав администратора');

  const args = ctx.message.text.split(' ');
  const newLimit = parseInt(args[1]);

  if (isNaN(newLimit) || newLimit < 1) {
    return ctx.reply('❌ Укажи корректное число больше 0. Например: /setlimit 8');
  }

  MAX_PLAYERS = newLimit;
  ctx.reply(`✅ Лимит игроков установлен: ${MAX_PLAYERS}`);
});

// /startgame - уведомить всех участников
bot.command('startgame', (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('❌ У тебя нет прав администратора');

  if (data.players.length === 0) {
    return ctx.reply('❌ Невозможно начать игру: нет игроков');
  }

  // Уведомление всех участников в основном списке
  data.players.forEach(async (username) => {
    try {
      await ctx.telegram.sendMessage(
        `@${username}`,
        '🎲 Игра начинается! Приготовьтесь!'
      );
    } catch (err) {
      console.log(`Не удалось отправить сообщение ${username}: ${err.description || err}`);
    }
  });

  ctx.reply(`✅ Игра будет начата для ${data.players.length} игроков`);
});

// ======================

bot.launch();
console.log('🤖 Бот запущен с админскими командами');

// Корректное завершение
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
