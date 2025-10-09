document.addEventListener('DOMContentLoaded', () => {
    const tokenInput = document.getElementById('notion-token-input');
    const favoritesPageIdInput = document.getElementById('favorites-page-id-input');
    const saveButton = document.getElementById('save-button');
    const statusMessage = document.getElementById('status-message');

    // Carrega as configurações salvas (token e ID da página de favoritos)
    function loadSettings() {
        chrome.storage.sync.get(['notion_token', 'favorites_page_id'], (result) => {
            if (result.notion_token) {
                tokenInput.value = result.notion_token;
            }
            if (result.favorites_page_id) {
                favoritesPageIdInput.value = result.favorites_page_id;
            }
        });
    }

    // Salva as configurações
    function saveSettings() {
        const token = tokenInput.value.trim();
        const favoritesPageId = favoritesPageIdInput.value.trim();

        if (!token) {
            showStatus('Por favor, insira um token do Notion.', 'red');
            return;
        }

        const settings = {
            'notion_token': token,
            'favorites_page_id': favoritesPageId
        };

        chrome.storage.sync.set(settings, () => {
            showStatus('Configurações salvas com sucesso!', 'green');
        });
    }

    // Mostra uma mensagem de status para o usuário
    function showStatus(message, color) {
        statusMessage.textContent = message;
        statusMessage.style.color = color;
        setTimeout(() => {
            statusMessage.textContent = '';
        }, 3000);
    }

    // Adiciona o listener de evento ao botão de salvar
    saveButton.addEventListener('click', saveSettings);

    // Carrega as configurações ao abrir a página
    loadSettings();
});