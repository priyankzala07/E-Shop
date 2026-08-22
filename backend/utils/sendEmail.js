const nodemailer = require('nodemailer');
const dns = require('dns');

if (typeof dns.setDefaultResultOrder === 'function') {
  dns.setDefaultResultOrder('ipv4first');
}

const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  family: 4,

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
    console.log(`Sending email to: ${email}`);

    const info = await transporter.sendMail({
      from: `"E-Shop" <${process.env.GMAIL_USER}>`,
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

module.exports = sendEmail;git add backend/utils/sendEmail.js
git commit -m "Use Gmail SMTPS over IPv4"
git push origin main