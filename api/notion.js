const NOTION_API_VERSION = '2022-06-28';

async function getNotionToken() {
    return new Promise((resolve) => {
        chrome.storage.sync.get(['notion_token'], (result) => {
            resolve(result.notion_token);
        });
    });
}

async function searchNotionPages(query = '') {
    const token = await getNotionToken();
    if (!token) {
        console.log('Notion token not found.');
        return [];
    }

    try {
        const response = await fetch('https://api.notion.com/v1/search', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Notion-Version': NOTION_API_VERSION,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ query: query })
        });

        if (!response.ok) {
            console.error('Notion API error:', response.status, await response.json());
            return [];
        }

        const data = await response.json();
        return data.results.map(page => {
            const title = page.properties.title?.title[0]?.plain_text || page.properties.Name?.title[0]?.plain_text || 'Untitled';
            return {
                title: title,
                url: page.url,
                type: 'notion'
            };
        });
    } catch (error) {
        console.error('Error fetching from Notion API:', error);
        return [];
    }
}
