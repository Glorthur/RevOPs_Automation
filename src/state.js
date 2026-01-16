/**
 * State management for tracking notifications
 * Uses a JSON file to prevent duplicate notifications
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATE_FILE = path.join(__dirname, '..', 'data', 'notification-state.json');

/**
 * Load notification state from file
 * @returns {Promise<Object>} State object
 */
export async function loadState() {
    try {
        const data = await fs.readFile(STATE_FILE, 'utf-8');
        return JSON.parse(data);
    } catch (error) {
        // File doesn't exist or is invalid - return empty state
        return {
            lastRun: null,
            notifiedItems: {},
            // Structure: { [pageId]: { status: 'Pending Review', notifiedAt: '2024-01-01T00:00:00Z' } }
        };
    }
}

/**
 * Save notification state to file
 * @param {Object} state - State object to save
 */
export async function saveState(state) {
    // Ensure data directory exists
    const dataDir = path.dirname(STATE_FILE);
    await fs.mkdir(dataDir, { recursive: true });

    // Update last run time
    state.lastRun = new Date().toISOString();

    await fs.writeFile(STATE_FILE, JSON.stringify(state, null, 2));
}

/**
 * Check if an item needs notification
 * @param {Object} state - Current state
 * @param {string} pageId - Notion page ID
 * @param {string} currentStatus - Current status of the item
 * @param {string} lastEditedTime - ISO timestamp of last edit
 * @returns {boolean} True if notification should be sent
 */
export function needsNotification(state, pageId, currentStatus, lastEditedTime) {
    const record = state.notifiedItems[pageId];

    // Never notified - definitely needs notification
    if (!record) {
        return true;
    }

    // Status changed since last notification
    if (record.status !== currentStatus) {
        return true;
    }

    // Already notified for this status
    return false;
}

/**
 * Mark an item as notified
 * @param {Object} state - State object to update
 * @param {string} pageId - Notion page ID
 * @param {string} status - Status that was notified
 */
export function markNotified(state, pageId, status) {
    state.notifiedItems[pageId] = {
        status,
        notifiedAt: new Date().toISOString(),
    };
}

/**
 * Clean up old state entries (items older than 30 days)
 * @param {Object} state - State object to clean
 */
export function cleanupOldEntries(state) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);

    for (const [pageId, record] of Object.entries(state.notifiedItems)) {
        if (new Date(record.notifiedAt) < cutoff) {
            delete state.notifiedItems[pageId];
        }
    }
}
