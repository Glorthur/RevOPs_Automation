# RevOps Content Approval Automation

Automated email notifications for the Notion Content Pipeline workflow.

## 🎯 What It Does

| Script | Trigger | Action |
|--------|---------|--------|
| **Status Check** | Every 15 min | Emails reviewers when content needs review; emails authors when decisions are made |
| **Daily Digest** | 9:00 AM daily | Reports overdue reviews and stale edits |
| **Weekly Report** | Mondays 9:00 AM | Metrics summary: published count, avg time to publish, items in review |

## 📋 Prerequisites

1. **Notion Integration** with access to Content Pipeline database
2. **GoDaddy Email** (or any SMTP server) for sending notifications
3. **GitHub Repository** to host the automation

## 🚀 Quick Start

### 1. Clone and Install

```bash
git clone https://github.com/Glorthur/RevOPs_Automation.git
cd RevOPs_Automation
npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

**Required variables:**
| Variable | Description |
|----------|-------------|
| `NOTION_API_KEY` | Your Notion integration token |
| `NOTION_DATABASE_ID` | Content Pipeline database ID |
| `SMTP_HOST` | Email server (e.g., `smtpout.secureserver.net`) |
| `SMTP_PORT` | Usually `465` for SSL |
| `SMTP_USER` | Email address to send from |
| `SMTP_PASS` | Email password |
| `DIGEST_RECIPIENTS` | Comma-separated emails for daily digest |
| `REPORT_RECIPIENTS` | Comma-separated emails for weekly report |

### 3. Test Locally

```bash
# Check status changes and send notifications
npm run check-status

# Send daily digest
npm run daily-digest

# Send weekly report
npm run weekly-report
```

## ⚙️ GitHub Actions Setup

### Add Repository Secrets

Go to your repository → Settings → Secrets and variables → Actions

Add these secrets:
- `NOTION_API_KEY`
- `NOTION_DATABASE_ID`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASS`
- `DIGEST_RECIPIENTS`
- `REPORT_RECIPIENTS`

### Manual Testing

1. Go to Actions tab
2. Select "Content Approval Automation"
3. Click "Run workflow"
4. Choose script to run
5. Check logs for success

## 📁 Project Structure

```
revops-automation/
├── src/
│   ├── config.js     # Environment configuration
│   ├── notion.js     # Notion API helpers
│   ├── email.js      # Email templates & sending
│   └── state.js      # Notification tracking
├── scripts/
│   ├── check-status-changes.js   # Main automation
│   ├── daily-digest.js           # Daily report
│   └── weekly-report.js          # Weekly metrics
├── .github/workflows/
│   └── content-approval.yml      # GitHub Actions
├── data/
│   └── notification-state.json   # Tracks sent notifications
└── package.json
```

## 📧 Email Templates

All emails use responsive HTML with:
- Clean, modern design
- Mobile-friendly layout
- Clear call-to-action buttons
- Plain text fallback

### Approval Request
Sent to reviewer when content moves to "Pending Review"

### Decision Notification
Sent to author when content is "Approved" or "Needs Edits"

### Daily Digest
Summary of overdue reviews and stale edits

### Weekly Report
Metrics dashboard with published count, cycle time, and queue status

## 🔧 Customization

### Change Email Recipients

Edit `DIGEST_RECIPIENTS` and `REPORT_RECIPIENTS` in `.env` or GitHub Secrets.

### Adjust Thresholds

Edit `src/config.js`:
```javascript
thresholds: {
  staleEditsDays: 2,  // Days before "Needs Edits" is considered stale
}
```

### Modify Schedule

Edit `.github/workflows/content-approval.yml`:
```yaml
schedule:
  - cron: '*/15 * * * *'  # Every 15 min
  - cron: '0 9 * * *'     # Daily at 9 AM UTC
  - cron: '0 9 * * 1'     # Mondays at 9 AM UTC
```

## 🐛 Troubleshooting

### Emails not sending

1. Check SMTP credentials
2. Verify port (465 for SSL, 587 for TLS)
3. Check GitHub Actions logs for errors

### Duplicate notifications

The system uses a state file to track sent notifications. If you need to reset:
- Delete `data/notification-state.json`
- Clear GitHub Actions cache

### Missing user emails

Ensure users in Notion have email addresses set in their profiles.

## 📄 License

MIT
