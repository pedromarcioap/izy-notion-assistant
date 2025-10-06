document.addEventListener('DOMContentLoaded', () => {
    const tokenInput = document.getElementById('notion-token-input');
    const saveButton = document.getElementById('save-token-button');
    const statusMessage = document.getElementById('status-message');

    // Load the saved token and display it in the input field
    chrome.storage.sync.get(['notion_token'], (result) => {
        if (result.notion_token) {
            tokenInput.value = result.notion_token;
        }
    });

    saveButton.addEventListener('click', () => {
        const token = tokenInput.value.trim();
        if (token) {
            chrome.storage.sync.set({ 'notion_token': token }, () => {
                statusMessage.textContent = 'Token salvo com sucesso!';
                statusMessage.style.color = 'green';
                setTimeout(() => {
                    statusMessage.textContent = '';
                }, 3000);
            });
        } else {
            statusMessage.textContent = 'Por favor, insira um token.';
            statusMessage.style.color = 'red';
        }
    });
});
