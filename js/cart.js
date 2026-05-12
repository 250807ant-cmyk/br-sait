document.addEventListener('DOMContentLoaded', () => {
    const STORAGE_KEY = 'br_cart';

    // ── helpers ──────────────────────────────────────────────────────────────
    const loadCart = () => JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    const saveCart = (items) => localStorage.setItem(STORAGE_KEY, JSON.stringify(items));

    const formatPrice = (num) => num.toLocaleString('ru-RU') + ' ₽';

    // ── badge on nav ─────────────────────────────────────────────────────────
    const updateCartBadge = () => {
        const items = loadCart();
        const total = items.reduce((s, i) => s + i.qty, 0);
        document.querySelectorAll('.cart-count-badge').forEach(b => {
            b.textContent = total || '';
            b.style.display = total > 0 ? 'inline-flex' : 'none';
        });
    };

    // ── add helper (used by both drag track and cart page) ───────────────────
    const addToCart = (card) => {
        const id = card.dataset.id;
        if (!id) return;

        const titleEl = card.querySelector('.wb-card__title');
        const imgEl = card.querySelector('img');
        const title = titleEl ? titleEl.textContent.trim() : '';
        const priceRaw = parseInt(card.dataset.price) || 0;
        const imgSrc = imgEl ? imgEl.getAttribute('src') : '';

        let items = loadCart();
        const idx = items.findIndex(i => i.id === id);
        if (idx !== -1) {
            items[idx].qty += 1;
        } else {
            items.push({ id, title, price: priceRaw, imgSrc, qty: 1 });
        }
        saveCart(items);
        updateCartBadge();
    };

    // ─────────────────────────────────────────────────────────────────────────
    //  DRAG TRACK
    // ─────────────────────────────────────────────────────────────────────────

    const SVG_ARROW = `<svg class="drag-icon drag-icon--arrow" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M3.5 9H14.5M10.5 5L14.5 9L10.5 13" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const SVG_CHECK = `<svg class="drag-icon drag-icon--check" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M3.5 9L7.5 13L14.5 5.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

    const initDragTrack = (card) => {
        const content = card.querySelector('.wb-card__content');
        const footer = card.querySelector('.wb-card__footer');
        if (!content || !footer) return;

        // Remove + button (keep price visible)
        const addBtn = footer.querySelector('.wb-add-btn');
        if (addBtn) addBtn.remove();

        // Build the pill track
        const track = document.createElement('div');
        track.className = 'drag-track';
        track.innerHTML = `
            <div class="drag-fill"></div>
            <div class="drag-handle">
                ${SVG_ARROW}${SVG_CHECK}
            </div>
            <span class="drag-label">Добавить в корзину</span>
            <span class="drag-label-success">Добавлено</span>
        `;
        content.appendChild(track);

        const handle = track.querySelector('.drag-handle');
        const fill = track.querySelector('.drag-fill');
        const label = track.querySelector('.drag-label');
        const labelSuccess = track.querySelector('.drag-label-success');
        const iconArrow = track.querySelector('.drag-icon--arrow');
        const iconCheck = track.querySelector('.drag-icon--check');

        // ── state ────
        let dragging = false;
        let originX = 0;
        let currentDx = 0;  // raw dx from pointer
        let animFrame = null;

        const PAD = 4;   // px gap at each side
        const HANDLE_W = 44;  // handle diameter (must match CSS)

        const maxDx = () => track.offsetWidth - HANDLE_W - PAD * 2;

        const applyPos = (dx, animated = false) => {
            const spring = 'transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s ease';
            const none = 'none';
            handle.style.transition = animated ? spring : none;
            fill.style.transition = animated
                ? 'width 0.45s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.3s ease'
                : 'background 0.3s ease';

            const clamped = Math.max(0, Math.min(dx, maxDx()));
            handle.style.transform = `translateX(${clamped}px)`;
            fill.style.width = `${PAD + clamped + HANDLE_W}px`;
            return clamped;
        };

        const reset = (animated = true) => {
            applyPos(0, animated);
            currentDx = 0;
            track.classList.remove('drag-track--success');
            iconArrow.style.opacity = '1';
            iconCheck.style.opacity = '0';
            label.style.opacity = '1';
            labelSuccess.style.opacity = '0';
        };

        const triggerSuccess = () => {
            const mDx = maxDx();
            applyPos(mDx, true);

            // Short delay → morph to success
            setTimeout(() => {
                track.classList.add('drag-track--success');
                iconArrow.style.opacity = '0';
                // slight pause before check appears
                setTimeout(() => { iconCheck.style.opacity = '1'; }, 100);
                label.style.opacity = '0';
                labelSuccess.style.opacity = '1';

                addToCart(card);

                // reset after 1.6s
                setTimeout(() => reset(true), 1600);
            }, 220);
        };

        // ── pointer events ───
        handle.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            dragging = true;
            originX = e.clientX - currentDx;
            handle.setPointerCapture(e.pointerId);
            handle.style.transition = 'box-shadow 0.15s ease';
            fill.style.transition = 'background 0.3s ease';

            // scale 1.05 via CSS class
            handle.classList.add('drag-handle--pressed');
        });

        handle.addEventListener('pointermove', (e) => {
            if (!dragging) return;
            cancelAnimationFrame(animFrame);
            animFrame = requestAnimationFrame(() => {
                const rawDx = e.clientX - originX;
                const clamped = applyPos(rawDx);
                currentDx = clamped;
            });
        });

        const onEnd = () => {
            if (!dragging) return;
            dragging = false;
            handle.classList.remove('drag-handle--pressed');
            cancelAnimationFrame(animFrame);

            const progress = currentDx / maxDx();
            if (progress >= 0.78) {
                triggerSuccess();
            } else {
                reset(true);
            }
        };

        handle.addEventListener('pointerup', onEnd);
        handle.addEventListener('pointercancel', onEnd);
    };

    // ── Init drag tracks on all cards ────────────────────────────────────────
    const initAllDragTracks = () => {
        document.querySelectorAll('.wb-card').forEach(initDragTrack);
    };

    // ─────────────────────────────────────────────────────────────────────────
    //  CART PAGE
    // ─────────────────────────────────────────────────────────────────────────

    const renderCartPage = () => {
        const container = document.getElementById('cart-items-container');
        if (!container) return;

        const items = loadCart();
        const emptyMsg = document.getElementById('cart-empty-msg');
        const summary = document.getElementById('cart-summary');

        if (items.length === 0) {
            if (emptyMsg) emptyMsg.style.display = 'flex';
            if (summary) summary.style.display = 'none';
            container.innerHTML = '';
            return;
        }

        if (emptyMsg) emptyMsg.style.display = 'none';
        if (summary) summary.style.display = 'flex';

        container.innerHTML = items.map(item => `
            <div class="cart-item" data-id="${item.id}">
                <div class="cart-item__img">
                    <img src="${item.imgSrc}" alt="${item.title}">
                </div>
                <div class="cart-item__info">
                    <div class="cart-item__title">${item.title}</div>
                    <div class="cart-item__price-per">${formatPrice(item.price)} / шт.</div>
                </div>
                <div class="cart-item__controls">
                    <button class="cart-qty-btn cart-qty-minus" data-id="${item.id}">
                        <svg width="12" height="2" viewBox="0 0 12 2" fill="none"><path d="M1 1H11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
                    </button>
                    <span class="cart-item__qty">${item.qty}</span>
                    <button class="cart-qty-btn cart-qty-plus" data-id="${item.id}">
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M6 1V11M1 6H11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
                    </button>
                </div>
                <div class="cart-item__total">${formatPrice(item.price * item.qty)}</div>
                <button class="cart-item__remove" data-id="${item.id}">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M18 6L6 18M6 6l12 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
                </button>
            </div>
        `).join('');

        updateTotal();

        container.querySelectorAll('.cart-qty-minus').forEach(btn =>
            btn.addEventListener('click', () => changeQty(btn.dataset.id, -1)));
        container.querySelectorAll('.cart-qty-plus').forEach(btn =>
            btn.addEventListener('click', () => changeQty(btn.dataset.id, +1)));
        container.querySelectorAll('.cart-item__remove').forEach(btn =>
            btn.addEventListener('click', () => removeItem(btn.dataset.id)));
    };

    const changeQty = (id, delta) => {
        let items = loadCart();
        const idx = items.findIndex(i => i.id === id);
        if (idx === -1) return;
        items[idx].qty += delta;
        if (items[idx].qty <= 0) items.splice(idx, 1);
        saveCart(items);
        renderCartPage();
        updateCartBadge();
    };

    const removeItem = (id) => {
        saveCart(loadCart().filter(i => i.id !== id));
        renderCartPage();
        updateCartBadge();
    };

    const updateTotal = () => {
        const items = loadCart();
        const total = items.reduce((s, i) => s + i.price * i.qty, 0);
        const el = document.getElementById('cart-total-price');
        if (el) el.textContent = formatPrice(total);
        const cEl = document.getElementById('cart-items-count');
        if (cEl) cEl.textContent = items.reduce((s, i) => s + i.qty, 0);
    };

    const clearBtn = document.getElementById('cart-clear-btn');
    if (clearBtn) clearBtn.addEventListener('click', () => {
        saveCart([]);
        renderCartPage();
        updateCartBadge();
    });

    // ── Init ─────────────────────────────────────────────────────────────────
    updateCartBadge();
    initAllDragTracks();
    renderCartPage();
});
