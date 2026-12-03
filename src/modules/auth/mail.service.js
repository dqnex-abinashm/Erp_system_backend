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

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

async function sendWelcomeSetupEmail({ email, name, username, password = null, roles = [], loginUrl, setupLink }) {
    const roleLabel = Array.isArray(roles) && roles.length > 0 ? roles.join(', ') : 'ERP User';
    const displayName = escapeHtml(name || username || email);
    const hasPassword = Boolean(password);
    const primaryUrl = hasPassword ? (loginUrl || setupLink) : setupLink;
    const primaryLabel = hasPassword ? 'Login to ORRNEX ERP' : 'Set Password &amp; Open Account';
    const introText = hasPassword
        ? 'Your ORRNEX ERP account has been created. Use the login credentials below to sign in to your account.'
        : 'Your ORRNEX ERP account is ready. Click the button below to set your new password and access your account.';

    const passwordRow = hasPassword
        ? `<div style="margin-top: 6px;"><strong>Password:</strong> <span style="font-family: monospace; background: #e2e8f0; color: #0f172a; padding: 2px 8px; border-radius: 4px; font-weight: bold;">${escapeHtml(password)}</span></div>`
        : '';

    const footerNote = hasPassword
        ? 'For security, you will also receive a 6-digit OTP on your email each time you sign in.'
        : 'This password setup link will expire in 24 hours. If you did not expect this email, please contact your administrator.';

    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 28px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
            <h2 style="color: #0f172a; margin: 0 0 10px 0;">Welcome to ORRNEX ERP</h2>
            <p style="color: #475569; font-size: 14px; line-height: 1.6;">
                Hi <strong>${displayName}</strong>,
            </p>
            <p style="color: #475569; font-size: 14px; line-height: 1.6;">
                ${introText}
            </p>
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 18px; margin: 18px 0; font-size: 13px; color: #334155;">
                <div><strong>Login Email:</strong> ${escapeHtml(email)}</div>
                <div style="margin-top: 6px;"><strong>Username:</strong> ${escapeHtml(username)}</div>
                ${passwordRow}
                <div style="margin-top: 6px;"><strong>Assigned Role:</strong> ${escapeHtml(roleLabel)}</div>
            </div>
            <div style="text-align: center; margin: 26px 0;">
                <a href="${primaryUrl}" style="display: inline-block; padding: 12px 26px; background: linear-gradient(135deg, #c8004b, #a31073, #7c1d96); color: #ffffff; text-decoration: none; font-weight: bold; font-size: 14px; border-radius: 9999px;">
                    ${primaryLabel}
                </a>
            </div>
            <p style="color: #64748b; font-size: 12px; line-height: 1.5; word-break: break-all;">
                If the button does not work, copy and paste this link into your browser:<br />
                <a href="${primaryUrl}" style="color: #7c1d96;">${primaryUrl}</a>
            </p>
            <p style="color: #94a3b8; font-size: 12px; margin-top: 20px;">
                ${footerNote}
            </p>
        </div>
    `;

    return sendMail({
        to: email,
        subject: hasPassword ? 'Welcome to ORRNEX ERP — Your Login Credentials' : 'Welcome to ORRNEX ERP — Set Your Password',
        html,
    });
}

module.exports = {
    getTransporter,
    sendMail,
    sendWelcomeSetupEmail,
};
