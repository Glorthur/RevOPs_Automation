/**
 * Notion API client and helper functions for Content Pipeline
 */

import { Client } from '@notionhq/client';
import { config } from './config.js';

// Initialize Notion client
const notion = new Client({ auth: config.notion.apiKey });

/**
 * Query the Content Pipeline database with optional filters
 * @param {Object} filter - Notion filter object
 * @returns {Promise<Array>} Array of page objects
 */
export async function queryDatabase(filter = undefined) {
    const results = [];
    let hasMore = true;
    let startCursor = undefined;

    while (hasMore) {
        const response = await notion.databases.query({
            database_id: config.notion.databaseId,
            filter,
            start_cursor: startCursor,
        });

        results.push(...response.results);
        hasMore = response.has_more;
        startCursor = response.next_cursor;
    }

    return results;
}

/**
 * Get items by status
 * @param {string} status - Status value to filter by
 * @returns {Promise<Array>} Array of matching items
 */
export async function getItemsByStatus(status) {
    return queryDatabase({
        property: 'Status',
        status: { equals: status },
    });
}

/**
 * Get items pending review that are overdue
 * @returns {Promise<Array>} Array of overdue items
 */
export async function getOverdueReviews() {
    const today = new Date().toISOString().split('T')[0];

    return queryDatabase({
        and: [
            { property: 'Status', status: { equals: config.statuses.pendingReview } },
            { property: 'Due Date', date: { on_or_before: today } },
        ],
    });
}

/**
 * Get items in "Needs Edits" status that haven't been updated recently
 * @returns {Promise<Array>} Array of stale items
 */
export async function getStaleEdits() {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - config.thresholds.staleEditsDays);
    const cutoffISO = cutoffDate.toISOString();

    const needsEdits = await getItemsByStatus(config.statuses.needsEdits);

    // Filter to items not edited since cutoff
    return needsEdits.filter(item => {
        const lastEdited = new Date(item.last_edited_time);
        return lastEdited < cutoffDate;
    });
}

/**
 * Get items published in the last N days
 * @param {number} days - Number of days to look back
 * @returns {Promise<Array>} Array of published items
 */
export async function getRecentlyPublished(days = 7) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startISO = startDate.toISOString().split('T')[0];

    return queryDatabase({
        and: [
            { property: 'Status', status: { equals: config.statuses.published } },
            { property: 'Published Date', date: { on_or_after: startISO } },
        ],
    });
}

/**
 * Get a user's details by ID
 * @param {string} userId - Notion user ID
 * @returns {Promise<Object>} User object with name and email
 */
export async function getUser(userId) {
    try {
        const user = await notion.users.retrieve({ user_id: userId });
        return {
            id: user.id,
            name: user.name || 'Unknown',
            email: user.person?.email || null,
        };
    } catch (error) {
        console.error(`Failed to get user ${userId}:`, error.message);
        return { id: userId, name: 'Unknown', email: null };
    }
}

/**
 * Extract content details from a Notion page
 * @param {Object} page - Notion page object
 * @returns {Object} Parsed content details
 */
export function extractContentDetails(page) {
    const props = page.properties;

    // Helper to get text from title/rich_text
    const getText = (prop) => {
        if (!prop) return '';
        if (prop.title) return prop.title.map(t => t.plain_text).join('');
        if (prop.rich_text) return prop.rich_text.map(t => t.plain_text).join('');
        return '';
    };

    // Helper to get person IDs
    const getPeople = (prop) => {
        if (!prop?.people) return [];
        return prop.people.map(p => p.id);
    };

    // Helper to get select value
    const getSelect = (prop) => {
        return prop?.select?.name || prop?.status?.name || '';
    };

    // Helper to get date
    const getDate = (prop) => {
        return prop?.date?.start || null;
    };

    // Helper to get URL
    const getUrl = (prop) => {
        return prop?.url || null;
    };

    return {
        id: page.id,
        url: page.url,
        title: getText(props['Title']),
        contentType: getSelect(props['Content Type']),
        status: getSelect(props['Status']),
        authorIds: getPeople(props['Author']),
        reviewerIds: getPeople(props['Reviewer']),
        dueDate: getDate(props['Due Date']),
        feedback: getText(props['Feedback']),
        destination: getSelect(props['Destination']),
        contentLink: getUrl(props['Content Link']),
        publishedDate: getDate(props['Published Date']),
        publishedLink: getUrl(props['Published Link']),
        createdTime: page.created_time,
        lastEditedTime: page.last_edited_time,
    };
}

/**
 * Get full content details with author/reviewer names resolved
 * @param {Object} page - Notion page object
 * @returns {Promise<Object>} Content with resolved user details
 */
export async function getFullContentDetails(page) {
    const content = extractContentDetails(page);

    // Resolve author details
    if (content.authorIds.length > 0) {
        const authors = await Promise.all(content.authorIds.map(getUser));
        content.authors = authors;
        content.authorNames = authors.map(a => a.name).join(', ');
        content.authorEmails = authors.map(a => a.email).filter(Boolean);
    } else {
        content.authors = [];
        content.authorNames = 'Unknown';
        content.authorEmails = [];
    }

    // Resolve reviewer details
    if (content.reviewerIds.length > 0) {
        const reviewers = await Promise.all(content.reviewerIds.map(getUser));
        content.reviewers = reviewers;
        content.reviewerNames = reviewers.map(r => r.name).join(', ');
        content.reviewerEmails = reviewers.map(r => r.email).filter(Boolean);
    } else {
        content.reviewers = [];
        content.reviewerNames = 'Unknown';
        content.reviewerEmails = [];
    }

    return content;
}

export { notion };
