PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_cents INTEGER NOT NULL CHECK(price_cents >= 0),
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS product_variants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  colour TEXT NOT NULL,
  hex TEXT NOT NULL DEFAULT '#202020',
  size TEXT NOT NULL,
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK(stock_quantity >= 0),
  UNIQUE(product_id, colour, size)
);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL COLLATE NOCASE,
  full_name TEXT NOT NULL,
  phone TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(email)
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  status TEXT NOT NULL DEFAULT 'pending_payment',
  payment_status TEXT NOT NULL DEFAULT 'pending',
  currency TEXT NOT NULL DEFAULT 'ZAR',
  subtotal_cents INTEGER NOT NULL,
  shipping_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL,
  yoco_checkout_id TEXT UNIQUE,
  paid_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id),
  variant_id INTEGER NOT NULL REFERENCES product_variants(id),
  product_name TEXT NOT NULL,
  colour TEXT NOT NULL,
  size TEXT NOT NULL,
  unit_price_cents INTEGER NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  line_total_cents INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS shareholders (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  full_name TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  invited_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS webhook_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_orders_paid_at ON orders(payment_status, paid_at);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_order_items_product ON order_items(product_id);

INSERT OR IGNORE INTO products (id,name,category,description,price_cents) VALUES
(1,'Reverb Essential Tee','T-shirts','A heavyweight everyday tee with a relaxed silhouette.',39900),
(2,'Studio Hoodie','Hoodies','Comfort-first layering, built for cooler days.',89900),
(3,'Utility Cargo','Pants','Utility pockets, clean lines and a comfortable fit.',74900),
(4,'Everyday Cap','Accessories','A low-profile cap for daily wear.',29900);

INSERT OR IGNORE INTO product_variants (product_id,colour,hex,size,stock_quantity) VALUES
(1,'Black','#202020','XS',0),(1,'Black','#202020','S',4),(1,'Black','#202020','M',8),(1,'Black','#202020','L',7),(1,'Black','#202020','XL',3),(1,'Black','#202020','XXL',1),
(1,'Bone','#e7e0d2','XS',1),(1,'Bone','#e7e0d2','S',3),(1,'Bone','#e7e0d2','M',6),(1,'Bone','#e7e0d2','L',5),(1,'Bone','#e7e0d2','XL',2),(1,'Bone','#e7e0d2','XXL',0),
(2,'Charcoal','#414141','XS',0),(2,'Charcoal','#414141','S',2),(2,'Charcoal','#414141','M',4),(2,'Charcoal','#414141','L',4),(2,'Charcoal','#414141','XL',2),(2,'Charcoal','#414141','XXL',1),
(2,'Olive','#69705a','XS',1),(2,'Olive','#69705a','S',2),(2,'Olive','#69705a','M',3),(2,'Olive','#69705a','L',2),(2,'Olive','#69705a','XL',0),(2,'Olive','#69705a','XXL',0),
(3,'Sand','#b9a68a','XS',0),(3,'Sand','#b9a68a','S',1),(3,'Sand','#b9a68a','M',4),(3,'Sand','#b9a68a','L',3),(3,'Sand','#b9a68a','XL',2),(3,'Sand','#b9a68a','XXL',0),
(4,'Black','#202020','ONE SIZE',0);
