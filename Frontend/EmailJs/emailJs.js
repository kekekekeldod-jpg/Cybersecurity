document.addEventListener("DOMContentLoaded", () => {

  const form = document.getElementById("contactForm");
  const verificationForm = document.getElementById("mailVerificationForm");
  const codeInput = document.getElementById("mailVerificationCode");
  const cancelButton = document.getElementById("cancelMailVerification");

  if (!form || !verificationForm || !codeInput || !cancelButton) {
    return;
  }

  let pendingId = null;
  let sending = false;

  // POST-Anfragen an unser eigenes Backend
  async function postJson(url, payload) {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json().catch(() => null);

    return { response, data };
  }

  // Fehlermeldung
  function showError(text) {
    swal({
      title: "Fehler",
      text,
      icon: "error",
      button: "Ok"
    });
  }

  // Eingabefelder für Fehlermeldungen übersetzen
  function getFieldName(field) {
    const fields = {
      name: "Name",
      email: "E-Mail-Adresse",
      phone: "Telefonnummer",
      date: "Datum und Uhrzeit",
      age: "Altersgruppe",
      richtung: "Interessensbereich",
      textarea: "Nachricht"
    };

    return Object.hasOwn(fields, field)
      ? fields[field]
      : "Formular";
  }

  // Bestätigungsvorgang zurücksetzen
  function resetVerification() {
    pendingId = null;
    verificationForm.reset();
    verificationForm.hidden = true;
    form.hidden = false;
  }

  // Mehrfaches Absenden verhindern
  function setSending(status) {
    sending = status;

    const buttons = [
      ...form.querySelectorAll(
        'button[type="submit"], input[type="submit"], button:not([type])'
      ),
      ...verificationForm.querySelectorAll("button")
    ];

    buttons.forEach(button => {
      button.disabled = status;
    });
  }

  // -------------------------------------
  // SCHRITT 1: Bestätigungscode anfordern
  // -------------------------------------

  form.addEventListener("submit", async (event) => {

    event.preventDefault();

    if (sending || pendingId) return;

    const params = {
      name: document.querySelector("#name").value.trim(),
      email: document.querySelector("#email").value.trim(),
      phone: document.querySelector("#phone").value.trim(),
      date: document.querySelector("#date").value,
      age: document.querySelector("#age").value,
      richtung: document.querySelector("#richtung").value,
      textarea: document.querySelector("#textarea").value.trim()
    };

    // E-Mail-Adresse überprüfen
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(params.email)) {
      showError("Bitte gib eine gültige E-Mail-Adresse ein.");
      return;
    }

    // Telefonnummer überprüfen
    const phonePattern = /^[+0-9(). -]+$/;

    if (params.phone && !phonePattern.test(params.phone)) {
      showError("Bitte gib eine gültige Telefonnummer ein.");
      return;
    }

    setSending(true);

    try {
      const { response, data } = await postJson(
        "/api/email/send",
        params
      );

      // Ungültige Formulareingabe
      if (response.status === 400) {
        const field = getFieldName(data?.field);

        showError(`Bitte überprüfe folgendes Feld: ${field}`);
        return;
      }

      // Rate-Limit erreicht
      if (response.status === 429) {
        showError(
          "Zu viele Anfragen. Bitte versuche es später erneut."
        );
        return;
      }

      // Mail-Service nicht verfügbar
      if (response.status === 503) {
        showError(
          "Der E-Mail-Service ist momentan nicht verfügbar."
        );
        return;
      }

      // SMTP-Versand fehlgeschlagen
      if (response.status === 502) {
        showError(
          "Der Bestätigungscode konnte nicht verschickt werden."
        );
        return;
      }

      // Antwort des Backends kontrollieren
      if (
        response.status !== 202 ||
        data?.ok !== true ||
        data?.verificationRequired !== true ||
        typeof data.requestId !== "string"
      ) {
        showError(
          "Die Bestätigungsanfrage konnte nicht verarbeitet werden."
        );
        return;
      }

      // Request-ID nur temporär im Browser speichern
      pendingId = data.requestId;

      // Kontaktformular ausblenden
      form.hidden = true;

      // Bestätigungsformular anzeigen
      verificationForm.hidden = false;

      codeInput.focus();

    } catch {
      showError(
        "Die Anfrage konnte nicht abgeschlossen werden. " +
        "Bitte überprüfe deine Verbindung."
      );
    } finally {
      setSending(false);
    }
  });

  // -------------------------------------
  // SCHRITT 2: Bestätigungscode überprüfen
  // -------------------------------------

  verificationForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    if (sending || !pendingId) return;

    const code = codeInput.value.trim();

    // Ausschließlich sechs Zahlen erlauben
    if (!/^[0-9]{6}$/.test(code)) {
      showError("Bitte gib einen sechsstelligen Code ein.");
      return;
    }

    setSending(true);

    try {
      const { response, data } = await postJson(
        "/api/email/confirm",
        {
          requestId: pendingId,
          code
        }
      );

      // Code ungültig oder abgelaufen
      if (response.status === 400) {
        codeInput.value = "";

        showError(
          "Der Bestätigungscode ist ungültig oder abgelaufen."
        );
        return;
      }

      // Zu viele Versuche
      if (response.status === 429) {
        showError(
          "Das Versandlimit wurde erreicht. Bitte warte etwas."
        );
        return;
      }

      // Mail-Service nicht verfügbar
      if (response.status === 503) {
        showError(
          "Der E-Mail-Service ist momentan nicht verfügbar."
        );
        return;
      }

      // SMTP-Versand fehlgeschlagen
      if (response.status === 502) {
        resetVerification();

        showError(
          "Der Versand ist fehlgeschlagen. Bitte starte erneut."
        );
        return;
      }

      if (!response.ok || data?.ok !== true) {
        showError("Die E-Mail konnte nicht gesendet werden.");
        return;
      }

      // Formular erst nach erfolgreichem Versand leeren
      form.reset();
      resetVerification();

      swal({
        title: "Sehr gut 🙂",
        text: "Deine E-Mail wurde erfolgreich zum Versand angenommen.",
        icon: "success",
        button: "Ok"
      });

    } catch {
      showError(
        "Der Versandstatus konnte nicht ermittelt werden."
      );
    } finally {
      setSending(false);
    }
  });

  // -------------------------------------
  // Bestätigungsvorgang abbrechen
  // -------------------------------------

  cancelButton.addEventListener("click", () => {
    if (sending) return;

    resetVerification();
  });

});