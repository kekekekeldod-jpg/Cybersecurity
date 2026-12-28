let sending = false;

async function sendMail(form) {
  if (sending) return;

  sending = true;

  const button = form.querySelector(
    'button[type="submit"], input[type="submit"]'
  );

  if (button) button.disabled = true;

  try {
    const params = {
      name: document.querySelector('#name').value,
      email: document.querySelector('#email').value.trim(),
      phone: document.querySelector('#phone').value,
      date: document.querySelector('#date').value,
      age: document.querySelector('#age').value,
      richtung: document.querySelector('#richtung').value,
      textarea: document.querySelector('#textarea').value
    };

    // Clientseitige Validierung
    const isValidEmail =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(params.email);

    if (!isValidEmail) {
      swal({
        title: 'Schade 🫤',
        text: 'Bitte gib eine gültige E-Mail-Adresse ein.',
        icon: 'error',
        button: 'Ok'
      });

      return;
    }

    // Anfrage an unsere eigene API
    const response = await fetch('/api/email/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(params)
    });

    const data = await response.json().catch(() => null);

    // HTTP-Fehler behandeln
    if (!response.ok || data?.ok !== true) {

      let message = 'Senden fehlgeschlagen.';

      switch (response.status) {
        case 400:
          message = 'Bitte überprüfe deine Eingaben.';
          break;

        case 429:
          message = 'Zu viele Anfragen. Bitte warte etwas.';
          break;

        case 502:
        case 503:
          message = 'Der Mail-Service ist derzeit nicht verfügbar.';
          break;
      }

      swal({
        title: 'Fehler',
        text: message,
        icon: 'error',
        button: 'Ok'
      });

      return;
    }

    // Nur bei erfolgreichem Versand zurücksetzen
    form.reset();

    swal({
      title: 'Sehr gut 🙂',
      text: 'Deine Anfrage wurde zum Versand angenommen.',
      icon: 'success',
      button: 'Ok'
    });

  } catch (error) {
    console.error('Anfrage fehlgeschlagen:', error);

    swal({
      title: 'Fehler',
      text: 'Die Anfrage konnte nicht verarbeitet werden.',
      icon: 'error',
      button: 'Ok'
    });

  } finally {
    sending = false;

    if (button) button.disabled = false;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('contactForm');

  if (!form) return;

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    sendMail(form);
  });
});