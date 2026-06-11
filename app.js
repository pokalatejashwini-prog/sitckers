/* ============================================
   StickerLab — App Logic
   Navigation, Gallery, Save/Download, Toasts
   ============================================ */

const StickerApp = (() => {
    const STORAGE_KEY = 'stickerlab_stickers';

    // --- Init ---
    function init() {
        bindNavigation();
        bindGalleryActions();
        bindSaveModal();
        loadGallery();
        updateGalleryCount();
    }

    // --- Navigation ---
    function bindNavigation() {
        document.querySelectorAll('.nav-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                const view = tab.dataset.view;
                switchView(view);
            });
        });

        // Login form
        const loginForm = document.getElementById('login-form');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => {
                e.preventDefault();
                document.getElementById('app-header').classList.remove('hidden');
                switchView('editor');
            });
        }

        // Gallery empty state CTA
        const goEditorBtn = document.getElementById('btn-go-editor');
        if (goEditorBtn) {
            goEditorBtn.addEventListener('click', () => switchView('editor'));
        }
    }

    function switchView(viewName) {
        // Update tabs
        document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
        const activeTab = document.querySelector(`.nav-tab[data-view="${viewName}"]`);
        if (activeTab) activeTab.classList.add('active');

        // Update views
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        const activeView = document.getElementById(viewName + '-view');
        if (activeView) activeView.classList.add('active');

        // Refresh gallery when switching to it
        if (viewName === 'gallery') {
            loadGallery();
        }
    }

    // --- Save Modal ---
    function bindSaveModal() {
        const saveBtn = document.getElementById('btn-save');
        const downloadBtn = document.getElementById('btn-download');
        const modal = document.getElementById('save-modal');
        const cancelBtn = document.getElementById('modal-cancel');
        const confirmBtn = document.getElementById('modal-confirm');
        const nameInput = document.getElementById('sticker-name');

        // Open save modal
        saveBtn.addEventListener('click', () => {
            openSaveModal();
        });

        // Direct download
        downloadBtn.addEventListener('click', () => {
            downloadSticker();
        });

        // Cancel modal
        cancelBtn.addEventListener('click', () => {
            modal.classList.add('hidden');
        });

        // Click overlay to close
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.add('hidden');
            }
        });

        // Confirm save
        confirmBtn.addEventListener('click', () => {
            const name = nameInput.value.trim() || 'Sticker ' + (getStickers().length + 1);
            saveSticker(name);
            modal.classList.add('hidden');
            nameInput.value = '';
        });

        // Enter key in name field
        nameInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                confirmBtn.click();
            }
        });

        // Escape to close modal
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
                modal.classList.add('hidden');
            }
        });
    }

    function openSaveModal() {
        const modal = document.getElementById('save-modal');
        const previewCanvas = document.getElementById('preview-canvas');
        const previewCtx = previewCanvas.getContext('2d');
        const mainCanvas = StickerEditor.getCanvas();

        // Draw preview
        previewCtx.clearRect(0, 0, 128, 128);
        previewCtx.drawImage(mainCanvas, 0, 0, 128, 128);

        // Set default name
        const nameInput = document.getElementById('sticker-name');
        nameInput.value = '';
        nameInput.placeholder = 'Sticker ' + (getStickers().length + 1);

        modal.classList.remove('hidden');

        // Focus input
        setTimeout(() => nameInput.focus(), 100);
    }

    // --- Storage ---
    function getStickers() {
        try {
            const data = localStorage.getItem(STORAGE_KEY);
            return data ? JSON.parse(data) : [];
        } catch {
            return [];
        }
    }

    function setStickers(stickers) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(stickers));
        } catch (e) {
            showToast('Storage is full! Try deleting some stickers.', 'error');
        }
    }

    function saveSticker(name) {
        const dataURL = StickerEditor.getDataURL();
        const stickers = getStickers();

        stickers.unshift({
            id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            name: name,
            data: dataURL,
            createdAt: new Date().toISOString(),
        });

        setStickers(stickers);
        updateGalleryCount();
        showToast('Sticker saved! ✨', 'success');
    }

    function deleteSticker(id) {
        let stickers = getStickers();
        stickers = stickers.filter(s => s.id !== id);
        setStickers(stickers);
        updateGalleryCount();
        loadGallery();
        showToast('Sticker deleted', 'info');
    }

    // --- Download ---
    function downloadSticker(dataURL, fileName) {
        const url = dataURL || StickerEditor.getDataURL();
        const name = fileName || 'stickerlab-' + Date.now() + '.png';

        const link = document.createElement('a');
        link.download = name;
        link.href = url;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        showToast('Downloaded! 📥', 'success');
    }

    // --- Gallery ---
    function bindGalleryActions() {
        // Delegated event listeners for gallery card actions
        const grid = document.getElementById('gallery-grid');
        grid.addEventListener('click', (e) => {
            const downloadBtn = e.target.closest('.card-action-btn.download');
            const deleteBtn = e.target.closest('.card-action-btn.delete');

            if (downloadBtn) {
                const id = downloadBtn.dataset.id;
                const sticker = getStickers().find(s => s.id === id);
                if (sticker) {
                    downloadSticker(sticker.data, sticker.name + '.png');
                }
            }

            if (deleteBtn) {
                const id = deleteBtn.dataset.id;
                deleteSticker(id);
            }
        });
    }

    function loadGallery() {
        const grid = document.getElementById('gallery-grid');
        const emptyState = document.getElementById('empty-state');
        const subtitle = document.getElementById('gallery-subtitle');
        const stickers = getStickers();

        grid.innerHTML = '';

        if (stickers.length === 0) {
            emptyState.classList.remove('hidden');
            grid.style.display = 'none';
            subtitle.textContent = '0 stickers saved';
            return;
        }

        emptyState.classList.add('hidden');
        grid.style.display = 'grid';
        subtitle.textContent = stickers.length + ' sticker' + (stickers.length !== 1 ? 's' : '') + ' saved';

        stickers.forEach(sticker => {
            const card = createStickerCard(sticker);
            grid.appendChild(card);
        });
    }

    function createStickerCard(sticker) {
        const card = document.createElement('div');
        card.className = 'sticker-card';
        card.dataset.id = sticker.id;

        const date = new Date(sticker.createdAt);
        const dateStr = date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });

        card.innerHTML = `
            <div class="sticker-card-actions">
                <button class="card-action-btn download" data-id="${sticker.id}" title="Download">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                </button>
                <button class="card-action-btn delete" data-id="${sticker.id}" title="Delete">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>
            </div>
            <div class="sticker-card-preview">
                <img src="${sticker.data}" alt="${sticker.name}" loading="lazy">
            </div>
            <div class="sticker-card-info">
                <div class="sticker-card-name" title="${sticker.name}">${sticker.name}</div>
                <div class="sticker-card-date">${dateStr}</div>
            </div>
        `;

        return card;
    }

    function updateGalleryCount() {
        const countEl = document.getElementById('gallery-count');
        const count = getStickers().length;
        if (countEl) countEl.textContent = count;
    }

    // --- Toast Notifications ---
    function showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');

        const icons = {
            success: '✅',
            error: '❌',
            info: 'ℹ️',
        };

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <span class="toast-icon">${icons[type] || icons.info}</span>
            <span>${message}</span>
        `;

        container.appendChild(toast);

        // Auto remove
        setTimeout(() => {
            toast.style.animation = 'toastOut 0.3s ease forwards';
            setTimeout(() => toast.remove(), 300);
        }, 2500);
    }

    // --- Public API ---
    return {
        init,
        showToast,
        switchView,
    };
})();

// Make globally available for editor.js cross-reference
window.StickerApp = StickerApp;

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    StickerApp.init();
});
