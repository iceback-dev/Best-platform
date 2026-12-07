import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);
const KEY = 'ib_cart';

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(read);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(items));
  }, [items]);

  const add = (listing, qty = 1) => {
    setItems((current) => {
      const existing = current.find((i) => i.listing_id === listing.id);
      if (existing) {
        return current.map((i) => (i.listing_id === listing.id ? { ...i, qty: i.qty + qty } : i));
      }
      return [...current, {
        listing_id: listing.id,
        title: listing.title,
        price: Number(listing.price),
        currency: listing.currency || 'USD',
        image: Array.isArray(listing.images) ? listing.images[0] : null,
        store_name: listing.store_name,
        kind: listing.kind,
        qty,
      }];
    });
  };

  const setQty = (id, qty) => {
    setItems((current) => current
      .map((i) => (i.listing_id === id ? { ...i, qty: Math.max(1, qty) } : i))
      .filter((i) => i.qty > 0));
  };

  const remove = (id) => setItems((current) => current.filter((i) => i.listing_id !== id));
  const clear = () => setItems([]);

  const total = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const count = items.reduce((sum, i) => sum + i.qty, 0);

  const value = useMemo(() => ({ items, add, setQty, remove, clear, total, count }), [items, total, count]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
