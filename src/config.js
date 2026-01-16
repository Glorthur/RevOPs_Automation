/**
 * Configuration module for RevOps Content Approval Automation
 */

import 'dotenv/config';

export const config = {
  // Notion
  notion: {
    apiKey: process.env.NOTION_API_KEY,
    databaseId: process.env.NOTION_DATABASE_ID,
  },

  // SMTP
  smtp: {
    host: process.env.SMTP_HOST || 'smtpout.secureserver.net',
    port: parseInt(process.env.SMTP_PORT || '465', 10),
    secure: true, // SSL for port 465
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },

  // Recipients
  recipients: {
    digest: (process.env.DIGEST_RECIPIENTS || '').split(',').map(e => e.trim()).filter(Boolean),
    report: (process.env.REPORT_RECIPIENTS || '').split(',').map(e => e.trim()).filter(Boolean),
  },

  // Status values (must match Notion database)
  statuses: {
    draft: 'Draft',
    pendingReview: 'Pending Review',
    needsEdits: 'Needs Edits',
    approved: 'Approved',
    published: 'Published',
  },

  // Thresholds
  thresholds: {
    staleEditsDays: 2, // Days before "Needs Edits" items are considered stale
  },
};

// Validate required config
export function validateConfig() {
  const missing = [];
  
  if (!config.notion.apiKey) missing.push('NOTION_API_KEY');
  if (!config.notion.databaseId) missing.push('NOTION_DATABASE_ID');
  if (!config.smtp.user) missing.push('SMTP_USER');
  if (!config.smtp.pass) missing.push('SMTP_PASS');
  
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}
