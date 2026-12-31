import nodemailer from 'nodemailer';

export async function sendEnquiryReply({ to, name, message }) {
  const smtpUrl = process.env.MAIL_SMTP_URL;
  const from = process.env.MAIL_FROM;
  if (!smtpUrl || !from) throw Object.assign(new Error('Email delivery is not configured.'), { code: 'MAIL_NOT_CONFIGURED' });
  const transport = nodemailer.createTransport(smtpUrl);
  try {
    await transport.sendMail({
      from, to, subject: 'Hospital enquiry response',
      text: 'Hello ' + name + ',\n\n' + message + '\n\nHospital team'
    });
  } finally {
    transport.close();
  }
}
