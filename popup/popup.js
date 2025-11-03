import { getRecentPages, getFavoritePages, searchNotionPages, createNotionPage, createNotionDatabase, getDatabaseProperties } from '../api/notion.js';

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
    const parentSelectionGroup = document.getElementById('parent-selection-group');
    const dynamicPropertiesContainer = document.getElementById('dynamic-properties-container');

    let allNotionPagesCache = [];
    let currentDatabaseProperties = null; // To store properties of the selected database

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
            parentItemsDatalist.innerHTML = allNotionPagesCache.map(page => `<option value="${page.title}" data-id="${page.id}" data-object="${page.object}"></option>`).join('');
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
        dynamicPropertiesContainer.innerHTML = ''; // Clear dynamic properties
        currentDatabaseProperties = null;
    });

    // --- Lógica de Propriedades Dinâmicas ---
    parentItemInput.addEventListener('input', debounce(async () => {
        const parentTitle = parentItemInput.value.trim();
        const parentOption = Array.from(parentItemsDatalist.options).find(opt => opt.value === parentTitle);
        dynamicPropertiesContainer.innerHTML = ''; // Clear previous properties
        currentDatabaseProperties = null;

        if (parentOption) {
            const parentId = parentOption.dataset.id;
            const parentObject = parentOption.dataset.object;

            if (parentObject === 'database') {
                const properties = await getDatabaseProperties(parentId);
                if (properties && !properties.error) {
                    currentDatabaseProperties = properties;
                    renderDatabasePropertiesForm(properties);
                } else {
                    console.error('Erro ao buscar propriedades do banco de dados:', properties.error);
                }
            }
        }
    }, 300));

    function renderDatabasePropertiesForm(properties) {
        dynamicPropertiesContainer.innerHTML = ''; // Clear existing form
        for (const propName in properties) {
            const prop = properties[propName];
            // Skip title property as it's handled by newItemTitleInput
            if (prop.type === 'title') continue;

            const formGroup = document.createElement('div');
            formGroup.className = 'form-group';

            const label = document.createElement('label');
            label.textContent = propName;
            formGroup.appendChild(label);

            let inputElement;
            switch (prop.type) {
                case 'rich_text':
                    inputElement = document.createElement('input');
                    inputElement.type = 'text';
                    inputElement.id = `prop-${propName}`;
                    inputElement.dataset.propType = prop.type;
                    inputElement.dataset.propName = propName;
                    break;
                case 'select':
                    inputElement = document.createElement('select');
                    inputElement.id = `prop-${propName}`;
                    inputElement.dataset.propType = prop.type;
                    inputElement.dataset.propName = propName;
                    // Add a default empty option
                    const defaultOption = document.createElement('option');
                    defaultOption.value = '';
                    defaultOption.textContent = 'Selecione...';
                    inputElement.appendChild(defaultOption);
                    prop.select.options.forEach(option => {
                        const opt = document.createElement('option');
                        opt.value = option.name;
                        opt.textContent = option.name;
                        inputElement.appendChild(opt);
                    });
                    break;
                case 'multi_select':
                    // For multi-select, we'll use a text input where user can type comma-separated values
                    inputElement = document.createElement('input');
                    inputElement.type = 'text';
                    inputElement.id = `prop-${propName}`;
                    inputElement.dataset.propType = prop.type;
                    inputElement.dataset.propName = propName;
                    inputElement.placeholder = 'Separar por vírgulas';
                    break;
                // Add more cases for other property types as needed (e.g., number, date, checkbox)
                default:
                    // For unsupported types, just log and skip for now
                    console.log(`Tipo de propriedade não suportado para edição: ${prop.type}`);
                    continue;
            }
            formGroup.appendChild(inputElement);
            dynamicPropertiesContainer.appendChild(formGroup);
        }
    }

    createItemBtn.addEventListener('click', async () => {
        const createType = document.querySelector('input[name="create-type"]:checked').value;
        const title = newItemTitleInput.value.trim();
        const parentTitle = parentItemInput.value.trim();

        if (!title) { alert('Por favor, insira um título.'); return; }

        let parentId = null;
        if (!parentTitle) { alert('Por favor, selecione um item pai.'); return; }
        const parentOption = Array.from(parentItemsDatalist.options).find(opt => opt.value === parentTitle);
        parentId = parentOption ? parentOption.dataset.id : null;
        if (!parentId) { alert('Item pai inválido. Por favor, selecione um da lista.'); return; }

        createItemBtn.textContent = 'Criando...';
        createItemBtn.disabled = true;

        let response;
        if (createType === 'page') {
            const properties = {};
            // Add title property
            const titlePropName = Object.keys(currentDatabaseProperties).find(key => currentDatabaseProperties[key].type === 'title');
            if (titlePropName) {
                properties[titlePropName] = { title: [{ text: { content: title } }] };
            } else {
                // Fallback if no title property found, though Notion usually ensures one
                console.warn('Propriedade de título não encontrada no banco de dados. Usando título genérico.');
                properties['Name'] = { title: [{ text: { content: title } }] };
            }

            // Gather dynamic properties
            dynamicPropertiesContainer.querySelectorAll('input, select').forEach(input => {
                const propName = input.dataset.propName;
                const propType = input.dataset.propType;
                const value = input.value.trim();

                if (value) {
                    switch (propType) {
                        case 'rich_text':
                            properties[propName] = { rich_text: [{ text: { content: value } }] };
                            break;
                        case 'select':
                            properties[propName] = { select: { name: value } };
                            break;
                        case 'multi_select':
                            properties[propName] = { multi_select: value.split(',').map(tag => ({ name: tag.trim() })) };
                            break;
                    }
                }
            });

            response = await createNotionPage(parentId, properties);
        } else {
            // For database creation, properties are fixed for now
            response = await createNotionDatabase(parentId, title, false);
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