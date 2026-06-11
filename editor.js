/* ============================================
   StickerLab — Canvas Editor Engine
   ============================================ */

const StickerEditor = (() => {
    // --- State ---
    const state = {
        tool: 'pen',
        color: '#FF6B6B',
        brushSize: 5,
        opacity: 1,
        fontSize: 32,
        emojiSize: 48,
        selectedEmoji: '😀',
        textBold: false,
        textItalic: false,
        shapeFill: true,
        strokeWidth: 3,
        isDrawing: false,
        startX: 0,
        startY: 0,
        history: [],
        historyIndex: -1,
        maxHistory: 40,
    };

    let canvas, ctx;
    let snapshotBeforeShape = null; // snapshot before shape drag

    const EMOJIS = [
        '😀','😂','🥰','😎','🤩','😇','🥳','🤗','😜','🤔',
        '❤️','🔥','⭐','🌈','🌸','🎉','💎','🦋','🌺','✨',
        '👍','👑','🎵','🍕','🎮','🏆','💡','🚀','🌙','🍀',
        '🐱','🐶','🦄','🐼','🦊','🐸','🐙','🦀','🐳','🦁',
    ];

    // --- Init ---
    function init() {
        canvas = document.getElementById('sticker-canvas');
        ctx = canvas.getContext('2d', { willReadFrequently: true });

        // Set up canvas
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Save initial blank state
        saveState();

        // Populate emojis
        populateEmojis();

        // Bind events
        bindCanvasEvents();
        bindToolEvents();
        bindOptionEvents();
        bindKeyboard();

        // Initial brush preview
        updateBrushPreview();
    }

    // --- Emoji Grid ---
    function populateEmojis() {
        const grid = document.getElementById('emoji-grid');
        EMOJIS.forEach((emoji, i) => {
            const btn = document.createElement('button');
            btn.className = 'emoji-btn' + (i === 0 ? ' active' : '');
            btn.textContent = emoji;
            btn.dataset.emoji = emoji;
            btn.addEventListener('click', () => {
                grid.querySelectorAll('.emoji-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                state.selectedEmoji = emoji;
            });
            grid.appendChild(btn);
        });
    }

    // --- Canvas Events ---
    function bindCanvasEvents() {
        canvas.addEventListener('pointerdown', onPointerDown);
        canvas.addEventListener('pointermove', onPointerMove);
        canvas.addEventListener('pointerup', onPointerUp);
        canvas.addEventListener('pointerleave', onPointerUp);
    }

    function getPos(e) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY
        };
    }

    function onPointerDown(e) {
        const pos = getPos(e);
        state.startX = pos.x;
        state.startY = pos.y;

        switch (state.tool) {
            case 'pen':
            case 'eraser':
                state.isDrawing = true;
                canvas.setPointerCapture(e.pointerId);
                beginPath(pos);
                break;

            case 'rect':
            case 'circle':
                state.isDrawing = true;
                canvas.setPointerCapture(e.pointerId);
                snapshotBeforeShape = ctx.getImageData(0, 0, canvas.width, canvas.height);
                break;

            case 'star':
                drawStar(pos.x, pos.y, 5, state.brushSize * 4, state.brushSize * 2);
                saveState();
                break;

            case 'heart':
                drawHeart(pos.x, pos.y, state.brushSize * 3);
                saveState();
                break;

            case 'text':
                placeText(pos.x, pos.y);
                saveState();
                break;

            case 'emoji':
                placeEmoji(pos.x, pos.y);
                saveState();
                break;

            case 'image':
                document.getElementById('image-upload').click();
                break;

            case 'fill':
                fillCanvas();
                saveState();
                break;
        }
    }

    function onPointerMove(e) {
        if (!state.isDrawing) return;
        const pos = getPos(e);

        switch (state.tool) {
            case 'pen':
            case 'eraser':
                drawLine(pos);
                break;

            case 'rect':
                // Restore snapshot then draw preview
                if (snapshotBeforeShape) {
                    ctx.putImageData(snapshotBeforeShape, 0, 0);
                }
                drawRect(state.startX, state.startY, pos.x, pos.y);
                break;

            case 'circle':
                if (snapshotBeforeShape) {
                    ctx.putImageData(snapshotBeforeShape, 0, 0);
                }
                drawCircle(state.startX, state.startY, pos.x, pos.y);
                break;
        }
    }

    function onPointerUp(e) {
        if (!state.isDrawing) return;
        state.isDrawing = false;
        snapshotBeforeShape = null;

        if (['pen', 'eraser', 'rect', 'circle'].includes(state.tool)) {
            saveState();
        }
    }

    // --- Drawing Functions ---
    function beginPath(pos) {
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);

        if (state.tool === 'eraser') {
            ctx.globalCompositeOperation = 'destination-out';
            ctx.strokeStyle = 'rgba(0,0,0,1)';
        } else {
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = state.color;
        }

        ctx.lineWidth = state.brushSize;
        ctx.globalAlpha = state.tool === 'eraser' ? 1 : state.opacity;

        // Draw a dot for single click
        ctx.lineTo(pos.x + 0.1, pos.y + 0.1);
        ctx.stroke();
    }

    function drawLine(pos) {
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
    }

    function drawRect(x1, y1, x2, y2) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = state.opacity;
        const w = x2 - x1;
        const h = y2 - y1;

        if (state.shapeFill) {
            ctx.fillStyle = state.color;
            ctx.fillRect(x1, y1, w, h);
        } else {
            ctx.strokeStyle = state.color;
            ctx.lineWidth = state.strokeWidth;
            ctx.strokeRect(x1, y1, w, h);
        }
    }

    function drawCircle(x1, y1, x2, y2) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = state.opacity;
        const rx = Math.abs(x2 - x1) / 2;
        const ry = Math.abs(y2 - y1) / 2;
        const cx = (x1 + x2) / 2;
        const cy = (y1 + y2) / 2;

        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);

        if (state.shapeFill) {
            ctx.fillStyle = state.color;
            ctx.fill();
        } else {
            ctx.strokeStyle = state.color;
            ctx.lineWidth = state.strokeWidth;
            ctx.stroke();
        }
    }

    function drawStar(cx, cy, spikes, outerR, innerR) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = state.opacity;
        let rot = Math.PI / 2 * 3;
        const step = Math.PI / spikes;

        ctx.beginPath();
        ctx.moveTo(cx, cy - outerR);

        for (let i = 0; i < spikes; i++) {
            ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
            rot += step;
            ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
            rot += step;
        }

        ctx.lineTo(cx, cy - outerR);
        ctx.closePath();

        if (state.shapeFill) {
            ctx.fillStyle = state.color;
            ctx.fill();
        } else {
            ctx.strokeStyle = state.color;
            ctx.lineWidth = state.strokeWidth;
            ctx.stroke();
        }
    }

    function drawHeart(cx, cy, size) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = state.opacity;
        ctx.beginPath();

        const topY = cy - size * 0.4;
        ctx.moveTo(cx, cy + size * 0.7);

        // Left curve
        ctx.bezierCurveTo(cx - size * 1.2, cy - size * 0.2, cx - size * 0.7, topY - size * 0.6, cx, topY);
        // Right curve
        ctx.bezierCurveTo(cx + size * 0.7, topY - size * 0.6, cx + size * 1.2, cy - size * 0.2, cx, cy + size * 0.7);

        ctx.closePath();

        if (state.shapeFill) {
            ctx.fillStyle = state.color;
            ctx.fill();
        } else {
            ctx.strokeStyle = state.color;
            ctx.lineWidth = state.strokeWidth;
            ctx.stroke();
        }
    }

    function placeText(x, y) {
        const text = document.getElementById('text-input').value.trim();
        if (!text) {
            if (window.StickerApp) window.StickerApp.showToast('Type some text first!', 'info');
            return;
        }

        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = state.opacity;

        let fontStr = '';
        if (state.textItalic) fontStr += 'italic ';
        if (state.textBold) fontStr += 'bold ';
        fontStr += state.fontSize + 'px Inter, sans-serif';

        ctx.font = fontStr;
        ctx.fillStyle = state.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, x, y);
    }

    function placeEmoji(x, y) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = state.opacity;
        ctx.font = state.emojiSize + 'px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(state.selectedEmoji, x, y);
    }

    function fillCanvas() {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = state.opacity;
        ctx.fillStyle = state.color;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // --- Image Upload ---
    function handleImageUpload(file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                ctx.globalCompositeOperation = 'source-over';
                ctx.globalAlpha = state.opacity;

                // Fit image to canvas
                const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
                const w = img.width * scale;
                const h = img.height * scale;
                const x = (canvas.width - w) / 2;
                const y = (canvas.height - h) / 2;

                ctx.drawImage(img, x, y, w, h);
                saveState();

                if (window.StickerApp) window.StickerApp.showToast('Image added!', 'success');
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }

    // --- History (Undo/Redo) ---
    function saveState() {
        // Remove any redo states
        if (state.historyIndex < state.history.length - 1) {
            state.history = state.history.slice(0, state.historyIndex + 1);
        }

        // Save current canvas
        const imageData = canvas.toDataURL();
        state.history.push(imageData);

        // Limit history size
        if (state.history.length > state.maxHistory) {
            state.history.shift();
        }

        state.historyIndex = state.history.length - 1;
        updateUndoRedoButtons();
    }

    function undo() {
        if (state.historyIndex <= 0) return;
        state.historyIndex--;
        restoreState();
    }

    function redo() {
        if (state.historyIndex >= state.history.length - 1) return;
        state.historyIndex++;
        restoreState();
    }

    function restoreState() {
        const img = new Image();
        img.onload = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 1;
            ctx.drawImage(img, 0, 0);
            updateUndoRedoButtons();
        };
        img.src = state.history[state.historyIndex];
    }

    function clearCanvas() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        saveState();
        if (window.StickerApp) window.StickerApp.showToast('Canvas cleared', 'info');
    }

    function updateUndoRedoButtons() {
        const undoBtn = document.getElementById('btn-undo');
        const redoBtn = document.getElementById('btn-redo');
        if (undoBtn) undoBtn.style.opacity = state.historyIndex > 0 ? '1' : '0.35';
        if (redoBtn) redoBtn.style.opacity = state.historyIndex < state.history.length - 1 ? '1' : '0.35';
    }

    // --- Tool Selection ---
    function bindToolEvents() {
        document.querySelectorAll('.tool-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                setTool(btn.dataset.tool);
            });
        });
    }

    function setTool(tool) {
        state.tool = tool;

        // Update active button
        document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
        const activeBtn = document.querySelector(`.tool-btn[data-tool="${tool}"]`);
        if (activeBtn) activeBtn.classList.add('active');

        // Show/hide option panels
        const textOpts = document.getElementById('text-options');
        const emojiOpts = document.getElementById('emoji-options');
        const shapeOpts = document.getElementById('shape-options');
        const brushSection = document.getElementById('brush-section');

        textOpts.classList.toggle('hidden', tool !== 'text');
        emojiOpts.classList.toggle('hidden', tool !== 'emoji');
        shapeOpts.classList.toggle('hidden', !['rect', 'circle', 'star', 'heart'].includes(tool));
        brushSection.classList.toggle('hidden', !['pen', 'eraser'].includes(tool));

        // Update cursor
        if (tool === 'eraser') {
            canvas.style.cursor = 'cell';
        } else if (tool === 'text' || tool === 'emoji') {
            canvas.style.cursor = 'text';
        } else if (tool === 'fill') {
            canvas.style.cursor = 'pointer';
        } else if (tool === 'image') {
            canvas.style.cursor = 'pointer';
        } else {
            canvas.style.cursor = 'crosshair';
        }

        // If image tool, trigger file dialog immediately
        if (tool === 'image') {
            document.getElementById('image-upload').click();
        }
    }

    // --- Option Events ---
    function bindOptionEvents() {
        // Color picker
        const colorPicker = document.getElementById('color-picker');
        const colorHex = document.getElementById('color-hex');
        colorPicker.addEventListener('input', (e) => {
            state.color = e.target.value;
            colorHex.textContent = e.target.value.toUpperCase();
            updateSwatchActive(e.target.value);
            updateBrushPreview();
        });

        // Swatches
        document.querySelectorAll('.swatch').forEach(s => {
            s.addEventListener('click', () => {
                state.color = s.dataset.color;
                colorPicker.value = s.dataset.color;
                colorHex.textContent = s.dataset.color.toUpperCase();
                updateSwatchActive(s.dataset.color);
                updateBrushPreview();
            });
        });

        // Brush size
        const brushSlider = document.getElementById('brush-size');
        const brushValue = document.getElementById('brush-size-value');
        brushSlider.addEventListener('input', (e) => {
            state.brushSize = parseInt(e.target.value);
            brushValue.textContent = e.target.value + 'px';
            updateBrushPreview();
        });

        // Opacity
        const opacitySlider = document.getElementById('opacity-slider');
        const opacityValue = document.getElementById('opacity-value');
        opacitySlider.addEventListener('input', (e) => {
            state.opacity = parseInt(e.target.value) / 100;
            opacityValue.textContent = e.target.value + '%';
        });

        // Font size
        const fontSlider = document.getElementById('font-size');
        const fontValue = document.getElementById('font-size-value');
        fontSlider.addEventListener('input', (e) => {
            state.fontSize = parseInt(e.target.value);
            fontValue.textContent = e.target.value + 'px';
        });

        // Bold / Italic
        document.getElementById('btn-bold').addEventListener('click', (e) => {
            state.textBold = !state.textBold;
            e.currentTarget.classList.toggle('active', state.textBold);
        });

        document.getElementById('btn-italic').addEventListener('click', (e) => {
            state.textItalic = !state.textItalic;
            e.currentTarget.classList.toggle('active', state.textItalic);
        });

        // Emoji size
        const emojiSlider = document.getElementById('emoji-size');
        const emojiValue = document.getElementById('emoji-size-value');
        emojiSlider.addEventListener('input', (e) => {
            state.emojiSize = parseInt(e.target.value);
            emojiValue.textContent = e.target.value + 'px';
        });

        // Shape fill/stroke toggle
        document.getElementById('shape-fill').addEventListener('click', () => {
            state.shapeFill = true;
            document.getElementById('shape-fill').classList.add('active');
            document.getElementById('shape-stroke').classList.remove('active');
        });

        document.getElementById('shape-stroke').addEventListener('click', () => {
            state.shapeFill = false;
            document.getElementById('shape-stroke').classList.add('active');
            document.getElementById('shape-fill').classList.remove('active');
        });

        // Stroke width
        const strokeSlider = document.getElementById('stroke-width');
        const strokeValue = document.getElementById('stroke-width-value');
        strokeSlider.addEventListener('input', (e) => {
            state.strokeWidth = parseInt(e.target.value);
            strokeValue.textContent = e.target.value + 'px';
        });

        // Image upload
        document.getElementById('image-upload').addEventListener('change', (e) => {
            if (e.target.files[0]) {
                handleImageUpload(e.target.files[0]);
                e.target.value = ''; // reset
            }
        });

        // Action buttons
        document.getElementById('btn-undo').addEventListener('click', undo);
        document.getElementById('btn-redo').addEventListener('click', redo);
        document.getElementById('btn-clear').addEventListener('click', () => {
            if (state.history.length <= 1) return;
            clearCanvas();
        });
    }

    function updateSwatchActive(color) {
        document.querySelectorAll('.swatch').forEach(s => {
            s.classList.toggle('active', s.dataset.color.toLowerCase() === color.toLowerCase());
        });
    }

    function updateBrushPreview() {
        const preview = document.getElementById('brush-preview');
        if (preview) {
            const size = Math.max(4, state.brushSize);
            preview.style.width = size + 'px';
            preview.style.height = size + 'px';
            preview.style.background = state.color;
        }
    }

    // --- Keyboard Shortcuts ---
    function bindKeyboard() {
        document.addEventListener('keydown', (e) => {
            // Don't trigger shortcuts when typing in input fields
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

            if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
                e.preventDefault();
                if (e.shiftKey) redo();
                else undo();
                return;
            }
            if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
                e.preventDefault();
                redo();
                return;
            }

            switch (e.key.toLowerCase()) {
                case 'b': setTool('pen'); break;
                case 'e': setTool('eraser'); break;
                case 'r': setTool('rect'); break;
                case 'c': setTool('circle'); break;
                case 's': setTool('star'); break;
                case 'h': setTool('heart'); break;
                case 't': setTool('text'); break;
                case 'm': setTool('emoji'); break;
                case 'i': setTool('image'); break;
                case 'f': setTool('fill'); break;
            }
        });
    }

    // --- Public API ---
    return {
        init,
        undo,
        redo,
        clearCanvas,
        getCanvas: () => canvas,
        getDataURL: () => canvas.toDataURL('image/png'),
    };
})();

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    StickerEditor.init();
});
