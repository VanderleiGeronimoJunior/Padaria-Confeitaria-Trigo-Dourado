/* ==========================================================================
   PADARIA & CONFEITARIA TRIGO DOURADO — LÓGICA DA APLICAÇÃO (app.js)
   Vanilla JS • Depende de window.TrigoDB (db.js)
   ========================================================================== */

(function () {
  'use strict';

  const DB = window.TrigoDB;

  const FALLBACK_IMG =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">' +
      '<rect width="400" height="300" fill="#F5EFE6"/>' +
      '<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#7A4B2F" font-family="Georgia,serif" font-size="22">Trigo Dourado</text>' +
      '</svg>'
    );

  const DEFAULT_SVG_LOGO = `
    <svg viewBox="0 0 64 64" class="w-11 h-11 sm:w-13 sm:h-13" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="32" cy="32" r="28" stroke="#EAE0D0" stroke-width="1.5" stroke-dasharray="3 3"/>
      <path d="M32 50V14" stroke="#EAB308" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M32 41C25 41 21 36 21 30C27 30 32 34 32 41Z" fill="#EAB308"/>
      <path d="M32 41C39 41 43 36 43 30C37 30 32 34 32 41Z" fill="#FACC15"/>
      <path d="M32 31C26 31 22 26 22 21C27 21 32 25 32 31Z" fill="#FACC15"/>
      <path d="M32 31C38 31 42 26 42 21C37 21 32 25 32 31Z" fill="#EAB308"/>
      <path d="M32 21C28 17 28 12 32 10C36 12 36 17 32 21Z" fill="#FDE047"/>
    </svg>`;

  let config = JSON.parse(JSON.stringify(DB.DEFAULT_CONFIG));
  let ordersHistory = [];

  const state = {
    searchQuery: '',
    activeCategory: '',
    selectedProduct: null,
    modalQty: 1,
    cart: [],
    deliveryMode: 'delivery',
    paymentMethodId: 'pix',
    lastPaymentStatus: '',
    adminTab: 'orders',
    admProdSearch: '',
    ordersFilter: 'ALL',
  };

  const $ = (id) => document.getElementById(id);

  // =========================================================
  // MOTOR DE CORES DINÂMICAS (:root CSS VARIABLES)
  // =========================================================
  function hexToRgb(hex) {
    const clean = String(hex || '#000000').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const num = parseInt(full, 16) || 0;
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }

  function adjustHex(hex, percent) {
    const { r, g, b } = hexToRgb(hex);
    const amt = Math.round(2.55 * percent);
    const clamp = (v) => Math.max(0, Math.min(255, v));
    const toHex = (v) => clamp(v).toString(16).padStart(2, '0');
    return `#${toHex(r + amt)}${toHex(g + amt)}${toHex(b + amt)}`;
  }

  function hexToRgba(hex, alpha) {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function isDarkColor(hex) {
    const { r, g, b } = hexToRgb(hex);
    return (r * 299 + g * 587 + b * 114) / 1000 < 128;
  }

  function applyThemeColors(themeObj) {
    const t = { ...DB.THEME_PRESETS.classic, ...(themeObj || {}) };
    const root = document.documentElement.style;
    const bgDark = isDarkColor(t.bg);

    root.setProperty('--color-primary', t.primary);
    root.setProperty('--color-primary-dark', adjustHex(t.primary, -22));
    root.setProperty('--color-primary-light', adjustHex(t.primary, 16));
    root.setProperty('--color-accent', t.accent);
    root.setProperty('--color-accent-hover', adjustHex(t.accent, -14));
    root.setProperty('--color-accent-soft', hexToRgba(t.accent, 0.12));
    root.setProperty('--color-bg', t.bg);
    root.setProperty('--color-bg-soft', adjustHex(t.bg, bgDark ? 8 : -5));
    root.setProperty('--color-border', adjustHex(t.bg, bgDark ? 16 : -11));
    root.setProperty('--color-border-strong', adjustHex(t.bg, bgDark ? 24 : -18));
    root.setProperty('--color-surface', t.surface);
    root.setProperty('--color-text', t.text);
    root.setProperty('--color-muted', hexToRgba(t.text, 0.72));
  }

  // =========================================================
  // UTILITÁRIOS
  // =========================================================
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatBRL(value) {
    return Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function lockBodyScroll(lock) {
    document.body.style.overflow = lock ? 'hidden' : '';
  }

  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    const bgClass = type === 'error' ? 'bg-red-600 text-white' : 'bg-stone-900 text-white border border-stone-700';
    const iconClass = type === 'error' ? 'fa-solid fa-circle-exclamation' : 'fa-solid fa-circle-check text-emerald-400';

    toast.className = `${bgClass} pointer-events-auto shadow-xl rounded-xl px-4 py-3 text-sm font-medium flex items-center gap-2.5 animate-slide-up max-w-xs`;
    toast.innerHTML = `<i class="${iconClass}"></i><span>${escapeHtml(message)}</span>`;

    $('toast-container').appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-8px)';
      toast.style.transition = 'all 0.2s ease';
      setTimeout(() => toast.remove(), 220);
    }, 2800);
  }

  function compressImageFile(file, maxWidth = 720, quality = 0.78) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function setLogoIntoContainer(container, logoUrl, altText) {
    container.innerHTML = '';
    if (logoUrl && logoUrl.trim()) {
      const img = document.createElement('img');
      img.src = logoUrl.trim();
      img.alt = altText || 'Logo';
      img.className = 'w-full h-full object-cover';
      img.onerror = () => {
        container.innerHTML = DEFAULT_SVG_LOGO;
      };
      container.appendChild(img);
    } else {
      container.innerHTML = DEFAULT_SVG_LOGO;
    }
  }

  // =========================================================
  // PIX EMV (BR CODE REAL COM CRC16-CCITT)
  // =========================================================
  function emvField(id, value) {
    const str = String(value || '');
    return `${id}${String(str.length).padStart(2, '0')}${str}`;
  }

  function crc16CCITT(payload) {
    let crc = 0xFFFF;
    for (let i = 0; i < payload.length; i++) {
      crc ^= payload.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) {
        crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
        crc &= 0xFFFF;
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }

  function generatePixPayload(pixKey, merchantName, city, amount, txid = 'TRIGODOURADO') {
    const cleanName = normalizeText(merchantName || 'PADARIA').toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 25) || 'PADARIA';
    const cleanCity = normalizeText(city || 'SAO PAULO').toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 15) || 'SAO PAULO';
    const cleanTxid = String(txid).replace(/[^a-zA-Z0-9]/g, '').slice(0, 25) || '***';

    const merchantAccountInfo = emvField('26', emvField('00', 'br.gov.bcb.pix') + emvField('01', String(pixKey || '').trim()));
    const additionalData = emvField('62', emvField('05', cleanTxid));

    const payloadWithoutCrc =
      emvField('00', '01') +
      merchantAccountInfo +
      emvField('52', '0000') +
      emvField('53', '986') +
      (amount > 0 ? emvField('54', Number(amount).toFixed(2)) : '') +
      emvField('58', 'BR') +
      emvField('59', cleanName) +
      emvField('60', cleanCity) +
      additionalData +
      '6304';

    return payloadWithoutCrc + crc16CCITT(payloadWithoutCrc);
  }

  // =========================================================
  // VITRINE & NAVEGAÇÃO
  // =========================================================
  function getAvailablePaymentMethods() {
    const g = config.gateways;
    const methods = [];
    if (g.pix.enabled) methods.push({ id: 'pix', label: 'Pix QR Code', sublabel: 'Instantâneo online', icon: 'fa-brands fa-pix text-teal-600', isOnline: true });
    if (g.mercadopago.enabled) methods.push({ id: 'mercadopago', label: 'Mercado Pago', sublabel: 'Cartão / Saldo online', icon: 'fa-solid fa-handshake-angle text-sky-600', isOnline: true });
    if (g.stripe.enabled) methods.push({ id: 'stripe', label: 'Stripe Cartão', sublabel: 'Crédito / Apple Pay', icon: 'fa-brands fa-stripe-s text-indigo-600', isOnline: true });
    if (g.pagbank.enabled) methods.push({ id: 'pagbank', label: 'PagBank', sublabel: 'Cartão / Link online', icon: 'fa-solid fa-credit-card text-amber-600', isOnline: true });
    if (g.offline.card) methods.push({ id: 'offline_card', label: 'Cartão na Entrega', sublabel: 'Maquininha crédito/débito', icon: 'fa-regular fa-credit-card text-terracotta-500', isOnline: false });
    if (g.offline.cash) methods.push({ id: 'offline_cash', label: 'Dinheiro', sublabel: 'Na entrega / balcão', icon: 'fa-solid fa-money-bill-wave text-emerald-600', isOnline: false });
    if (g.offline.vr) methods.push({ id: 'offline_vr', label: 'Vale-Refeição', sublabel: 'Alelo / Sodexo / VR', icon: 'fa-solid fa-utensils text-amber-600', isOnline: false });
    return methods;
  }

  function renderStoreHeader() {
    const s = config.store;
    document.title = `${s.name} — Cardápio Digital`;

    $('demo-banner').classList.toggle('hidden', !s.showDemoBanner);
    const cover = $('store-cover-img');
    cover.style.opacity = '0.6';
    cover.src = s.coverImage || DB.DEFAULT_CONFIG.store.coverImage;
    cover.onerror = function () {
      this.style.opacity = '0';
    };

    setLogoIntoContainer($('store-logo-container'), s.logoUrl, `Logo ${s.name}`);

    const badge = $('store-status-badge');
    badge.className = s.isOpen
      ? 'inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full text-xs font-semibold'
      : 'inline-flex items-center gap-1.5 bg-red-50 text-red-800 border border-red-200 px-2.5 py-0.5 rounded-full text-xs font-semibold';
    badge.innerHTML = `<span class="w-2 h-2 rounded-full ${s.isOpen ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}"></span>${escapeHtml(s.statusText)}`;

    $('store-name-heading').textContent = s.name;
    $('store-subtitle-text').textContent = s.subtitle;
    $('store-delivery-time').textContent = s.deliveryTime;
    $('store-pickup-time').textContent = s.pickupTime;
    $('store-delivery-fee-display').textContent = formatBRL(s.deliveryFee);
    $('drawer-delivery-fee-hint').textContent = `Taxa fixa: ${formatBRL(s.deliveryFee)}`;

    $('footer-store-name').textContent = s.name;
    $('footer-store-info').textContent = `${s.address} • ${s.hours}`;

    $('info-modal-title').textContent = s.name;
    $('info-modal-address').textContent = s.address;
    $('info-modal-hours').textContent = s.hours;
    $('info-modal-contact').textContent = s.contact;
    const payLabels = getAvailablePaymentMethods().map((m) => m.label);
    $('info-modal-payments').textContent = payLabels.length > 0 ? payLabels.join(', ') : 'Consulte no balcão';
  }

  function getActiveCategories() {
    return config.categories.filter((c) => c.isActive !== false);
  }

  function getTagBadgeStyle(tag) {
    if (tag === 'Mais pedido') return 'bg-terracotta-500 text-white';
    if (tag === 'Saiu do forno') return 'bg-amber-100 text-amber-900 border border-amber-300';
    if (tag === 'Vegano') return 'bg-emerald-100 text-emerald-800 border border-emerald-200';
    return 'bg-cream-100 text-ink border border-cream-300';
  }

  function getTagIcon(tag) {
    if (tag === 'Mais pedido') return 'fa-solid fa-fire';
    if (tag === 'Saiu do forno') return 'fa-solid fa-temperature-high';
    if (tag === 'Vegano') return 'fa-solid fa-leaf';
    return 'fa-solid fa-award';
  }

  function renderCategoryTabs() {
    const activeCats = getActiveCategories();
    if (activeCats.length > 0 && !activeCats.some((c) => c.id === state.activeCategory)) {
      state.activeCategory = activeCats[0].id;
    }
    $('category-tabs').innerHTML = activeCats
      .map((cat) => {
        const isActive = state.activeCategory === cat.id;
        return `
          <button
            type="button"
            data-cat-tab="${escapeHtml(cat.id)}"
            class="shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold transition cursor-pointer ${
              isActive ? 'bg-espresso-900 text-white shadow-sm' : 'bg-card text-ink border border-cream-200 hover:bg-cream-100'
            }"
          >
            <i class="${escapeHtml(cat.icon)} ${isActive ? 'text-terracotta-500' : 'text-espresso-700'}"></i>
            <span>${escapeHtml(cat.name)}</span>
          </button>`;
      })
      .join('');
  }

  function renderCatalog() {
    const query = normalizeText(state.searchQuery.trim());
    const activeCats = getActiveCategories();
    let totalFound = 0;

    $('catalog-container').innerHTML = activeCats
      .map((cat) => {
        const items = config.products.filter((p) => {
          if (p.categoryId !== cat.id) return false;
          if (!query) return true;
          return normalizeText(`${p.name} ${p.description} ${(p.tags || []).join(' ')}`).includes(query);
        });
        if (items.length === 0) return '';
        totalFound += items.length;

        const cardsHtml = items
          .map((product) => {
            const isAvail = product.available !== false;
            const tagsHtml = (product.tags || [])
              .map(
                (tag) =>
                  `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${getTagBadgeStyle(tag)}"><i class="${getTagIcon(tag)}"></i> ${escapeHtml(tag)}</span>`
              )
              .join('');

            return `
              <article
                data-product-id="${escapeHtml(product.id)}"
                tabindex="${isAvail ? '0' : '-1'}"
                role="button"
                aria-label="Ver detalhes de ${escapeHtml(product.name)}"
                class="product-card group bg-card rounded-2xl border border-cream-200 ${
                  isAvail ? 'hover:border-terracotta-500 hover:shadow-md cursor-pointer' : 'opacity-60 grayscale cursor-not-allowed'
                } p-3.5 sm:p-4 flex gap-3.5 sm:gap-4 transition"
              >
                <div class="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div class="flex flex-wrap gap-1.5 mb-1.5">
                      ${isAvail ? tagsHtml : '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-200 text-stone-700">Esgotado hoje</span>'}
                    </div>
                    <h3 class="font-sans text-base sm:text-lg font-bold text-ink group-hover:text-terracotta-500 transition leading-snug">${escapeHtml(product.name)}</h3>
                    <p class="text-xs sm:text-sm text-espresso-700 mt-1 line-clamp-2 leading-relaxed">${escapeHtml(product.description)}</p>
                  </div>
                  <div class="mt-3 flex items-center justify-between gap-2">
                    <span class="text-base sm:text-lg font-bold text-ink">${formatBRL(product.price)}</span>
                    ${
                      isAvail
                        ? '<span class="inline-flex items-center gap-1 text-xs font-bold text-terracotta-500 bg-terracotta-50 group-hover:bg-terracotta-500 group-hover:text-white px-2.5 py-1 rounded-lg transition"><i class="fa-solid fa-plus text-[10px]"></i> Pedir</span>'
                        : ''
                    }
                  </div>
                </div>
                <div class="w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-cream-100 shrink-0 self-center">
                  <img src="${escapeHtml(product.image || FALLBACK_IMG)}" alt="${escapeHtml(product.name)}" loading="lazy" onerror="this.src='${FALLBACK_IMG}'" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" />
                </div>
              </article>`;
          })
          .join('');

        return `
          <section id="cat-${escapeHtml(cat.id)}" data-category-section="${escapeHtml(cat.id)}" class="scroll-mt-32">
            <div class="flex items-center gap-2.5 mb-4">
              <span class="w-9 h-9 rounded-xl bg-espresso-900 text-amber-300 flex items-center justify-center text-sm shadow-xs"><i class="${escapeHtml(cat.icon)}"></i></span>
              <div>
                <h2 class="text-xl sm:text-2xl font-bold text-ink leading-none">${escapeHtml(cat.name)}</h2>
                <p class="text-xs text-espresso-700 mt-1">${items.length} ${items.length === 1 ? 'opção disponível' : 'opções disponíveis'}</p>
              </div>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">${cardsHtml}</div>
          </section>`;
      })
      .join('');

    if (query) {
      $('search-status').classList.remove('hidden');
      $('search-status-text').innerHTML = `Exibindo <strong>${totalFound}</strong> ${totalFound === 1 ? 'resultado' : 'resultados'} para "<strong>${escapeHtml(state.searchQuery.trim())}</strong>"`;
    } else {
      $('search-status').classList.add('hidden');
    }
    $('empty-search-state').classList.toggle('hidden', totalFound > 0);
  }

  // =========================================================
  // MODAL DE DETALHES DO PRODUTO
  // =========================================================
  function openProductModal(productId) {
    const product = config.products.find((p) => p.id === productId);
    if (!product || product.available === false) return;
    const cat = config.categories.find((c) => c.id === product.categoryId);

    state.selectedProduct = product;
    state.modalQty = 1;

    const img = $('modal-product-img');
    img.src = product.image || FALLBACK_IMG;
    img.alt = product.name;
    img.onerror = () => {
      img.src = FALLBACK_IMG;
    };

    $('modal-product-category').textContent = cat ? cat.name : '';
    $('modal-product-title').textContent = product.name;
    $('modal-product-base-price').textContent = formatBRL(product.price);
    $('modal-product-desc').textContent = product.description;
    $('modal-product-obs').value = '';
    $('modal-qty-value').textContent = '1';

    $('modal-product-tags').innerHTML = (product.tags || [])
      .map((tag) => `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shadow-sm ${getTagBadgeStyle(tag)}"><i class="${getTagIcon(tag)}"></i> ${escapeHtml(tag)}</span>`)
      .join('');

    if (product.addons && product.addons.length > 0) {
      $('modal-addons-section').classList.remove('hidden');
      $('modal-addons-list').innerHTML = product.addons
        .map(
          (addon) => `
          <label class="flex items-center justify-between gap-3 p-3 rounded-xl border border-cream-200 hover:border-terracotta-500 bg-cream-50 cursor-pointer transition">
            <div class="flex items-center gap-3">
              <input type="checkbox" value="${escapeHtml(addon.id)}" data-addon-price="${Number(addon.price || 0)}" data-addon-name="${escapeHtml(addon.name)}" class="modal-addon-checkbox w-4 h-4 accent-[#C85A32] rounded cursor-pointer" />
              <span class="text-sm text-ink font-medium">${escapeHtml(addon.name)}</span>
            </div>
            <span class="text-xs font-bold ${addon.price > 0 ? 'text-terracotta-500' : 'text-emerald-600'} shrink-0">${addon.price > 0 ? `+ ${formatBRL(addon.price)}` : 'Grátis'}</span>
          </label>`
        )
        .join('');
    } else {
      $('modal-addons-section').classList.add('hidden');
      $('modal-addons-list').innerHTML = '';
    }

    updateProductModalTotal();
    $('product-modal').classList.remove('hidden');
    lockBodyScroll(true);
  }

  function closeProductModal() {
    $('product-modal').classList.add('hidden');
    state.selectedProduct = null;
    lockBodyScroll(false);
  }

  function getSelectedModalAddons() {
    return Array.from($('modal-addons-list').querySelectorAll('.modal-addon-checkbox:checked')).map((cb) => ({
      id: cb.value,
      name: cb.dataset.addonName,
      price: parseFloat(cb.dataset.addonPrice) || 0,
    }));
  }

  function updateProductModalTotal() {
    if (!state.selectedProduct) return;
    const addonsSum = getSelectedModalAddons().reduce((acc, a) => acc + a.price, 0);
    $('modal-total-btn-price').textContent = formatBRL((state.selectedProduct.price + addonsSum) * state.modalQty);
  }

  function handleAddSelectedToCart() {
    if (!state.selectedProduct) return;
    const p = state.selectedProduct;
    const addons = getSelectedModalAddons();
    const obs = $('modal-product-obs').value.trim();
    const unitPrice = p.price + addons.reduce((acc, a) => acc + a.price, 0);
    const addonIdsKey = addons.map((a) => a.id).sort().join('|');

    const idx = state.cart.findIndex(
      (i) => i.productId === p.id && i.addonIdsKey === addonIdsKey && i.obs.toLowerCase() === obs.toLowerCase()
    );
    if (idx > -1) {
      state.cart[idx].qty += state.modalQty;
    } else {
      state.cart.push({
        uid: `${p.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        productId: p.id,
        name: p.name,
        image: p.image || FALLBACK_IMG,
        unitPrice,
        addons,
        addonIdsKey,
        obs,
        qty: state.modalQty,
      });
    }

    DB.saveCart(state.cart);
    updateCartUI();
    closeProductModal();
    showToast(`${p.name} adicionado ao pedido!`);
  }

  // =========================================================
  // CARRINHO E CHECKOUT
  // =========================================================
  function getCartTotals() {
    const totalItems = state.cart.reduce((s, i) => s + i.qty, 0);
    const subtotal = state.cart.reduce((s, i) => s + i.unitPrice * i.qty, 0);
    const fee = state.cart.length > 0 && state.deliveryMode === 'delivery' ? Number(config.store.deliveryFee || 0) : 0;
    return { totalItems, subtotal, fee, total: subtotal + fee };
  }

  function updateCartUI() {
    const { totalItems, subtotal, fee, total } = getCartTotals();

    $('cart-bar-count').textContent = totalItems;
    $('cart-bar-items-label').textContent = totalItems === 1 ? '1 item na sacola' : `${totalItems} itens na sacola`;
    $('cart-bar-total').textContent = formatBRL(subtotal);
    $('floating-cart-bar').classList.toggle('translate-y-full', totalItems === 0);

    const isEmpty = state.cart.length === 0;
    $('cart-empty-state').classList.toggle('hidden', !isEmpty);
    $('cart-items-section').classList.toggle('hidden', isEmpty);
    $('cart-checkout-form').classList.toggle('hidden', isEmpty);
    $('cart-drawer-footer').classList.toggle('hidden', isEmpty);
    $('btn-clear-cart').classList.toggle('hidden', isEmpty);

    $('cart-items-section').innerHTML = state.cart
      .map((item) => {
        const addonsLine = item.addons?.length ? `<p class="text-[11px] text-espresso-700 mt-0.5">+ ${item.addons.map((a) => escapeHtml(a.name)).join(', ')}</p>` : '';
        const obsLine = item.obs ? `<p class="text-[11px] text-terracotta-500 bg-terracotta-50 px-2 py-0.5 rounded-md mt-1 inline-block"><i class="fa-regular fa-comment-dots mr-1"></i>${escapeHtml(item.obs)}</p>` : '';
        return `
          <div class="bg-card rounded-2xl border border-cream-200 p-3 flex gap-3 items-start">
            <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" onerror="this.src='${FALLBACK_IMG}'" class="w-16 h-16 rounded-xl object-cover bg-cream-100 shrink-0" />
            <div class="flex-1 min-w-0">
              <div class="flex items-start justify-between gap-2">
                <h4 class="font-sans text-sm font-bold text-ink leading-snug">${escapeHtml(item.name)}</h4>
                <button type="button" data-remove-uid="${escapeHtml(item.uid)}" aria-label="Remover item" class="text-espresso-700 hover:text-red-500 p-0.5 cursor-pointer"><i class="fa-regular fa-trash-can text-xs"></i></button>
              </div>
              ${addonsLine}${obsLine}
              <div class="mt-2.5 flex items-center justify-between">
                <span class="text-sm font-bold text-ink">${formatBRL(item.unitPrice * item.qty)}</span>
                <div class="flex items-center bg-cream-100 rounded-lg border border-cream-200">
                  <button type="button" data-cart-dec="${escapeHtml(item.uid)}" aria-label="Diminuir" class="w-7 h-7 flex items-center justify-center text-ink hover:text-terracotta-500 cursor-pointer"><i class="fa-solid fa-minus text-[10px]"></i></button>
                  <span class="w-6 text-center text-xs font-bold text-ink">${item.qty}</span>
                  <button type="button" data-cart-inc="${escapeHtml(item.uid)}" aria-label="Aumentar" class="w-7 h-7 flex items-center justify-center text-ink hover:text-terracotta-500 cursor-pointer"><i class="fa-solid fa-plus text-[10px]"></i></button>
                </div>
              </div>
            </div>
          </div>`;
      })
      .join('');

    document.querySelectorAll('.delivery-mode-btn').forEach((btn) => {
      const active = btn.dataset.deliveryMode === state.deliveryMode;
      btn.className = `delivery-mode-btn flex flex-col items-start p-3 rounded-xl border-2 text-left transition cursor-pointer ${
        active ? 'border-terracotta-500 bg-terracotta-50 text-ink' : 'border-cream-200 bg-cream-50 text-espresso-700'
      }`;
    });

    if (state.deliveryMode === 'delivery') {
      $('address-field-wrapper').classList.remove('hidden');
      $('drawer-fee-label').textContent = 'Taxa de entrega (Delivery)';
      $('drawer-fee-value').textContent = formatBRL(fee);
      $('drawer-fee-value').className = 'text-espresso-700 font-medium';
    } else {
      $('address-field-wrapper').classList.add('hidden');
      $('drawer-fee-label').textContent = 'Retirada no balcão';
      $('drawer-fee-value').textContent = 'Grátis';
      $('drawer-fee-value').className = 'text-emerald-600 font-bold';
    }

    const methods = getAvailablePaymentMethods();
    if (methods.length > 0 && !methods.some((m) => m.id === state.paymentMethodId)) {
      state.paymentMethodId = methods[0].id;
    }

    $('cart-payment-methods-list').innerHTML = methods.length
      ? methods
          .map((m) => {
            const active = m.id === state.paymentMethodId;
            return `
              <button type="button" data-payment-id="${m.id}" class="cart-pay-btn p-2.5 rounded-xl border-2 text-left transition cursor-pointer flex items-start gap-2.5 ${
                active ? 'border-terracotta-500 bg-terracotta-50 text-ink' : 'border-cream-200 bg-cream-50 text-espresso-700'
              }">
                <i class="${m.icon} text-base mt-0.5"></i>
                <div class="min-w-0">
                  <p class="text-xs font-bold leading-tight truncate">${m.label}</p>
                  <p class="text-[10px] opacity-75 leading-tight mt-0.5 truncate">${m.sublabel}</p>
                </div>
              </button>`;
          })
          .join('')
      : '<p class="col-span-2 text-xs text-espresso-700">Nenhum método de pagamento ativo no Admin.</p>';

    $('cash-change-wrapper').classList.toggle('hidden', state.paymentMethodId !== 'offline_cash');

    const selectedMethod = methods.find((m) => m.id === state.paymentMethodId);
    if (selectedMethod && selectedMethod.isOnline) {
      $('btn-finish-checkout').className = 'w-full bg-terracotta-500 hover:bg-terracotta-600 text-white font-bold py-3.5 px-4 rounded-xl flex items-center justify-center gap-2.5 shadow-lg transition cursor-pointer';
      $('btn-finish-icon').className = 'fa-solid fa-lock text-lg';
      $('btn-finish-label').textContent = `Pagar com ${selectedMethod.label}`;
    } else {
      $('btn-finish-checkout').className = 'w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 px-4 rounded-xl flex items-center justify-center gap-2.5 shadow-lg transition cursor-pointer';
      $('btn-finish-icon').className = 'fa-brands fa-whatsapp text-xl';
      $('btn-finish-label').textContent = 'Finalizar Pedido no WhatsApp';
    }

    $('drawer-subtotal').textContent = formatBRL(subtotal);
    $('drawer-total').textContent = formatBRL(total);
  }

  function openCartDrawer() {
    updateCartUI();
    $('cart-drawer').classList.remove('hidden');
    lockBodyScroll(true);
  }

  function closeCartDrawer() {
    $('cart-drawer').classList.add('hidden');
    lockBodyScroll(false);
  }

  // =========================================================
  // GATEWAYS ONLINE, BANCO DE DADOS E WHATSAPP
  // =========================================================
  function normalizeWhatsAppPhone(raw) {
    let digits = String(raw || '').replace(/\D/g, '');
    if (!digits) return '5511999998888';
    if (digits.length === 10 || digits.length === 11) digits = '55' + digits;
    return digits;
  }

  function validateCustomerFields() {
    if (state.cart.length === 0) {
      showToast('Adicione pelo menos um item.', 'error');
      return false;
    }
    const name = $('customer-name').value.trim();
    const phoneDigits = $('customer-phone').value.replace(/\D/g, '');
    const address = $('customer-address').value.trim();

    if (!name) {
      $('customer-name').focus();
      showToast('Informe seu nome completo.', 'error');
      return false;
    }
    if (phoneDigits.length < 10) {
      $('customer-phone').focus();
      showToast('Informe um WhatsApp/Telefone válido com DDD.', 'error');
      return false;
    }
    if (state.deliveryMode === 'delivery' && !address) {
      $('customer-address').focus();
      showToast('Informe o endereço para entrega.', 'error');
      return false;
    }
    return true;
  }

  function handleCheckoutAction() {
    if (!validateCustomerFields()) return;
    state.lastPaymentStatus = '';
    const selected = getAvailablePaymentMethods().find((m) => m.id === state.paymentMethodId);
    if (selected && selected.isOnline) {
      openOnlineGatewayModal(selected.id);
    } else {
      finalizeOrderAndOpenWhatsApp();
    }
  }

  function openOnlineGatewayModal(gatewayId) {
    const { total } = getCartTotals();
    $('gateway-amount-display').textContent = formatBRL(total);
    $('gateway-pix-view').classList.add('hidden');
    $('gateway-card-view').classList.add('hidden');

    closeCartDrawer();
    $('online-payment-modal').classList.remove('hidden');
    lockBodyScroll(true);

    if (gatewayId === 'pix') {
      const pixCfg = config.gateways.pix;
      $('gateway-modal-header').className = 'p-5 text-white flex items-center justify-between bg-teal-700 shrink-0';
      $('gateway-header-icon').innerHTML = '<i class="fa-brands fa-pix"></i>';
      $('gateway-modal-title').textContent = 'Pagamento via Pix';
      $('gateway-modal-subtitle').textContent = 'Escaneie o QR Code ou copie o código';

      const payload = generatePixPayload(pixCfg.key || '11999998888', pixCfg.merchantName || config.store.name, pixCfg.city || 'SAO PAULO', total);
      $('pix-merchant-display').textContent = pixCfg.merchantName || config.store.name;
      $('pix-copy-paste-input').value = payload;

      const qrBox = $('pix-qrcode-container');
      qrBox.innerHTML = '';
      if (typeof QRCode !== 'undefined') {
        new QRCode(qrBox, { text: payload, width: 180, height: 180, colorDark: '#23140C', colorLight: '#FFFFFF', correctLevel: QRCode.CorrectLevel.M });
      }
      $('gateway-pix-view').classList.remove('hidden');
      return;
    }

    const gwConfig = config.gateways[gatewayId];
    const titles = {
      mercadopago: { name: 'Mercado Pago', bg: 'bg-sky-700', icon: '<i class="fa-solid fa-handshake-angle"></i>' },
      stripe: { name: 'Stripe Checkout', bg: 'bg-indigo-700', icon: '<i class="fa-brands fa-stripe-s"></i>' },
      pagbank: { name: 'PagBank Checkout', bg: 'bg-amber-600', icon: '<i class="fa-solid fa-credit-card"></i>' },
    };
    const meta = titles[gatewayId];

    $('gateway-modal-header').className = `p-5 text-white flex items-center justify-between ${meta.bg} shrink-0`;
    $('gateway-header-icon').innerHTML = meta.icon;
    $('gateway-modal-title').textContent = meta.name;
    $('gateway-modal-subtitle').textContent = gwConfig.mode === 'sandbox' ? 'Modo Sandbox (Demo)' : gwConfig.mode === 'link' ? 'Link de Pagamento' : 'API Endpoint';

    $('gw-card-installments').innerHTML = [1, 2, 3, 6].map((n) => `<option value="${n}">${n}x de ${formatBRL(total / n)} sem juros</option>`).join('');

    if (gwConfig.mode === 'sandbox') {
      $('gateway-mode-notice').className = 'rounded-xl p-3 text-xs border bg-amber-50 border-amber-200 text-amber-900';
      $('gateway-mode-notice').innerHTML = '<strong>Modo Sandbox Ativo:</strong> Simule o pagamento com cartão abaixo.';
      $('gateway-sandbox-form').classList.remove('hidden');
      $('btn-process-gateway-label').textContent = `Aprovar Pagamento (${formatBRL(total)})`;
    } else {
      $('gateway-mode-notice').className = 'rounded-xl p-3 text-xs border bg-sky-50 border-sky-200 text-sky-900';
      $('gateway-mode-notice').innerHTML = gwConfig.url ? `Conectando com <strong>${meta.name}</strong>.` : 'Nenhuma URL configurada; seguirá em modo demo.';
      $('gateway-sandbox-form').classList.add('hidden');
      $('btn-process-gateway-label').textContent = `Prosseguir no ${meta.name}`;
    }

    $('btn-process-gateway-payment').dataset.activeGateway = gatewayId;
    $('gateway-card-view').classList.remove('hidden');
  }

  async function handleProcessGatewayPayment() {
    const gwId = $('btn-process-gateway-payment').dataset.activeGateway;
    const gwConfig = config.gateways[gwId];
    const { total } = getCartTotals();

    if (gwConfig.mode === 'link' && gwConfig.url) {
      window.open(gwConfig.url, '_blank', 'noopener,noreferrer');
      state.lastPaymentStatus = `Link ${gwId.toUpperCase()} aberto`;
      $('online-payment-modal').classList.add('hidden');
      finalizeOrderAndOpenWhatsApp();
      return;
    }

    if (gwConfig.mode === 'api' && gwConfig.url) {
      try {
        const resp = await fetch(gwConfig.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ store: config.store.name, total, items: state.cart }),
        });
        const data = await resp.json();
        const url = data.checkoutUrl || data.init_point || data.url;
        if (url) window.open(url, '_blank', 'noopener,noreferrer');
        state.lastPaymentStatus = `Sessão API (${gwId.toUpperCase()})`;
        $('online-payment-modal').classList.add('hidden');
        finalizeOrderAndOpenWhatsApp();
      } catch (_) {
        showToast('Falha ao conectar ao endpoint API.', 'error');
      }
      return;
    }

    const txId = `${gwId.slice(0, 2).toUpperCase()}-${Math.floor(100000 + Math.random() * 900000)}`;
    state.lastPaymentStatus = `APROVADO ONLINE (${gwId.toUpperCase()} • ${$('gw-card-installments').value}x • #${txId})`;
    showToast('Pagamento aprovado no Sandbox!');
    $('online-payment-modal').classList.add('hidden');
    finalizeOrderAndOpenWhatsApp();
  }

  function buildWhatsAppMessage(orderCode) {
    const waCfg = config.whatsapp;
    const { subtotal, fee, total } = getCartTotals();
    const methods = getAvailablePaymentMethods();
    const selectedPay = methods.find((m) => m.id === state.paymentMethodId);
    const nowStr = new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

    const lines = [
      waCfg.greeting || 'Olá! Acabei de fazer um pedido:',
      '',
      `*🥖 PEDIDO #${orderCode} — ${config.store.name.toUpperCase()}*`,
      `_Realizado em ${nowStr}_`,
      '-----------------------------------',
      `*👤 Cliente:* ${$('customer-name').value.trim()}`,
      `*📱 WhatsApp:* ${$('customer-phone').value.trim()}`,
      state.deliveryMode === 'delivery' ? `*🛵 Entrega:* Delivery\n*📍 Endereço:* ${$('customer-address').value.trim()}` : '*🏪 Retirada:* No Balcão',
      '',
      '*🛒 ITENS:*',
    ];

    state.cart.forEach((item, idx) => {
      lines.push(`${idx + 1}. *${item.qty}x ${item.name}* — ${formatBRL(item.unitPrice * item.qty)}`);
      (item.addons || []).forEach((a) => lines.push(`   • ${a.name}${a.price > 0 ? ` (+${formatBRL(a.price)})` : ''}`));
      if (item.obs) lines.push(`   _Obs: ${item.obs}_`);
    });

    const notes = $('order-general-notes').value.trim();
    if (notes) lines.push('', `*📝 Observação Geral:* ${notes}`);

    const change = $('cash-change').value.trim();
    lines.push(
      '',
      '-----------------------------------',
      `*Subtotal:* ${formatBRL(subtotal)}`,
      state.deliveryMode === 'delivery' ? `*Taxa de entrega:* ${formatBRL(fee)}` : '*Retirada:* Grátis',
      `*💰 TOTAL:* *${formatBRL(total)}*`,
      `*💳 Pagamento:* ${selectedPay ? selectedPay.label : 'A combinar'}${state.paymentMethodId === 'offline_cash' && change ? ` (Troco p/ ${change})` : ''}`
    );
    if (state.lastPaymentStatus) lines.push(`*✅ Status:* ${state.lastPaymentStatus}`);

    return lines.join('\n');
  }

  async function finalizeOrderAndOpenWhatsApp() {
    const waCfg = config.whatsapp;
    const orderCode = `TD-${Math.floor(1000 + Math.random() * 9000)}`;
    const { subtotal, fee, total } = getCartTotals();
    const selectedPay = getAvailablePaymentMethods().find((m) => m.id === state.paymentMethodId);

    const orderRecord = {
      id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      orderCode,
      customerName: $('customer-name').value.trim(),
      customerPhone: $('customer-phone').value.trim(),
      customerAddress: state.deliveryMode === 'delivery' ? $('customer-address').value.trim() : 'Retirada no Balcão',
      deliveryMode: state.deliveryMode,
      generalNotes: $('order-general-notes').value.trim(),
      subtotal,
      deliveryFee: fee,
      total,
      paymentMethod: selectedPay ? selectedPay.label : 'A combinar',
      paymentStatus: state.lastPaymentStatus || (selectedPay?.isOnline ? 'Confirmado Online' : 'Na entrega/balcão'),
      orderStatus: 'Novo',
      items: JSON.parse(JSON.stringify(state.cart)),
      createdAt: new Date().toISOString(),
    };

    await DB.saveOrder(orderRecord, ordersHistory, config);

    const message = buildWhatsAppMessage(orderCode);
    const phone = normalizeWhatsAppPhone(waCfg.phone || config.store.whatsappNumber);
    const waUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

    if (waCfg.webhookUrl) {
      const headers = { 'Content-Type': 'application/json' };
      if (waCfg.webhookToken) headers['Authorization'] = `Bearer ${waCfg.webhookToken}`;
      fetch(waCfg.webhookUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...orderRecord, message, targetWhatsApp: phone }),
      }).catch(() => {});
    }

    $('wa-modal-target-subtitle').textContent = `Salvo no banco • Destino: +${phone}`;
    $('wa-success-order-code').textContent = `Pedido #${orderCode} Salvo no Banco`;
    $('wa-message-preview').textContent = message;
    $('wa-external-link').href = waUrl;
    $('wa-preview-view').classList.remove('hidden');
    $('wa-success-view').classList.add('hidden');

    closeCartDrawer();
    $('whatsapp-modal').classList.remove('hidden');
    lockBodyScroll(true);

    if (waCfg.dispatchMode === 'direct') {
      window.open(waUrl, '_blank', 'noopener,noreferrer');
      showToast(`Pedido #${orderCode} salvo! Abrindo WhatsApp...`);
    } else {
      showToast(`Pedido #${orderCode} salvo no banco!`);
    }
  }

  // =========================================================
  // SIMULAÇÃO DEMO & PAINEL ADMIN
  // =========================================================
  function simulateDemoOrder() {
    const activeCatIds = new Set(getActiveCategories().map((c) => c.id));
    const avail = config.products.filter((p) => p.available !== false && activeCatIds.has(p.categoryId));
    if (avail.length === 0) return showToast('Ative uma seção e produto primeiro.', 'error');

    state.cart = avail.slice(0, 3).map((p, i) => ({
      uid: `demo-${i}-${Date.now()}`,
      productId: p.id,
      name: p.name,
      image: p.image || FALLBACK_IMG,
      unitPrice: p.price + (p.addons?.[0]?.price || 0),
      addons: p.addons?.[0] ? [p.addons[0]] : [],
      addonIdsKey: p.addons?.[0]?.id || '',
      obs: i === 0 ? 'Bem quentinho!' : '',
      qty: i === 0 ? 2 : 1,
    }));

    state.deliveryMode = 'delivery';
    $('customer-name').value = 'Ana Beatriz Souza (Demo)';
    $('customer-phone').value = '(11) 98765-4321';
    $('customer-address').value = 'Rua dos Pinheiros, 710, Apto 42 — Pinheiros';
    $('order-general-notes').value = 'Interfonar no apto 42.';
    DB.saveCart(state.cart);
    updateCartUI();
    openCartDrawer();
    showToast('Pedido de exemplo preenchido!');
  }

  function switchAdminTab(tabName) {
    state.adminTab = tabName;
    document.querySelectorAll('.admin-tab-btn').forEach((btn) => {
      const active = btn.dataset.adminTab === tabName;
      btn.className = `admin-tab-btn shrink-0 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer ${
        active ? 'bg-stone-900 text-white shadow-sm' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
      }`;
    });
    document.querySelectorAll('.admin-tab-pane').forEach((pane) => pane.classList.toggle('hidden', pane.id !== `admin-tab-${tabName}`));
    if (tabName === 'orders') renderAdminOrdersList();
    if (tabName === 'database') populateAdminDatabaseTab();
  }

  function renderAdminOrdersList() {
    const filter = state.ordersFilter || 'ALL';
    const filtered = ordersHistory.filter((o) => filter === 'ALL' || o.orderStatus === filter);
    const valid = ordersHistory.filter((o) => o.orderStatus !== 'Cancelado');
    const rev = valid.reduce((s, o) => s + Number(o.total || 0), 0);

    $('adm-orders-total-count').textContent = String(ordersHistory.length);
    $('adm-orders-total-revenue').textContent = formatBRL(rev);
    $('adm-orders-avg-ticket').textContent = formatBRL(valid.length ? rev / valid.length : 0);

    const listEl = $('adm-orders-list');
    if (filtered.length === 0) {
      listEl.innerHTML = '<div class="bg-white rounded-2xl border border-stone-200 p-8 text-center text-sm text-stone-500">Nenhum pedido registrado ainda.</div>';
      return;
    }

    const badges = {
      Novo: 'bg-sky-100 text-sky-800',
      'Em preparo': 'bg-amber-100 text-amber-800',
      'Saiu para entrega': 'bg-indigo-100 text-indigo-800',
      Concluído: 'bg-emerald-100 text-emerald-800',
      Cancelado: 'bg-red-100 text-red-700',
    };

    listEl.innerHTML = filtered
      .map((ord) => {
        const dt = new Date(ord.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
        const summary = (ord.items || []).map((i) => `${i.qty}x ${escapeHtml(i.name)}`).join(', ');
        return `
          <div class="bg-white rounded-2xl border border-stone-200 p-4 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="font-bold text-sm">#${escapeHtml(ord.orderCode)}</span>
                <span class="text-xs text-stone-500">${dt}</span>
                <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${badges[ord.orderStatus] || 'bg-stone-100'}">${escapeHtml(ord.orderStatus)}</span>
              </div>
              <select data-order-status-id="${escapeHtml(ord.id)}" class="adm-order-status-select bg-stone-50 border border-stone-300 rounded-lg px-2.5 py-1 text-xs font-semibold outline-none">
                ${['Novo', 'Em preparo', 'Saiu para entrega', 'Concluído', 'Cancelado'].map((st) => `<option value="${st}" ${ord.orderStatus === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>
            </div>
            <div class="text-xs text-stone-700 space-y-0.5">
              <p><strong>Cliente:</strong> ${escapeHtml(ord.customerName)} (${escapeHtml(ord.customerPhone)})</p>
              <p><strong>Recebimento:</strong> ${ord.deliveryMode === 'delivery' ? escapeHtml(ord.customerAddress) : 'Retirada no Balcão'}</p>
              <p><strong>Itens:</strong> ${summary}</p>
              ${ord.generalNotes ? `<p><strong>Obs:</strong> ${escapeHtml(ord.generalNotes)}</p>` : ''}
            </div>
            <div class="pt-2 border-t border-stone-100 flex justify-between items-center text-xs">
              <span>${escapeHtml(ord.paymentMethod)} • ${escapeHtml(ord.paymentStatus)}</span>
              <strong class="text-base text-terracotta-600">${formatBRL(ord.total)}</strong>
            </div>
          </div>`;
      })
      .join('');
  }

  function populateAdminStoreForm() {
    const s = config.store;
    $('adm-store-name').value = s.name;
    $('adm-store-subtitle').value = s.subtitle;
    $('adm-store-is-open').value = String(s.isOpen);
    $('adm-store-status-text').value = s.statusText;
    $('adm-store-delivery-time').value = s.deliveryTime;
    $('adm-store-pickup-time').value = s.pickupTime;
    $('adm-store-fee').value = s.deliveryFee;
    $('adm-store-whatsapp').value = s.whatsappNumber;
    $('adm-store-address').value = s.address;
    $('adm-store-hours').value = s.hours;
    $('adm-store-contact').value = s.contact;
    $('adm-store-pin').value = s.adminPin || '1234';
    $('adm-show-demo-banner').checked = Boolean(s.showDemoBanner);
    $('adm-logo-url').value = s.logoUrl || '';
    setLogoIntoContainer($('adm-logo-preview'), s.logoUrl, 'Prévia');
    const coverPrev = $('adm-cover-preview');
    coverPrev.src = s.coverImage || DB.DEFAULT_CONFIG.store.coverImage;
    coverPrev.onerror = () => { coverPrev.src = FALLBACK_IMG; };
    $('adm-cover-url').value = s.coverImage || '';
  }

  function populateAdminColorsForm() {
    const t = config.theme || DB.THEME_PRESETS.classic;
    $('clr-primary').value = t.primary;
    $('clr-accent').value = t.accent;
    $('clr-bg').value = t.bg;
    $('clr-surface').value = t.surface;
    $('clr-text').value = t.text;
  }

  function renderAdminCategoriesList() {
    $('adm-categories-list').innerHTML = config.categories
      .map((cat, idx) => {
        const count = config.products.filter((p) => p.categoryId === cat.id).length;
        const isActive = cat.isActive !== false;
        return `
          <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border ${isActive ? 'border-stone-200 bg-stone-50' : 'border-stone-200 bg-stone-100 opacity-75'}">
            <div class="flex items-center gap-3 flex-1 min-w-[200px]">
              <span class="w-9 h-9 rounded-lg bg-stone-900 text-amber-300 flex items-center justify-center shrink-0"><i class="${escapeHtml(cat.icon)}"></i></span>
              <input type="text" value="${escapeHtml(cat.name)}" data-cat-rename="${escapeHtml(cat.id)}" class="flex-1 bg-white border border-stone-300 rounded-lg px-2.5 py-1.5 text-sm font-bold outline-none" />
              <span class="text-xs text-stone-500">${count} itens</span>
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" data-cat-toggle="${escapeHtml(cat.id)}" class="px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-300 text-stone-700'}">
                <i class="fa-solid ${isActive ? 'fa-eye' : 'fa-eye-slash'} mr-1"></i>${isActive ? 'Ativa' : 'Desativada'}
              </button>
              <button type="button" data-cat-up="${idx}" ${idx === 0 ? 'disabled' : ''} aria-label="Subir" class="w-8 h-8 rounded-lg bg-white border border-stone-200 disabled:opacity-30 cursor-pointer"><i class="fa-solid fa-arrow-up text-xs"></i></button>
              <button type="button" data-cat-down="${idx}" ${idx === config.categories.length - 1 ? 'disabled' : ''} aria-label="Descer" class="w-8 h-8 rounded-lg bg-white border border-stone-200 disabled:opacity-30 cursor-pointer"><i class="fa-solid fa-arrow-down text-xs"></i></button>
              <button type="button" data-cat-del="${escapeHtml(cat.id)}" aria-label="Excluir" class="w-8 h-8 rounded-lg bg-red-50 text-red-600 cursor-pointer"><i class="fa-regular fa-trash-can text-xs"></i></button>
            </div>
          </div>`;
      })
      .join('');
  }

  function renderAdminProductsList() {
    const q = normalizeText(state.admProdSearch.trim());
    const filtered = config.products.filter((p) => !q || normalizeText(`${p.name} ${p.description}`).includes(q));
    $('adm-products-list').innerHTML = filtered.length
      ? filtered
          .map((p) => {
            const cat = config.categories.find((c) => c.id === p.categoryId);
            return `
              <div class="bg-white rounded-2xl border border-stone-200 p-3.5 flex gap-3 items-center">
                <img src="${escapeHtml(p.image || FALLBACK_IMG)}" alt="${escapeHtml(p.name)}" onerror="this.src='${FALLBACK_IMG}'" class="w-16 h-16 rounded-xl object-cover bg-stone-100 shrink-0" />
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-2">
                    <span class="text-[10px] font-bold uppercase text-terracotta-600">${cat ? escapeHtml(cat.name) : 'Sem seção'}</span>
                    ${p.available === false ? '<span class="text-[10px] font-bold bg-stone-200 text-stone-700 px-1.5 py-0.5 rounded">Esgotado</span>' : ''}
                  </div>
                  <h4 class="font-sans font-bold text-sm truncate">${escapeHtml(p.name)}</h4>
                  <p class="text-xs font-bold text-stone-700 mt-0.5">${formatBRL(p.price)}</p>
                </div>
                <div class="flex flex-col gap-1.5 shrink-0">
                  <button type="button" data-adm-edit-prod="${escapeHtml(p.id)}" class="bg-stone-100 hover:bg-stone-200 font-bold px-3 py-1.5 rounded-lg text-xs cursor-pointer">Editar</button>
                  <button type="button" data-adm-del-prod="${escapeHtml(p.id)}" class="bg-red-50 hover:bg-red-100 text-red-600 font-bold px-3 py-1.5 rounded-lg text-xs cursor-pointer">Excluir</button>
                </div>
              </div>`;
          })
          .join('')
      : '<div class="col-span-full bg-white rounded-2xl border border-stone-200 p-8 text-center text-sm text-stone-500">Nenhum produto encontrado.</div>';
  }

  function addAddonEditorRow(addon = { id: '', name: '', price: 0 }) {
    const row = document.createElement('div');
    row.className = 'adm-addon-row flex items-center gap-2';
    const nameIn = document.createElement('input');
    nameIn.type = 'text';
    nameIn.placeholder = 'Ex: Requeijão';
    nameIn.value = addon.name || '';
    nameIn.className = 'adm-addon-name flex-1 bg-stone-50 border border-stone-300 rounded-lg px-2.5 py-1.5 text-xs';
    const priceIn = document.createElement('input');
    priceIn.type = 'number';
    priceIn.step = '0.50';
    priceIn.min = '0';
    priceIn.value = String(Number(addon.price || 0));
    priceIn.className = 'adm-addon-price w-20 bg-stone-50 border border-stone-300 rounded-lg px-2.5 py-1.5 text-xs';
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'w-7 h-7 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0 cursor-pointer';
    delBtn.innerHTML = '<i class="fa-solid fa-xmark text-xs"></i>';
    delBtn.onclick = () => row.remove();
    row.append(nameIn, priceIn, delBtn);
    $('adm-p-addons-container').appendChild(row);
  }

  function openAdminProductModal(productId = null) {
    const product = productId ? config.products.find((p) => p.id === productId) : null;
    $('adm-prod-modal-title').textContent = product ? 'Editar Produto' : 'Novo Produto';
    $('adm-p-category').innerHTML = config.categories.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');
    $('adm-p-id').value = product ? product.id : '';
    $('adm-p-name').value = product ? product.name : '';
    $('adm-p-category').value = product ? product.categoryId : config.categories[0]?.id || '';
    $('adm-p-price').value = product ? product.price : '';
    $('adm-p-desc').value = product ? product.description : '';
    $('adm-p-image').value = product ? product.image : '';
    const prev = $('adm-p-img-preview');
    prev.src = product?.image || FALLBACK_IMG;
    prev.onerror = () => { prev.src = FALLBACK_IMG; };
    $('adm-p-available').checked = product ? product.available !== false : true;
    const tags = product?.tags || [];
    document.querySelectorAll('.adm-p-tag-cb').forEach((cb) => { cb.checked = tags.includes(cb.value); });
    $('adm-p-addons-container').innerHTML = '';
    (product?.addons || []).forEach((a) => addAddonEditorRow(a));
    $('admin-product-modal').classList.remove('hidden');
  }

  function populateAdminGatewaysForm() {
    const g = config.gateways;
    $('gw-pix-enabled').checked = g.pix.enabled;
    $('gw-pix-key').value = g.pix.key || '';
    $('gw-pix-merchant').value = g.pix.merchantName || '';
    $('gw-pix-city').value = g.pix.city || '';
    $('gw-mp-enabled').checked = g.mercadopago.enabled;
    $('gw-mp-mode').value = g.mercadopago.mode || 'sandbox';
    $('gw-mp-publickey').value = g.mercadopago.publicKey || '';
    $('gw-mp-url').value = g.mercadopago.url || '';
    $('gw-stripe-enabled').checked = g.stripe.enabled;
    $('gw-stripe-mode').value = g.stripe.mode || 'sandbox';
    $('gw-stripe-publickey').value = g.stripe.publicKey || '';
    $('gw-stripe-url').value = g.stripe.url || '';
    $('gw-pagbank-enabled').checked = g.pagbank.enabled;
    $('gw-pagbank-mode').value = g.pagbank.mode || 'sandbox';
    $('gw-pagbank-url').value = g.pagbank.url || '';
    $('gw-offline-card').checked = g.offline.card;
    $('gw-offline-cash').checked = g.offline.cash;
    $('gw-offline-vr').checked = g.offline.vr;
  }

  function populateAdminWhatsAppForm() {
    const w = config.whatsapp;
    $('adm-wa-phone').value = w.phone || config.store.whatsappNumber || '';
    $('adm-wa-dispatch-mode').value = w.dispatchMode || 'direct';
    $('adm-wa-greeting').value = w.greeting || '';
    $('adm-wa-webhook-url').value = w.webhookUrl || '';
    $('adm-wa-webhook-token').value = w.webhookToken || '';
  }

  function populateAdminDatabaseTab() {
    const d = config.database || DB.DEFAULT_CONFIG.database;
    $('adm-db-mode').value = d.mode || 'local';
    $('adm-db-sb-url').value = d.supabaseUrl || '';
    $('adm-db-sb-key').value = d.supabaseKey || '';
    const isCloud = d.mode === 'supabase' && d.supabaseUrl && d.supabaseKey;
    $('adm-db-mode-badge').textContent = isCloud ? 'Híbrido (IndexedDB + Supabase)' : 'IndexedDB Local Ativo';
    $('adm-db-status-pill').textContent = isCloud ? 'Banco Híbrido (Local + Supabase)' : 'Banco Local IndexedDB Ativo';
    $('adm-sql-preview').textContent = DB.generateFullSqlSchema(config);
  }

  function renderAllStorefront() {
    applyThemeColors(config.theme);
    renderStoreHeader();
    renderCategoryTabs();
    renderCatalog();
    updateCartUI();
  }

  function setupScrollSpy() {
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const offset = 165;
        let currentId = state.activeCategory;
        document.querySelectorAll('[data-category-section]').forEach((sec) => {
          if (sec.getBoundingClientRect().top <= offset) currentId = sec.dataset.categorySection;
        });
        if (currentId !== state.activeCategory) {
          state.activeCategory = currentId;
          renderCategoryTabs();
        }
        ticking = false;
      });
    });
  }

  // =========================================================
  // EVENTOS
  // =========================================================
  function bindEvents() {
    $('btn-simulate-order').addEventListener('click', simulateDemoOrder);

    $('customer-phone').addEventListener('input', (e) => {
      let v = e.target.value.replace(/\D/g, '').slice(0, 11);
      if (v.length > 6) v = v.replace(/^(\d{2})(\d{5})(\d{0,4}).*/, '($1) $2-$3');
      else if (v.length > 2) v = v.replace(/^(\d{2})(\d{0,5})/, '($1) $2');
      e.target.value = v;
    });

    const clearSearch = () => {
      state.searchQuery = '';
      $('search-input').value = '';
      $('btn-clear-search').classList.add('hidden');
      renderCatalog();
    };
    $('search-input').addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      $('btn-clear-search').classList.toggle('hidden', !state.searchQuery);
      renderCatalog();
    });
    $('btn-clear-search').addEventListener('click', clearSearch);
    $('btn-reset-search-banner').addEventListener('click', clearSearch);
    $('btn-empty-reset').addEventListener('click', clearSearch);

    $('category-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat-tab]');
      if (!btn) return;
      state.activeCategory = btn.dataset.catTab;
      renderCategoryTabs();
      if (!document.getElementById(`cat-${state.activeCategory}`)) clearSearch();
      const sec = document.getElementById(`cat-${state.activeCategory}`);
      if (sec) window.scrollTo({ top: sec.getBoundingClientRect().top + window.scrollY - $('sticky-nav').offsetHeight - 14, behavior: 'smooth' });
    });

    $('catalog-container').addEventListener('click', (e) => {
      const card = e.target.closest('.product-card');
      if (card) openProductModal(card.dataset.productId);
    });
    $('catalog-container').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const card = e.target.closest('.product-card');
        if (card) {
          e.preventDefault();
          openProductModal(card.dataset.productId);
        }
      }
    });

    $('btn-close-product-modal').addEventListener('click', closeProductModal);
    $('product-modal-backdrop').addEventListener('click', closeProductModal);
    $('modal-addons-list').addEventListener('change', updateProductModalTotal);
    $('modal-qty-minus').addEventListener('click', () => {
      if (state.modalQty > 1) {
        $('modal-qty-value').textContent = --state.modalQty;
        updateProductModalTotal();
      }
    });
    $('modal-qty-plus').addEventListener('click', () => {
      if (state.modalQty < 50) {
        $('modal-qty-value').textContent = ++state.modalQty;
        updateProductModalTotal();
      }
    });
    $('btn-add-to-cart').addEventListener('click', handleAddSelectedToCart);

    $('btn-open-cart').addEventListener('click', openCartDrawer);
    $('btn-close-cart').addEventListener('click', closeCartDrawer);
    $('cart-drawer-backdrop').addEventListener('click', closeCartDrawer);
    $('btn-clear-cart').addEventListener('click', () => {
      state.cart = [];
      DB.saveCart(state.cart);
      updateCartUI();
      showToast('Sacola esvaziada.');
    });
    $('cart-items-section').addEventListener('click', (e) => {
      const inc = e.target.closest('[data-cart-inc]');
      const dec = e.target.closest('[data-cart-dec]');
      const rem = e.target.closest('[data-remove-uid]');
      if (inc) {
        const it = state.cart.find((i) => i.uid === inc.dataset.cartInc);
        if (it) it.qty += 1;
      } else if (dec) {
        const idx = state.cart.findIndex((i) => i.uid === dec.dataset.cartDec);
        if (idx > -1) {
          if (state.cart[idx].qty > 1) state.cart[idx].qty -= 1;
          else state.cart.splice(idx, 1);
        }
      } else if (rem) {
        state.cart = state.cart.filter((i) => i.uid !== rem.dataset.removeUid);
      } else return;
      DB.saveCart(state.cart);
      updateCartUI();
    });

    document.querySelectorAll('.delivery-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.deliveryMode = btn.dataset.deliveryMode;
        updateCartUI();
      });
    });
    $('cart-payment-methods-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-payment-id]');
      if (btn) {
        state.paymentMethodId = btn.dataset.paymentId;
        updateCartUI();
      }
    });
    $('btn-finish-checkout').addEventListener('click', handleCheckoutAction);

    // Online Payment Modal
    const closeGw = () => { $('online-payment-modal').classList.add('hidden'); lockBodyScroll(false); };
    $('btn-close-gateway-modal').addEventListener('click', closeGw);
    $('online-payment-backdrop').addEventListener('click', closeGw);
    $('btn-copy-pix-code').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText($('pix-copy-paste-input').value); } catch (_) { $('pix-copy-paste-input').select(); document.execCommand('copy'); }
      showToast('Código Pix copiado!');
    });
    $('btn-pix-confirm-whatsapp').addEventListener('click', () => {
      state.lastPaymentStatus = 'Pix QR Code gerado (Comprovante enviado)';
      $('online-payment-modal').classList.add('hidden');
      finalizeOrderAndOpenWhatsApp();
    });
    $('btn-process-gateway-payment').addEventListener('click', handleProcessGatewayPayment);

    // Info & WhatsApp Modals
    const closeInfo = () => { $('info-modal').classList.add('hidden'); lockBodyScroll(false); };
    $('btn-open-info').addEventListener('click', () => { $('info-modal').classList.remove('hidden'); lockBodyScroll(true); });
    $('btn-close-info').addEventListener('click', closeInfo);
    $('btn-close-info-footer').addEventListener('click', closeInfo);
    $('info-modal-backdrop').addEventListener('click', closeInfo);

    const closeWa = () => { $('whatsapp-modal').classList.add('hidden'); lockBodyScroll(false); };
    $('btn-close-wa-modal').addEventListener('click', closeWa);
    $('whatsapp-modal-backdrop').addEventListener('click', closeWa);
    $('btn-simulate-sent').addEventListener('click', () => {
      $('wa-preview-view').classList.add('hidden');
      $('wa-success-view').classList.remove('hidden');
      state.cart = [];
      DB.saveCart(state.cart);
      updateCartUI();
    });
    $('btn-finish-demo-reset').addEventListener('click', closeWa);

    // Admin Login & Nav
    const openPin = () => { $('admin-pin-input').value = ''; $('admin-pin-modal').classList.remove('hidden'); lockBodyScroll(true); setTimeout(() => $('admin-pin-input').focus(), 80); };
    const closePin = () => { $('admin-pin-modal').classList.add('hidden'); lockBodyScroll(false); };
    $('btn-open-admin-banner').addEventListener('click', openPin);
    $('btn-open-admin-header').addEventListener('click', openPin);
    $('btn-open-admin-footer').addEventListener('click', openPin);
    $('btn-cancel-pin').addEventListener('click', closePin);
    $('admin-pin-backdrop').addEventListener('click', closePin);

    $('admin-pin-form').addEventListener('submit', (e) => {
      e.preventDefault();
      if ($('admin-pin-input').value.trim() === (config.store.adminPin || '1234')) {
        closePin();
        renderAdminOrdersList();
        populateAdminStoreForm();
        populateAdminColorsForm();
        renderAdminCategoriesList();
        renderAdminProductsList();
        populateAdminGatewaysForm();
        populateAdminWhatsAppForm();
        populateAdminDatabaseTab();
        switchAdminTab(state.adminTab || 'orders');
        $('admin-panel').classList.remove('hidden');
        lockBodyScroll(true);
      } else {
        showToast('PIN incorreto!', 'error');
      }
    });

    $('btn-admin-save-close').addEventListener('click', () => {
      $('admin-panel').classList.add('hidden');
      lockBodyScroll(false);
      renderAllStorefront();
    });

    $('admin-tabs-bar').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-admin-tab]');
      if (btn) switchAdminTab(btn.dataset.adminTab);
    });

    // Admin Pedidos
    $('adm-orders-filter').addEventListener('change', (e) => { state.ordersFilter = e.target.value; renderAdminOrdersList(); });
    $('adm-orders-list').addEventListener('change', async (e) => {
      const sel = e.target.closest('.adm-order-status-select');
      if (!sel) return;
      await DB.updateOrderStatus(sel.dataset.orderStatusId, sel.value, ordersHistory, config);
      renderAdminOrdersList();
      showToast(`Status atualizado para "${sel.value}"!`);
    });
    $('btn-adm-clear-orders').addEventListener('click', async () => {
      if (!confirm('Limpar todo o histórico de pedidos?')) return;
      ordersHistory = [];
      await DB.clearOrders();
      renderAdminOrdersList();
      showToast('Histórico limpo.');
    });

    // Admin Loja
    $('btn-adm-save-store').addEventListener('click', async () => {
      config.store.name = $('adm-store-name').value.trim() || DB.DEFAULT_CONFIG.store.name;
      config.store.subtitle = $('adm-store-subtitle').value.trim();
      config.store.isOpen = $('adm-store-is-open').value === 'true';
      config.store.statusText = $('adm-store-status-text').value.trim();
      config.store.deliveryTime = $('adm-store-delivery-time').value.trim();
      config.store.pickupTime = $('adm-store-pickup-time').value.trim();
      config.store.deliveryFee = Math.max(0, parseFloat($('adm-store-fee').value) || 0);
      config.store.whatsappNumber = $('adm-store-whatsapp').value.trim();
      config.store.address = $('adm-store-address').value.trim();
      config.store.hours = $('adm-store-hours').value.trim();
      config.store.contact = $('adm-store-contact').value.trim();
      config.store.adminPin = $('adm-store-pin').value.trim() || '1234';
      config.store.showDemoBanner = $('adm-show-demo-banner').checked;
      config.store.logoUrl = $('adm-logo-url').value.trim();
      config.store.coverImage = $('adm-cover-url').value.trim();
      config.whatsapp.phone = config.store.whatsappNumber || config.whatsapp.phone;
      await DB.saveAllConfig(config);
      populateAdminWhatsAppForm();
      renderAllStorefront();
      showToast('Configurações da loja salvas!');
    });

    $('adm-logo-url').addEventListener('input', (e) => setLogoIntoContainer($('adm-logo-preview'), e.target.value.trim(), 'Logo'));
    $('btn-adm-reset-logo').addEventListener('click', () => { $('adm-logo-url').value = ''; setLogoIntoContainer($('adm-logo-preview'), '', 'Logo'); });
    $('adm-logo-file').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const url = await compressImageFile(f, 320, 0.85);
      $('adm-logo-url').value = url;
      setLogoIntoContainer($('adm-logo-preview'), url, 'Logo');
      showToast('Logo carregada! Clique em "Salvar Configurações".');
    });
    $('adm-cover-url').addEventListener('input', (e) => { $('adm-cover-preview').src = e.target.value.trim() || DB.DEFAULT_CONFIG.store.coverImage; });
    $('adm-cover-file').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const url = await compressImageFile(f, 1000, 0.78);
      $('adm-cover-url').value = url;
      $('adm-cover-preview').src = url;
      showToast('Capa carregada! Clique em "Salvar Configurações".');
    });

    // Admin Cores
    document.querySelectorAll('.theme-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = DB.THEME_PRESETS[btn.dataset.themePreset];
        if (!preset) return;
        config.theme = { ...preset };
        populateAdminColorsForm();
        applyThemeColors(config.theme);
        DB.saveAllConfig(config);
        showToast('Paleta aplicada!');
      });
    });
    ['clr-primary', 'clr-accent', 'clr-bg', 'clr-surface', 'clr-text'].forEach((id) => {
      $(id).addEventListener('input', () => {
        applyThemeColors({
          primary: $('clr-primary').value,
          accent: $('clr-accent').value,
          bg: $('clr-bg').value,
          surface: $('clr-surface').value,
          text: $('clr-text').value,
        });
      });
    });
    $('btn-reset-colors').addEventListener('click', () => {
      config.theme = { ...DB.THEME_PRESETS.classic };
      populateAdminColorsForm();
      applyThemeColors(config.theme);
      DB.saveAllConfig(config);
      showToast('Cores padrão restauradas!');
    });
    $('btn-adm-save-colors').addEventListener('click', async () => {
      config.theme = {
        primary: $('clr-primary').value,
        accent: $('clr-accent').value,
        bg: $('clr-bg').value,
        surface: $('clr-surface').value,
        text: $('clr-text').value,
      };
      applyThemeColors(config.theme);
      await DB.saveAllConfig(config);
      showToast('Cores salvas no banco!');
    });

    // Admin Seções
    $('adm-add-cat-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('adm-new-cat-name').value.trim();
      const icon = $('adm-new-cat-icon').value;
      if (!name) return;
      config.categories.push({ id: `${normalizeText(name).replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-3)}`, name, icon, isActive: true });
      await DB.saveAllConfig(config);
      $('adm-new-cat-name').value = '';
      renderAdminCategoriesList();
      renderAllStorefront();
      showToast(`Seção "${name}" adicionada!`);
    });
    $('adm-categories-list').addEventListener('change', async (e) => {
      const inp = e.target.closest('[data-cat-rename]');
      if (!inp || !inp.value.trim()) return;
      const cat = config.categories.find((c) => c.id === inp.dataset.catRename);
      if (cat) {
        cat.name = inp.value.trim();
        await DB.saveAllConfig(config);
        renderAllStorefront();
        showToast('Nome da seção atualizado!');
      }
    });
    $('adm-categories-list').addEventListener('click', async (e) => {
      const tog = e.target.closest('[data-cat-toggle]');
      const up = e.target.closest('[data-cat-up]');
      const down = e.target.closest('[data-cat-down]');
      const del = e.target.closest('[data-cat-del]');
      if (tog) {
        const cat = config.categories.find((c) => c.id === tog.dataset.catToggle);
        if (cat) cat.isActive = cat.isActive === false;
      } else if (up) {
        const i = Number(up.dataset.catUp);
        if (i > 0) [config.categories[i - 1], config.categories[i]] = [config.categories[i], config.categories[i - 1]];
      } else if (down) {
        const i = Number(down.dataset.catDown);
        if (i < config.categories.length - 1) [config.categories[i + 1], config.categories[i]] = [config.categories[i], config.categories[i + 1]];
      } else if (del) {
        if (config.categories.length <= 1) return showToast('Mantenha ao menos uma seção.', 'error');
        if (!confirm('Excluir seção? Os produtos serão movidos para a primeira seção.')) return;
        const catId = del.dataset.catDel;
        config.categories = config.categories.filter((c) => c.id !== catId);
        config.products.forEach((p) => { if (p.categoryId === catId) p.categoryId = config.categories[0].id; });
      } else return;

      await DB.saveAllConfig(config);
      renderAdminCategoriesList();
      renderAdminProductsList();
      renderAllStorefront();
    });

    // Admin Produtos
    $('adm-prod-search').addEventListener('input', (e) => { state.admProdSearch = e.target.value; renderAdminProductsList(); });
    $('btn-adm-new-product').addEventListener('click', () => openAdminProductModal(null));
    const closeProdModal = () => $('admin-product-modal').classList.add('hidden');
    $('btn-close-adm-prod-modal').addEventListener('click', closeProdModal);
    $('btn-cancel-adm-prod').addEventListener('click', closeProdModal);
    $('admin-product-backdrop').addEventListener('click', closeProdModal);
    $('btn-adm-add-addon-row').addEventListener('click', () => addAddonEditorRow());
    $('adm-p-image').addEventListener('input', (e) => { $('adm-p-img-preview').src = e.target.value.trim() || FALLBACK_IMG; });
    $('adm-p-image-file').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const url = await compressImageFile(f, 650, 0.78);
      $('adm-p-image').value = url;
      $('adm-p-img-preview').src = url;
    });
    $('adm-products-list').addEventListener('click', async (e) => {
      const ed = e.target.closest('[data-adm-edit-prod]');
      const dl = e.target.closest('[data-adm-del-prod]');
      if (ed) openAdminProductModal(ed.dataset.admEditProd);
      else if (dl && confirm('Excluir este produto?')) {
        config.products = config.products.filter((p) => p.id !== dl.dataset.admDelProd);
        await DB.saveAllConfig(config);
        renderAdminProductsList();
        renderAllStorefront();
        showToast('Produto excluído.');
      }
    });
    $('adm-prod-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = $('adm-p-id').value;
      const item = {
        id: id || `${normalizeText($('adm-p-name').value).replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-4)}`,
        categoryId: $('adm-p-category').value,
        name: $('adm-p-name').value.trim(),
        price: parseFloat($('adm-p-price').value) || 0,
        description: $('adm-p-desc').value.trim(),
        image: $('adm-p-image').value.trim(),
        available: $('adm-p-available').checked,
        tags: Array.from(document.querySelectorAll('.adm-p-tag-cb:checked')).map((c) => c.value),
        addons: Array.from(document.querySelectorAll('.adm-addon-row'))
          .map((row, idx) => {
            const name = row.querySelector('.adm-addon-name').value.trim();
            const price = parseFloat(row.querySelector('.adm-addon-price').value) || 0;
            return name ? { id: `ad-${idx}-${Date.now().toString(36).slice(-3)}`, name, price } : null;
          })
          .filter(Boolean),
      };
      if (id) {
        const idx = config.products.findIndex((p) => p.id === id);
        if (idx > -1) config.products[idx] = item;
      } else {
        config.products.unshift(item);
      }
      await DB.saveAllConfig(config);
      closeProdModal();
      renderAdminProductsList();
      renderAllStorefront();
      showToast('Produto salvo!');
    });

    // Admin Gateways & WhatsApp
    $('btn-adm-save-gateways').addEventListener('click', async () => {
      config.gateways = {
        pix: { enabled: $('gw-pix-enabled').checked, key: $('gw-pix-key').value.trim(), merchantName: $('gw-pix-merchant').value.trim() || config.store.name, city: $('gw-pix-city').value.trim() || 'SAO PAULO' },
        mercadopago: { enabled: $('gw-mp-enabled').checked, mode: $('gw-mp-mode').value, publicKey: $('gw-mp-publickey').value.trim(), url: $('gw-mp-url').value.trim() },
        stripe: { enabled: $('gw-stripe-enabled').checked, mode: $('gw-stripe-mode').value, publicKey: $('gw-stripe-publickey').value.trim(), url: $('gw-stripe-url').value.trim() },
        pagbank: { enabled: $('gw-pagbank-enabled').checked, mode: $('gw-pagbank-mode').value, url: $('gw-pagbank-url').value.trim() },
        offline: { card: $('gw-offline-card').checked, cash: $('gw-offline-cash').checked, vr: $('gw-offline-vr').checked },
      };
      await DB.saveAllConfig(config);
      renderAllStorefront();
      showToast('Gateways de pagamento atualizados!');
    });

    $('btn-adm-save-whatsapp').addEventListener('click', async () => {
      config.whatsapp = {
        phone: $('adm-wa-phone').value.trim() || '5511999998888',
        dispatchMode: $('adm-wa-dispatch-mode').value,
        greeting: $('adm-wa-greeting').value.trim(),
        webhookUrl: $('adm-wa-webhook-url').value.trim(),
        webhookToken: $('adm-wa-webhook-token').value.trim(),
      };
      config.store.whatsappNumber = config.whatsapp.phone;
      $('adm-store-whatsapp').value = config.whatsapp.phone;
      await DB.saveAllConfig(config);
      showToast('Integração WhatsApp salva!');
    });

    $('btn-adm-test-wa').addEventListener('click', () => {
      const phone = normalizeWhatsAppPhone($('adm-wa-phone').value.trim() || config.store.whatsappNumber);
      const msg = `*✅ TESTE — ${config.store.name.toUpperCase()}*\nCardápio conectado com sucesso ao WhatsApp +${phone}!`;
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    });

    // Admin Banco de Dados & SQL
    $('btn-adm-save-db').addEventListener('click', async () => {
      config.database = { mode: $('adm-db-mode').value, supabaseUrl: $('adm-db-sb-url').value.trim(), supabaseKey: $('adm-db-sb-key').value.trim() };
      await DB.saveAllConfig(config);
      populateAdminDatabaseTab();
      showToast('Configuração de banco salva!');
    });
    $('btn-adm-test-db').addEventListener('click', async () => {
      const res = await DB.testSupabaseConnection($('adm-db-sb-url').value.trim(), $('adm-db-sb-key').value.trim());
      showToast(res.message, res.ok ? 'success' : 'error');
    });
    $('btn-adm-sync-up').addEventListener('click', async () => {
      config.database = { mode: $('adm-db-mode').value, supabaseUrl: $('adm-db-sb-url').value.trim(), supabaseKey: $('adm-db-sb-key').value.trim() };
      await DB.saveAllConfig(config);
      const res = await DB.syncCatalogToSupabase(config);
      showToast(res.message, res.ok ? 'success' : 'error');
    });
    $('btn-copy-sql').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText($('adm-sql-preview').textContent); } catch (_) {}
      showToast('Script SQL copiado!');
    });
    $('btn-download-sql').addEventListener('click', () => {
      const blob = new Blob([DB.generateFullSqlSchema(config)], { type: 'text/sql;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'schema.sql';
      a.click();
      URL.revokeObjectURL(url);
      showToast('schema.sql baixado!');
    });
    $('btn-export-json').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup-trigodourado-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup JSON baixado!');
    });
    $('input-import-json').addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = async (ev) => {
        try {
          config = DB.mergeWithDefaults(JSON.parse(ev.target.result));
          await DB.saveAllConfig(config);
          renderAllStorefront();
          switchAdminTab(state.adminTab);
          showToast('Backup importado!');
        } catch (_) {
          showToast('Arquivo JSON inválido.', 'error');
        }
      };
      r.readAsText(f);
    });
    $('btn-reset-factory').addEventListener('click', async () => {
      if (!confirm('Restaurar todo o banco de dados ao padrão original?')) return;
      config = JSON.parse(JSON.stringify(DB.DEFAULT_CONFIG));
      await DB.saveAllConfig(config);
      renderAllStorefront();
      switchAdminTab('store');
      showToast('Banco restaurado ao padrão!');
    });

    // Tecla Escape
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!$('admin-product-modal').classList.contains('hidden')) closeProdModal();
      else if (!$('admin-pin-modal').classList.contains('hidden')) closePin();
      else if (!$('online-payment-modal').classList.contains('hidden')) closeGw();
      else if (!$('product-modal').classList.contains('hidden')) closeProductModal();
      else if (!$('cart-drawer').classList.contains('hidden')) closeCartDrawer();
      else if (!$('info-modal').classList.contains('hidden')) closeInfo();
      else if (!$('whatsapp-modal').classList.contains('hidden')) closeWa();
    });
  }

  // =========================================================
  // INICIALIZAÇÃO ASSÍNCRONA
  // =========================================================
  async function init() {
    const loaded = await DB.initAndLoad();
    config = loaded.config;
    ordersHistory = loaded.orders;
    state.cart = DB.loadCart();
    if (config.categories.length > 0) state.activeCategory = config.categories[0].id;

    renderAllStorefront();
    bindEvents();
    setupScrollSpy();
  }

  init();
})();