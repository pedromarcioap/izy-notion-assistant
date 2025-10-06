import { searchNotionPages } from './api/notion.js';

const CACHE_KEY = 'notion_pages_cache';
const REFRESH_ALARM_NAME = 'refresh_notion_cache';

async function updateCache() {
    console.log('Refreshing Notion cache...');
    const pages = await searchNotionPages();
    chrome.storage.local.set({ [CACHE_KEY]: pages }, () => {
        console.log(`Cache updated with ${pages.length} pages.`);
    });
}

// Fetch data when the extension is first installed or updated
chrome.runtime.onInstalled.addListener(() => {
    updateCache();
    // Create an alarm to refresh the cache periodically
    chrome.alarms.create(REFRESH_ALARM_NAME, {
        periodInMinutes: 30
    });
});

// Listener for the alarm
chrome.alarms.onAlarm.addListener(alarm => {
    if (alarm.name === REFRESH_ALARM_NAME) {
        updateCache();
    }
});

// Listen for changes in the sync storage (e.g., token update)
chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'sync' && changes.notion_token) {
        console.log('Notion token changed. Refreshing cache.');
        updateCache();
    }
});
