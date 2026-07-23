const nodemailer = require('nodemailer');

class NotificationService {
  constructor() {
    this.transporter = null;
    
    // Initialize standard mailer if credentials exist
    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      this.transporter = nodemailer.createTransport({
        service: process.env.EMAIL_SERVICE || 'gmail',
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS
        }
      });
    } else {
      console.log('✉️  No email credentials found in .env. Notifications will be logged to console.');
    }
  }

  async sendEmail(to, subject, html) {
    if (this.transporter) {
      try {
        await this.transporter.sendMail({
          from: process.env.EMAIL_FROM || '"Bliss Rooms" <noreply@blissrooms.com>',
          to,
          subject,
          html
        });
        console.log(`✉️  Email sent to ${to}: ${subject}`);
      } catch (error) {
        console.error('Email sending failed:', error);
      }
    } else {
      // Development mode / Stub
      console.log('\n=================== MOCK EMAIL ===================');
      console.log(`TO: ${to}`);
      console.log(`SUBJECT: ${subject}`);
      console.log(`BODY:\n${html.replace(/<[^>]*>?/gm, '')}`); // strip basic html for console
      console.log('==================================================\n');
    }
  }

  async sendRentReminder(user, rentLedger) {
    const subject = `Action Required: Rent Due for ${rentLedger.month} ${rentLedger.year}`;
    const html = `
      <h2>Hello ${user.name},</h2>
      <p>This is a friendly reminder that your rent payment of <strong>₹${rentLedger.amountDue}</strong> is due on <strong>${new Date(rentLedger.dueDate).toLocaleDateString()}</strong>.</p>
      <p>Please log in to your tenant dashboard to complete the payment.</p>
      <p>Thank you,<br>Bliss Rooms Management</p>
    `;
    await this.sendEmail(user.email, subject, html);
  }

  async sendMaintenanceAlert(adminEmail, request) {
    const subject = `Urgent: Unresolved Maintenance Ticket in ${request.roomId ? request.roomId.name : 'Unknown Room'}`;
    const html = `
      <h2>Maintenance Alert</h2>
      <p>The following maintenance ticket has been open for over 48 hours:</p>
      <ul>
        <li><strong>Room:</strong> ${request.roomId ? request.roomId.name : 'Unknown Room'}</li>
        <li><strong>Issue Type:</strong> ${request.issueType}</li>
        <li><strong>Description:</strong> ${request.description}</li>
        <li><strong>Raised At:</strong> ${new Date(request.raisedAt).toLocaleString()}</li>
      </ul>
      <p>Please log in to the admin dashboard to address this issue.</p>
    `;
    await this.sendEmail(adminEmail, subject, html);
  }
}

module.exports = new NotificationService();
