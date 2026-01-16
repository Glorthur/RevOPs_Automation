/**
 * Email sending utilities using nodemailer
 */

import nodemailer from 'nodemailer';
import { config } from './config.js';

// Create reusable transporter
const transporter = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.secure,
    auth: {
        user: config.smtp.user,
        pass: config.smtp.pass,
    },
});

/**
 * Send an email
 * @param {Object} options - Email options
 * @param {string|string[]} options.to - Recipient(s)
 * @param {string} options.subject - Email subject
 * @param {string} options.text - Plain text body
 * @param {string} [options.html] - HTML body (optional)
 * @returns {Promise<Object>} Send result
 */
export async function sendEmail({ to, subject, text, html }) {
    const mailOptions = {
        from: `"Content Pipeline" <${config.smtp.user}>`,
        to: Array.isArray(to) ? to.join(', ') : to,
        subject,
        text,
        html,
    };

    try {
        const result = await transporter.sendMail(mailOptions);
        console.log(`✅ Email sent to ${mailOptions.to}: ${subject}`);
        return result;
    } catch (error) {
        console.error(`❌ Failed to send email to ${mailOptions.to}:`, error.message);
        throw error;
    }
}

/**
 * Format date for display
 * @param {string} dateStr - ISO date string
 * @returns {string} Formatted date
 */
function formatDate(dateStr) {
    if (!dateStr) return 'Not set';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
}

/**
 * Send approval request email to reviewer
 * @param {Object} content - Content details from Notion
 * @returns {Promise<Object>} Send result
 */
export async function sendApprovalRequest(content) {
    if (content.reviewerEmails.length === 0) {
        console.warn(`⚠️ No reviewer email for "${content.title}" - skipping notification`);
        return null;
    }

    const subject = `[Review Needed] ${content.title}`;

    const text = `
Hi ${content.reviewerNames},

New content needs your review:

📝 Title: ${content.title}
📁 Type: ${content.contentType || 'Not specified'}
✍️ Author: ${content.authorNames}
📅 Due: ${formatDate(content.dueDate)}
🔗 Link: ${content.contentLink || content.url}

Please review and either approve or request changes in Notion.

View in Notion: ${content.url}

– Content Pipeline Bot
`.trim();

    const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 8px 8px 0 0; }
    .content { background: #f9fafb; padding: 20px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px; }
    .detail { margin: 10px 0; }
    .label { color: #6b7280; font-size: 12px; text-transform: uppercase; }
    .value { font-size: 16px; font-weight: 500; }
    .button { display: inline-block; background: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px; }
    .footer { margin-top: 20px; font-size: 12px; color: #9ca3af; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h2 style="margin: 0;">📋 Review Requested</h2>
    </div>
    <div class="content">
      <p>Hi ${content.reviewerNames},</p>
      <p>New content needs your review:</p>
      
      <div class="detail">
        <div class="label">Title</div>
        <div class="value">${content.title}</div>
      </div>
      
      <div class="detail">
        <div class="label">Content Type</div>
        <div class="value">${content.contentType || 'Not specified'}</div>
      </div>
      
      <div class="detail">
        <div class="label">Author</div>
        <div class="value">${content.authorNames}</div>
      </div>
      
      <div class="detail">
        <div class="label">Due Date</div>
        <div class="value">${formatDate(content.dueDate)}</div>
      </div>
      
      <a href="${content.url}" class="button">Review in Notion →</a>
      
      <p class="footer">– Content Pipeline Bot</p>
    </div>
  </div>
</body>
</html>
`.trim();

    return sendEmail({
        to: content.reviewerEmails,
        subject,
        text,
        html,
    });
}

/**
 * Send decision notification to author
 * @param {Object} content - Content details from Notion
 * @returns {Promise<Object>} Send result
 */
export async function sendDecisionNotification(content) {
    if (content.authorEmails.length === 0) {
        console.warn(`⚠️ No author email for "${content.title}" - skipping notification`);
        return null;
    }

    const isApproved = content.status === 'Approved';
    const emoji = isApproved ? '✅' : '📝';
    const statusColor = isApproved ? '#10b981' : '#f59e0b';
    const subject = `[${content.status}] ${content.title}`;

    const nextSteps = isApproved
        ? 'Your content is approved! Schedule it for publishing when ready.'
        : 'Please address the feedback and resubmit for review.';

    const text = `
Hi ${content.authorNames},

Your content has been reviewed:

📝 Title: ${content.title}
👤 Reviewer: ${content.reviewerNames}
${emoji} Status: ${content.status}

${content.feedback ? `📋 Feedback:\n${content.feedback}\n` : ''}
🔗 View in Notion: ${content.url}

Next Steps:
${nextSteps}

– Content Pipeline Bot
`.trim();

    const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: ${statusColor}; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
    .content { background: #f9fafb; padding: 20px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px; }
    .detail { margin: 10px 0; }
    .label { color: #6b7280; font-size: 12px; text-transform: uppercase; }
    .value { font-size: 16px; font-weight: 500; }
    .feedback-box { background: white; border-left: 4px solid ${statusColor}; padding: 15px; margin: 15px 0; }
    .button { display: inline-block; background: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px; }
    .next-steps { background: #eff6ff; padding: 15px; border-radius: 6px; margin-top: 15px; }
    .footer { margin-top: 20px; font-size: 12px; color: #9ca3af; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h2 style="margin: 0;">${emoji} ${content.status}</h2>
    </div>
    <div class="content">
      <p>Hi ${content.authorNames},</p>
      <p>Your content has been reviewed:</p>
      
      <div class="detail">
        <div class="label">Title</div>
        <div class="value">${content.title}</div>
      </div>
      
      <div class="detail">
        <div class="label">Reviewer</div>
        <div class="value">${content.reviewerNames}</div>
      </div>
      
      ${content.feedback ? `
      <div class="feedback-box">
        <div class="label">Feedback</div>
        <p style="margin: 5px 0 0 0;">${content.feedback}</p>
      </div>
      ` : ''}
      
      <div class="next-steps">
        <strong>Next Steps:</strong><br>
        ${nextSteps}
      </div>
      
      <a href="${content.url}" class="button">View in Notion →</a>
      
      <p class="footer">– Content Pipeline Bot</p>
    </div>
  </div>
</body>
</html>
`.trim();

    return sendEmail({
        to: content.authorEmails,
        subject,
        text,
        html,
    });
}

/**
 * Send daily digest email
 * @param {Object} data - Digest data
 * @param {Array} data.overdueReviews - Overdue review items
 * @param {Array} data.staleEdits - Stale edit items
 * @returns {Promise<Object>} Send result
 */
export async function sendDailyDigest({ overdueReviews, staleEdits }) {
    const recipients = config.recipients.digest;
    if (recipients.length === 0) {
        console.warn('⚠️ No digest recipients configured');
        return null;
    }

    const today = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });

    const subject = `Content Pipeline Daily Digest - ${new Date().toLocaleDateString()}`;

    // Build plain text
    let text = `CONTENT PIPELINE DAILY DIGEST\n${today}\n${'━'.repeat(50)}\n\n`;

    if (overdueReviews.length > 0) {
        text += `🚨 OVERDUE REVIEWS (${overdueReviews.length})\n${'-'.repeat(40)}\n`;
        for (const item of overdueReviews) {
            text += `• ${item.title}\n`;
            text += `  Reviewer: ${item.reviewerNames || 'Unassigned'}\n`;
            text += `  Due: ${formatDate(item.dueDate)}\n`;
            text += `  Link: ${item.url}\n\n`;
        }
    } else {
        text += `✅ No overdue reviews!\n\n`;
    }

    if (staleEdits.length > 0) {
        text += `⏰ STALE EDITS - waiting 48+ hours (${staleEdits.length})\n${'-'.repeat(40)}\n`;
        for (const item of staleEdits) {
            text += `• ${item.title}\n`;
            text += `  Author: ${item.authorNames || 'Unknown'}\n`;
            text += `  Link: ${item.url}\n\n`;
        }
    } else {
        text += `✅ No stale edits!\n\n`;
    }

    text += `\n– Content Pipeline Bot`;

    // Build HTML
    const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #f59e0b 0%, #ef4444 100%); color: white; padding: 20px; border-radius: 8px 8px 0 0; }
    .content { background: #f9fafb; padding: 20px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px; }
    .section { margin: 20px 0; }
    .section-title { font-size: 14px; font-weight: 600; color: #374151; margin-bottom: 10px; }
    .item { background: white; border-radius: 6px; padding: 12px; margin: 8px 0; border-left: 4px solid #ef4444; }
    .item-title { font-weight: 600; }
    .item-meta { font-size: 12px; color: #6b7280; }
    .empty { background: #d1fae5; color: #065f46; padding: 12px; border-radius: 6px; }
    .footer { margin-top: 20px; font-size: 12px; color: #9ca3af; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h2 style="margin: 0;">📊 Daily Digest</h2>
      <p style="margin: 5px 0 0 0; opacity: 0.9;">${today}</p>
    </div>
    <div class="content">
      <div class="section">
        <div class="section-title">🚨 OVERDUE REVIEWS (${overdueReviews.length})</div>
        ${overdueReviews.length > 0 ? overdueReviews.map(item => `
          <div class="item">
            <div class="item-title"><a href="${item.url}">${item.title}</a></div>
            <div class="item-meta">Reviewer: ${item.reviewerNames || 'Unassigned'} · Due: ${formatDate(item.dueDate)}</div>
          </div>
        `).join('') : '<div class="empty">✅ No overdue reviews!</div>'}
      </div>
      
      <div class="section">
        <div class="section-title">⏰ STALE EDITS - waiting 48+ hours (${staleEdits.length})</div>
        ${staleEdits.length > 0 ? staleEdits.map(item => `
          <div class="item" style="border-left-color: #f59e0b;">
            <div class="item-title"><a href="${item.url}">${item.title}</a></div>
            <div class="item-meta">Author: ${item.authorNames || 'Unknown'}</div>
          </div>
        `).join('') : '<div class="empty">✅ No stale edits!</div>'}
      </div>
      
      <p class="footer">– Content Pipeline Bot</p>
    </div>
  </div>
</body>
</html>
`.trim();

    return sendEmail({ to: recipients, subject, text, html });
}

/**
 * Send weekly metrics report
 * @param {Object} metrics - Weekly metrics data
 * @returns {Promise<Object>} Send result
 */
export async function sendWeeklyReport(metrics) {
    const recipients = config.recipients.report;
    if (recipients.length === 0) {
        console.warn('⚠️ No report recipients configured');
        return null;
    }

    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - 7);
    const dateRange = `${weekStart.toLocaleDateString()} - ${new Date().toLocaleDateString()}`;

    const subject = `Content Pipeline Weekly Report - Week of ${weekStart.toLocaleDateString()}`;

    const text = `
CONTENT PIPELINE WEEKLY REPORT
${dateRange}
${'━'.repeat(50)}

📊 WEEKLY METRICS
${'-'.repeat(40)}
✅ Published this week: ${metrics.publishedCount}
⏱️ Average time to publish: ${metrics.avgDaysToPublish} days
📝 Currently in review: ${metrics.inReviewCount}
🚨 Overdue items: ${metrics.overdueCount}

${metrics.publishedItems.length > 0 ? `
📋 PUBLISHED CONTENT
${'-'.repeat(40)}
${metrics.publishedItems.map(item => `• ${item.title} (${item.contentType})`).join('\n')}
` : ''}

– Content Pipeline Bot
`.trim();

    const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 20px; border-radius: 8px 8px 0 0; }
    .content { background: #f9fafb; padding: 20px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px; }
    .metrics { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin: 20px 0; }
    .metric { background: white; padding: 15px; border-radius: 8px; text-align: center; }
    .metric-value { font-size: 32px; font-weight: 700; color: #10b981; }
    .metric-label { font-size: 12px; color: #6b7280; text-transform: uppercase; }
    .section { margin: 20px 0; }
    .section-title { font-size: 14px; font-weight: 600; color: #374151; margin-bottom: 10px; }
    .list-item { padding: 8px 0; border-bottom: 1px solid #e5e7eb; }
    .footer { margin-top: 20px; font-size: 12px; color: #9ca3af; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h2 style="margin: 0;">📈 Weekly Report</h2>
      <p style="margin: 5px 0 0 0; opacity: 0.9;">${dateRange}</p>
    </div>
    <div class="content">
      <div class="metrics">
        <div class="metric">
          <div class="metric-value">${metrics.publishedCount}</div>
          <div class="metric-label">Published</div>
        </div>
        <div class="metric">
          <div class="metric-value">${metrics.avgDaysToPublish}</div>
          <div class="metric-label">Avg Days to Publish</div>
        </div>
        <div class="metric">
          <div class="metric-value">${metrics.inReviewCount}</div>
          <div class="metric-label">In Review</div>
        </div>
        <div class="metric">
          <div class="metric-value" style="color: ${metrics.overdueCount > 0 ? '#ef4444' : '#10b981'};">${metrics.overdueCount}</div>
          <div class="metric-label">Overdue</div>
        </div>
      </div>
      
      ${metrics.publishedItems.length > 0 ? `
      <div class="section">
        <div class="section-title">📋 Published This Week</div>
        ${metrics.publishedItems.map(item => `
          <div class="list-item">
            <strong>${item.title}</strong>
            <span style="color: #6b7280;"> · ${item.contentType || 'Content'}</span>
          </div>
        `).join('')}
      </div>
      ` : ''}
      
      <p class="footer">– Content Pipeline Bot</p>
    </div>
  </div>
</body>
</html>
`.trim();

    return sendEmail({ to: recipients, subject, text, html });
}

// Test SMTP connection
export async function testConnection() {
    try {
        await transporter.verify();
        console.log('✅ SMTP connection verified');
        return true;
    } catch (error) {
        console.error('❌ SMTP connection failed:', error.message);
        return false;
    }
}
