/**
 * Script 3: Daily Digest
 * 
 * Runs daily at 9:00 AM via GitHub Actions
 * - Reports overdue reviews (Pending Review + past due date)
 * - Reports stale edits (Needs Edits + not edited in 48+ hours)
 */

import { config, validateConfig } from '../src/config.js';
import {
    getOverdueReviews,
    getStaleEdits,
    getFullContentDetails
} from '../src/notion.js';
import { sendDailyDigest, testConnection } from '../src/email.js';

async function main() {
    console.log('━'.repeat(60));
    console.log('📋 Content Pipeline - Daily Digest');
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

    // ════════════════════════════════════════════════════════════
    // Gather data
    // ════════════════════════════════════════════════════════════
    console.log('\n🔍 Gathering digest data...');

    // Get overdue reviews
    let overdueReviews = [];
    try {
        const overduePages = await getOverdueReviews();
        console.log(`   Found ${overduePages.length} overdue reviews`);

        overdueReviews = await Promise.all(
            overduePages.map(page => getFullContentDetails(page))
        );
    } catch (error) {
        console.error('❌ Error fetching overdue reviews:', error.message);
    }

    // Get stale edits
    let staleEdits = [];
    try {
        const stalePages = await getStaleEdits();
        console.log(`   Found ${stalePages.length} stale edits (48+ hours)`);

        staleEdits = await Promise.all(
            stalePages.map(page => getFullContentDetails(page))
        );
    } catch (error) {
        console.error('❌ Error fetching stale edits:', error.message);
    }

    // ════════════════════════════════════════════════════════════
    // Send digest
    // ════════════════════════════════════════════════════════════
    console.log('\n📨 Sending daily digest...');

    if (overdueReviews.length === 0 && staleEdits.length === 0) {
        console.log('   ✅ No issues to report - skipping digest email');
    } else {
        try {
            await sendDailyDigest({ overdueReviews, staleEdits });
            console.log('   ✅ Digest sent successfully');
        } catch (error) {
            console.error('   ❌ Failed to send digest:', error.message);
            process.exit(1);
        }
    }

    // ════════════════════════════════════════════════════════════
    // Summary
    // ════════════════════════════════════════════════════════════
    console.log('\n' + '━'.repeat(60));
    console.log('📊 SUMMARY');
    console.log('━'.repeat(60));
    console.log(`   🚨 Overdue reviews: ${overdueReviews.length}`);
    console.log(`   ⏰ Stale edits: ${staleEdits.length}`);
    console.log('━'.repeat(60));
}

main().catch(error => {
    console.error('❌ Fatal error:', error);
    process.exit(1);
});
