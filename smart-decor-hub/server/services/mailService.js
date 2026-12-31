const nodemailer = require("nodemailer");
const fs = require("fs");
const path = require("path");

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

// Configure SMTP transport if variables exist
const hasSMTPConfig =
  process.env.SMTP_HOST &&
  process.env.SMTP_PORT &&
  process.env.SMTP_USER &&
  process.env.SMTP_PASS;

let transporter = null;

if (hasSMTPConfig) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

// Log fallback helper to print mock email
const logEmailMock = (to, subject, htmlBody) => {
  const logDir = path.join(__dirname, "../logs");
  if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
  }

  const logFilePath = path.join(logDir, "email_drafts.log");
  const timestamp = new Date().toISOString();
  const logEntry = `[${timestamp}] TO: ${to}\nSUBJECT: ${subject}\nBODY:\n${htmlBody}\n------------------------------------------------------------\n\n`;

  fs.appendFileSync(logFilePath, logEntry);
  console.log(`[Email Fallback] Email to ${to} logged securely in server/logs/email_drafts.log`);
};

// Send Order Confirmation Email
const sendOrderConfirmation = async (email, order) => {
  const orderRef = escapeHtml(order._id || order.id);
  const shipping = order.shippingAddress || {};
  const subject = `Order Confirmed - #${order._id || order.id} | BEST HOME DECORS`;
  
  let itemsList = "";
  (order.items || []).forEach((item) => {
    itemsList += `<li><strong>${escapeHtml(item.name)}</strong> x ${escapeHtml(item.quantity)} - Rs. ${escapeHtml(item.price)} each</li>`;
  });

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #f0f0f0;">
      <h2 style="color: #991B1B;">Thank you for your order!</h2>
      <p>Hi ${escapeHtml(shipping.name || "Customer")},</p>
      <p>We are excited to let you know that your order <strong>#${orderRef}</strong> has been confirmed and is being processed.</p>
      
      <h3>Order Summary:</h3>
      <ul>
        ${itemsList}
      </ul>
      <p><strong>Total Amount Paid:</strong> Rs. ${escapeHtml(order.totalAmount)}</p>

      <h3>Shipping Address:</h3>
      <p>
        ${escapeHtml(shipping.address)},<br/>
        ${escapeHtml(shipping.city)}, ${escapeHtml(shipping.state)} - ${escapeHtml(shipping.pincode)}<br/>
        Phone: ${escapeHtml(shipping.phone)}
      </p>

      <p>You can track the status of your order directly from your profile's Order History page on our portal.</p>
      
      <hr style="border: 0; border-top: 1px solid #f0f0f0; margin: 20px 0;" />
      <p style="font-size: 11px; color: #888888;">BEST HOME DECORS - Hosur, Tamil Nadu. For support, call our showroom.</p>
    </div>
  `;

  if (transporter) {
    try {
      await transporter.sendMail({
        from: `"BEST HOME DECORS" <${process.env.SMTP_USER}>`,
        to: email,
        subject,
        html,
      });
      console.log(`Order confirmation email sent to ${email}`);
    } catch (err) {
      console.error("Nodemailer failed to dispatch confirmation email:", err);
      logEmailMock(email, subject, html);
    }
  } else {
    logEmailMock(email, subject, html);
  }
};

// Send Order Status Update Email (Fulfillment)
const sendOrderStatusUpdate = async (email, order) => {
  const orderRef = escapeHtml(order._id || order.id);
  const shipping = order.shippingAddress || {};
  const subject = `Order Status Updated: ${order.status} - #${order._id || order.id}`;
  
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #f0f0f0;">
      <h2 style="color: #991B1B;">Order Update</h2>
      <p>Hi ${escapeHtml(shipping.name || "Customer")},</p>
      <p>The status of your order <strong>#${orderRef}</strong> has been updated to <strong>${escapeHtml(order.status)}</strong>.</p>
      
      ${
        order.status === "Shipped" && order.trackingNumber
          ? `<p>Your order has been shipped via <strong>${escapeHtml(order.carrier || "Courier")}</strong>. <br/>Tracking Number: <strong>${escapeHtml(order.trackingNumber)}</strong></p>`
          : ""
      }
      
      ${
        order.status === "Delivered"
          ? `<p>Our records show your order has been successfully delivered. We hope you enjoy your new home decor!</p>`
          : ""
      }

      <p>Log in to our portal to track your shipping progression or download your invoice PDF.</p>
      
      <hr style="border: 0; border-top: 1px solid #f0f0f0; margin: 20px 0;" />
      <p style="font-size: 11px; color: #888888;">BEST HOME DECORS - Hosur, Tamil Nadu. For support, call our showroom.</p>
    </div>
  `;

  if (transporter) {
    try {
      await transporter.sendMail({
        from: `"BEST HOME DECORS" <${process.env.SMTP_USER}>`,
        to: email,
        subject,
        html,
      });
      console.log(`Fulfillment status email sent to ${email}`);
    } catch (err) {
      console.error("Nodemailer failed to dispatch status email:", err);
      logEmailMock(email, subject, html);
    }
  } else {
    logEmailMock(email, subject, html);
  }
};

module.exports = {
  escapeHtml,
  sendOrderConfirmation,
  sendOrderStatusUpdate,
};
