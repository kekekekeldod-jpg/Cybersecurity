export function createMailService({
  transporter,
  from,
  to,
  quota = null
}) {

  async function sendContactMail(params) {

    const text = [
      `Name: ${params.name}`,
      `E-Mail: ${params.email}`,
      `Telefon: ${params.phone}`,
      `Datum: ${params.date}`,
      `Alter: ${params.age}`,
      `Richtung: ${params.richtung}`,
      '',
      'Nachricht:',
      params.textarea
    ].join('\n');

    // Globales Versandlimit überprüfen
    if (quota && !quota.tryConsume()) {
      const error = new Error(
        'Tägliches Versandlimit erreicht'
      );

      error.code = 'MAIL_QUOTA_EXCEEDED';

      throw error;
    }

    const info = await transporter.sendMail({
      from,
      to,

      replyTo: {
        address: params.email
      },

      subject: 'Neue Kontaktanfrage',
      text,

      disableFileAccess: true,
      disableUrlAccess: true
    });

    return info;
  }

  return {
    sendContactMail
  };
}