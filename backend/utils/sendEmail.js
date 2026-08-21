const nodemailer = require("nodemailer");

const sendEmail = async ({ email, subject, message }) => {
  try {
    console.log("📧 Preparing to send email...");
    console.log("📩 Recipient:", email);

    if (!process.env.GMAIL_USER || !process.env.GMAIL_PASS) {
      throw new Error(
        "GMAIL_USER or GMAIL_PASS environment variable is missing"
      );
    }

    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,

      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_PASS,
      },

      connectionTimeout: 30000,
      greetingTimeout: 30000,
      socketTimeout: 30000,
    });

    console.log("🔄 Connecting to Gmail SMTP...");

    await transporter.verify();

    console.log("✅ Gmail SMTP connection successful");

    const info = await transporter.sendMail({
      from: `"ShopNest" <${process.env.GMAIL_USER}>`,
      to: email,
      subject,
      html: message,
    });

    console.log("✅ Email sent successfully");
    console.log("📨 Message ID:", info.messageId);

    return true;
  } catch (error) {
    console.error("❌ Email sending failed:");
    console.error(error);

    return false;
  }
};

module.exports = sendEmail;