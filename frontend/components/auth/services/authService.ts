import {
    CUSTOMER_ACCESS_KEY,
    CUSTOMER_REFRESH_KEY,
    clearCustomerSession,
    isTokenExpired,
} from "@/services/authSession";

import type {
    Customer,
    CustomerLoginRequest,
    CustomerLoginResponse,
    CustomerRegisterRequest,
} from "../types/auth";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

const ACCESS_TOKEN_KEY = CUSTOMER_ACCESS_KEY;
const REFRESH_TOKEN_KEY = CUSTOMER_REFRESH_KEY;

type TurnstileLoginRequest = CustomerLoginRequest & {
    turnstile_token: string;
};

type TurnstileRegisterRequest = CustomerRegisterRequest & {
    turnstile_token: string;
};

function getApiUrl(path: string) {
    if (!API_URL) {
        throw new Error("NEXT_PUBLIC_API_URL is missing.");
    }

    return `${API_URL.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
}

async function getResponseData(response: Response) {
    const text = await response.text();

    try {
        return text ? JSON.parse(text) : {};
    } catch {
        return {};
    }
}

function getErrorMessage(data: Record<string, unknown>) {
    if (typeof data.detail === "string") {
        return data.detail;
    }

    if (typeof data.error === "string") {
        return data.error;
    }

    if (typeof data.message === "string") {
        return data.message;
    }

    if (Array.isArray(data.non_field_errors)) {
        return String(data.non_field_errors[0]);
    }

    const firstError = Object.values(data).flat()[0];

    return typeof firstError === "string"
        ? firstError
        : "Something went wrong. Please try again.";
}

export const authService = {
    // CUSTOMER LOGIN
    async login(
        credentials: TurnstileLoginRequest
    ): Promise<CustomerLoginResponse> {
        const response = await fetch(getApiUrl("auth/login/"), {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(credentials),
        });

        const data = await getResponseData(response);

        if (!response.ok) {
            throw new Error(getErrorMessage(data));
        }

        if (!data.access || !data.refresh) {
            throw new Error("Invalid login response from server.");
        }

        localStorage.setItem(ACCESS_TOKEN_KEY, data.access);
        localStorage.setItem(REFRESH_TOKEN_KEY, data.refresh);

        return {
            access: data.access,
            refresh: data.refresh,
        };
    },

    // GOOGLE CUSTOMER LOGIN / SIGNUP
async googleLogin(
    credential: string,
    turnstileToken: string
): Promise<CustomerLoginResponse> {
    const response = await fetch(getApiUrl("auth/google/"), {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            credential,
            turnstile_token: turnstileToken,
        }),
    });

    const data = await getResponseData(response);

    if (!response.ok) {
        throw new Error(getErrorMessage(data));
    }

    if (!data.access || !data.refresh) {
        throw new Error("Invalid Google login response from server.");
    }

    localStorage.setItem(ACCESS_TOKEN_KEY, data.access);
    localStorage.setItem(REFRESH_TOKEN_KEY, data.refresh);

    return {
        access: data.access,
        refresh: data.refresh,
    };
},

    // CUSTOMER FORGOT PASSWORD REQUEST
    async requestPasswordReset(
        email: string,
        turnstileToken: string
    ): Promise<{ detail: string; dev_code?: string }> {
        const response = await fetch(
            getApiUrl("auth/forgot-password/request/"),
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    email,
                    turnstile_token: turnstileToken,
                }),
            }
        );

        const data = await getResponseData(response);

        if (!response.ok) {
            throw new Error(getErrorMessage(data));
        }

        return data as {
            detail: string;
            dev_code?: string;
        };
    },

    // VERIFY PASSWORD RESET CODE
    async verifyPasswordResetCode(
        email: string,
        code: string
    ): Promise<{ detail: string }> {
        const response = await fetch(
            getApiUrl("auth/forgot-password/verify/"),
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    email,
                    code,
                }),
            }
        );

        const data = await getResponseData(response);

        if (!response.ok) {
            throw new Error(getErrorMessage(data));
        }

        return data as { detail: string };
    },

    // CONFIRM PASSWORD RESET
    async confirmPasswordReset(payload: {
        email: string;
        code: string;
        new_password: string;
        new_password_confirm: string;
    }): Promise<{ detail: string }> {
        const response = await fetch(
            getApiUrl("auth/forgot-password/reset/"),
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
            }
        );

        const data = await getResponseData(response);

        if (!response.ok) {
            throw new Error(getErrorMessage(data));
        }

        return data as { detail: string };
    },

    // CUSTOMER REGISTRATION
    async register(
        credentials: TurnstileRegisterRequest
    ): Promise<void> {
        const response = await fetch(getApiUrl("auth/signup/"), {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(credentials),
        });

        const data = await getResponseData(response);

        if (!response.ok) {
            throw new Error(getErrorMessage(data));
        }
    },

    // GET CUSTOMER PROFILE
    async getProfile(): Promise<Customer> {
        const token = this.getAccessToken();

        if (!token) {
            throw new Error("You are not logged in.");
        }

        const response = await fetch(getApiUrl("auth/profile/"), {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
            },
            cache: "no-store",
        });

        const data = await getResponseData(response);

        if (response.status === 401) {
            clearCustomerSession(true);

            throw new Error(
                "Your session has expired. Please sign in again."
            );
        }

        if (!response.ok) {
            throw new Error(getErrorMessage(data));
        }

        return data as Customer;
    },

    // GET ACCESS TOKEN
    getAccessToken(): string | null {
        if (typeof window === "undefined") {
            return null;
        }

        const token = localStorage.getItem(ACCESS_TOKEN_KEY);

        if (token && isTokenExpired(token)) {
            clearCustomerSession(false);
            return null;
        }

        return token;
    },

    // GET REFRESH TOKEN
    getRefreshToken(): string | null {
        if (typeof window === "undefined") {
            return null;
        }

        return localStorage.getItem(REFRESH_TOKEN_KEY);
    },

    // CHECK AUTHENTICATION
    isAuthenticated(): boolean {
        const token = this.getAccessToken();

        return Boolean(token) && !isTokenExpired(token);
    },

    // CUSTOMER LOGOUT
    logout(): void {
        clearCustomerSession(false);
    },
};