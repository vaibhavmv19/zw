"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Veg } from "@/lib/types";

export type MenuLite = {
  id: string;
  name: string;
  price: number;
  image: string;
  veg: Veg;
};

export type CartLine = { item: MenuLite; qty: number; notes: string };

type CartState = { qty: Record<string, number>; notes: Record<string, string> };

type CartContextValue = {
  mounted: boolean;
  lines: CartLine[];
  qtyOf: (id: string) => number;
  noteOf: (id: string) => string;
  count: number;
  subtotal: number;
  setQty: (id: string, qty: number) => void;
  setNote: (id: string, note: string) => void;
  clear: () => void;
  menu: Record<string, MenuLite>;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({
  slug,
  menuItems,
  children,
}: {
  slug: string;
  menuItems: MenuLite[];
  children: React.ReactNode;
}) {
  const storageKey = `zawdx_cart_${slug}`;
  const [state, setState] = useState<CartState>({ qty: {}, notes: {} });
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<CartState>;
        setState({ qty: parsed.qty ?? {}, notes: parsed.notes ?? {} });
      }
    } catch {
      /* ignore malformed cart */
    }
    setMounted(true);
  }, [storageKey]);

  useEffect(() => {
    if (!mounted) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      /* storage may be full or blocked */
    }
  }, [state, mounted, storageKey]);

  const menu = useMemo(() => {
    const map: Record<string, MenuLite> = {};
    for (const item of menuItems) map[item.id] = item;
    return map;
  }, [menuItems]);

  const setQty = useCallback((id: string, nextQty: number) => {
    setState((prev) => {
      const qty = { ...prev.qty };
      const notes = { ...prev.notes };
      if (nextQty <= 0) {
        delete qty[id];
        delete notes[id];
      } else {
        qty[id] = Math.min(20, Math.floor(nextQty));
      }
      return { qty, notes };
    });
  }, []);

  const setNote = useCallback((id: string, note: string) => {
    setState((prev) => ({ ...prev, notes: { ...prev.notes, [id]: note.slice(0, 160) } }));
  }, []);

  const clear = useCallback(() => setState({ qty: {}, notes: {} }), []);

  const lines = useMemo(() => {
    return Object.entries(state.qty)
      .map(([id, qty]) => {
        const item = menu[id];
        if (!item) return null;
        return { item, qty, notes: state.notes[id] ?? "" };
      })
      .filter((line): line is CartLine => Boolean(line));
  }, [state, menu]);

  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  const subtotal = lines.reduce((sum, line) => sum + line.qty * line.item.price, 0);

  const value = useMemo<CartContextValue>(
    () => ({
      mounted,
      lines,
      qtyOf: (id: string) => state.qty[id] ?? 0,
      noteOf: (id: string) => state.notes[id] ?? "",
      count,
      subtotal,
      setQty,
      setNote,
      clear,
      menu,
    }),
    [mounted, lines, state.qty, state.notes, count, subtotal, setQty, setNote, clear, menu],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider");
  return context;
}

/* Last-order handle so the menu can offer a shortcut back to the live order. */

export function rememberOrder(slug: string, orderId: string) {
  try {
    window.localStorage.setItem(`zawdx_order_${slug}`, orderId);
  } catch {
    /* ignore */
  }
}

export function recallOrder(slug: string): string | null {
  try {
    return window.localStorage.getItem(`zawdx_order_${slug}`);
  } catch {
    return null;
  }
}

export function forgetOrder(slug: string) {
  try {
    window.localStorage.removeItem(`zawdx_order_${slug}`);
  } catch {
    /* ignore */
  }
}
