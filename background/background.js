import { searchNotionPages } from '../api/notion.js';

const CACHE_KEY = 'notion_pages_cache';
const REFRESH_ALARM_NAME = 'refresh_notion_cache';

async function updateCache() {
    console.log('Atualizando o cache do Notion...');
    const response = await searchNotionPages(); // Busca todas as páginas

    // Verifica se a resposta é válida e contém o array 'results'
    if (response && !response.error && Array.isArray(response.results)) {
        // Salva apenas o array de resultados no cache
        chrome.storage.local.set({ [CACHE_KEY]: response.results }, () => {
            if (chrome.runtime.lastError) {
                console.error('Erro ao salvar o cache:', chrome.runtime.lastError);
            } else {
                console.log(`Cache atualizado com ${response.results.length} páginas.`);
            }
        });
    } else {
        console.error('Falha ao buscar dados para o cache:', response.error || 'Resposta inválida da API');
        // Opcional: limpar o cache em caso de erro para evitar dados inconsistentes
        chrome.storage.local.remove(CACHE_KEY);
    }
}

// Busca os dados quando a extensão é instalada ou atualizada
chrome.runtime.onInstalled.addListener(() => {
    updateCache();
    // Cria um alarme para atualizar o cache periodicamente
    chrome.alarms.create(REFRESH_ALARM_NAME, {
        periodInMinutes: 30
    });
});

// Listener para o alarme
chrome.alarms.onAlarm.addListener(alarm => {
    if (alarm.name === REFRESH_ALARM_NAME) {
        updateCache();
    }
});

// Listener para mudanças no storage (ex: token atualizado)
chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'sync' && (changes.notion_token || changes.favorites_page_id)) {
        console.log('Configurações alteradas. Atualizando o cache.');
        updateCache();
    }
});