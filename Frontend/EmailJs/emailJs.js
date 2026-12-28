document.addEventListener('DOMContentLoaded', () => {
  const byId = id => document.getElementById(id);
  const contact = byId('contactForm');
  const verify = byId('mailVerificationForm');
  const code = byId('mailVerificationCode');
  const back = byId('cancelMailVerification');
  if (!contact || !verify || !code || !back) return;

  const fields = ['name', 'email', 'phone', 'date', 'age', 'richtung', 'textarea'];
  let pending = null;
  let timer;
  let busy = false;

  function status(form, message = '', success = false) {
    const line = form.querySelector('.mail-status');
    line.classList.toggle('success', success);
    line.textContent = message;
  }

  function invalid(field, message) {
    field.setAttribute('aria-invalid', 'true');
    status(field.form, message);
    field.focus();
  }

  for (const form of [contact, verify]) {
    form.addEventListener('input', event => {
      event.target.removeAttribute('aria-invalid');
      status(form);
    });
  }

  function lock(value) {
    busy = value;
    back.disabled = value;
    for (const form of [contact, verify]) {
      const button = form.querySelector('[type=submit]');
      button.disabled = value || (form === verify && !pending);
      form.setAttribute('aria-busy', String(value));
      for (const field of form.querySelectorAll('input,textarea,select')) field.disabled = value;
      button.textContent = form === contact
        ? (value ? 'Code wird angefordert …' : 'Code anfordern')
        : (value ? 'Wird gesendet …' : 'Bestätigen und senden');
    }
  }

  function countdown() {
    if (!pending) return;
    const left = Math.max(0, Math.ceil((pending.until - Date.now()) / 1000));
    const time = [Math.floor(left / 60), left % 60].map(n => String(n).padStart(2, '0')).join(':');
    byId('mailTime').textContent = 'Code gültig für ' + time + ' Minuten';
    if (!left && !busy) {
      clearInterval(timer);
      pending = null;
      code.value = '';
      byId('mailTime').textContent = 'Code abgelaufen. Fordere im Formular einen neuen Code an.';
      status(verify);
      lock(false);
      code.disabled = true;
    }
  }

  function showContact(message = '', success = false) {
    clearInterval(timer);
    pending = null;
    verify.reset();
    code.removeAttribute('aria-invalid');
    byId('mailRecipient').textContent = '';
    verify.hidden = true;
    contact.hidden = false;
    status(verify);
    status(contact, message, success);
    if (!success) byId('email').focus();
    else contact.querySelector('button').focus();
  }

  back.addEventListener('click', () => { if (!busy) showContact(); });

  // Den Code als Text behandeln, damit führende Nullen erhalten bleiben.
  code.addEventListener('input', () => {
    code.value = code.value.replace(/\D/g, '').slice(0, 6);
  });
  code.addEventListener('paste', event => {
    const value = event.clipboardData?.getData('text').replace(/[\s-]/g, '');
    if (/^\d{6}$/.test(value)) {
      event.preventDefault();
      code.value = value;
      code.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });

  async function send(form, endpoint, payload) {
    lock(true);
    status(form);
    let response, data;
    try {
      response = await fetch('/api/email/' + endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(60000)
      });
      data = await response.json().catch(() => null);
    } catch {
      status(form, 'Keine Antwort vom Server. Prüfe dein Postfach, bevor du es erneut versuchst.');
      return;
    } finally {
      lock(false);
    }

    if (response.status === 429) {
      if (data?.dailyLimit) return showContact('Das Tageslimit ist erreicht. Bitte versuche es morgen erneut.');
      return status(form, 'Zu viele Versuche. Bitte warte bis zu 15 Minuten.');
    }
    if (response.status === 403) return status(form, 'Öffne das Formular über https://merdocyb25.com und versuche es erneut.');
    if (response.status === 503) return status(form, 'Der Mailversand ist vorübergehend nicht verfügbar.');
    if (response.status === 400 && form === contact) {
      const field = fields.includes(data?.field) && byId(data.field);
      if (field) return invalid(field, 'Bitte prüfe das Feld „' + field.labels[0].firstChild.textContent.trim() + '“.');
      return status(form, 'Bitte überprüfe deine Angaben.');
    }
    if (response.status === 400 && form === verify) {
      code.value = '';
      if (data?.retryable === false) return showContact('Dieser Code ist nicht mehr gültig. Fordere einen neuen an.');
      return invalid(code, 'Prüfe den Code in der E-Mail und versuche es erneut.');
    }
    if (response.status === 502) return showContact('Versand fehlgeschlagen. Prüfe dein Postfach, bevor du einen neuen Code anforderst.');
    if (form === contact && response.status === 202 && data?.ok === true &&
        data.verificationRequired && typeof data.requestId === 'string') {
      const seconds = Number.isFinite(data.expiresIn) ? data.expiresIn : 900;
      pending = { id: data.requestId, until: Date.now() + seconds * 1000 };
      byId('mailRecipient').textContent = payload.email;
      contact.hidden = true;
      verify.hidden = false;
      lock(false);
      timer = setInterval(countdown, 1000);
      countdown();
      code.focus({ preventScroll: true });
      verify.scrollIntoView({ block: 'center' });
      return;
    }
    if (form === verify && response.status === 200 && data?.ok === true) {
      contact.reset();
      return showContact('Deine Angaben wurden zum Versand angenommen. Prüfe dein Postfach und den Spamordner.', true);
    }
    status(form, 'Der Versandstatus ist unklar. Prüfe dein Postfach, bevor du es erneut versuchst.');
  }

  contact.addEventListener('submit', event => {
    event.preventDefault();
    if (busy || pending) return;
    const params = Object.fromEntries(fields.map(id => [id, byId(id).value.trim()]));
    const [local, domain] = params.email.split('@');
    if (!byId('email').validity.valid || local.length > 64 ||
        !/^[a-z0-9_%+'-]+(?:\.[a-z0-9_%+'-]+)*$/i.test(local) || !domain?.includes('.')) {
      return invalid(byId('email'), 'Gib eine gültige E-Mail-Adresse ein, auf die du Zugriff hast.');
    }
    if (params.phone && (!/^\+?[0-9(). -]+$/.test(params.phone) || !/\d/.test(params.phone))) {
      return invalid(byId('phone'), 'Gib eine Telefonnummer ohne Buchstaben ein oder lass das Feld leer.');
    }
    if (!byId('date').validity.valid || params.date.length > 16) {
      return invalid(byId('date'), 'Bitte gib Datum und Uhrzeit vollständig an oder lass das Feld leer.');
    }
    send(contact, 'send', params);
  });

  verify.addEventListener('submit', event => {
    event.preventDefault();
    if (busy || !pending) return;
    countdown();
    if (!pending) return;
    if (!/^\d{6}$/.test(code.value)) return invalid(code, 'Gib alle sechs Ziffern ein.');
    send(verify, 'confirm', { requestId: pending.id, code: code.value });
  });

  lock(false);
});
