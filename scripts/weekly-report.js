/**
 * Script 4: Weekly Metrics Report
 * 
 * Runs every Monday at 9:00 AM via GitHub Actions
 * - Published content count for the week
 * - Average time to publish
 * - Items currently in review
 * - Overdue items count
 */

import { config, validateConfig } from '../src/config.js';
import {
    getItemsByStatus,
    getRecentlyPublished,
    getOverdueReviews,
    extractContentDetails
} from '../src/notion.js';
import { sendWeeklyReport, testConnection } from '../src/email.js';

/**
 * Calculate average days from created to published
 * @param {Array} items - Published items with full details
 * @returns {number} Average days (rounded to 1 decimal)
 */
function calculateAvgPublishTime(items) {
    if (items.length === 0) return 0;

    let totalDays = 0;
    let validCount = 0;

    for (const item of items) {
        if (item.publishedDate && item.createdTime) {
            const created = new Date(item.createdTime);
            const published = new Date(item.publishedDate);
            const days = (published - created) / (1000 * 60 * 60 * 24);

            if (days >= 0) {
                totalDays += days;
                validCount++;
            }
        }
    }

    if (validCount === 0) return 0;
    return Math.round((totalDays / validCount) * 10) / 10;
}

async function main() {
    console.log('━'.repeat(60));
    console.log('📋 Content Pipeline - Weekly Report');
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
    // Gather metrics
    // ════════════════════════════════════════════════════════════
    console.log('\n🔍 Gathering weekly metrics...');

    // Published this week
    let publishedItems = [];
    try {
        const publishedPages = await getRecentlyPublished(7);
        publishedItems = publishedPages.map(extractContentDetails);
        console.log(`   ✅ Published this week: ${publishedItems.length}`);
    } catch (error) {
        console.error('❌ Error fetching published items:', error.message);
    }

    // Currently in review
    let inReviewCount = 0;
    try {
        const inReviewPages = await getItemsByStatus(config.statuses.pendingReview);
        inReviewCount = inReviewPages.length;
        console.log(`   📝 Currently in review: ${inReviewCount}`);
    } catch (error) {
        console.error('❌ Error fetching in-review items:', error.message);
    }

    // Overdue items
    let overdueCount = 0;
    try {
        const overduePages = await getOverdueReviews();
        overdueCount = overduePages.length;
        console.log(`   🚨 Overdue items: ${overdueCount}`);
    } catch (error) {
        console.error('❌ Error fetching overdue items:', error.message);
    }

    // Calculate average publish time
    const avgDaysToPublish = calculateAvgPublishTime(publishedItems);
    console.log(`   ⏱️ Average days to publish: ${avgDaysToPublish}`);

    // ════════════════════════════════════════════════════════════
    // Send report
    // ════════════════════════════════════════════════════════════
    console.log('\n📨 Sending weekly report...');

    const metrics = {
        publishedCount: publishedItems.length,
        publishedItems,
        avgDaysToPublish,
        inReviewCount,
        overdueCount,
    };

    try {
        await sendWeeklyReport(metrics);
        console.log('   ✅ Weekly report sent successfully');
    } catch (error) {
        console.error('   ❌ Failed to send report:', error.message);
        process.exit(1);
    }

    // ════════════════════════════════════════════════════════════
    // Summary
    // ════════════════════════════════════════════════════════════
    console.log('\n' + '━'.repeat(60));
    console.log('📊 WEEKLY METRICS SUMMARY');
    console.log('━'.repeat(60));
    console.log(`   ✅ Published: ${publishedItems.length}`);
    console.log(`   ⏱️ Avg days to publish: ${avgDaysToPublish}`);
    console.log(`   📝 In review: ${inReviewCount}`);
    console.log(`   🚨 Overdue: ${overdueCount}`);
    console.log('━'.repeat(60));
}

main().catch(error => {
    console.error('❌ Fatal error:', error);
    process.exit(1);
});
