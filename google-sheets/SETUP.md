# Connect the quiz form to a Google Sheet (about 5 minutes)

Use the Google account that should own the leads (ideally a business account, not a personal one).

1. Go to https://sheets.new and name the sheet, e.g. **Closet Experts – Leads**.
2. In the sheet: **Extensions → Apps Script**.
3. Delete the sample code, paste everything from `Code.gs` (this folder), and click **Save**.
4. Optional: put an email in `NOTIFY_EMAIL` to get an email alert for every new lead.
5. In the function dropdown at the top, choose **setup** and click **Run**.
   Google asks for permission: **Review permissions → your account → Advanced → Go to (project) → Allow**.
   This is your own script, so the "unverified app" warning is expected. A **Leads** tab with Arabic headers appears in the sheet.
6. Click **Deploy → New deployment** → gear icon → **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone** (needed so website visitors can submit, they can only add rows, never read the sheet)
   - Click **Deploy** and copy the **Web app URL** (ends in `/exec`).
7. Send that URL to Claude, or paste it into `index.html`:
   `const LEAD_ENDPOINT = "https://script.google.com/macros/s/…/exec";`

## Changing the script later
After editing `Code.gs`: **Deploy → Manage deployments → pencil icon → Version: New version → Deploy**.
The URL stays the same. (Creating a *new deployment* instead gives a new URL that you would have to paste again.)

## What protects the sheet
- Visitors can only append a row; the sheet itself stays private to you.
- Phone must be a Saudi mobile (05XXXXXXXX), name 2–60 characters, city from the list, or the row is rejected.
- A hidden "website" field and a minimum time on page filter out most bots.
- The same phone number within 10 minutes is saved once (stops double submits).
- More than 30 submissions in one minute are ignored (flood guard).
- Cell values can never start with `=`, `+`, `-` or `@`, so nobody can inject formulas into the sheet.

## Meta Conversions API (free, optional but recommended)
The script also sends every lead to Meta from Google's servers, so leads are counted even when the browser pixel is blocked (iPhone privacy, ad blockers). It uses the same `lead_id` as the pixel, so Meta counts each lead once.

1. Meta Events Manager → your pixel → Settings → **Set up direct integration** → **Generate access token**. Copy it.
2. Apps Script → **Project Settings** (gear icon) → **Script properties** → **Add script property**:
   - Property: `META_CAPI_TOKEN`
   - Value: the token
   Never paste the token into `index.html`, GitHub or a chat.
3. Run **setup** once more (it asks for the new "connect to an external service" permission), then **Deploy → Manage deployments → pencil → New version → Deploy**.
4. Optional test: in Events Manager → **Test events** copy the test code (e.g. `TEST12345`), add it as script property `META_TEST_EVENT_CODE`, submit the form, check the event appears as "Server", then delete that property.

The **CAPI** column in the sheet shows `ok` when Meta accepted the lead, `off` if no token is set, or the error message.

## Telegram alert for every new lead (free)
1. In Telegram, open **@BotFather** → `/newbot` → give it a name (e.g. "Closet Experts Leads") and a username ending in `bot`. Copy the token it gives you.
2. Create a Telegram group, add the owner and the sales team, then add the bot to the group. Send any message in the group (e.g. "test").
3. Apps Script → Project Settings → Script properties → add `TELEGRAM_BOT_TOKEN` = the token.
4. In the editor, choose **findTelegramChatId** in the function menu → Run. It saves `TELEGRAM_CHAT_ID` for you.
5. Choose **testTelegram** → Run. A sample lead should appear in the group.
6. Deploy → Manage deployments → pencil → New version → Deploy.
