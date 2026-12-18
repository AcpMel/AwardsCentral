
"use client";

import {
    createContext,
    useCallback,
    useEffect,
    useState,
    type ReactNode,
} from "react";

import {
    CUSTOMER_ACCESS_KEY,
    CUSTOMER_AUTH_EXPIRED_EVENT,
    isTokenExpired,
    parseJwtExpirationMs,
} from "@/services/authSession";

import { authService } from "./services/authService";

import type {
    Customer,
    CustomerAuthContextType,
    CustomerLoginRequest,
} from "./types/auth";

export const CustomerAuthContext =
    createContext<CustomerAuthContextType | undefined>(undefined);

interface Props {
    children: ReactNode;
}

export default function CustomerAuthProvider({ children }: Props) {
    const [customer, setCustomer] = useState<Customer | null>(null);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    // CUSTOMER LOGOUT
    const logout = useCallback(() => {
        authService.logout();
        setCustomer(null);
        setIsAuthenticated(false);
    }, []);

    // INITIALIZE CUSTOMER AUTHENTICATION
    // Authentication is checked only after the component mounts.
    useEffect(() => {
        let active = true;

        async function initializeAuth() {
            try {
                const authenticated = authService.isAuthenticated();

                if (!authenticated) {
                    authService.logout();

                    if (active) {
                        setCustomer(null);
                        setIsAuthenticated(false);
                    }

                    return;
                }

                const profile = await authService.getProfile();

                if (active) {
                    setCustomer(profile);
                    setIsAuthenticated(true);
                }
            } catch {
                authService.logout();

                if (active) {
                    setCustomer(null);
                    setIsAuthenticated(false);
                }
            } finally {
                if (active) {
                    setIsLoading(false);
                }
            }
        }

        initializeAuth();

        return () => {
            active = false;
        };
    }, []);

    // AUTOMATIC LOGOUT WHEN TOKEN EXPIRES
    useEffect(() => {
        if (!isAuthenticated) return;

        const handleExpired = () => {
            logout();
        };

        window.addEventListener(
            CUSTOMER_AUTH_EXPIRED_EVENT,
            handleExpired
        );

        const checkExpiryOnFocus = () => {
            const token = localStorage.getItem(CUSTOMER_ACCESS_KEY);

            if (!token || isTokenExpired(token)) {
                logout();
            }
        };

        window.addEventListener("focus", checkExpiryOnFocus);

        document.addEventListener(
            "visibilitychange",
            checkExpiryOnFocus
        );

        const token = localStorage.getItem(CUSTOMER_ACCESS_KEY);
        const expMs = parseJwtExpirationMs(token);

        let timerId: number | undefined;

        if (expMs !== null) {
            const delay = Math.max(0, expMs - Date.now());
            const clampedDelay = Math.min(delay, 2_147_483_647);

            timerId = window.setTimeout(() => {
                const latestToken = localStorage.getItem(
                    CUSTOMER_ACCESS_KEY
                );

                if (!latestToken || isTokenExpired(latestToken)) {
                    logout();
                }
            }, clampedDelay);
        }

        return () => {
            window.removeEventListener(
                CUSTOMER_AUTH_EXPIRED_EVENT,
                handleExpired
            );

            window.removeEventListener(
                "focus",
                checkExpiryOnFocus
            );

            document.removeEventListener(
                "visibilitychange",
                checkExpiryOnFocus
            );

            if (timerId !== undefined) {
                window.clearTimeout(timerId);
            }
        };
    }, [isAuthenticated, logout]);

    // CUSTOMER EMAIL/PASSWORD LOGIN
    const login = useCallback(
        async (credentials: CustomerLoginRequest) => {
            await authService.login(credentials);

            const profile = await authService.getProfile();

            setCustomer(profile);
            setIsAuthenticated(true);
        },
        []
    );

    // CUSTOMER GOOGLE LOGIN WITH TURNSTILE
    const loginWithGoogle = useCallback(
        async (
            credential: string,
            turnstileToken: string
        ) => {
            if (!turnstileToken) {
                throw new Error(
                    "Please complete the security verification."
                );
            }

            await authService.googleLogin(
                credential,
                turnstileToken
            );

            const profile = await authService.getProfile();

            setCustomer(profile);
            setIsAuthenticated(true);
        },
        []
    );

    return (
        <CustomerAuthContext.Provider
            value={{
                customer,
                isAuthenticated,
                isLoading,
                login,
                loginWithGoogle,
                logout,
            }}
        >
            {children}
        </CustomerAuthContext.Provider>
    );
}
