PRAGMA foreign_keys = ON;
CREATE TRIGGER IF NOT EXISTS order_items_check_stock
BEFORE INSERT ON order_items
BEGIN
  SELECT CASE WHEN (SELECT stock_quantity FROM product_variants WHERE id=NEW.variant_id) < NEW.quantity
    THEN RAISE(ABORT, 'INSUFFICIENT_STOCK') END;
END;
CREATE TRIGGER IF NOT EXISTS order_items_reserve_stock
AFTER INSERT ON order_items
BEGIN
  UPDATE product_variants SET stock_quantity=stock_quantity-NEW.quantity WHERE id=NEW.variant_id;
END;
