document.addEventListener('DOMContentLoaded', () => {
    const searchInput = document.getElementById('search-input');
    const resultsList = document.getElementById('results-list');

    let allItems = [];

    function flattenBookmarks(bookmarkTree) {
        const bookmarks = [];
        const stack = [...bookmarkTree];
        while (stack.length > 0) {
            const node = stack.pop();
            if (node.url) {
                bookmarks.push({
                    title: node.title,
                    url: node.url,
                    type: 'bookmark'
                });
            }
            if (node.children) {
                stack.push(...node.children);
            }
        }
        return bookmarks;
    }

    function renderResults(items) {
        resultsList.innerHTML = '';
        const fragment = document.createDocumentFragment();
        items.slice(0, 200).forEach(item => {
            const li = document.createElement('li');
            const a = document.createElement('a');
            a.href = item.url;
            // Use textContent for security
            a.textContent = `${item.type === 'notion' ? '📄' : '⭐️'} ${item.title || item.url}`;
            a.target = '_blank'; // Open in new tab
            li.appendChild(a);
            fragment.appendChild(li);
        });
        resultsList.appendChild(fragment);
    }

    function loadAllData() {
        const bookmarkPromise = new Promise(resolve => {
            chrome.bookmarks.getTree(bookmarkTree => {
                resolve(flattenBookmarks(bookmarkTree));
            });
        });

        const notionPromise = new Promise(resolve => {
            chrome.storage.local.get(['notion_pages_cache'], result => {
                resolve(result.notion_pages_cache || []);
            });
        });

        Promise.all([bookmarkPromise, notionPromise]).then(([bookmarks, notionPages]) => {
            allItems = [...bookmarks, ...notionPages];
            // Sort by title
            allItems.sort((a, b) => a.title.localeCompare(b.title));
            renderResults(allItems);
        });
    }

    loadAllData();

    searchInput.addEventListener('input', () => {
        const searchTerm = searchInput.value.toLowerCase();
        if (searchTerm.length === 0) {
            renderResults(allItems);
            return;
        }

        const filteredItems = allItems.filter(item => 
            item.title.toLowerCase().includes(searchTerm) || 
            item.url.toLowerCase().includes(searchTerm)
        );
        renderResults(filteredItems);
    });
});
