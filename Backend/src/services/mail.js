import {
  isMailAddress,
  validateMailParams
} from '../utils/validation.js';

export function createMailService({
  transporter,
  from,
  to: replyAddress,
  quota = null
}) {

  // Gemeinsamer SMTP-Versand
  async function send(options) {

    if (quota && !quota.tryConsume()) {
      const error = new Error(
        'Tägliches Versandlimit erreicht'
      );

      error.code = 'MAIL_QUOTA_EXCEEDED';

      throw error;
    }

    return transporter.sendMail({
      ...options,

      from,

      replyTo: {
        address: replyAddress
      },

      disableFileAccess: true,
      disableUrlAccess: true
    });
  }

  // Bestätigungscode verschicken
  async function sendVerificationMail({
    recipient,
    code
  }) {

    if (
      !isMailAddress(recipient) ||
      typeof code !== 'string' ||
      !/^\d{6}$/.test(code)
    ) {
      throw new Error('Ungültige Bestätigungsdaten');
    }

    const text = [
      'Bestätigung deiner Kontaktanfrage',
      '',
      `Dein Bestätigungscode lautet: ${code}`,
      '',
      'Der Code ist 15 Minuten gültig.',
      '',
      'Falls du keine Anfrage gestellt hast,',
      'ignoriere bitte diese E-Mail.',
      '',
      'merdocyb25.com'
    ].join('\n');

    return send({
      to: {
        address: recipient
      },

      subject: 'Bestätigung deiner Kontaktanfrage',

      text
    });
  }

  // Bestätigte Kontaktanfrage verschicken
  async function sendContactMail(confirmation) {

    if (confirmation?.ok !== true) {

      const error = new Error(
        'Empfänger nicht bestätigt'
      );

      error.code = 'MAIL_RECIPIENT_NOT_VERIFIED';

      throw error;
    }

    const result = validateMailParams(
      confirmation.params
    );

    if (
      !result.ok ||
      result.params.email !== confirmation.recipient
    ) {
      throw new Error(
        'Ungültige bestätigte Kontaktanfrage'
      );
    }

    const params = result.params;

    const text = [
      `Name: ${params.name}`,
      `E-Mail: ${params.email}`,
      `Telefon: ${params.phone}`,
      `Datum: ${params.date}`,
      `Alter: ${params.age}`,
      `Richtung: ${params.richtung}`,
      '',
      'Nachricht:',
      params.textarea,
      '',
      'Um mich zu kontaktieren, antworte auf diese E-Mail.'
    ].join('\n');

    return send({
      to: {
        address: params.email
      },

      subject: 'Deine Kontaktanfrage',

      text
    });
  }

  return {
    sendVerificationMail,
    sendContactMail
  };
}