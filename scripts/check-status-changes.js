/**
 * Script 1 & 2: Check for status changes and send notifications
 * 
 * Runs every 15 minutes via GitHub Actions
 * - Detects items moved to "Pending Review" → emails reviewer
 * - Detects items moved to "Approved" or "Needs Edits" → emails author
 */

import { config, validateConfig } from '../src/config.js';
import {
    getItemsByStatus,
    getFullContentDetails,
    extractContentDetails
} from '../src/notion.js';
import {
    sendApprovalRequest,
    sendDecisionNotification,
    testConnection
} from '../src/email.js';
import {
    loadState,
    saveState,
    needsNotification,
    markNotified,
    cleanupOldEntries
} from '../src/state.js';

async function main() {
    console.log('━'.repeat(60));
    console.log('📋 Content Pipeline - Status Change Check');
    console.log(`⏰ ${new Date().toISOString()}`);
    console.log('━'.repeat(60));

    // Validate configuration
    try {
        validateConfig();
    } catch (error) {
        console.error('❌ Configuration error:', error.message);
        process.exit(1);
    }

    // Test email connection
    const emailOk = await testConnection();
    if (!emailOk) {
        console.error('❌ Cannot proceed without email connectivity');
        process.exit(1);
    }

    // Load notification state
    const state = await loadState();
    console.log(`📂 Loaded state (last run: ${state.lastRun || 'never'})`);

    let approvalsSent = 0;
    let decisionsSent = 0;

    // ════════════════════════════════════════════════════════════
    // PART 1: Check for items pending review (Script 1)
    // ════════════════════════════════════════════════════════════
    console.log('\n🔍 Checking for items pending review...');

    try {
        const pendingItems = await getItemsByStatus(config.statuses.pendingReview);
        console.log(`   Found ${pendingItems.length} items in "Pending Review"`);

        for (const page of pendingItems) {
            const basic = extractContentDetails(page);

            // Check if we need to notify
            if (!needsNotification(state, page.id, config.statuses.pendingReview, page.last_edited_time)) {
                console.log(`   ⏭️ Already notified: "${basic.title}"`);
                continue;
            }

            // Get full details with user emails
            const content = await getFullContentDetails(page);
            console.log(`   📨 Sending approval request for: "${content.title}"`);

            try {
                await sendApprovalRequest(content);
                markNotified(state, page.id, config.statuses.pendingReview);
                approvalsSent++;
            } catch (error) {
                console.error(`   ❌ Failed to send for "${content.title}":`, error.message);
            }
        }
    } catch (error) {
        console.error('❌ Error checking pending reviews:', error.message);
    }

    // ════════════════════════════════════════════════════════════
    // PART 2: Check for approved items (Script 2)
    // ════════════════════════════════════════════════════════════
    console.log('\n🔍 Checking for approved items...');

    try {
        const approvedItems = await getItemsByStatus(config.statuses.approved);
        console.log(`   Found ${approvedItems.length} items in "Approved"`);

        for (const page of approvedItems) {
            const basic = extractContentDetails(page);

            if (!needsNotification(state, page.id, config.statuses.approved, page.last_edited_time)) {
                console.log(`   ⏭️ Already notified: "${basic.title}"`);
                continue;
            }

            const content = await getFullContentDetails(page);
            console.log(`   📨 Sending approval notification for: "${content.title}"`);

            try {
                await sendDecisionNotification(content);
                markNotified(state, page.id, config.statuses.approved);
                decisionsSent++;
            } catch (error) {
                console.error(`   ❌ Failed to send for "${content.title}":`, error.message);
            }
        }
    } catch (error) {
        console.error('❌ Error checking approved items:', error.message);
    }

    // ════════════════════════════════════════════════════════════
    // PART 3: Check for items needing edits (Script 2 continued)
    // ════════════════════════════════════════════════════════════
    console.log('\n🔍 Checking for items needing edits...');

    try {
        const needsEditsItems = await getItemsByStatus(config.statuses.needsEdits);
        console.log(`   Found ${needsEditsItems.length} items in "Needs Edits"`);

        for (const page of needsEditsItems) {
            const basic = extractContentDetails(page);

            if (!needsNotification(state, page.id, config.statuses.needsEdits, page.last_edited_time)) {
                console.log(`   ⏭️ Already notified: "${basic.title}"`);
                continue;
            }

            const content = await getFullContentDetails(page);
            console.log(`   📨 Sending edit request notification for: "${content.title}"`);

            try {
                await sendDecisionNotification(content);
                markNotified(state, page.id, config.statuses.needsEdits);
                decisionsSent++;
            } catch (error) {
                console.error(`   ❌ Failed to send for "${content.title}":`, error.message);
            }
        }
    } catch (error) {
        console.error('❌ Error checking needs-edits items:', error.message);
    }

    // ════════════════════════════════════════════════════════════
    // Save state and report
    // ════════════════════════════════════════════════════════════
    cleanupOldEntries(state);
    await saveState(state);

    console.log('\n' + '━'.repeat(60));
    console.log('📊 SUMMARY');
    console.log('━'.repeat(60));
    console.log(`   ✉️ Approval requests sent: ${approvalsSent}`);
    console.log(`   ✉️ Decision notifications sent: ${decisionsSent}`);
    console.log(`   💾 State saved`);
    console.log('━'.repeat(60));
}

main().catch(error => {
    console.error('❌ Fatal error:', error);
    process.exit(1);
});
