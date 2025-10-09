const NOTION_API_VERSION = '2022-06-28';

// --- Funções Auxiliares ---

async function getNotionToken() {
    return new Promise((resolve) => {
        chrome.storage.sync.get(['notion_token'], (result) => {
            resolve(result.notion_token);
        });
    });
}

async function notionApiRequest(endpoint, options = {}) {
    const token = await getNotionToken();
    if (!token) {
        console.log('Token do Notion não encontrado.');
        return { error: 'Token não configurado. Por favor, configure-o na página de opções.' };
    }

    const headers = {
        'Authorization': `Bearer ${token}`,
        'Notion-Version': NOTION_API_VERSION,
        'Content-Type': 'application/json'
    };

    try {
        const response = await fetch(`https://api.notion.com/v1${endpoint}`, {
            ...options,
            headers: { ...headers, ...options.headers },
        });

        if (!response.ok) {
            const errorData = await response.json();
            console.error(`Erro na API do Notion (${response.status}):`, errorData);
            return { error: errorData.message || `Erro ${response.status}` };
        }
        return response.json();
    } catch (error) {
        console.error('Erro ao fazer requisição para a API do Notion:', error);
        return { error: error.message };
    }
}

function mapNotionResult(page) {
    if (!page || !page.properties) return null;
    const titleProperty = Object.values(page.properties).find(prop => prop.id === 'title');
    const title = titleProperty?.title[0]?.plain_text || 'Sem título';
    return {
        id: page.id,
        title: title,
        url: page.url,
        type: 'notion'
    };
}

// --- Funções da API ---

export async function searchNotionPages(query = '') {
    const data = await notionApiRequest('/search', {
        method: 'POST',
        body: JSON.stringify({ query })
    });
    if (data.error) return data;
    data.results = data.results.map(mapNotionResult).filter(Boolean);
    return data;
}

export async function getRecentPages() {
    const data = await notionApiRequest('/search', {
        method: 'POST',
        body: JSON.stringify({ sort: { direction: 'descending', timestamp: 'last_edited_time' } })
    });
    if (data.error) return data;
    data.results = data.results.map(mapNotionResult).filter(Boolean);
    return data;
}

export async function getFavoritePages() {
    const { favorites_page_id } = await new Promise(resolve =>
        chrome.storage.sync.get('favorites_page_id', resolve)
    );
    if (!favorites_page_id) return { results: [] };

    const data = await notionApiRequest(`/blocks/${favorites_page_id}/children`);
    if (data.error) return data;

    const pagePromises = data.results.map(async (block) => {
        let linked_page_id = null;
        if (block.type === 'child_page') linked_page_id = block.id;
        else if (block.type === 'link_to_page' && block.link_to_page.type === 'page_id') linked_page_id = block.link_to_page.page_id;

        if (linked_page_id) {
            const pageDetails = await notionApiRequest(`/pages/${linked_page_id}`);
            return pageDetails && !pageDetails.error ? mapNotionResult(pageDetails) : null;
        }
        return null;
    });

    const favoritePages = (await Promise.all(pagePromises)).filter(Boolean);
    return { results: favoritePages };
}

export async function createNotionPage(parentId, title) {
    if (!parentId || !title) return { error: 'ID pai e título são necessários.' };

    const parentInfo = await notionApiRequest(`/pages/${parentId}`);
    if (parentInfo && parentInfo.parent && parentInfo.parent.type === 'database_id') {
         // Se o pai for uma página que pertence a um DB, o novo pai é o DB
        parentId = parentInfo.parent.database_id;
    }

    const dbInfo = await notionApiRequest(`/databases/${parentId}`);
    if (dbInfo && !dbInfo.error) {
        const titleKey = Object.keys(dbInfo.properties).find(key => dbInfo.properties[key].type === 'title');
        if (!titleKey) return { error: 'Não foi possível encontrar a propriedade "title" no banco de dados.' };

        const body = {
            parent: { database_id: parentId },
            properties: { [titleKey]: { title: [{ text: { content: title } }] } }
        };
        return notionApiRequest('/pages', { method: 'POST', body: JSON.stringify(body) });
    }

    const pageInfo = await notionApiRequest(`/pages/${parentId}`);
    if (pageInfo && !pageInfo.error) {
        const body = {
            parent: { page_id: parentId },
            properties: { title: [{ text: { content: title } }] }
        };
        return notionApiRequest('/pages', { method: 'POST', body: JSON.stringify(body) });
    }

    return { error: "O ID pai fornecido não é uma página nem um banco de dados válido." };
}