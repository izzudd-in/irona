import { createContext, useContext, useEffect, useState } from 'react';

export type CartItem = {
  menuItemId: string;
  name: string;
  price: number;
  qty: number;
};

type CartContextType = {
  items: CartItem[];
  addItem: (item: Omit<CartItem, 'qty'>) => void;
  updateQty: (menuItemId: string, qty: number) => void;
  removeItem: (menuItemId: string) => void;
  clearCart: () => void;
  totalPrice: number;
  totalQty: number;
};

const MAX_QTY_PER_ITEM = 99;
const CART_STORAGE_KEY = 'cafe_cart';

const CartContext = createContext<CartContextType | undefined>(undefined);

function loadCartFromStorage(): CartItem[] {
  try {
    const saved = localStorage.getItem(CART_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // localStorage can throw in private browsing or when quota is exceeded
  }
  return [];
}

function saveCartToStorage(items: CartItem[]) {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Silently fail if storage is not available
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => loadCartFromStorage());

  useEffect(() => {
    saveCartToStorage(items);
  }, [items]);

  const addItem = (item: Omit<CartItem, 'qty'>) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.menuItemId === item.menuItemId);
      if (existing) {
        if (existing.qty >= MAX_QTY_PER_ITEM) {
          return prev; // Don't exceed max
        }
        return prev.map((i) =>
          i.menuItemId === item.menuItemId ? { ...i, qty: Math.min(i.qty + 1, MAX_QTY_PER_ITEM) } : i
        );
      }
      return [...prev, { ...item, qty: 1 }];
    });
  };

  const updateQty = (menuItemId: string, qty: number) => {
    if (qty <= 0) {
      removeItem(menuItemId);
      return;
    }
    const clampedQty = Math.min(qty, MAX_QTY_PER_ITEM);
    setItems((prev) =>
      prev.map((i) => (i.menuItemId === menuItemId ? { ...i, qty: clampedQty } : i))
    );
  };

  const removeItem = (menuItemId: string) => {
    setItems((prev) => prev.filter((i) => i.menuItemId !== menuItemId));
  };

  const clearCart = () => {
    setItems([]);
    try {
      localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // Silently fail
    }
  };

  const totalPrice = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const totalQty = items.reduce((sum, i) => sum + i.qty, 0);

  return (
    <CartContext.Provider
      value={{ items, addItem, updateQty, removeItem, clearCart, totalPrice, totalQty }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart harus dipakai di dalam CartProvider');
  return ctx;
}