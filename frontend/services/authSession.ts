export const CUSTOMER_ACCESS_KEY = "awardscentral_customer_access";
export const CUSTOMER_REFRESH_KEY = "awardscentral_customer_refresh";

export const ADMIN_ACCESS_KEY = "awardscentral_admin_access";
export const ADMIN_REFRESH_KEY = "awardscentral_admin_refresh";

export const CUSTOMER_AUTH_EXPIRED_EVENT =
    "awardscentral:customer-auth-expired";
export const ADMIN_AUTH_EXPIRED_EVENT = "awardscentral:admin-auth-expired";

export function parseJwtExpirationMs(token: string | null): number | null {
    if (!token) return null;

    try {
        const parts = token.split(".");
        if (parts.length !== 3) return null;

        const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
        const padded = base64.padEnd(
            base64.length + ((4 - (base64.length % 4)) % 4),
            "="
        );

        const decoded = JSON.parse(atob(padded)) as { exp?: unknown };
        if (typeof decoded.exp !== "number" || !Number.isFinite(decoded.exp)) {
            return null;
        }

        return decoded.exp * 1000;
    } catch {
        return null;
    }
}

export function isTokenExpired(
    token: string | null,
    skewMs = 5000
): boolean {
    if (!token) return true;

    const expMs = parseJwtExpirationMs(token);
    if (expMs === null) return false;

    return Date.now() >= expMs - skewMs;
}

export function clearCustomerSession(notify = true): void {
    if (typeof window === "undefined") return;

    localStorage.removeItem(CUSTOMER_ACCESS_KEY);
    localStorage.removeItem(CUSTOMER_REFRESH_KEY);

    if (notify) {
        window.dispatchEvent(new CustomEvent(CUSTOMER_AUTH_EXPIRED_EVENT));
    }
}

export function clearAdminSession(notify = true): void {
    if (typeof window === "undefined") return;

    localStorage.removeItem(ADMIN_ACCESS_KEY);
    localStorage.removeItem(ADMIN_REFRESH_KEY);

    if (notify) {
        window.dispatchEvent(new CustomEvent(ADMIN_AUTH_EXPIRED_EVENT));
    }
}
