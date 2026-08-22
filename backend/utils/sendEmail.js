const { BrevoClient } = require('@getbrevo/brevo');

const sendEmail = async ({ email, subject, message }) => {
  try {
    if (!process.env.BREVO_API_KEY) {
      throw new Error('BREVO_API_KEY environment variable is missing');
    }

    if (!process.env.BREVO_SENDER_EMAIL) {
      throw new Error(
        'BREVO_SENDER_EMAIL environment variable is missing'
      );
    }

    const brevo = new BrevoClient({
      apiKey: process.env.BREVO_API_KEY,
      timeoutInSeconds: 30,
      maxRetries: 2
    });

    console.log(`Sending email to: ${email}`);

    const result = await brevo.transactionalEmails.sendTransacEmail({
      sender: {
        name: process.env.BREVO_SENDER_NAME || 'E-Shop',
        email: process.env.BREVO_SENDER_EMAIL
      },

      to: [
        {
          email
        }
      ],

      subject,

      htmlContent: message
    });

    console.log(
      `Email sent successfully. Message ID: ${result.messageId}`
    );

    return true;
  } catch (error) {
    console.error('Brevo email sending failed:', error);

    return false;
  }
};

module.exports = sendEmail;