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
        return null;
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
            console.error(`Erro na API do Notion (${response.status}):`, await response.json());
            return null;
        }
        return response.json();
    } catch (error) {
        console.error('Erro ao fazer requisição para a API do Notion:', error);
        return null;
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
    const body = { query };
    const data = await notionApiRequest('/search', {
        method: 'POST',
        body: JSON.stringify(body)
    });

    return data ? data.results.map(mapNotionResult).filter(Boolean) : [];
}

export async function getRecentPages() {
    const body = {
        sort: {
            direction: 'descending',
            timestamp: 'last_edited_time'
        }
    };
    const data = await notionApiRequest('/search', {
        method: 'POST',
        body: JSON.stringify(body)
    });

    return data ? data.results.map(mapNotionResult).filter(Boolean) : [];
}

export async function getFavoritePages() {
    const { favorites_page_id } = await new Promise(resolve =>
        chrome.storage.sync.get('favorites_page_id', resolve)
    );

    if (!favorites_page_id) {
        console.log('ID da página de favoritos não configurado.');
        return [];
    }

    const data = await notionApiRequest(`/blocks/${favorites_page_id}/children`);
    if (!data || !data.results) return [];

    const pageLinks = [];
    for (const block of data.results) {
        let linked_page_id = null;
        if (block.type === 'child_page') {
            // Se o bloco é uma sub-página, o ID da página é o próprio ID do bloco
            linked_page_id = block.id;
        } else if (block.type === 'link_to_page' && block.link_to_page.type === 'page_id') {
            // Se o bloco é um link para outra página
            linked_page_id = block.link_to_page.page_id;
        }

        if (linked_page_id) {
            const pageDetails = await notionApiRequest(`/pages/${linked_page_id}`);
            if (pageDetails) {
                pageLinks.push(mapNotionResult(pageDetails));
            }
        }
    }

    return pageLinks.filter(Boolean);
}

export async function createNotionPage(parentId, title) {
    if (!parentId || !title) {
        console.error('É necessário um ID pai e um título para criar a página.');
        return null;
    }

    // Tenta criar como sub-página de uma página
    const pageBody = {
        parent: { page_id: parentId },
        properties: {
            title: [{ text: { content: title } }]
        }
    };
    let data = await notionApiRequest('/pages', {
        method: 'POST',
        body: JSON.stringify(pageBody)
    });

    // Se a primeira tentativa falhar, tenta criar como uma página dentro de um banco de dados
    if (!data) {
        console.log("Falha ao criar como sub-página, tentando como entrada de banco de dados...");
        const dbBody = {
            parent: { database_id: parentId },
            properties: {
                // A API do Notion requer que a propriedade do título corresponda ao nome da coluna no banco de dados.
                // 'title' ou 'Name' são os nomes mais comuns para a propriedade principal.
                'Name': { title: [{ text: { content: title } }] },
            }
        };

        // Tenta com 'Name' primeiro
        let dbData = await notionApiRequest('/pages', {
            method: 'POST',
            body: JSON.stringify(dbBody)
        });

        // Se falhar com 'Name', tenta com 'title'
        if (!dbData) {
            console.log("Falha com a propriedade 'Name', tentando com 'title'...");
            dbBody.properties = { 'title': { title: [{ text: { content: title } }] } };
            dbData = await notionApiRequest('/pages', {
                method: 'POST',
                body: JSON.stringify(dbBody)
            });
        }
        data = dbData;
    }

    return data ? mapNotionResult(data) : null;
}