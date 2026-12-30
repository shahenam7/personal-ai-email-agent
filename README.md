# Personal AI Email Agent (Human-in-the-Loop Automation)

![Platform](https://img.shields.io/badge/Platform-Google%20Apps%20Script-4285F4?style=flat&logo=google)
![AI](https://img.shields.io/badge/AI-Gemini%20API-8E75B2?style=flat&logo=googlegemini)
![Interface](https://img.shields.io/badge/Interface-Telegram%20Bot%20API-26A5E4?style=flat&logo=telegram)
![Cost](https://img.shields.io/badge/Cost-100%25%20Free%20%26%20Serverless-16a34a?style=flat)

A **100% free, serverless personal AI email assistant** built with **Google Apps Script**, **Gemini API**, and **Telegram Bot API**. It automatically organizes incoming Gmail threads, delivers instant Bangla summaries, and drafts emails from natural-language prompts—while enforcing a strict **human-in-the-loop confirmation lock** so no email is ever sent without explicit manual approval.

---

## Key Features

- **Human-in-the-Loop Email Drafting:** Send a natural-language prompt (in Bangla or English) via Telegram. The agent generates a polished email, saves it directly to **Gmail Drafts**, and sends a preview with **Confirm & Send** and **Cancel & Delete** inline buttons.
- **Automated Inbox Organizer:** Runs on a scheduled time-driven trigger (`checkNewEmails`) to scan unread emails, categorize them with Gmail labels (`AI/Urgent`, `AI/Work`, `AI/Finance`, `AI/Personal`, `AI/Promotions`), and send concise Bangla summaries to Telegram.
- **Privacy & Single-User Lock:** Restricted strictly to a single authorized `TELEGRAM_CHAT_ID`. All processing runs inside the owner's own Google account with zero third-party database storage.
- **Loop-Proof & Reliable Webhook:** Uses `HtmlService` responses with a double-lock deduplication mechanism (`CacheService` + `PropertiesService` + `LockService`) to prevent duplicate Telegram webhook deliveries, plus automatic 3x network retries and model fallback.
- **One-Click Kill Switch:** Includes a built-in `stopWebhook()` function to instantly disconnect the Telegram webhook whenever needed.

---

## How It Works

```text
Incoming Email (Gmail)
   └──► Time-Driven Trigger (checkNewEmails)
           └──► Gemini API (Categorize + Summarize in Bangla)
                   ├──► Apply Gmail Label (AI/Urgent, AI/Work, etc.)
                   └──► Send Instant Notification to Telegram

Telegram Prompt ("Email rahim@gmail.com about tomorrow's leave")
   └──► Apps Script Web App (doPost + Chat ID Lock + Deduplication)
           └──► Gemini API (Generate Structured JSON Email)
                   └──► Save to Gmail Drafts (Never auto-sent)
                           └──► Telegram Preview with Inline Buttons
                                   ├──► [Confirm & Send] ──► Sends Draft
                                   └──► [Cancel & Delete] ──► Deletes Draft
```

---

## Tech Stack

| Component | Technology | Purpose |
| :--- | :--- | :--- |
| **Backend & Automation** | Google Apps Script (JavaScript) | Serverless hosting, Gmail integration, time-driven triggers |
| **AI Engine** | Google Gemini API (`gemini-3.5-flash-lite` / `gemini-3.8-flash`) | Email classification, Bangla summarization, JSON-structured drafting |
| **User Interface** | Telegram Bot API (Webhooks + Inline Keyboards) | Mobile/desktop chat control, alerts, and approval buttons |
| **Email Client** | Gmail (`GmailApp`) | Reading inbox, creating/applying labels, managing drafts, sending |

---

## Bot Commands

- `/start` or `/help` — View usage instructions and safety rules
- `/unread` — List the 5 most recent unread inbox emails
- `/drafts` — List up to 5 currently saved Gmail drafts
- **Any plain text message** — Draft an email (include the recipient's email address in your prompt)

---

## Quick Setup Guide

1. **Get a Free Gemini API Key:** Create an API key at [Google AI Studio](https://aistudio.google.com/).
2. **Create a Telegram Bot:** Message `@BotFather` to create a bot and copy the **Bot Token**. Start a chat with your new bot and get your numeric **Chat ID** via `@userinfobot`.
3. **Create an Apps Script Project:** Open [script.google.com](https://script.google.com), create a new project, paste the contents of `Code.gs`, and fill in `GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`, and `TELEGRAM_CHAT_ID` inside `CONFIG`.
4. **Authorize & Test:** Select `testSetup` from the function dropdown and click **Run** to authorize Gmail/external access and verify Gmail, Gemini, and Telegram connectivity in one click.
5. **Deploy & Connect Webhook:**
   - Click **Deploy → New deployment → Web app** (`Execute as: Me`, `Who has access: Anyone`).
   - Copy the generated Web App URL into `CONFIG.WEB_APP_URL` and save (`Cmd/Ctrl + S`).
   - Select `setupWebhook` and click **Run**.
6. **Enable Automated Organizing:** Go to **Triggers → + Add Trigger**, select `checkNewEmails`, choose **Time-driven → Minutes timer** (e.g., every 5–15 minutes), and click **Save**.

---

## Security Notes

- Never commit real API keys, bot tokens, or personal Web App URLs to a public repository.
- To pause or disconnect the bot at any time, run `stopWebhook()` in Apps Script and delete the `checkNewEmails` trigger.

---

## Author

## Author

**Shah Enam Ahmed**  
GitHub: [@shahenam7](https://github.com/shahenam7)  
LinkedIn: [Shah Enam Ahmed](https://www.linkedin.com/in/shahenam7)

