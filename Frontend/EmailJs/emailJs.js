document.addEventListener("DOMContentLoaded", () => {

  const form = document.getElementById("contactForm");

  const verificationForm = document.getElementById(
    "mailVerificationForm"
  );

  const codeInput = document.getElementById(
    "mailVerificationCode"
  );

  const cancelButton = document.getElementById(
    "cancelMailVerification"
  );

  if (!form || !verificationForm || !codeInput || !cancelButton) {
    return;
  }

  let pendingId = null;
  let sending = false;

  // HTTP-Anfragen an unser eigenes Backend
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

  function showError(text) {
    swal({
      title: "Fehler",
      text,
      icon: "error",
      button: "Ok"
    });
  }

  function resetVerification() {
    pendingId = null;
    verificationForm.reset();
    verificationForm.hidden = true;
    form.hidden = false;
  }

  // Schritt 1: Bestätigungscode anfordern
  form.addEventListener("submit", async (event) => {

    event.preventDefault();

    if (sending || pendingId) return;

    const params = {
      name: document.querySelector("#name").value,
      email: document.querySelector("#email").value.trim(),
      phone: document.querySelector("#phone").value,
      date: document.querySelector("#date").value,
      age: document.querySelector("#age").value,
      richtung: document.querySelector("#richtung").value,
      textarea: document.querySelector("#textarea").value
    };

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(params.email)) {
      showError("Bitte gib eine gültige E-Mail-Adresse ein.");
      return;
    }

    sending = true;

    try {
      const { response, data } = await postJson(
        "/api/email/send",
        params
      );

      if (response.status === 429) {
        showError("Zu viele Anfragen. Bitte warte etwas.");
        return;
      }

      if (
        response.status !== 202 ||
        data?.verificationRequired !== true ||
        typeof data.requestId !== "string"
      ) {
        showError("Bestätigungscode konnte nicht gesendet werden.");
        return;
      }

      pendingId = data.requestId;

      form.hidden = true;
      verificationForm.hidden = false;

      codeInput.focus();

    } catch {
      showError("Die Anfrage konnte nicht abgeschlossen werden.");
    } finally {
      sending = false;
    }
  });

  // Schritt 2: Bestätigungscode überprüfen
  verificationForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    if (sending || !pendingId) return;

    const code = codeInput.value.trim();

    if (!/^[0-9]{6}$/.test(code)) {
      showError("Bitte gib einen sechsstelligen Code ein.");
      return;
    }

    sending = true;

    try {
      const { response, data } = await postJson(
        "/api/email/confirm",
        {
          requestId: pendingId,
          code
        }
      );

      if (response.status === 400) {
        showError("Der Code ist ungültig oder abgelaufen.");
        return;
      }

      if (response.status === 429) {
        showError("Versandlimit erreicht. Bitte warte etwas.");
        return;
      }

      if (response.status === 502) {
        resetVerification();
        showError("Versand fehlgeschlagen. Bitte starte erneut.");
        return;
      }

      if (!response.ok || data?.ok !== true) {
        showError("Die E-Mail konnte nicht gesendet werden.");
        return;
      }

      form.reset();
      resetVerification();

      swal({
        title: "Sehr gut 🙂",
        text: "Deine E-Mail wurde erfolgreich zum Versand angenommen.",
        icon: "success",
        button: "Ok"
      });

    } catch {
      showError("Der Versandstatus konnte nicht ermittelt werden.");
    } finally {
      sending = false;
    }
  });

  // Bestätigungsvorgang abbrechen
  cancelButton.addEventListener("click", () => {
    if (sending) return;

    resetVerification();
  });

});