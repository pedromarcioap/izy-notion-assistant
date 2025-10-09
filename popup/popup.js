import { getRecentPages, getFavoritePages, searchNotionPages, createNotionPage } from '/api/notion.js';

document.addEventListener('DOMContentLoaded', () => {
    // Elementos da UI
    const tabs = document.querySelectorAll('.tab-link');
    const tabContents = document.querySelectorAll('.tab-content');
    const recentList = document.getElementById('recent-list');
    const favoritesList = document.getElementById('favorites-list');
    const searchInput = document.getElementById('search-input');
    const searchResultsList = document.getElementById('search-results-list');

    // Elementos de Adicionar Página
    const addPageBtn = document.getElementById('add-page-btn');
    const addPageSection = document.getElementById('add-page-section');
    const createPageBtn = document.getElementById('create-page-btn');
    const cancelAddPageBtn = document.getElementById('cancel-add-page-btn');
    const newPageTitleInput = document.getElementById('new-page-title');
    const parentPageInput = document.getElementById('parent-page-input');
    const parentPagesDatalist = document.getElementById('parent-pages-list');

    let allNotionPagesCache = []; // Cache para popular o datalist

    // --- Função Auxiliar ---
    function debounce(func, delay) {
        let timeout;
        return function(...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), delay);
        };
    }

    function renderList(listElement, items) {
        listElement.innerHTML = ''; // Limpa a lista
        if (!items || items.length === 0) {
            listElement.innerHTML = '<li>Nenhum item encontrado.</li>';
            return;
        }
        const fragment = document.createDocumentFragment();
        items.forEach(item => {
            const li = document.createElement('li');
            const a = document.createElement('a');
            a.href = item.url;
            a.textContent = `📄 ${item.title || 'Sem título'}`;
            a.target = '_blank';
            li.appendChild(a);
            fragment.appendChild(li);
        });
        listElement.appendChild(fragment);
    }

    // --- Lógica das Abas ---
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            tabContents.forEach(content => content.classList.remove('active'));
            document.getElementById(tab.dataset.tab).classList.add('active');
        });
    });

    // --- Carregamento de Dados Iniciais ---
    async function initialize() {
        // Carrega Recentes
        renderList(recentList, await getRecentPages());

        // Carrega Favoritos
        renderList(favoritesList, await getFavoritePages());

        // Carrega o cache para o datalist de páginas pai
        chrome.storage.local.get(['notion_pages_cache'], (result) => {
            allNotionPagesCache = result.notion_pages_cache || [];
            const options = allNotionPagesCache.map(page =>
                `<option value="${page.title}" data-id="${page.id}"></option>`
            ).join('');
            parentPagesDatalist.innerHTML = options;
        });
    }

    // --- Lógica de Busca ---
    const handleSearch = debounce(async () => {
        const query = searchInput.value.trim();
        if (query.length > 2) {
            const results = await searchNotionPages(query);
            renderList(searchResultsList, results);
        } else {
            searchResultsList.innerHTML = '';
        }
    }, 300);

    searchInput.addEventListener('input', handleSearch);

    // --- Lógica de Adicionar Página ---
    addPageBtn.addEventListener('click', () => {
        addPageSection.classList.remove('hidden');
        addPageBtn.classList.add('hidden');
    });

    cancelAddPageBtn.addEventListener('click', () => {
        addPageSection.classList.add('hidden');
        addPageBtn.classList.remove('hidden');
        newPageTitleInput.value = '';
        parentPageInput.value = '';
    });

    createPageBtn.addEventListener('click', async () => {
        const title = newPageTitleInput.value.trim();
        const parentTitle = parentPageInput.value.trim();

        if (!title || !parentTitle) {
            alert('Por favor, preencha o título e selecione uma página pai.');
            return;
        }

        // Encontra o ID da página pai a partir do datalist
        const parentOption = Array.from(parentPagesDatalist.options).find(
            opt => opt.value === parentTitle
        );
        const parentId = parentOption ? parentOption.dataset.id : null;

        if (!parentId) {
            alert('Página pai inválida. Por favor, selecione uma da lista.');
            return;
        }

        createPageBtn.textContent = 'Criando...';
        createPageBtn.disabled = true;

        const newPage = await createNotionPage(parentId, title);

        if (newPage) {
            alert('Página criada com sucesso!');
            window.open(newPage.url, '_blank'); // Abre a nova página
            cancelAddPageBtn.click(); // Reseta a UI
        } else {
            alert('Falha ao criar a página. Verifique as permissões da integração e o console para mais detalhes.');
        }

        createPageBtn.textContent = 'Criar';
        createPageBtn.disabled = false;
    });

    // Inicia a extensão
    initialize();
});