const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 587,
  secure: false,

  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_PASS
  },

  connectionTimeout: 30000,
  greetingTimeout: 30000,
  socketTimeout: 30000,

  tls: {
    minVersion: 'TLSv1.2'
  }
});

const sendEmail = async ({ email, subject, message }) => {
  try {
    if (!process.env.GMAIL_USER || !process.env.GMAIL_PASS) {
      throw new Error(
        'GMAIL_USER or GMAIL_PASS environment variable is missing'
      );
    }

    console.log(`Sending email to: ${email}`);

    const info = await transporter.sendMail({
      from: `"ShopNest" <${process.env.GMAIL_USER}>`,
      to: email,
      subject,
      html: message
    });

    console.log(`Email sent successfully: ${info.messageId}`);

    return true;
  } catch (error) {
    console.error('Email sending failed:', error);

    return false;
  }
};

module.exports = sendEmail;