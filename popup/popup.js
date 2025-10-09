import { getRecentPages, getFavoritePages, searchNotionPages, createNotionPage, createNotionDatabase } from '/api/notion.js';

document.addEventListener('DOMContentLoaded', () => {
    // --- Elementos da UI ---
    const tabs = document.querySelectorAll('.tab-link');
    const tabContents = document.querySelectorAll('.tab-content');
    const recentList = document.getElementById('recent-list');
    const favoritesList = document.getElementById('favorites-list');
    const searchInput = document.getElementById('search-input');
    const searchResultsList = document.getElementById('search-results-list');

    // --- Elementos de Criação ---
    const addNewBtn = document.getElementById('add-new-btn');
    const addNewSection = document.getElementById('add-new-section');
    const createItemBtn = document.getElementById('create-item-btn');
    const cancelCreateBtn = document.getElementById('cancel-create-btn');
    const newItemTitleInput = document.getElementById('new-item-title');
    const parentItemInput = document.getElementById('parent-item-input');
    const parentItemsDatalist = document.getElementById('parent-items-list');
    const createInRootCheckbox = document.getElementById('create-in-root');
    const parentSelectionGroup = document.getElementById('parent-selection-group');

    let allNotionPagesCache = [];

    // --- Funções Auxiliares ---
    function debounce(func, delay) {
        let timeout;
        return function(...args) { clearTimeout(timeout); timeout = setTimeout(() => func.apply(this, args), delay); };
    }

    function renderList(listElement, apiResponse) {
        listElement.innerHTML = '';
        if (apiResponse.error) { listElement.innerHTML = `<li>Erro: ${apiResponse.error}</li>`; return; }
        const items = apiResponse.results;
        if (!items || items.length === 0) { listElement.innerHTML = '<li>Nenhum item encontrado. Verifique as permissões da integração.</li>'; return; }
        const fragment = document.createDocumentFragment();
        items.forEach(item => {
            if (!item) return;
            const li = document.createElement('li');
            const a = document.createElement('a');
            a.href = item.url; a.textContent = `📄 ${item.title || 'Sem título'}`; a.target = '_blank';
            li.appendChild(a); fragment.appendChild(li);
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
        renderList(recentList, await getRecentPages());
        renderList(favoritesList, await getFavoritePages());
        chrome.storage.local.get(['notion_pages_cache'], (result) => {
            allNotionPagesCache = result.notion_pages_cache || [];
            parentItemsDatalist.innerHTML = allNotionPagesCache.map(page => `<option value="${page.title}" data-id="${page.id}"></option>`).join('');
        });
    }

    // --- Lógica de Busca ---
    const handleSearch = debounce(async () => {
        const query = searchInput.value.trim();
        if (query.length > 1) { renderList(searchResultsList, await searchNotionPages(query)); } else { searchResultsList.innerHTML = ''; }
    }, 300);
    searchInput.addEventListener('input', handleSearch);

    // --- Lógica de Adicionar Novo Conteúdo ---
    addNewBtn.addEventListener('click', () => {
        addNewSection.classList.remove('hidden');
        addNewBtn.classList.add('hidden');
    });

    cancelCreateBtn.addEventListener('click', () => {
        addNewSection.classList.add('hidden');
        addNewBtn.classList.remove('hidden');
        newItemTitleInput.value = '';
        parentItemInput.value = '';
        createInRootCheckbox.checked = false;
        parentSelectionGroup.classList.remove('hidden');
    });

    createInRootCheckbox.addEventListener('change', (e) => {
        if (e.target.checked) {
            parentSelectionGroup.classList.add('hidden');
            parentItemInput.value = '';
        } else {
            parentSelectionGroup.classList.remove('hidden');
        }
    });

    createItemBtn.addEventListener('click', async () => {
        const createType = document.querySelector('input[name="create-type"]:checked').value;
        const title = newItemTitleInput.value.trim();
        const inRoot = createInRootCheckbox.checked;
        const parentTitle = parentItemInput.value.trim();

        if (!title) { alert('Por favor, insira um título.'); return; }

        let parentId = null;
        if (!inRoot) {
            if (!parentTitle) { alert('Por favor, selecione um item pai ou marque a opção para criar na raiz.'); return; }
            const parentOption = Array.from(parentItemsDatalist.options).find(opt => opt.value === parentTitle);
            parentId = parentOption ? parentOption.dataset.id : null;
            if (!parentId) { alert('Item pai inválido. Por favor, selecione um da lista.'); return; }
        }

        createItemBtn.textContent = 'Criando...';
        createItemBtn.disabled = true;

        let response;
        if (createType === 'page') {
            response = await createNotionPage(parentId, title, inRoot);
        } else {
            response = await createNotionDatabase(parentId, title, inRoot);
        }

        if (response && !response.error) {
            alert('Item criado com sucesso!');
            window.open(response.url, '_blank');
            cancelCreateBtn.click();
        } else {
            alert(`Falha ao criar o item: ${response.error || 'Erro desconhecido.'}`);
        }

        createItemBtn.textContent = 'Criar';
        createItemBtn.disabled = false;
    });

    initialize();
});