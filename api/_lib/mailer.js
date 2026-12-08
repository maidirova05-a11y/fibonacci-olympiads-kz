'use strict';
// Outgoing mail for the results cabinet. Production: Resend REST API (RESEND_API_KEY + MAIL_FROM).
// Local development without a key: the letter is printed to the console and appended to .data/dev-mail.log.
const fs = require('node:fs');
const path = require('node:path');

const TIMEOUT_MS = 6000;
const SITE = 'https://fibonacci-olympiads.kz/results';

const TEXT = {
  ru: {
    subject: 'Пароль для входа в личный кабинет — Fibonacci Maths & Robot Olympiad',
    hi: 'Здравствуйте!',
    body: 'Вы запросили доступ к результатам олимпиады Fibonacci Maths & Robot Olympiad.',
    login: 'Логин',
    pass: 'Пароль',
    hint: 'Пароль действует 48 часов. Войдите с ним на странице результатов, затем при желании задайте свой пароль в личном кабинете.',
    btn: 'Открыть результаты',
    ignore: 'Если вы не запрашивали пароль, просто проигнорируйте письмо: ваш текущий пароль продолжит работать.',
  },
  kk: {
    subject: 'Жеке кабинетке кіру құпиясөзі — Fibonacci Maths & Robot Olympiad',
    hi: 'Сәлеметсіз бе!',
    body: 'Сіз Fibonacci Maths & Robot Olympiad нәтижелеріне қол жеткізуді сұрадыңыз.',
    login: 'Логин',
    pass: 'Құпиясөз',
    hint: 'Құпиясөз 48 сағат жарамды. Нәтижелер бетінде осы құпиясөзбен кіріңіз, кейін жеке кабинетте өз құпиясөзіңізді қоюға болады.',
    btn: 'Нәтижелерді ашу',
    ignore: 'Егер сіз құпиясөз сұрамаған болсаңыз, бұл хатты елемеңіз: қазіргі құпиясөзіңіз жұмыс істей береді.',
  },
  en: {
    subject: 'Your sign-in password — Fibonacci Maths & Robot Olympiad',
    hi: 'Hello!',
    body: 'You requested access to the Fibonacci Maths & Robot Olympiad results.',
    login: 'Login',
    pass: 'Password',
    hint: 'The password is valid for 48 hours. Sign in with it on the results page; you can then set your own password in your account.',
    btn: 'Open results',
    ignore: 'If you did not request a password, just ignore this e-mail: your current password keeps working.',
  },
};

// "Results are published" letter (scripts/send-codes.mjs): the same login/password block, other wording.
const READY = {
  ru: {
    pass: 'Код для входа',
    subject: 'Результаты олимпиады Fibonacci и код для входа',
    body: 'Опубликованы результаты олимпиады Fibonacci Maths & Robot Olympiad. Посмотреть балл и скачать сертификат участника можно в личном кабинете на сайте.',
    hint: 'Код действует 48 часов. Если он истёк, введите вашу почту на странице результатов, и мы пришлём новый.',
    ignore: 'Письмо отправлено на почту, указанную при регистрации участника олимпиады.',
  },
  kk: {
    pass: 'Кіру коды',
    subject: 'Fibonacci олимпиадасының нәтижелері және кіру коды',
    body: 'Fibonacci Maths & Robot Olympiad олимпиадасының нәтижелері жарияланды. Ұпайды көру және қатысушы сертификатын жүктеу үшін сайттағы жеке кабинетке кіріңіз.',
    hint: 'Код 48 сағат жарамды. Мерзімі өтсе, нәтижелер бетінде поштаңызды енгізіңіз, біз жаңасын жібереміз.',
    ignore: 'Хат олимпиадаға қатысушыны тіркеу кезінде көрсетілген поштаға жіберілді.',
  },
  en: {
    pass: 'Sign-in code',
    subject: 'Fibonacci Maths & Robot Olympiad results and your sign-in code',
    body: 'The Fibonacci Maths & Robot Olympiad results are published. Sign in to your account on the website to see the score and download the participation certificate.',
    hint: 'The code is valid for 48 hours. If it has expired, enter your e-mail on the results page and we will send a new one.',
    ignore: 'This e-mail was sent to the address given when the participant registered for the olympiad.',
  },
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function passwordLetter(email, password, lang, opts = {}) {
  const base = TEXT[lang] || TEXT.ru;
  const t = opts.ready ? { ...base, ...(READY[lang] || READY.ru) } : base;
  // No e-mail in the link: page URLs end up in analytics.
  const url = SITE + '?lang=' + (TEXT[lang] ? lang : 'ru');
  const text = [t.hi, '', t.body, '', `${t.login}: ${email}`, `${t.pass}: ${password}`, '', t.hint, url, '', t.ignore].join('\n');
  const html = `<!doctype html><html><body style="margin:0;background:#F4F2EF;font-family:Arial,Helvetica,sans-serif;color:#0E0E0E">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<div style="background:#fff;border:1px solid #E6E1DA;border-radius:16px;padding:28px">
<p style="margin:0 0 6px;font-size:13px;color:#6E6860">Fibonacci Maths &amp; Robot Olympiad</p>
<p style="margin:0 0 14px;font-size:16px">${esc(t.hi)}</p>
<p style="margin:0 0 18px;font-size:15px;line-height:1.5">${esc(t.body)}</p>
<table style="border-collapse:collapse;margin:0 0 18px;font-size:15px">
<tr><td style="padding:4px 14px 4px 0;color:#6E6860">${esc(t.login)}</td><td style="padding:4px 0;font-weight:bold">${esc(email)}</td></tr>
<tr><td style="padding:4px 14px 4px 0;color:#6E6860">${esc(t.pass)}</td><td style="padding:4px 0;font-weight:bold;font-size:24px;letter-spacing:.2em">${esc(password)}</td></tr>
</table>
<p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#6E6860">${esc(t.hint)}</p>
<a href="${esc(url)}" style="display:inline-block;background:#E1001B;color:#fff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:10px">${esc(t.btn)}</a>
<p style="margin:22px 0 0;font-size:12px;color:#6E6860">${esc(t.ignore)}</p>
</div></div></body></html>`;
  return { subject: t.subject, text, html };
}

async function send(cfg, to, letter) {
  if (cfg.dev) {
    const line = `\n=== ${new Date().toISOString()} → ${to}\n${letter.subject}\n${letter.text}\n`;
    console.log('[dev mail]' + line);
    try {
      const f = path.join(__dirname, '..', '..', '.data', 'dev-mail.log');
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.appendFileSync(f, line);
    } catch {}
    return { id: 'dev' };
  }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + cfg.resendKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: cfg.from, to: [to], subject: letter.subject, text: letter.text, html: letter.html }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.id) {
    const e = new Error(`mail: ${r.status} ${data.name || ''}`.trim());
    e.mailStatus = r.status;
    throw e;
  }
  return data;
}

module.exports = { passwordLetter, send };
