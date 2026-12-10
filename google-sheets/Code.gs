/**
 * Closet Experts — landing page leads → Google Sheet
 * Paste this whole file into Extensions → Apps Script of the leads sheet.
 * Setup steps: see SETUP.md next to this file.
 */

const SHEET_NAME = 'Leads';
const NOTIFY_EMAIL = '';            // optional: an email to alert on every new lead, e.g. 'sales@theclosetexperts.com'
const MAX_PER_MINUTE = 30;          // flood guard: extra submissions in the same minute are ignored

// Meta Conversions API (server-side Lead event). The access token is NOT stored here:
// Apps Script → Project Settings (gear) → Script properties → add META_CAPI_TOKEN.
// Optional while testing: add META_TEST_EVENT_CODE (from Events Manager → Test events), remove it after.
const META_PIXEL_ID = '3135372010144745';
const GRAPH_VERSION = 'v24.0';

// Telegram alert on every new lead. Also stored in Script properties (not here):
// TELEGRAM_BOT_TOKEN (from @BotFather) and TELEGRAM_CHAT_ID (run findTelegramChatId once to get it).

const COLUMNS = [
  ['submitted_at', 'التاريخ'],
  ['name', 'الاسم'],
  ['phone', 'الجوال'],
  ['city', 'المدينة'],
  ['lead_score', 'تقييم العميل'],
  ['neighborhood', 'الحي'],
  ['services', 'الخدمات'],
  ['rooms', 'عدد الغرف'],
  ['plans', 'المخطط / المقاسات'],
  ['style', 'الستايل'],
  ['timing', 'موعد التنفيذ'],
  ['utm_source', 'utm_source'],
  ['utm_medium', 'utm_medium'],
  ['utm_campaign', 'utm_campaign'],
  ['utm_content', 'utm_content'],
  ['utm_term', 'utm_term'],
  ['fbclid', 'fbclid'],
  ['gclid', 'gclid'],
  ['ttclid', 'ttclid'],
  ['ScCid', 'ScCid'],
  ['page', 'الصفحة'],
  ['lead_id', 'lead_id'],
  ['capi', 'CAPI'],
];
const CITIES = ['الرياض', 'جدة', 'مدينة أخرى'];

function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Spam checks (bots fill the hidden "website" field or submit instantly)
    if (d.website) return reply_(true);
    if (Number(d.elapsed_s) < 3) return reply_(true);

    const phone = String(d.phone || '').replace(/\D/g, '');
    const name = String(d.name || '').trim();
    if (!/^05\d{8}$/.test(phone) || name.length < 2 || name.length > 60 || CITIES.indexOf(d.city) < 0) {
      return reply_(false, 'invalid');
    }

    const cache = CacheService.getScriptCache();
    // Same phone within 10 minutes = duplicate (double-click / retry)
    if (cache.get('p' + phone)) return reply_(true);
    // Flood guard
    const minuteKey = 'm' + Math.floor(Date.now() / 60000);
    const count = Number(cache.get(minuteKey) || 0) + 1;
    cache.put(minuteKey, String(count), 120);
    if (count > MAX_PER_MINUTE) return reply_(false, 'busy');

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const sheet = getSheet_();
      d.capi = sendCapi_(d, phone, name);
      d.phone = "'" + phone;  // apostrophe = store as text so the leading 0 is kept (hidden in the sheet)
      d.name = name;
      d.submitted_at = Utilities.formatDate(new Date(), 'Asia/Riyadh', 'yyyy-MM-dd HH:mm');
      sheet.appendRow(COLUMNS.map(c => clean_(d[c[0]])));
    } finally {
      lock.releaseLock();
    }
    cache.put('p' + phone, '1', 600);

    sendTelegram_(d, phone, name);

    if (NOTIFY_EMAIL) {
      MailApp.sendEmail(NOTIFY_EMAIL, 'عميل جديد: ' + name + ' — ' + d.city,
        COLUMNS.map(c => c[1] + ': ' + (d[c[0]] || '')).join('\n'));
    }
    return reply_(true);
  } catch (err) {
    return reply_(false, 'error');
  }
}

// Posts the new lead to the Telegram group. Never blocks or breaks saving the lead.
function sendTelegram_(d, phone, name) {
  try {
    const props = PropertiesService.getScriptProperties();
    const token = props.getProperty('TELEGRAM_BOT_TOKEN');
    const chat = props.getProperty('TELEGRAM_CHAT_ID');
    if (!token || !chat) return;
    const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const intl = '966' + phone.slice(1);
    const hot = { 'ساخن': '🔥', 'دافئ': '🟠', 'بارد': '🔵' }[d.lead_score] || '';
    const lines = [
      '🆕 <b>عميل جديد</b> ' + hot + ' ' + esc(d.lead_score),
      '',
      '👤 <b>الاسم:</b> ' + esc(name),
      '📞 <b>الجوال:</b> <a href="tel:+' + intl + '">' + phone + '</a>',
      '📍 <b>الموقع:</b> ' + esc(d.city) + (d.neighborhood ? ' — ' + esc(d.neighborhood) : ''),
      '🛠 <b>الخدمة:</b> ' + esc(d.services)
    ];
    if (d.rooms) lines.push('🚪 <b>عدد الغرف:</b> ' + esc(d.rooms));
    if (d.plans) lines.push('📐 <b>المخطط:</b> ' + esc(d.plans));
    if (d.timing) lines.push('⏱ <b>موعد البدء:</b> ' + esc(d.timing));
    if (d.utm_source || d.utm_campaign) lines.push('📣 <b>المصدر:</b> ' + esc([d.utm_source, d.utm_campaign].filter(String).join(' / ')));
    lines.push('', '🕒 ' + esc(d.submitted_at));
    UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({
        chat_id: chat, parse_mode: 'HTML', disable_web_page_preview: true, text: lines.join('\n'),
        reply_markup: { inline_keyboard: [[{ text: '💬 واتساب العميل', url: 'https://wa.me/' + intl }]] }
      })
    });
  } catch (err) {}
}

// Run this once from the editor after adding the bot to the group and sending any message there.
// It writes the group's chat id into Script properties for you.
function findTelegramChatId() {
  const token = PropertiesService.getScriptProperties().getProperty('TELEGRAM_BOT_TOKEN');
  if (!token) throw new Error('Add TELEGRAM_BOT_TOKEN in Project Settings → Script properties first.');
  const res = JSON.parse(UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/getUpdates').getContentText());
  const chats = {};
  (res.result || []).forEach(u => {
    const m = u.message || u.my_chat_member || u.channel_post;
    if (m && m.chat && (m.chat.type === 'group' || m.chat.type === 'supergroup')) chats[m.chat.id] = m.chat.title;
  });
  const ids = Object.keys(chats);
  if (!ids.length) throw new Error('No group found. Add the bot to the group, send a message in the group, then run again.');
  PropertiesService.getScriptProperties().setProperty('TELEGRAM_CHAT_ID', ids[ids.length - 1]);
  Logger.log('Saved TELEGRAM_CHAT_ID = ' + ids[ids.length - 1] + ' (' + chats[ids[ids.length - 1]] + ')');
}

// Sends a sample message to check the Telegram setup.
function testTelegram() {
  sendTelegram_({ city: 'الرياض', neighborhood: 'حي الملقا', services: 'غرفة ملابس', rooms: 'غرفة واحدة',
    plans: 'أحتاج خدمة رفع مقاس', timing: 'جاهز أبدأ التصميم الآن', lead_score: 'ساخن',
    submitted_at: Utilities.formatDate(new Date(), 'Asia/Riyadh', 'yyyy-MM-dd HH:mm') }, '0500000000', 'رسالة تجربة');
}

function doGet() {
  return reply_(true, 'Closet Experts lead endpoint is running.');
}

// Sends the Lead to Meta from the server. Same event_id as the browser pixel, so Meta counts it once.
// Returns a short status for the CAPI column: 'ok', 'off' (no token), or the error.
function sendCapi_(d, phone, name) {
  try {
    const props = PropertiesService.getScriptProperties();
    const token = props.getProperty('META_CAPI_TOKEN');
    if (!token) return 'off';
    const h = s => Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)
      .map(b => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
    const CT = { 'الرياض': 'riyadh', 'جدة': 'jeddah' };
    const ud = { ph: [h('966' + phone.slice(1))], country: [h('sa')] };
    if (CT[d.city]) ud.ct = [h(CT[d.city])];
    const fn = String(name || '').trim().split(/\s+/)[0].toLowerCase();
    if (fn) ud.fn = [h(fn)];
    if (d.fbp) ud.fbp = String(d.fbp).slice(0, 200);
    if (d.fbc) ud.fbc = String(d.fbc).slice(0, 600);
    if (d.ua) ud.client_user_agent = String(d.ua).slice(0, 400);
    const body = { data: [{
      event_name: 'Lead',
      event_time: Math.floor(Date.now() / 1000),
      event_id: String(d.lead_id || ''),
      action_source: 'website',
      event_source_url: String(d.page || '').slice(0, 500),
      user_data: ud,
      custom_data: { content_name: 'EOY quiz', content_category: d.city || '' }
    }] };
    const test = props.getProperty('META_TEST_EVENT_CODE');
    if (test) body.test_event_code = test;
    const r = UrlFetchApp.fetch('https://graph.facebook.com/' + GRAPH_VERSION + '/' + META_PIXEL_ID + '/events', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify(Object.assign(body, { access_token: token }))
    });
    return r.getResponseCode() === 200 ? 'ok' : ('err ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 120));
  } catch (err) {
    return 'err ' + String(err).slice(0, 120);
  }
}

// Text only, max 300 chars, and never let a cell start like a formula (=, +, -, @)
function clean_(v) {
  let s = (v === undefined || v === null) ? '' : String(v);
  s = s.replace(/[\u0000-\u001F]/g, ' ').slice(0, 300);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(COLUMNS.map(c => c[1]));
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, COLUMNS.length).setFontWeight('bold').setBackground('#2A0611').setFontColor('#ffffff');
    sh.setRightToLeft(true);
    sh.getRange('C:C').setNumberFormat('@'); // keep the leading 0 in phone numbers
  }
  return sh;
}

function reply_(ok, msg) {
  return ContentService.createTextOutput(JSON.stringify({ ok: ok, msg: msg || '' }))
    .setMimeType(ContentService.MimeType.JSON);
}

// Run this once from the editor to create the header row and approve permissions.
function setup() {
  getSheet_();
}
