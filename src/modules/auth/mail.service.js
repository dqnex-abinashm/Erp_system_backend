let nodemailer = null;
try {
    nodemailer = require('nodemailer');
} catch (e) {
    // nodemailer optional require fallback if npm install hasn't been run yet
}

function getTransporter() {
    if (!nodemailer) {
        return null;
    }
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
        const isSecure = Number(process.env.SMTP_PORT) === 465 || process.env.SMTP_SECURE === 'true';
        return nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: Number(process.env.SMTP_PORT) || 465,
            secure: isSecure,
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS,
            },
        });
    }
    return null;
}

function getFormattedFrom() {
    const rawFrom = process.env.MAIL_FROM || process.env.SMTP_FROM || process.env.SMTP_USER;
    return rawFrom && rawFrom.includes('<') ? rawFrom : `"ORRNEX ERP Security" <${rawFrom}>`;
}

async function sendMail({ to, subject, html }) {
    const transporter = getTransporter();
    if (!transporter) {
        return { sent: false, reason: nodemailer ? 'SMTP not configured' : 'nodemailer not installed' };
    }
    await transporter.sendMail({
        from: getFormattedFrom(),
        to,
        subject,
        html,
    });
    return { sent: true };
}

async function sendWelcomeSetupEmail({ email, name, username, roles = [], setupLink }) {
    const roleLabel = Array.isArray(roles) && roles.length > 0 ? roles.join(', ') : 'ERP User';
    const displayName = name || username || email;
    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 28px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
            <h2 style="color: #0f172a; margin: 0 0 10px 0;">Welcome to ORRNEX ERP</h2>
            <p style="color: #475569; font-size: 14px; line-height: 1.6;">
                Hi <strong>${displayName}</strong>,
            </p>
            <p style="color: #475569; font-size: 14px; line-height: 1.6;">
                Your ORRNEX ERP account has been created. Please click the button below to set your password and activate your access.
            </p>
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 18px; margin: 18px 0; font-size: 13px; color: #334155;">
                <div><strong>Login Email:</strong> ${email}</div>
                <div style="margin-top: 4px;"><strong>Username:</strong> ${username}</div>
                <div style="margin-top: 4px;"><strong>Assigned Role:</strong> ${roleLabel}</div>
            </div>
            <div style="text-align: center; margin: 26px 0;">
                <a href="${setupLink}" style="display: inline-block; padding: 12px 26px; background: linear-gradient(135deg, #ff7a59, #d54a88, #402de8); color: #ffffff; text-decoration: none; font-weight: bold; font-size: 14px; border-radius: 9999px;">
                    Set Password &amp; Open Account
                </a>
            </div>
            <p style="color: #64748b; font-size: 12px; line-height: 1.5; word-break: break-all;">
                If the button does not work, copy and paste this link into your browser:<br />
                <a href="${setupLink}" style="color: #402de8;">${setupLink}</a>
            </p>
            <p style="color: #94a3b8; font-size: 12px; margin-top: 20px;">
                This setup link will expire in 24 hours. If you did not expect this account, please contact your administrator.
            </p>
        </div>
    `;

    return sendMail({
        to: email,
        subject: 'Welcome to ORRNEX ERP — Set Your Password',
        html,
    });
}

module.exports = {
    getTransporter,
    sendMail,
    sendWelcomeSetupEmail,
};
