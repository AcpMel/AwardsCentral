"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from "react";

import { useCustomerAuth } from "@/components/auth/hooks/useCustomerAuth";
import type { Product } from "@/types/product";

export interface CartItem {
    product: Product;
    quantity: number;
}

interface CartContextType {
    cartItems: CartItem[];
    cartCount: number;
    isCartOpen: boolean;
    addToCart: (product: Product) => void;
    removeFromCart: (productId: number) => void;
    updateQuantity: (productId: number, quantity: number) => void;
    clearCart: () => void;
    openCart: () => void;
    closeCart: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const LEGACY_CART_STORAGE_KEY = "awardscentral_cart";

export function CartProvider({ children }: { children: ReactNode }) {
    const {
        customer,
        isAuthenticated,
        isLoading: authLoading,
    } = useCustomerAuth();

    const storageKey = useMemo(() => {
        if (authLoading) return null;
        if (isAuthenticated && customer) {
            const accountKey =
                customer.id !== undefined && customer.id !== null
                    ? String(customer.id)
                    : customer.email.toLowerCase();
            return `awardscentral_cart_customer_${accountKey}`;
        }
        return "awardscentral_cart_guest";
    }, [authLoading, isAuthenticated, customer]);

    const [cartItems, setCartItems] = useState<CartItem[]>([]);
    const [loadedKey, setLoadedKey] = useState<string | null>(null);
    const [isCartOpen, setIsCartOpen] = useState(false);

    // Load the active account's own cart whenever the authenticated account changes.
    useEffect(() => {
        if (!storageKey) return;

        const timer = window.setTimeout(() => {
            try {
                localStorage.removeItem(LEGACY_CART_STORAGE_KEY);
                const savedCart = localStorage.getItem(storageKey);

                if (savedCart) {
                    const parsedCart: CartItem[] = JSON.parse(savedCart);
                    setCartItems(Array.isArray(parsedCart) ? parsedCart : []);
                } else {
                    setCartItems([]);
                }
            } catch (error) {
                console.error("Unable to load cart:", error);
                setCartItems([]);
            } finally {
                setLoadedKey(storageKey);
            }
        }, 0);

        return () => window.clearTimeout(timer);
    }, [storageKey]);

    // Persist cart changes only to the currently loaded account's storage key.
    useEffect(() => {
        if (!storageKey || loadedKey !== storageKey) return;

        try {
            localStorage.setItem(storageKey, JSON.stringify(cartItems));
        } catch (error) {
            console.error("Unable to save cart:", error);
        }
    }, [cartItems, storageKey, loadedKey]);

    const addToCart = useCallback((product: Product) => {
        if (product.is_import && Number(product.stocks) <= 0) {
            return;
        }
        setCartItems((currentItems) => {
            const existingItem = currentItems.find(
                (item) => item.product.id === product.id
            );

            if (existingItem) {
                return currentItems.map((item) =>
                    item.product.id === product.id
                        ? {
                              ...item,
                              quantity: item.quantity + 1,
                          }
                        : item
                );
            }

            return [
                ...currentItems,
                {
                    product,
                    quantity: 1,
                },
            ];
        });
    }, []);

    const removeFromCart = useCallback((productId: number) => {
        setCartItems((currentItems) =>
            currentItems.filter((item) => item.product.id !== productId)
        );
    }, []);

    const updateQuantity = useCallback(
        (productId: number, quantity: number) => {
            if (quantity <= 0) {
                removeFromCart(productId);
                return;
            }

            setCartItems((currentItems) =>
                currentItems.map((item) =>
                    item.product.id === productId
                        ? { ...item, quantity }
                        : item
                )
            );
        },
        [removeFromCart]
    );

    const clearCart = useCallback(() => {
        setCartItems([]);
        if (storageKey) {
            try {
                localStorage.removeItem(storageKey);
            } catch (error) {
                console.error("Unable to clear cart:", error);
            }
        }
    }, [storageKey]);

    const openCart = useCallback(() => setIsCartOpen(true), []);

    const closeCart = useCallback(() => setIsCartOpen(false), []);

    const isInitialized = Boolean(storageKey && loadedKey === storageKey);

    const cartCount = isInitialized
        ? cartItems.reduce((total, item) => total + item.quantity, 0)
        : 0;

    return (
        <CartContext.Provider
            value={{
                cartItems: isInitialized ? cartItems : [],
                cartCount,
                isCartOpen,
                addToCart,
                removeFromCart,
                updateQuantity,
                clearCart,
                openCart,
                closeCart,
            }}
        >
            {children}
        </CartContext.Provider>
    );
}

export function useCart() {
    const context = useContext(CartContext);

    if (!context) {
        throw new Error("useCart must be used inside a CartProvider");
    }

    return context;
}
