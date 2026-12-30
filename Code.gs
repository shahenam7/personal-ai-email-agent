// =========================================================================
// Personal Free AI Email Agent (Google Apps Script + Gemini + Telegram)
// =========================================================================

const CONFIG = {
  GEMINI_API_KEY: 'YOUR_GEMINI_API_KEY',
  TELEGRAM_BOT_TOKEN: 'YOUR_TELEGRAM_BOT_TOKEN',
  TELEGRAM_CHAT_ID: 'YOUR_TELEGRAM_CHAT_ID',
  WEB_APP_URL: 'AFTER_DEPLOY_ENTER_YOUR_WEB_APP_URL',
  GEMINI_MODEL: 'gemini-3.5-flash-lite'
};

// =========================================================================
// Gmail + Gemini + Telegram একসাথে টেস্ট করার ফাংশন
// =========================================================================
function testSetup() {
  if (!CONFIG.GEMINI_API_KEY || CONFIG.GEMINI_API_KEY.indexOf('এখানে_') === 0) {
    throw new Error('আগে ৬ নম্বর লাইনে তোমার আসল GEMINI_API_KEY বসিয়ে Save করো!');
  }
  if (!CONFIG.TELEGRAM_BOT_TOKEN || CONFIG.TELEGRAM_BOT_TOKEN.indexOf('এখানে_') === 0) {
    throw new Error('আগে ৭ নম্বর লাইনে তোমার আসল TELEGRAM_BOT_TOKEN বসিয়ে Save করো!');
  }

  const unreadCount = GmailApp.getInboxUnreadCount();
  const aiCheck = callGeminiJson('Return valid JSON only: {"ok": true}');
  Logger.log('Gemini check: ' + JSON.stringify(aiCheck));

  const msg =
    '✅ <b>অভিনন্দন! সবগুলো কানেকশন ১০০% সফল হয়েছে।</b>\n\n' +
    '📧 Gmail সংযোগ: ঠিক আছে (অপঠিত মেইল: <b>' + unreadCount + ' টি</b>)\n' +
    '🤖 Gemini AI সংযোগ: ঠিক আছে\n' +
    '💬 Telegram বট সংযোগ: ঠিক আছে\n\n' +
    '👉 এবার ধাপ ৫ অনুসরণ করে Web App Deploy ও setupWebhook রান করো।';

  const tgRes = sendTelegram(msg);
  if (!tgRes || !tgRes.ok) {
    throw new Error('Telegram Error: ' + JSON.stringify(tgRes));
  }
  Logger.log('All 3 connections verified successfully!');
}

// =========================================================================
// Telegram Webhook সেট করার ফাংশন (Deploy-এর পর একবার Run করবে)
// =========================================================================
function setupWebhook() {
  const webUrl = String(CONFIG.WEB_APP_URL || '').trim();
  if (!webUrl || !webUrl.startsWith('https://')) {
    throw new Error('আগে ৯ নম্বর লাইনে সঠিক WEB_APP_URL বসিয়ে Save করো!');
  }

  const res = fetchTelegram('setWebhook', {
    url: webUrl,
    drop_pending_updates: true
  });
  Logger.log('setWebhook response: ' + JSON.stringify(res));

  if (!res || !res.ok) {
    throw new Error('Webhook সেট করা যায়নি: ' + JSON.stringify(res));
  }

  sendTelegram(
    '🚀 <b>Webhook সফলভাবে কানেক্ট হয়েছে!</b>\n\n' +
    'এখন তুমি এখানে সরাসরি মেসেজ লিখে মেইল ড্রাফট করতে পারবে। সাহায্য দেখতে /help লেখো।'
  );
}

// =========================================================================
// জরুরি অফ-সুইচ: কখনো বট বন্ধ করতে চাইলে এটি সিলেক্ট করে Run চাপবে
// =========================================================================
function stopWebhook() {
  const res = fetchTelegram('deleteWebhook', { drop_pending_updates: true });
  Logger.log('stopWebhook response: ' + JSON.stringify(res));
}

// =========================================================================
// অটোমেটিক নতুন মেইল চেক, অর্গানাইজ ও নোটিফিকেশন (Trigger)
// =========================================================================
function checkNewEmails() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;

  try {
    const checkedLabel = getOrCreateLabel('AI-Checked');
    const threads = GmailApp.search('in:inbox is:unread newer_than:1d -label:AI-Checked', 0, 5);
    if (threads.length === 0) return;

    const badgeMap = {
      Urgent: '🔴 জরুরি (Urgent)',
      Work: '💼 অফিস/কাজ (Work)',
      Finance: '💰 ব্যাংক/লেনদেন (Finance)',
      Personal: '👤 ব্যক্তিগত (Personal)',
      Promotions: '📢 বিজ্ঞাপন/আপডেট (Promotions)'
    };
    const validCategories = ['Urgent', 'Work', 'Finance', 'Personal', 'Promotions'];

    for (let i = 0; i < threads.length; i++) {
      const thread = threads[i];
      try {
        const messages = thread.getMessages();
        const latestMsg = messages[messages.length - 1];

        const from = latestMsg.getFrom() || 'অজানা প্রেরক';
        const subject = latestMsg.getSubject() || '(সাবজেক্ট নেই)';
        const bodySnippet = (latestMsg.getPlainBody() || '').substring(0, 1200);

        const prompt =
          'তুমি একজন স্মার্ট পার্সোনাল ইমেইল অ্যাসিস্ট্যান্ট। নিচের ইমেইলটি পড়ে শুধু JSON ফরম্যাটে উত্তর দাও।\n' +
          'ফিল্ডগুলো হবে:\n' +
          '1. "category": অবশ্যই এই ৫টির যেকোনো একটি হবে: "Urgent", "Work", "Finance", "Personal", "Promotions"\n' +
          '2. "summary": ১ থেকে ২ লাইনে সহজ বাংলায় মেইলটির মূল কথা\n\n' +
          'From: ' + from + '\n' +
          'Subject: ' + subject + '\n' +
          'Body:\n' + bodySnippet;

        const aiResult = callGeminiJson(prompt);
        const category = validCategories.includes(aiResult.category) ? aiResult.category : 'Personal';
        const summary = aiResult.summary || 'সারসংক্ষেপ তৈরি করা যায়নি।';

        thread.addLabel(getOrCreateLabel('AI/' + category));
        thread.addLabel(checkedLabel);

        const notification =
          '📩 <b>নতুন ইমেইল এসেছে</b>\n' +
          '🏷️ ক্যাটাগরি: ' + (badgeMap[category] || category) + '\n' +
          '👤 প্রেরক: ' + escapeHtml(from) + '\n' +
          '📌 বিষয়: ' + escapeHtml(subject) + '\n\n' +
          '📝 <b>সারসংক্ষেপ:</b>\n' + escapeHtml(summary);

        sendTelegram(notification);
      } catch (err) {
        Logger.log('Email processing error: ' + err.message);
      }
    }
  } finally {
    try { lock.releaseLock(); } catch (e) { }
  }
}

// =========================================================================
// Telegram থেকে আসা মেসেজ ও কনফার্মেশন বাটন হ্যান্ডলার (রিপিট-প্রুফ)
// =========================================================================
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return HtmlService.createHtmlOutput('OK');
    }

    const update = JSON.parse(e.postData.contents);

    // ডাবল লক: একই মেসেজ বা বাটন ক্লিক কখনোই দুবার প্রসেস হবে না
    if (isDuplicateUpdate(update.update_id)) {
      return HtmlService.createHtmlOutput('OK');
    }

    if (update.callback_query) {
      handleButtonClick(update.callback_query);
      return HtmlService.createHtmlOutput('OK');
    }

    if (update.message && update.message.text) {
      handleUserMessage(update.message);
      return HtmlService.createHtmlOutput('OK');
    }
  } catch (err) {
    Logger.log('doPost error: ' + err.message);
    try {
      sendTelegram('⚠️ একটি সমস্যা হয়েছে:\n<code>' + escapeHtml(err.message) + '</code>');
    } catch (e2) { }
  }
  return HtmlService.createHtmlOutput('OK');
}

function isDuplicateUpdate(updateId) {
  if (!updateId) return false;
  const idStr = String(updateId);
  const lock = LockService.getScriptLock();

  try {
    lock.waitLock(5000);
    const cache = CacheService.getScriptCache();
    if (cache.get('upd_' + idStr)) return true;

    const props = PropertiesService.getScriptProperties();
    const recent = (props.getProperty('PROCESSED_UPDATES') || '').split(',').filter(Boolean);
    if (recent.indexOf(idStr) !== -1) return true;

    cache.put('upd_' + idStr, '1', 21600);
    recent.push(idStr);
    props.setProperty('PROCESSED_UPDATES', recent.slice(-30).join(','));
    return false;
  } finally {
    try { lock.releaseLock(); } catch (e) { }
  }
}

function handleUserMessage(msg) {
  // প্রাইভেসি লক: শুধু তোমার Chat ID থেকেই কমান্ড গ্রহণ করবে
  if (String(msg.chat.id) !== String(CONFIG.TELEGRAM_CHAT_ID)) return;

  const text = msg.text.trim();

  if (text === '/start' || text === '/help') {
    sendTelegram(
      '🤖 <b>তোমার পার্সোনাল AI ইমেইল এজেন্ট প্রস্তুত!</b>\n\n' +
      'যেভাবে ব্যবহার করবে:\n' +
      '✍️ <b>মেইল ড্রাফট করতে:</b> সরাসরি লেখো—\n' +
      '<i>"rahim@gmail.com কে আগামীকাল ছুটির আবেদন লিখে দাও"</i>\n\n' +
      '📥 /unread — সর্বশেষ ৫টি অপঠিত মেইল দেখতে\n' +
      '📝 /drafts — তোমার সেভ করা ড্রাফটগুলোর তালিকা দেখতে\n\n' +
      '🔒 <i>নিরাপত্তা: তুমি কনফার্ম বাটনে চাপ না দেওয়া পর্যন্ত কোনো মেইল পাঠানো হবে না।</i>'
    );
    return;
  }

  if (text === '/unread') {
    const threads = GmailApp.search('in:inbox is:unread', 0, 5);
    if (threads.length === 0) {
      sendTelegram('🎉 দারুণ! তোমার ইনবক্সে কোনো অপঠিত মেইল নেই।');
      return;
    }
    let reply = '📥 <b>সর্বশেষ অপঠিত মেইলসমূহ:</b>\n\n';
    threads.forEach(function (t, idx) {
      const m = t.getMessages()[t.getMessages().length - 1];
      reply +=
        (idx + 1) + '. <b>' + escapeHtml(m.getSubject() || '(সাবজেক্ট নেই)') + '</b>\n' +
        '   প্রেরক: ' + escapeHtml(m.getFrom()) + '\n\n';
    });
    sendTelegram(reply);
    return;
  }

  if (text === '/drafts') {
    const drafts = GmailApp.getDrafts();
    if (drafts.length === 0) {
      sendTelegram('📂 বর্তমানে তোমার Gmail-এ কোনো ড্রাফট সেভ করা নেই।');
      return;
    }
    let reply = '📝 <b>বর্তমান Gmail ড্রাফটসমূহ (সর্বোচ্চ ৫টি):</b>\n\n';
    drafts.slice(0, 5).forEach(function (d, idx) {
      const m = d.getMessage();
      reply +=
        (idx + 1) + '. <b>' + escapeHtml(m.getSubject() || '(সাবজেক্ট নেই)') + '</b>\n' +
        '   প্রাপক: ' + escapeHtml(m.getTo() || '(নির্ধারিত নয়)') + '\n\n';
    });
    sendTelegram(reply);
    return;
  }

  sendTelegram('⏳ তোমার নির্দেশনা অনুযায়ী মেইল ড্রাফট তৈরি করা হচ্ছে...');

  const prompt =
    'তুমি একজন দক্ষ ইমেইল লেখক। ইউজারের নির্দেশনা পড়ে একটি মার্জিত ও পরিষ্কার ইমেইল ড্রাফট তৈরি করো এবং শুধুমাত্র JSON আউটপুট দাও।\n' +
    'JSON ফিল্ডগুলো হবে:\n' +
    '1. "to": প্রাপকের ইমেইল ঠিকানা (না থাকলে ফাঁকা স্ট্রিং "" দাও)\n' +
    '2. "subject": ইমেইলের উপযুক্ত সাবজেক্ট\n' +
    '3. "body": ইমেইলের মূল লেখা (ইউজার বাংলায় চাইলে বাংলায়, ইংরেজিতে চাইলে ইংরেজিতে লেখো)\n\n' +
    'ইউজারের নির্দেশনা:\n' + text;

  const aiDraft = callGeminiJson(prompt);
  const to = String(aiDraft.to || '').trim();
  const subject = String(aiDraft.subject || 'No Subject').trim();
  const body = String(aiDraft.body || '').trim();

  if (!to || to.indexOf('@') === -1) {
    sendTelegram(
      '❗ প্রাপকের ইমেইল ঠিকানা পাওয়া যায়নি।\n' +
      'অনুগ্রহ করে ইমেইল ঠিকানাসহ আবার লেখো, যেমন:\n' +
      '<i>example@gmail.com কে কালকের মিটিংয়ের সময় জানিয়ে মেইল লেখো</i>'
    );
    return;
  }

  // শুধু Gmail Draft সেভ হবে—তোমার কনফার্মেশন ছাড়া কখনোই send() হবে না
  const draft = GmailApp.createDraft(to, subject, body);
  const shortKey = 'DR_' + Date.now();
  PropertiesService.getScriptProperties().setProperty(shortKey, draft.getId());

  const previewBody = body.length > 2500 ? body.substring(0, 2500) + '...' : body;
  const previewText =
    '📝 <b>ড্রাফট তৈরি ও Gmail-এ সেভ হয়েছে!</b>\n' +
    '━━━━━━━━━━━━━━━\n' +
    '<b>প্রাপক:</b> ' + escapeHtml(to) + '\n' +
    '<b>বিষয়:</b> ' + escapeHtml(subject) + '\n\n' +
    escapeHtml(previewBody) + '\n' +
    '━━━━━━━━━━━━━━━\n' +
    '⚠️ <i>মেইলটি এখনো পাঠানো হয়নি। পাঠাতে নিচের কনফার্ম বাটনে চাপো।</i>';

  const buttons = {
    inline_keyboard: [
      [
        { text: '✅ কনফার্ম করে পাঠাও', callback_data: 'send:' + shortKey },
        { text: '🗑️ বাতিল ও ডিলিট করো', callback_data: 'del:' + shortKey }
      ]
    ]
  };

  sendTelegram(previewText, buttons);
}

function handleButtonClick(cb) {
  if (String(cb.message.chat.id) !== String(CONFIG.TELEGRAM_CHAT_ID)) return;

  const parts = (cb.data || '').split(':');
  const action = parts[0];
  const shortKey = parts[1];

  const props = PropertiesService.getScriptProperties();
  const draftId = props.getProperty(shortKey);

  if (!draftId) {
    answerCallbackQuery(cb.id, 'এই ড্রাফটটি আগেই পাঠানো বা ডিলিট করা হয়েছে।');
    return;
  }

  const draft = GmailApp.getDraft(draftId);
  props.deleteProperty(shortKey);

  if (!draft) {
    answerCallbackQuery(cb.id, 'Gmail-এ এই ড্রাফটটি আর খুঁজে পাওয়া যায়নি।');
    return;
  }

  const originalHtml = escapeHtml(cb.message.text || '');

  if (action === 'send') {
    draft.send();
    answerCallbackQuery(cb.id, '✅ মেইল সফলভাবে পাঠানো হয়েছে!');
    editTelegramMessage(
      cb.message.chat.id,
      cb.message.message_id,
      originalHtml + '\n\n✅ <b>স্ট্যাটাস: তোমার কনফার্মেশনে মেইলটি সফলভাবে পাঠানো হয়েছে।</b>'
    );
  } else if (action === 'del') {
    draft.deleteDraft();
    answerCallbackQuery(cb.id, '🗑️ ড্রাফট ডিলিট করা হয়েছে।');
    editTelegramMessage(
      cb.message.chat.id,
      cb.message.message_id,
      originalHtml + '\n\n🗑️ <b>স্ট্যাটাস: ড্রাফটটি বাতিল ও Gmail থেকে ডিলিট করা হয়েছে।</b>'
    );
  }
}

// =========================================================================
// হেল্পার ফাংশনসমূহ (Gemini API + অটো-রিট্রাই Telegram API + Gmail Labels)
// =========================================================================
function callGeminiJson(prompt) {
  const models = [CONFIG.GEMINI_MODEL, 'gemini-3.8-flash'];
  let lastError = '';

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    const url =
      'https://generativelanguage.googleapis.com/v1beta/models/' +
      model +
      ':generateContent';

    const payload = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json'
      }
    };

    const res = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      headers: { 'x-goog-api-key': String(CONFIG.GEMINI_API_KEY).trim() },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });

    const code = res.getResponseCode();
    const body = res.getContentText();

    if (code === 200) {
      const data = JSON.parse(body);
      if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) {
        throw new Error('Gemini খালি উত্তর দিয়েছে, অনুগ্রহ করে আবার চেষ্টা করো।');
      }
      const rawText = data.candidates[0].content.parts[0].text;
      const cleaned = rawText.replace(/```json|```/g, '').trim();
      return JSON.parse(cleaned);
    }

    lastError = 'Gemini API Error (' + code + ' / ' + model + '): ' + body.substring(0, 200);
    if (code !== 429 && code !== 503) break;
  }

  throw new Error(lastError);
}

function fetchTelegram(method, payload) {
  const url = 'https://api.telegram.org/bot' + String(CONFIG.TELEGRAM_BOT_TOKEN).trim() + '/' + method;
  let lastErr = null;

  // সাময়িক নেটওয়ার্ক এরর এলে নিজেই ৩ বার চেষ্টা করবে
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify(payload || {}),
        muteHttpExceptions: true
      });
      return JSON.parse(res.getContentText() || '{}');
    } catch (err) {
      lastErr = err;
      if (attempt < 3) Utilities.sleep(1500);
    }
  }

  throw lastErr;
}

function sendTelegram(htmlText, replyMarkup) {
  const payload = {
    chat_id: CONFIG.TELEGRAM_CHAT_ID,
    text: htmlText,
    parse_mode: 'HTML'
  };
  if (replyMarkup) payload.reply_markup = replyMarkup;
  return fetchTelegram('sendMessage', payload);
}

function editTelegramMessage(chatId, messageId, htmlText) {
  return fetchTelegram('editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text: htmlText,
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard: [] }
  });
}

function answerCallbackQuery(callbackQueryId, text) {
  return fetchTelegram('answerCallbackQuery', {
    callback_query_id: callbackQueryId,
    text: text
  });
}

function getOrCreateLabel(labelName) {
  return GmailApp.getUserLabelByName(labelName) || GmailApp.createLabel(labelName);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
