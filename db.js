/* ==========================================================================
   PADARIA & CONFEITARIA TRIGO DOURADO — CAMADA DE BANCO DE DADOS (db.js)
   Híbrido: IndexedDB Local + Fallback localStorage + Conector Supabase + SQL
   ========================================================================== */

(function (global) {
  'use strict';

  const IDB_NAME = 'trigodourado_db';
  const IDB_VERSION = 1;
  const STORAGE_KEY_CONFIG = 'trigo_dourado_site_config_v3';
  const STORAGE_KEY_ORDERS = 'trigo_dourado_orders_v3';
  const STORAGE_KEY_CART = 'trigo_dourado_cart_v3';

  const THEME_PRESETS = {
    classic: { primary: '#3D2314', accent: '#C85A32', bg: '#FDFBF7', surface: '#FFFFFF', text: '#23140C' },
    rose: { primary: '#4A2535', accent: '#D94E72', bg: '#FFF9FA', surface: '#FFFFFF', text: '#2E1420' },
    pistachio: { primary: '#1F3A2E', accent: '#2E8B57', bg: '#F7FBF8', surface: '#FFFFFF', text: '#13261D' },
    dark: { primary: '#141414', accent: '#D97706', bg: '#1C1917', surface: '#292524', text: '#F5EFE6' },
  };

  const DEFAULT_CONFIG = {
    store: {
      id: 'trigo-dourado',
      name: 'Padaria & Confeitaria Trigo Dourado',
      subtitle: 'Pães de fermentação natural, folhados na manteiga e cafés especiais direto do forno.',
      isOpen: true,
      statusText: 'Aberto agora • Fecha às 20h',
      deliveryTime: '30–45 min',
      pickupTime: '15 min (Grátis)',
      deliveryFee: 6.00,
      whatsappNumber: '5511999998888',
      address: 'Rua das Acácias, 482 — Jardim Paulista, São Paulo/SP',
      hours: 'Seg a Sáb: 06h30 às 20h00 | Dom: 07h00 às 18h00',
      contact: '(11) 99999-8888 • contato@trigodourado.demo',
      coverImage: 'https://images.unsplash.com/photo-1711034695053-73943cd519d8?w=1400&q=80&auto=format&fit=crop',
      logoUrl: '',
      showDemoBanner: true,
      adminPin: '1234',
    },
    theme: { ...THEME_PRESETS.classic },
    database: {
      mode: 'local', // 'local' | 'supabase'
      supabaseUrl: '',
      supabaseKey: '',
    },
    whatsapp: {
      phone: '5511999998888',
      greeting: 'Olá! Acabei de fazer um pedido pelo Cardápio Digital:',
      dispatchMode: 'direct', // 'direct' | 'preview'
      webhookUrl: '',
      webhookToken: '',
    },
    gateways: {
      pix: {
        enabled: true,
        key: '11999998888',
        merchantName: 'TRIGO DOURADO PADARIA',
        city: 'SAO PAULO',
      },
      mercadopago: { enabled: true, mode: 'sandbox', publicKey: '', url: '' },
      stripe: { enabled: true, mode: 'sandbox', publicKey: '', url: '' },
      pagbank: { enabled: false, mode: 'sandbox', url: '' },
      offline: { card: true, cash: true, vr: true },
    },
    categories: [
      { id: 'paes', name: 'Fornada Quentinha', icon: 'fa-solid fa-bread-slice', isActive: true },
      { id: 'doces', name: 'Confeitaria & Doces', icon: 'fa-solid fa-cake-candles', isActive: true },
      { id: 'salgados', name: 'Salgados & Lanches', icon: 'fa-solid fa-burger', isActive: true },
      { id: 'cafes', name: 'Cafés & Bebidas', icon: 'fa-solid fa-mug-hot', isActive: true },
      { id: 'kits', name: 'Kits Café da Manhã', icon: 'fa-solid fa-gift', isActive: true },
    ],
    products: [
      {
        id: 'pao-frances-chapa',
        categoryId: 'paes',
        name: 'Pão Francês na Chapa',
        description: 'Clássico pão francês crocante tostado na chapa com generosa camada de manteiga da fazenda derretida.',
        price: 8.50,
        image: 'https://images.unsplash.com/photo-1768203628014-6a022c34d005?w=600&q=80&auto=format&fit=crop',
        tags: ['Mais pedido', 'Saiu do forno'],
        available: true,
        addons: [
          { id: 'requeijao', name: 'Adicionar requeijão cremoso na chapa', price: 3.00 },
          { id: 'queijo-prato', name: 'Fatia de queijo prato derretido', price: 4.00 },
          { id: 'moreninho', name: 'Pão bem moreninho e crocante', price: 0 },
        ],
      },
      {
        id: 'sourdough-rustico',
        categoryId: 'paes',
        name: 'Sourdough Rústico (600g)',
        description: 'Fermentação natural lenta de 36 horas com levain da casa, casca caramelizada e miolo macio e alveolado.',
        price: 28.00,
        image: 'https://images.unsplash.com/photo-1778472459221-0df20e520241?w=600&q=80&auto=format&fit=crop',
        tags: ['Vegano', 'Artesanal'],
        available: true,
        addons: [
          { id: 'fatiado', name: 'Enviar fatiado em fatias médias', price: 0 },
          { id: 'manteiga-ervas', name: 'Pote de manteiga com ervas (60g)', price: 5.50 },
        ],
      },
      {
        id: 'baguete-francesa',
        categoryId: 'paes',
        name: 'Baguete Tradicional Francesa',
        description: 'Massa leve de farinha francesa com crosta dourada estaladiça, perfeita para tábuas de queijos e bruschettas.',
        price: 14.90,
        image: 'https://images.unsplash.com/photo-1753012248018-64d0a37c509f?w=600&q=80&auto=format&fit=crop',
        tags: ['Vegano', 'Saiu do forno'],
        available: true,
        addons: [
          { id: 'cortar-meio', name: 'Cortar ao meio longitudinalmente', price: 0 },
          { id: 'pesto', name: 'Acompanha potinho de pesto artesanal', price: 6.00 },
        ],
      },
      {
        id: 'brioche-amanteigado',
        categoryId: 'paes',
        name: 'Pão Brioche Amanteigado',
        description: 'Receita francesa ultra macia feita com manteiga extra e ovos caipiras, leve toque adocicado e aroma irresistível.',
        price: 24.00,
        image: 'https://images.unsplash.com/photo-1743324654145-ea0bf8ded323?w=600&q=80&auto=format&fit=crop',
        tags: ['Artesanal'],
        available: true,
        addons: [
          { id: 'geleia-morango', name: 'Geleia artesanal de morango (50g)', price: 4.50 },
          { id: 'fatiado', name: 'Enviar fatiado', price: 0 },
        ],
      },
      {
        id: 'croissant-amendoas',
        categoryId: 'doces',
        name: 'Croissant de Amêndoas',
        description: 'Massa folhada 27 camadas na manteiga francesa, recheada com creme frangipane e coberta com lâminas de amêndoas tostadas.',
        price: 18.90,
        image: 'https://images.unsplash.com/photo-1748632637044-9af83a34c35d?w=600&q=80&auto=format&fit=crop',
        tags: ['Mais pedido', 'Artesanal'],
        available: true,
        addons: [
          { id: 'aquecer', name: 'Enviar levemente aquecido', price: 0 },
          { id: 'calda-choc', name: 'Potinho de ganache meio amargo', price: 4.50 },
        ],
      },
      {
        id: 'torta-ganache-frutas',
        categoryId: 'doces',
        name: 'Torta Ganache & Framboesa',
        description: 'Fatia generosa de massa amanteigada de cacau, ganache sedosa de chocolate belga 54%, chantilly fresco e framboesas.',
        price: 22.50,
        image: 'https://images.unsplash.com/photo-1771415662513-5f2ba29cf452?w=600&q=80&auto=format&fit=crop',
        tags: ['Mais pedido'],
        available: true,
        addons: [
          { id: 'vela', name: 'Incluir velinha de aniversário', price: 2.00 },
          { id: 'talher', name: 'Enviar garfo e guardanapo extra', price: 0 },
        ],
      },
      {
        id: 'bolo-pistache-chocolate',
        categoryId: 'doces',
        name: 'Fatia Bolo Pistache & Cacau',
        description: 'Camadas fofas intercaladas com brigadeiro cremoso de pistache iraniano e cobertura intensa de chocolate.',
        price: 21.00,
        image: 'https://images.unsplash.com/photo-1776267067895-3047149a69cf?w=600&q=80&auto=format&fit=crop',
        tags: ['Artesanal'],
        available: true,
        addons: [{ id: 'pistache-extra', name: 'Crocante extra de pistache', price: 4.00 }],
      },
      {
        id: 'sonho-baunilha',
        categoryId: 'doces',
        name: 'Sonho de Creme de Baunilha',
        description: 'Massa leve e aerada, polvilhada com açúcar e canela, recheada na hora com creme pâtissier de fava de baunilha.',
        price: 13.50,
        image: 'https://images.unsplash.com/photo-1617859047277-9f47d2bd9696?w=600&q=80&auto=format&fit=crop',
        tags: ['Saiu do forno'],
        available: true,
        addons: [
          { id: 'doce-leite', name: 'Trocar recheio para Doce de Leite', price: 0 },
          { id: 'sem-canela', name: 'Polvilhar apenas açúcar (sem canela)', price: 0 },
        ],
      },
      {
        id: 'coxinha-catupiry',
        categoryId: 'salgados',
        name: 'Coxinha de Frango com Catupiry',
        description: 'Massa dourada e sequinha de batata com recheio bem temperado de frango desfiado e legítimo Catupiry cremoso.',
        price: 12.90,
        image: 'https://images.unsplash.com/photo-1559329374-a792174e7a1e?w=600&q=80&auto=format&fit=crop',
        tags: ['Mais pedido', 'Saiu do forno'],
        available: true,
        addons: [
          { id: 'pimenta', name: 'Sachê de molho de pimenta da casa', price: 0 },
          { id: 'requeijao-extra', name: 'Copinho extra de Catupiry (30g)', price: 3.50 },
        ],
      },
      {
        id: 'misto-quente-brioche',
        categoryId: 'salgados',
        name: 'Misto Quente no Brioche',
        description: 'Presunto cozido fatiado fino e dupla camada de muçarela e queijo prato derretidos no nosso pão brioche tostado.',
        price: 19.50,
        image: 'https://images.unsplash.com/photo-1641848421637-713a3eb9c6cc?w=600&q=80&auto=format&fit=crop',
        tags: ['Saiu do forno'],
        available: true,
        addons: [
          { id: 'requeijao', name: 'Adicionar requeijão cremoso', price: 3.00 },
          { id: 'oregano', name: 'Finalizar com tomate e orégano', price: 1.50 },
        ],
      },
      {
        id: 'croissant-ovos-bacon',
        categoryId: 'salgados',
        name: 'Croissant Ovos Mexidos & Bacon',
        description: 'Croissant amanteigado recém-assado recheado com ovos mexidos cremosos, fatias de bacon crocante e cebolinha.',
        price: 26.90,
        image: 'https://images.unsplash.com/photo-1771285119308-c1222ed84022?w=600&q=80&auto=format&fit=crop',
        tags: ['Mais pedido'],
        available: true,
        addons: [
          { id: 'cheddar', name: 'Adicionar queijo cheddar cremoso', price: 4.00 },
          { id: 'sem-bacon', name: 'Substituir bacon por queijo minas', price: 0 },
        ],
      },
      {
        id: 'sanduiche-sourdough',
        categoryId: 'salgados',
        name: 'Sanduíche Sourdough & Patês',
        description: 'Fatias tostadas de fermentação natural com pasta de grão-de-bico, tomate confit e molhos artesanais da casa.',
        price: 23.00,
        image: 'https://images.unsplash.com/photo-1779542949439-3048b97f75d4?w=600&q=80&auto=format&fit=crop',
        tags: ['Vegano', 'Artesanal'],
        available: true,
        addons: [
          { id: 'azeite-ervas', name: 'Regar com azeite trufado', price: 4.00 },
          { id: 'cortar-meio', name: 'Cortado em triângulos', price: 0 },
        ],
      },
      {
        id: 'cappuccino-cremoso',
        categoryId: 'cafes',
        name: 'Cappuccino Cremoso (240ml)',
        description: 'Espresso duplo 100% arábica de torra média, leite vaporizado aveludado e toque de cacau belga com canela.',
        price: 14.50,
        image: 'https://images.unsplash.com/photo-1553962311-62f2471b159d?w=600&q=80&auto=format&fit=crop',
        tags: ['Mais pedido'],
        available: true,
        addons: [
          { id: 'sem-acucar', name: 'Sem açúcar (enviar adoçante à parte)', price: 0 },
          { id: 'leite-aveia', name: 'Preparar com leite vegetal de aveia', price: 4.50 },
          { id: 'borda-choc', name: 'Borda com creme de avelã', price: 4.00 },
        ],
      },
      {
        id: 'latte-especial',
        categoryId: 'cafes',
        name: 'Latte Macchiato da Casa (300ml)',
        description: 'Grãos especiais da Serra da Mantiqueira combinados com microespuma de leite cremoso e notas de caramelo.',
        price: 15.90,
        image: 'https://images.unsplash.com/photo-1695962841523-b48c69073eaf?w=600&q=80&auto=format&fit=crop',
        tags: ['Artesanal'],
        available: true,
        addons: [
          { id: 'sem-acucar', name: 'Sem açúcar', price: 0 },
          { id: 'dose-extra', name: 'Dose extra de espresso', price: 4.50 },
        ],
      },
      {
        id: 'iced-coffee-cold-brew',
        categoryId: 'cafes',
        name: 'Cold Brew Gelado (350ml)',
        description: 'Café extraído a frio por 16 horas para máxima doçura natural e baixa acidez, servido bem gelado com cubos de gelo.',
        price: 16.50,
        image: 'https://images.unsplash.com/photo-1772030423129-5dfc22c4f213?w=600&q=80&auto=format&fit=crop',
        tags: ['Vegano'],
        available: true,
        addons: [
          { id: 'leite-aveia', name: 'Adicionar toque de leite de aveia', price: 3.50 },
          { id: 'laranja', name: 'Rodelinha de laranja Bahia', price: 1.50 },
        ],
      },
      {
        id: 'suco-natural-cafe',
        categoryId: 'cafes',
        name: 'Suco de Laranja & Café Coado',
        description: 'Suco de laranja espremido na hora (300ml) acompanhado de jarra individual de café coado V60 (250ml).',
        price: 19.90,
        image: 'https://images.unsplash.com/photo-1793597726270-b02d671252aa?w=600&q=80&auto=format&fit=crop',
        tags: ['Vegano'],
        available: true,
        addons: [{ id: 'sem-gelo', name: 'Suco sem gelo e sem açúcar', price: 0 }],
      },
      {
        id: 'kit-despertar',
        categoryId: 'kits',
        name: 'Kit Despertar Individual',
        description: '1 Misto Quente ou Pão na Chapa, 1 Croissant amanteigado, 1 fatia de bolo caseiro e 1 Cappuccino cremoso.',
        price: 49.90,
        image: 'https://images.unsplash.com/photo-1735035569581-f3657c288ecc?w=600&q=80&auto=format&fit=crop',
        tags: ['Mais pedido'],
        available: true,
        addons: [
          { id: 'requeijao', name: 'Incluir potinho de requeijão', price: 3.00 },
          { id: 'bilhete', name: 'Cartão com mensagem personalizada', price: 0 },
        ],
      },
      {
        id: 'cesta-dois',
        categoryId: 'kits',
        name: 'Cesta Trigo Dourado para Dois',
        description: 'Baguete crocante, 2 croissants, frios selecionados, manteiga, geleia artesanal, 2 sonhos e 2 lattes especiais.',
        price: 98.00,
        image: 'https://images.unsplash.com/photo-1667335625879-6be3aa501267?w=600&q=80&auto=format&fit=crop',
        tags: ['Artesanal'],
        available: true,
        addons: [
          { id: 'embalagem-presente', name: 'Laço de fita rústica para presente', price: 5.00 },
          { id: 'bilhete', name: 'Cartão com dedicatória', price: 0 },
        ],
      },
      {
        id: 'box-brunch-frutas',
        categoryId: 'kits',
        name: 'Box Brunch & Frutas Frescas',
        description: 'Seleção festiva de folhados doces, waffles artesanais, morangos frescos, uvas e macarons finos.',
        price: 124.00,
        image: 'https://images.unsplash.com/photo-1766238955595-a1aed45faf9a?w=600&q=80&auto=format&fit=crop',
        tags: ['Mais pedido', 'Artesanal'],
        available: true,
        addons: [
          { id: 'suco-500', name: 'Adicionar Suco de Laranja (500ml)', price: 12.00 },
          { id: 'bilhete', name: 'Cartão personalizado', price: 0 },
        ],
      },
      {
        id: 'kit-lanche-familia',
        categoryId: 'kits',
        name: 'Kit Lanche da Tarde da Família',
        description: '6 pães franceses quentinhos, 4 coxinhas de frango com Catupiry, 1 pão brioche inteiro e 500ml de café coado.',
        price: 84.90,
        image: 'https://images.unsplash.com/photo-1676300187476-fa0723ba0377?w=600&q=80&auto=format&fit=crop',
        tags: ['Saiu do forno'],
        available: true,
        addons: [{ id: 'pao-queijo', name: 'Adicionar 10 pães de queijo quentinhos', price: 18.00 }],
      },
    ],
  };

  function mergeWithDefaults(parsed) {
    return {
      store: { ...DEFAULT_CONFIG.store, ...(parsed.store || {}) },
      theme: { ...DEFAULT_CONFIG.theme, ...(parsed.theme || {}) },
      database: { ...DEFAULT_CONFIG.database, ...(parsed.database || {}) },
      whatsapp: { ...DEFAULT_CONFIG.whatsapp, ...(parsed.whatsapp || {}) },
      gateways: {
        pix: { ...DEFAULT_CONFIG.gateways.pix, ...(parsed.gateways?.pix || {}) },
        mercadopago: { ...DEFAULT_CONFIG.gateways.mercadopago, ...(parsed.gateways?.mercadopago || {}) },
        stripe: { ...DEFAULT_CONFIG.gateways.stripe, ...(parsed.gateways?.stripe || {}) },
        pagbank: { ...DEFAULT_CONFIG.gateways.pagbank, ...(parsed.gateways?.pagbank || {}) },
        offline: { ...DEFAULT_CONFIG.gateways.offline, ...(parsed.gateways?.offline || {}) },
      },
      categories: Array.isArray(parsed.categories)
        ? parsed.categories.map((c) => ({ isActive: true, ...c }))
        : JSON.parse(JSON.stringify(DEFAULT_CONFIG.categories)),
      products: Array.isArray(parsed.products)
        ? parsed.products
        : JSON.parse(JSON.stringify(DEFAULT_CONFIG.products)),
    };
  }

  function sqlStr(val) {
    return `'${String(val ?? '').replace(/'/g, "''")}'`;
  }

  const TrigoDB = {
    idb: null,
    THEME_PRESETS,
    DEFAULT_CONFIG,
    mergeWithDefaults,

    openIDB() {
      return new Promise((resolve) => {
        if (!global.indexedDB) return resolve(null);
        try {
          const req = global.indexedDB.open(IDB_NAME, IDB_VERSION);
          req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains('store_config')) db.createObjectStore('store_config', { keyPath: 'id' });
            if (!db.objectStoreNames.contains('categories')) db.createObjectStore('categories', { keyPath: 'id' });
            if (!db.objectStoreNames.contains('products')) db.createObjectStore('products', { keyPath: 'id' });
            if (!db.objectStoreNames.contains('payment_gateways')) db.createObjectStore('payment_gateways', { keyPath: 'id' });
            if (!db.objectStoreNames.contains('orders')) db.createObjectStore('orders', { keyPath: 'id' });
          };
          req.onsuccess = (e) => {
            this.idb = e.target.result;
            resolve(this.idb);
          };
          req.onerror = () => resolve(null);
        } catch (_) {
          resolve(null);
        }
      });
    },

    idbGet(storeName, key) {
      return new Promise((resolve) => {
        if (!this.idb) return resolve(null);
        try {
          const tx = this.idb.transaction(storeName, 'readonly');
          const req = tx.objectStore(storeName).get(key);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        } catch (_) {
          resolve(null);
        }
      });
    },

    idbGetAll(storeName) {
      return new Promise((resolve) => {
        if (!this.idb) return resolve([]);
        try {
          const tx = this.idb.transaction(storeName, 'readonly');
          const req = tx.objectStore(storeName).getAll();
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => resolve([]);
        } catch (_) {
          resolve([]);
        }
      });
    },

    idbPut(storeName, obj) {
      return new Promise((resolve) => {
        if (!this.idb) return resolve(false);
        try {
          const tx = this.idb.transaction(storeName, 'readwrite');
          tx.objectStore(storeName).put(obj);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch (_) {
          resolve(false);
        }
      });
    },

    idbReplaceCollection(storeName, items) {
      return new Promise((resolve) => {
        if (!this.idb) return resolve(false);
        try {
          const tx = this.idb.transaction(storeName, 'readwrite');
          const store = tx.objectStore(storeName);
          store.clear();
          items.forEach((item, idx) => store.put({ ...item, _order: idx }));
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch (_) {
          resolve(false);
        }
      });
    },

    async initAndLoad() {
      await this.openIDB();
      let loadedCfg = null;

      if (this.idb) {
        const meta = await this.idbGet('store_config', 'main');
        const cats = await this.idbGetAll('categories');
        const prods = await this.idbGetAll('products');
        const gw = await this.idbGet('payment_gateways', 'main');
        if (meta && meta.store && cats.length > 0) {
          cats.sort((a, b) => (a._order ?? 0) - (b._order ?? 0));
          prods.sort((a, b) => (a._order ?? 0) - (b._order ?? 0));
          loadedCfg = {
            store: meta.store,
            theme: meta.theme,
            database: meta.database,
            whatsapp: meta.whatsapp,
            gateways: gw ? gw.data : DEFAULT_CONFIG.gateways,
            categories: cats,
            products: prods,
          };
        }
      }

      if (!loadedCfg) {
        try {
          const raw = localStorage.getItem(STORAGE_KEY_CONFIG);
          if (raw) loadedCfg = JSON.parse(raw);
        } catch (_) {}
      }

      const config = loadedCfg ? mergeWithDefaults(loadedCfg) : JSON.parse(JSON.stringify(DEFAULT_CONFIG));
      if (!loadedCfg) {
        await this.saveAllConfig(config);
      }

      let orders = [];
      if (this.idb) {
        const dbOrders = await this.idbGetAll('orders');
        if (dbOrders.length > 0) {
          orders = dbOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        }
      }
      if (orders.length === 0) {
        try {
          const rawOrd = localStorage.getItem(STORAGE_KEY_ORDERS);
          if (rawOrd) orders = JSON.parse(rawOrd);
        } catch (_) {}
      }

      return { config, orders };
    },

    async saveAllConfig(cfg) {
      let ok = true;
      try {
        localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(cfg));
      } catch (_) {
        ok = false;
      }
      if (this.idb) {
        await this.idbPut('store_config', {
          id: 'main',
          store: cfg.store,
          theme: cfg.theme,
          database: cfg.database,
          whatsapp: cfg.whatsapp,
        });
        await this.idbPut('payment_gateways', { id: 'main', data: cfg.gateways });
        await this.idbReplaceCollection('categories', cfg.categories);
        await this.idbReplaceCollection('products', cfg.products);
      }
      return ok;
    },

    loadCart() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_CART);
        return raw ? JSON.parse(raw) : [];
      } catch (_) {
        return [];
      }
    },

    saveCart(cart) {
      try {
        localStorage.setItem(STORAGE_KEY_CART, JSON.stringify(cart));
      } catch (_) {}
    },

    async saveOrder(order, ordersList, cfg) {
      ordersList.unshift(order);
      try {
        localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(ordersList));
      } catch (_) {}
      if (this.idb) {
        await this.idbPut('orders', order);
      }
      if (cfg.database?.mode === 'supabase' && cfg.database.supabaseUrl && cfg.database.supabaseKey) {
        await this.pushOrderToSupabase(order, cfg);
      }
    },

    async updateOrderStatus(orderId, newStatus, ordersList, cfg) {
      const ord = ordersList.find((o) => o.id === orderId);
      if (!ord) return;
      ord.orderStatus = newStatus;
      try {
        localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(ordersList));
      } catch (_) {}
      if (this.idb) {
        await this.idbPut('orders', ord);
      }
      if (cfg.database?.mode === 'supabase' && cfg.database.supabaseUrl && cfg.database.supabaseKey) {
        try {
          const baseUrl = cfg.database.supabaseUrl.replace(/\/$/, '');
          await fetch(`${baseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`, {
            method: 'PATCH',
            headers: {
              apikey: cfg.database.supabaseKey,
              Authorization: `Bearer ${cfg.database.supabaseKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ order_status: newStatus }),
          });
        } catch (_) {}
      }
    },

    async clearOrders() {
      try {
        localStorage.removeItem(STORAGE_KEY_ORDERS);
      } catch (_) {}
      if (this.idb) {
        await this.idbReplaceCollection('orders', []);
      }
    },

    async testSupabaseConnection(url, key) {
      const cleanUrl = String(url || '').replace(/\/$/, '');
      if (!cleanUrl || !key) {
        return { ok: false, message: 'Informe a URL do projeto e a Anon Key do Supabase.' };
      }
      try {
        const res = await fetch(`${cleanUrl}/rest/v1/stores?select=id&limit=1`, {
          headers: { apikey: key, Authorization: `Bearer ${key}` },
        });
        if (res.ok) return { ok: true, message: 'Conexão com Supabase verificada com sucesso!' };
        return { ok: false, message: `Erro HTTP ${res.status}. Execute o schema.sql no Supabase antes.` };
      } catch (_) {
        return { ok: false, message: 'Falha de rede ou URL do Supabase inválida.' };
      }
    },

    async syncCatalogToSupabase(cfg) {
      const cleanUrl = String(cfg.database?.supabaseUrl || '').replace(/\/$/, '');
      const key = cfg.database?.supabaseKey || '';
      if (!cleanUrl || !key) {
        return { ok: false, message: 'Configure URL e Anon Key do Supabase primeiro.' };
      }
      const headers = {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      };
      try {
        const s = cfg.store;
        const storeId = s.id || 'trigo-dourado';

        await fetch(`${cleanUrl}/rest/v1/stores`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            id: storeId,
            name: s.name,
            subtitle: s.subtitle,
            is_open: s.isOpen,
            status_text: s.statusText,
            delivery_time: s.deliveryTime,
            pickup_time: s.pickupTime,
            delivery_fee: s.deliveryFee,
            whatsapp_number: s.whatsappNumber,
            address: s.address,
            hours: s.hours,
            contact: s.contact,
            admin_pin: s.adminPin,
            show_demo_banner: s.showDemoBanner,
            theme_json: cfg.theme,
          }),
        });

        await fetch(`${cleanUrl}/rest/v1/categories`, {
          method: 'POST',
          headers,
          body: JSON.stringify(
            cfg.categories.map((c, idx) => ({
              id: c.id,
              store_id: storeId,
              name: c.name,
              icon: c.icon,
              sort_order: idx,
              is_active: c.isActive !== false,
            }))
          ),
        });

        await fetch(`${cleanUrl}/rest/v1/products`, {
          method: 'POST',
          headers,
          body: JSON.stringify(
            cfg.products.map((p) => ({
              id: p.id,
              category_id: p.categoryId,
              name: p.name,
              description: p.description,
              price: p.price,
              image_url: p.image?.startsWith('data:') ? '' : p.image,
              tags_json: p.tags || [],
              is_available: p.available !== false,
            }))
          ),
        });

        const addonsPayload = [];
        cfg.products.forEach((p) => {
          (p.addons || []).forEach((a, aIdx) => {
            addonsPayload.push({
              id: `${p.id}-${a.id || aIdx}`,
              product_id: p.id,
              name: a.name,
              price: Number(a.price || 0),
            });
          });
        });
        if (addonsPayload.length > 0) {
          await fetch(`${cleanUrl}/rest/v1/product_addons`, {
            method: 'POST',
            headers,
            body: JSON.stringify(addonsPayload),
          });
        }

        const gwRows = [
          { id: `${storeId}-pix`, store_id: storeId, provider: 'pix', is_enabled: cfg.gateways.pix.enabled, mode: 'emv', config_json: cfg.gateways.pix },
          { id: `${storeId}-mercadopago`, store_id: storeId, provider: 'mercadopago', is_enabled: cfg.gateways.mercadopago.enabled, mode: cfg.gateways.mercadopago.mode, config_json: cfg.gateways.mercadopago },
          { id: `${storeId}-stripe`, store_id: storeId, provider: 'stripe', is_enabled: cfg.gateways.stripe.enabled, mode: cfg.gateways.stripe.mode, config_json: cfg.gateways.stripe },
          { id: `${storeId}-pagbank`, store_id: storeId, provider: 'pagbank', is_enabled: cfg.gateways.pagbank.enabled, mode: cfg.gateways.pagbank.mode, config_json: cfg.gateways.pagbank },
          { id: `${storeId}-offline`, store_id: storeId, provider: 'offline', is_enabled: true, mode: 'presencial', config_json: cfg.gateways.offline },
        ];
        await fetch(`${cleanUrl}/rest/v1/payment_gateways`, {
          method: 'POST',
          headers,
          body: JSON.stringify(gwRows),
        });

        return { ok: true, message: 'Loja, seções, produtos, adicionais e gateways sincronizados com o Supabase!' };
      } catch (_) {
        return { ok: false, message: 'Erro ao sincronizar dados com o Supabase.' };
      }
    },

    async pushOrderToSupabase(order, cfg) {
      try {
        const baseUrl = cfg.database.supabaseUrl.replace(/\/$/, '');
        const headers = {
          apikey: cfg.database.supabaseKey,
          Authorization: `Bearer ${cfg.database.supabaseKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        };
        await fetch(`${baseUrl}/rest/v1/orders`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            id: order.id,
            order_code: order.orderCode,
            store_id: cfg.store.id || 'trigo-dourado',
            customer_name: order.customerName,
            customer_phone: order.customerPhone,
            customer_address: order.customerAddress,
            delivery_mode: order.deliveryMode,
            general_notes: order.generalNotes,
            subtotal: order.subtotal,
            delivery_fee: order.deliveryFee,
            total: order.total,
            payment_method: order.paymentMethod,
            payment_status: order.paymentStatus,
            order_status: order.orderStatus,
            created_at: order.createdAt,
          }),
        });

        const itemsPayload = (order.items || []).map((it, idx) => ({
          id: `${order.id}-item-${idx}`,
          order_id: order.id,
          product_id: it.productId,
          product_name: it.name,
          quantity: it.qty,
          unit_price: it.unitPrice,
          addons_json: it.addons || [],
          item_obs: it.obs || '',
        }));
        if (itemsPayload.length > 0) {
          await fetch(`${baseUrl}/rest/v1/order_items`, {
            method: 'POST',
            headers,
            body: JSON.stringify(itemsPayload),
          });
        }
      } catch (_) {}
    },

    generateFullSqlSchema(cfg) {
      const s = cfg.store;
      const storeId = s.id || 'trigo-dourado';
      const lines = [];

      lines.push('-- ================================================================');
      lines.push('-- SCHEMA SQL COMPLETO — CARDÁPIO DIGITAL TRIGO DOURADO');
      lines.push('-- Compatível com PostgreSQL / Supabase');
      lines.push('-- ================================================================');
      lines.push('');
      lines.push('CREATE TABLE IF NOT EXISTS stores (');
      lines.push('  id VARCHAR(64) PRIMARY KEY,');
      lines.push('  name VARCHAR(150) NOT NULL,');
      lines.push('  subtitle TEXT,');
      lines.push('  is_open BOOLEAN DEFAULT TRUE,');
      lines.push('  status_text VARCHAR(120),');
      lines.push('  delivery_time VARCHAR(60),');
      lines.push('  pickup_time VARCHAR(60),');
      lines.push('  delivery_fee NUMERIC(10,2) DEFAULT 0,');
      lines.push('  whatsapp_number VARCHAR(30),');
      lines.push('  address TEXT,');
      lines.push('  hours TEXT,');
      lines.push('  contact VARCHAR(150),');
      lines.push('  logo_url TEXT,');
      lines.push('  cover_image TEXT,');
      lines.push("  admin_pin VARCHAR(20) DEFAULT '1234',");
      lines.push('  show_demo_banner BOOLEAN DEFAULT TRUE,');
      lines.push("  theme_json JSONB DEFAULT '{}'::jsonb,");
      lines.push('  updated_at TIMESTAMPTZ DEFAULT NOW()');
      lines.push(');');
      lines.push('');
      lines.push('CREATE TABLE IF NOT EXISTS categories (');
      lines.push('  id VARCHAR(80) PRIMARY KEY,');
      lines.push('  store_id VARCHAR(64) REFERENCES stores(id) ON DELETE CASCADE,');
      lines.push('  name VARCHAR(120) NOT NULL,');
      lines.push('  icon VARCHAR(80),');
      lines.push('  sort_order INTEGER DEFAULT 0,');
      lines.push('  is_active BOOLEAN DEFAULT TRUE');
      lines.push(');');
      lines.push('');
      lines.push('CREATE TABLE IF NOT EXISTS products (');
      lines.push('  id VARCHAR(100) PRIMARY KEY,');
      lines.push('  category_id VARCHAR(80) REFERENCES categories(id) ON DELETE CASCADE,');
      lines.push('  name VARCHAR(150) NOT NULL,');
      lines.push('  description TEXT,');
      lines.push('  price NUMERIC(10,2) NOT NULL DEFAULT 0,');
      lines.push('  image_url TEXT,');
      lines.push("  tags_json JSONB DEFAULT '[]'::jsonb,");
      lines.push('  is_available BOOLEAN DEFAULT TRUE,');
      lines.push('  created_at TIMESTAMPTZ DEFAULT NOW()');
      lines.push(');');
      lines.push('');
      lines.push('CREATE TABLE IF NOT EXISTS product_addons (');
      lines.push('  id VARCHAR(100) PRIMARY KEY,');
      lines.push('  product_id VARCHAR(100) REFERENCES products(id) ON DELETE CASCADE,');
      lines.push('  name VARCHAR(150) NOT NULL,');
      lines.push('  price NUMERIC(10,2) NOT NULL DEFAULT 0');
      lines.push(');');
      lines.push('');
      lines.push('CREATE TABLE IF NOT EXISTS payment_gateways (');
      lines.push('  id VARCHAR(80) PRIMARY KEY,');
      lines.push('  store_id VARCHAR(64) REFERENCES stores(id) ON DELETE CASCADE,');
      lines.push('  provider VARCHAR(40) NOT NULL,');
      lines.push('  is_enabled BOOLEAN DEFAULT FALSE,');
      lines.push("  mode VARCHAR(30) DEFAULT 'sandbox',");
      lines.push("  config_json JSONB DEFAULT '{}'::jsonb");
      lines.push(');');
      lines.push('');
      lines.push('CREATE TABLE IF NOT EXISTS orders (');
      lines.push('  id VARCHAR(80) PRIMARY KEY,');
      lines.push('  order_code VARCHAR(30) NOT NULL,');
      lines.push('  store_id VARCHAR(64) REFERENCES stores(id) ON DELETE SET NULL,');
      lines.push('  customer_name VARCHAR(150) NOT NULL,');
      lines.push('  customer_phone VARCHAR(40) NOT NULL,');
      lines.push('  customer_address TEXT,');
      lines.push('  delivery_mode VARCHAR(20) NOT NULL,');
      lines.push('  general_notes TEXT,');
      lines.push('  subtotal NUMERIC(10,2) NOT NULL,');
      lines.push('  delivery_fee NUMERIC(10,2) DEFAULT 0,');
      lines.push('  total NUMERIC(10,2) NOT NULL,');
      lines.push('  payment_method VARCHAR(60),');
      lines.push('  payment_status VARCHAR(120),');
      lines.push("  order_status VARCHAR(40) DEFAULT 'Novo',");
      lines.push('  created_at TIMESTAMPTZ DEFAULT NOW()');
      lines.push(');');
      lines.push('');
      lines.push('CREATE TABLE IF NOT EXISTS order_items (');
      lines.push('  id VARCHAR(100) PRIMARY KEY,');
      lines.push('  order_id VARCHAR(80) REFERENCES orders(id) ON DELETE CASCADE,');
      lines.push('  product_id VARCHAR(100),');
      lines.push('  product_name VARCHAR(150) NOT NULL,');
      lines.push('  quantity INTEGER NOT NULL DEFAULT 1,');
      lines.push('  unit_price NUMERIC(10,2) NOT NULL,');
      lines.push("  addons_json JSONB DEFAULT '[]'::jsonb,");
      lines.push('  item_obs TEXT');
      lines.push(');');
      lines.push('');
      lines.push('CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);');
      lines.push('CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);');
      lines.push('CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);');
      lines.push('');
      lines.push('-- ================================================================');
      lines.push('-- DADOS INICIAIS (SEED GERADO DO ESTADO ATUAL DO PAINEL)');
      lines.push('-- ================================================================');
      lines.push(
        `INSERT INTO stores (id, name, subtitle, is_open, status_text, delivery_time, pickup_time, delivery_fee, whatsapp_number, address, hours, contact, theme_json) VALUES (` +
        `${sqlStr(storeId)}, ${sqlStr(s.name)}, ${sqlStr(s.subtitle)}, ${Boolean(s.isOpen)}, ${sqlStr(s.statusText)}, ${sqlStr(s.deliveryTime)}, ${sqlStr(s.pickupTime)}, ${Number(s.deliveryFee || 0).toFixed(2)}, ${sqlStr(s.whatsappNumber)}, ${sqlStr(s.address)}, ${sqlStr(s.hours)}, ${sqlStr(s.contact)}, ${sqlStr(JSON.stringify(cfg.theme))}::jsonb` +
        `) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, theme_json = EXCLUDED.theme_json;`
      );

      cfg.categories.forEach((cat, idx) => {
        lines.push(
          `INSERT INTO categories (id, store_id, name, icon, sort_order, is_active) VALUES (${sqlStr(cat.id)}, ${sqlStr(storeId)}, ${sqlStr(cat.name)}, ${sqlStr(cat.icon)}, ${idx}, ${cat.isActive !== false}) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, is_active = EXCLUDED.is_active;`
        );
      });

      cfg.products.forEach((p) => {
        lines.push(
          `INSERT INTO products (id, category_id, name, description, price, image_url, tags_json, is_available) VALUES (${sqlStr(p.id)}, ${sqlStr(p.categoryId)}, ${sqlStr(p.name)}, ${sqlStr(p.description)}, ${Number(p.price).toFixed(2)}, ${sqlStr(p.image?.startsWith('data:') ? '' : p.image)}, ${sqlStr(JSON.stringify(p.tags || []))}::jsonb, ${p.available !== false}) ON CONFLICT (id) DO NOTHING;`
        );
        (p.addons || []).forEach((a, aIdx) => {
          lines.push(
            `INSERT INTO product_addons (id, product_id, name, price) VALUES (${sqlStr(`${p.id}-${a.id || aIdx}`)}, ${sqlStr(p.id)}, ${sqlStr(a.name)}, ${Number(a.price || 0).toFixed(2)}) ON CONFLICT (id) DO NOTHING;`
          );
        });
      });

      return lines.join('\n');
    },
  };

  global.TrigoDB = TrigoDB;
})(window);