const nodemailer = require('nodemailer');

// Gmail SMTP transporter with App Password
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: 'smarttrip.ai.noreply@gmail.com',
    pass: 'nayz ptzd ghlw eahl'
  }
});

/**
 * Generate a random 6-digit OTP
 */
function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Send OTP verification email with curated SmartTrip theme
 */
async function sendOTPEmail(toEmail, otpCode, userName = 'Traveler') {
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background-color:#fffdf5;font-family:'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#fffdf5;padding:40px 20px;">
    <tr>
      <td align="center">
        <table role="presentation" width="460" cellspacing="0" cellpadding="0" style="background-color:#ffffff;border-radius:16px;border:1px solid rgba(0,0,0,0.06);box-shadow:0 8px 48px rgba(0,0,0,0.06);overflow:hidden;">
          
          <!-- Accent Bar -->
          <tr>
            <td style="height:4px;background:linear-gradient(90deg,#d97757,#e8956f,#d97757);"></td>
          </tr>

          <!-- Logo & Brand -->
          <tr>
            <td style="padding:32px 40px 20px 40px;text-align:center;">
              <div style="display:inline-block;width:48px;height:48px;background-color:#d97757;border-radius:12px;line-height:48px;text-align:center;box-shadow:0 4px 16px rgba(217,119,87,0.35);">
                <span style="color:#ffffff;font-size:22px;font-weight:bold;">✈</span>
              </div>
              <h1 style="margin:16px 0 4px 0;font-size:20px;font-weight:700;color:#1a1816;letter-spacing:-0.3px;">SmartTrip AI</h1>
              <p style="margin:0;font-size:12px;color:#7c7269;letter-spacing:1px;text-transform:uppercase;font-weight:600;">Your AI Travel Companion</p>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding:0 40px;">
              <div style="height:1px;background-color:rgba(0,0,0,0.06);"></div>
            </td>
          </tr>

          <!-- Greeting -->
          <tr>
            <td style="padding:28px 40px 12px 40px;">
              <p style="margin:0;font-size:15px;color:#1a1816;font-weight:600;">Hello, ${userName}! 👋</p>
              <p style="margin:8px 0 0 0;font-size:13px;color:#7c7269;line-height:1.6;">
                You're just one step away from unlocking your personalized travel experience. Use the verification code below to complete your registration.
              </p>
            </td>
          </tr>

          <!-- OTP Code Box -->
          <tr>
            <td style="padding:20px 40px;">
              <div style="background-color:#faf8f0;border:1px solid rgba(0,0,0,0.06);border-radius:12px;padding:24px;text-align:center;">
                <p style="margin:0 0 8px 0;font-size:11px;color:#7c7269;text-transform:uppercase;letter-spacing:1.5px;font-weight:600;">Verification Code</p>
                <p style="margin:0;font-size:36px;font-weight:800;color:#d97757;letter-spacing:8px;font-family:'Courier New',monospace;">${otpCode}</p>
                <p style="margin:12px 0 0 0;font-size:11px;color:#7c7269;">Valid for <strong style="color:#1a1816;">10 minutes</strong></p>
              </div>
            </td>
          </tr>

          <!-- Security Notice -->
          <tr>
            <td style="padding:8px 40px 28px 40px;">
              <div style="background-color:#fff8f5;border:1px solid rgba(217,119,87,0.15);border-radius:10px;padding:14px 16px;display:flex;gap:10px;">
                <p style="margin:0;font-size:11px;color:#7c7269;line-height:1.5;">
                  🔒 <strong style="color:#1a1816;">Security Notice:</strong> Never share this code with anyone. SmartTrip AI will never ask you for your password or OTP via email, phone, or chat.
                </p>
              </div>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding:0 40px;">
              <div style="height:1px;background-color:rgba(0,0,0,0.06);"></div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 40px 32px 40px;text-align:center;">
              <p style="margin:0 0 6px 0;font-size:12px;color:#7c7269;">
                Didn't request this code? You can safely ignore this email.
              </p>
              <p style="margin:0;font-size:11px;color:#b0a89e;">
                © ${new Date().getFullYear()} SmartTrip AI · Powered by Intelligence
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const mailOptions = {
    from: '"SmartTrip AI" <smarttrip.ai.noreply@gmail.com>',
    to: toEmail,
    subject: `${otpCode} — Your SmartTrip AI Verification Code`,
    html: html,
    text: `Your SmartTrip AI verification code is: ${otpCode}. This code is valid for 10 minutes. Do not share this code with anyone.`
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`📧 OTP email sent to ${toEmail}: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('❌ Email send error:', error.message);
    return { success: false, error: error.message };
  }
}

module.exports = { generateOTP, sendOTPEmail };
