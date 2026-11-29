-- ============================================================================
-- PADARIA & CONFEITARIA TRIGO DOURADO — SCHEMA SQL COMPLETO
-- Compatível com PostgreSQL / Supabase
-- ============================================================================

-- 1. TABELA DA LOJA E CONFIGURAÇÕES VISUAIS
CREATE TABLE IF NOT EXISTS stores (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  subtitle TEXT,
  is_open BOOLEAN DEFAULT TRUE,
  status_text VARCHAR(120),
  delivery_time VARCHAR(60),
  pickup_time VARCHAR(60),
  delivery_fee NUMERIC(10, 2) DEFAULT 0,
  whatsapp_number VARCHAR(30),
  address TEXT,
  hours TEXT,
  contact VARCHAR(150),
  logo_url TEXT,
  cover_image TEXT,
  admin_pin VARCHAR(20) DEFAULT '1234',
  show_demo_banner BOOLEAN DEFAULT TRUE,
  theme_json JSONB DEFAULT '{"primary":"#3D2314","accent":"#C85A32","bg":"#FDFBF7","surface":"#FFFFFF","text":"#23140C"}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. TABELA DE SEÇÕES / CATEGORIAS (COM ATIVAR / DESATIVAR)
CREATE TABLE IF NOT EXISTS categories (
  id VARCHAR(80) PRIMARY KEY,
  store_id VARCHAR(64) REFERENCES stores(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  icon VARCHAR(80),
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE
);

-- 3. TABELA DE PRODUTOS
CREATE TABLE IF NOT EXISTS products (
  id VARCHAR(100) PRIMARY KEY,
  category_id VARCHAR(80) REFERENCES categories(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  description TEXT,
  price NUMERIC(10, 2) NOT NULL DEFAULT 0,
  image_url TEXT,
  tags_json JSONB DEFAULT '[]'::jsonb,
  is_available BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. TABELA DE ADICIONAIS E PERSONALIZAÇÕES DOS PRODUTOS
CREATE TABLE IF NOT EXISTS product_addons (
  id VARCHAR(100) PRIMARY KEY,
  product_id VARCHAR(100) REFERENCES products(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  price NUMERIC(10, 2) NOT NULL DEFAULT 0
);

-- 5. TABELA DE GATEWAYS DE PAGAMENTO
CREATE TABLE IF NOT EXISTS payment_gateways (
  id VARCHAR(80) PRIMARY KEY,
  store_id VARCHAR(64) REFERENCES stores(id) ON DELETE CASCADE,
  provider VARCHAR(40) NOT NULL,
  is_enabled BOOLEAN DEFAULT FALSE,
  mode VARCHAR(30) DEFAULT 'sandbox',
  config_json JSONB DEFAULT '{}'::jsonb
);

-- 6. TABELA DE PEDIDOS RECEBIDOS
CREATE TABLE IF NOT EXISTS orders (
  id VARCHAR(80) PRIMARY KEY,
  order_code VARCHAR(30) NOT NULL,
  store_id VARCHAR(64) REFERENCES stores(id) ON DELETE SET NULL,
  customer_name VARCHAR(150) NOT NULL,
  customer_phone VARCHAR(40) NOT NULL,
  customer_address TEXT,
  delivery_mode VARCHAR(20) NOT NULL,
  general_notes TEXT,
  subtotal NUMERIC(10, 2) NOT NULL,
  delivery_fee NUMERIC(10, 2) DEFAULT 0,
  total NUMERIC(10, 2) NOT NULL,
  payment_method VARCHAR(60),
  payment_status VARCHAR(120),
  order_status VARCHAR(40) DEFAULT 'Novo',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. TABELA DE ITENS DE CADA PEDIDO
CREATE TABLE IF NOT EXISTS order_items (
  id VARCHAR(100) PRIMARY KEY,
  order_id VARCHAR(80) REFERENCES orders(id) ON DELETE CASCADE,
  product_id VARCHAR(100),
  product_name VARCHAR(150) NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price NUMERIC(10, 2) NOT NULL,
  addons_json JSONB DEFAULT '[]'::jsonb,
  item_obs TEXT
);

-- ÍNDICES PARA CONSULTAS RÁPIDAS
CREATE INDEX IF NOT EXISTS idx_categories_store ON categories(store_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_addons_product ON product_addons(product_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(order_status);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

-- ============================================================================
-- SEED INICIAL — DADOS DEMONSTRATIVOS DA PADARIA TRIGO DOURADO
-- ============================================================================

INSERT INTO stores (
  id, name, subtitle, is_open, status_text, delivery_time, pickup_time,
  delivery_fee, whatsapp_number, address, hours, contact,
  cover_image, admin_pin, show_demo_banner, theme_json
) VALUES (
  'trigo-dourado',
  'Padaria & Confeitaria Trigo Dourado',
  'Pães de fermentação natural, folhados na manteiga e cafés especiais direto do forno.',
  TRUE,
  'Aberto agora • Fecha às 20h',
  '30–45 min',
  '15 min (Grátis)',
  6.00,
  '5511999998888',
  'Rua das Acácias, 482 — Jardim Paulista, São Paulo/SP',
  'Seg a Sáb: 06h30 às 20h00 | Dom: 07h00 às 18h00',
  '(11) 99999-8888 • contato@trigodourado.demo',
  'https://images.unsplash.com/photo-1711034695053-73943cd519d8?w=1400&q=80&auto=format&fit=crop',
  '1234',
  TRUE,
  '{"primary":"#3D2314","accent":"#C85A32","bg":"#FDFBF7","surface":"#FFFFFF","text":"#23140C"}'::jsonb
) ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  subtitle = EXCLUDED.subtitle,
  theme_json = EXCLUDED.theme_json;

-- Categorias
INSERT INTO categories (id, store_id, name, icon, sort_order, is_active) VALUES
  ('paes', 'trigo-dourado', 'Fornada Quentinha', 'fa-solid fa-bread-slice', 0, TRUE),
  ('doces', 'trigo-dourado', 'Confeitaria & Doces', 'fa-solid fa-cake-candles', 1, TRUE),
  ('salgados', 'trigo-dourado', 'Salgados & Lanches', 'fa-solid fa-burger', 2, TRUE),
  ('cafes', 'trigo-dourado', 'Cafés & Bebidas', 'fa-solid fa-mug-hot', 3, TRUE),
  ('kits', 'trigo-dourado', 'Kits Café da Manhã', 'fa-solid fa-gift', 4, TRUE)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  sort_order = EXCLUDED.sort_order,
  is_active = EXCLUDED.is_active;

-- Produtos (20 itens)
INSERT INTO products (id, category_id, name, description, price, image_url, tags_json, is_available) VALUES
  ('pao-frances-chapa', 'paes', 'Pão Francês na Chapa', 'Clássico pão francês crocante tostado na chapa com generosa camada de manteiga da fazenda derretida.', 8.50, 'https://images.unsplash.com/photo-1768203628014-6a022c34d005?w=600&q=80&auto=format&fit=crop', '["Mais pedido","Saiu do forno"]'::jsonb, TRUE),
  ('sourdough-rustico', 'paes', 'Sourdough Rústico (600g)', 'Fermentação natural lenta de 36 horas com levain da casa, casca caramelizada e miolo macio e alveolado.', 28.00, 'https://images.unsplash.com/photo-1778472459221-0df20e520241?w=600&q=80&auto=format&fit=crop', '["Vegano","Artesanal"]'::jsonb, TRUE),
  ('baguete-francesa', 'paes', 'Baguete Tradicional Francesa', 'Massa leve de farinha francesa com crosta dourada estaladiça, perfeita para tábuas de queijos e bruschettas.', 14.90, 'https://images.unsplash.com/photo-1753012248018-64d0a37c509f?w=600&q=80&auto=format&fit=crop', '["Vegano","Saiu do forno"]'::jsonb, TRUE),
  ('brioche-amanteigado', 'paes', 'Pão Brioche Amanteigado', 'Receita francesa ultra macia feita com manteiga extra e ovos caipiras, leve toque adocicado e aroma irresistível.', 24.00, 'https://images.unsplash.com/photo-1743324654145-ea0bf8ded323?w=600&q=80&auto=format&fit=crop', '["Artesanal"]'::jsonb, TRUE),

  ('croissant-amendoas', 'doces', 'Croissant de Amêndoas', 'Massa folhada 27 camadas na manteiga francesa, recheada com creme frangipane e coberta com lâminas de amêndoas tostadas.', 18.90, 'https://images.unsplash.com/photo-1748632637044-9af83a34c35d?w=600&q=80&auto=format&fit=crop', '["Mais pedido","Artesanal"]'::jsonb, TRUE),
  ('torta-ganache-frutas', 'doces', 'Torta Ganache & Framboesa', 'Fatia generosa de massa amanteigada de cacau, ganache sedosa de chocolate belga 54%, chantilly fresco e framboesas.', 22.50, 'https://images.unsplash.com/photo-1771415662513-5f2ba29cf452?w=600&q=80&auto=format&fit=crop', '["Mais pedido"]'::jsonb, TRUE),
  ('bolo-pistache-chocolate', 'doces', 'Fatia Bolo Pistache & Cacau', 'Camadas fofas intercaladas com brigadeiro cremoso de pistache iraniano e cobertura intensa de chocolate.', 21.00, 'https://images.unsplash.com/photo-1776267067895-3047149a69cf?w=600&q=80&auto=format&fit=crop', '["Artesanal"]'::jsonb, TRUE),
  ('sonho-baunilha', 'doces', 'Sonho de Creme de Baunilha', 'Massa leve e aerada, polvilhada com açúcar e canela, recheada na hora com creme pâtissier de fava de baunilha.', 13.50, 'https://images.unsplash.com/photo-1617859047277-9f47d2bd9696?w=600&q=80&auto=format&fit=crop', '["Saiu do forno"]'::jsonb, TRUE),

  ('coxinha-catupiry', 'salgados', 'Coxinha de Frango com Catupiry', 'Massa dourada e sequinha de batata com recheio bem temperado de frango desfiado e legítimo Catupiry cremoso.', 12.90, 'https://images.unsplash.com/photo-1559329374-a792174e7a1e?w=600&q=80&auto=format&fit=crop', '["Mais pedido","Saiu do forno"]'::jsonb, TRUE),
  ('misto-quente-brioche', 'salgados', 'Misto Quente no Brioche', 'Presunto cozido fatiado fino e dupla camada de muçarela e queijo prato derretidos no nosso pão brioche tostado.', 19.50, 'https://images.unsplash.com/photo-1641848421637-713a3eb9c6cc?w=600&q=80&auto=format&fit=crop', '["Saiu do forno"]'::jsonb, TRUE),
  ('croissant-ovos-bacon', 'salgados', 'Croissant Ovos Mexidos & Bacon', 'Croissant amanteigado recém-assado recheado com ovos mexidos cremosos, fatias de bacon crocante e cebolinha.', 26.90, 'https://images.unsplash.com/photo-1771285119308-c1222ed84022?w=600&q=80&auto=format&fit=crop', '["Mais pedido"]'::jsonb, TRUE),
  ('sanduiche-sourdough', 'salgados', 'Sanduíche Sourdough & Patês', 'Fatias tostadas de fermentação natural com pasta de grão-de-bico, tomate confit e molhos artesanais da casa.', 23.00, 'https://images.unsplash.com/photo-1779542949439-3048b97f75d4?w=600&q=80&auto=format&fit=crop', '["Vegano","Artesanal"]'::jsonb, TRUE),

  ('cappuccino-cremoso', 'cafes', 'Cappuccino Cremoso (240ml)', 'Espresso duplo 100% arábica de torra média, leite vaporizado aveludado e toque de cacau belga com canela.', 14.50, 'https://images.unsplash.com/photo-1553962311-62f2471b159d?w=600&q=80&auto=format&fit=crop', '["Mais pedido"]'::jsonb, TRUE),
  ('latte-especial', 'cafes', 'Latte Macchiato da Casa (300ml)', 'Grãos especiais da Serra da Mantiqueira combinados com microespuma de leite cremoso e notas de caramelo.', 15.90, 'https://images.unsplash.com/photo-1695962841523-b48c69073eaf?w=600&q=80&auto=format&fit=crop', '["Artesanal"]'::jsonb, TRUE),
  ('iced-coffee-cold-brew', 'cafes', 'Cold Brew Gelado (350ml)', 'Café extraído a frio por 16 horas para máxima doçura natural e baixa acidez, servido bem gelado com cubos de gelo.', 16.50, 'https://images.unsplash.com/photo-1772030423129-5dfc22c4f213?w=600&q=80&auto=format&fit=crop', '["Vegano"]'::jsonb, TRUE),
  ('suco-natural-cafe', 'cafes', 'Suco de Laranja & Café Coado', 'Suco de laranja espremido na hora (300ml) acompanhado de jarra individual de café coado V60 (250ml).', 19.90, 'https://images.unsplash.com/photo-1793597726270-b02d671252aa?w=600&q=80&auto=format&fit=crop', '["Vegano"]'::jsonb, TRUE),

  ('kit-despertar', 'kits', 'Kit Despertar Individual', '1 Misto Quente ou Pão na Chapa, 1 Croissant amanteigado, 1 fatia de bolo caseiro e 1 Cappuccino cremoso.', 49.90, 'https://images.unsplash.com/photo-1735035569581-f3657c288ecc?w=600&q=80&auto=format&fit=crop', '["Mais pedido"]'::jsonb, TRUE),
  ('cesta-dois', 'kits', 'Cesta Trigo Dourado para Dois', 'Baguete crocante, 2 croissants, frios selecionados, manteiga, geleia artesanal, 2 sonhos e 2 lattes especiais.', 98.00, 'https://images.unsplash.com/photo-1667335625879-6be3aa501267?w=600&q=80&auto=format&fit=crop', '["Artesanal"]'::jsonb, TRUE),
  ('box-brunch-frutas', 'kits', 'Box Brunch & Frutas Frescas', 'Seleção festiva de folhados doces, waffles artesanais, morangos frescos, uvas e macarons finos.', 124.00, 'https://images.unsplash.com/photo-1766238955595-a1aed45faf9a?w=600&q=80&auto=format&fit=crop', '["Mais pedido","Artesanal"]'::jsonb, TRUE),
  ('kit-lanche-familia', 'kits', 'Kit Lanche da Tarde da Família', '6 pães franceses quentinhos, 4 coxinhas de frango com Catupiry, 1 pão brioche inteiro e 500ml de café coado.', 84.90, 'https://images.unsplash.com/photo-1676300187476-fa0723ba0377?w=600&q=80&auto=format&fit=crop', '["Saiu do forno"]'::jsonb, TRUE)
ON CONFLICT (id) DO NOTHING;

-- Adicionais dos Produtos
INSERT INTO product_addons (id, product_id, name, price) VALUES
  ('pao-frances-chapa-requeijao', 'pao-frances-chapa', 'Adicionar requeijão cremoso na chapa', 3.00),
  ('pao-frances-chapa-queijo-prato', 'pao-frances-chapa', 'Fatia de queijo prato derretido', 4.00),
  ('pao-frances-chapa-moreninho', 'pao-frances-chapa', 'Pão bem moreninho e crocante', 0.00),
  ('sourdough-rustico-fatiado', 'sourdough-rustico', 'Enviar fatiado em fatias médias', 0.00),
  ('sourdough-rustico-manteiga-ervas', 'sourdough-rustico', 'Pote de manteiga com ervas (60g)', 5.50),
  ('baguete-francesa-cortar-meio', 'baguete-francesa', 'Cortar ao meio longitudinalmente', 0.00),
  ('baguete-francesa-pesto', 'baguete-francesa', 'Acompanha potinho de pesto artesanal', 6.00),
  ('brioche-amanteigado-geleia', 'brioche-amanteigado', 'Geleia artesanal de morango (50g)', 4.50),
  ('croissant-amendoas-aquecer', 'croissant-amendoas', 'Enviar levemente aquecido', 0.00),
  ('croissant-amendoas-calda', 'croissant-amendoas', 'Potinho de ganache meio amargo', 4.50),
  ('torta-ganache-vela', 'torta-ganache-frutas', 'Incluir velinha de aniversário', 2.00),
  ('bolo-pistache-extra', 'bolo-pistache-chocolate', 'Crocante extra de pistache', 4.00),
  ('coxinha-catupiry-pimenta', 'coxinha-catupiry', 'Sachê de molho de pimenta da casa', 0.00),
  ('coxinha-catupiry-extra', 'coxinha-catupiry', 'Copinho extra de Catupiry (30g)', 3.50),
  ('misto-quente-requeijao', 'misto-quente-brioche', 'Adicionar requeijão cremoso', 3.00),
  ('croissant-ovos-cheddar', 'croissant-ovos-bacon', 'Adicionar queijo cheddar cremoso', 4.00),
  ('cappuccino-sem-acucar', 'cappuccino-cremoso', 'Sem açúcar (enviar adoçante à parte)', 0.00),
  ('cappuccino-leite-aveia', 'cappuccino-cremoso', 'Preparar com leite vegetal de aveia', 4.50),
  ('cappuccino-borda-choc', 'cappuccino-cremoso', 'Borda com creme de avelã', 4.00),
  ('kit-despertar-requeijao', 'kit-despertar', 'Incluir potinho de requeijão', 3.00),
  ('cesta-dois-laco', 'cesta-dois', 'Laço de fita rústica para presente', 5.00),
  ('kit-lanche-pao-queijo', 'kit-lanche-familia', 'Adicionar 10 pães de queijo quentinhos', 18.00)
ON CONFLICT (id) DO NOTHING;

-- Gateways de Pagamento Iniciais
INSERT INTO payment_gateways (id, store_id, provider, is_enabled, mode, config_json) VALUES
  ('trigo-dourado-pix', 'trigo-dourado', 'pix', TRUE, 'emv', '{"key":"11999998888","merchantName":"TRIGO DOURADO PADARIA","city":"SAO PAULO"}'::jsonb),
  ('trigo-dourado-mercadopago', 'trigo-dourado', 'mercadopago', TRUE, 'sandbox', '{"publicKey":"","url":""}'::jsonb),
  ('trigo-dourado-stripe', 'trigo-dourado', 'stripe', TRUE, 'sandbox', '{"publicKey":"","url":""}'::jsonb),
  ('trigo-dourado-pagbank', 'trigo-dourado', 'pagbank', FALSE, 'sandbox', '{"url":""}'::jsonb),
  ('trigo-dourado-offline', 'trigo-dourado', 'offline', TRUE, 'presencial', '{"card":true,"cash":true,"vr":true}'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- OBSERVAÇÃO SOBRE SUPABASE (RLS):
-- Para permitir que o front-end estático leia o cardápio e grave novos pedidos
-- diretamente usando a Anon Key, habilite políticas RLS adequadas no Supabase
-- (ex: SELECT público em stores/categories/products e INSERT público em orders).
-- ============================================================================