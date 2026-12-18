const API_URL = (process.env.NEXT_PUBLIC_API_URL || "/api").replace(
    /\/+$/,
    ""
);

/**
 * Normalize backend media URLs so images, videos, and 3D models load reliably
 * over localhost AND Cloudflare Tunnel (same-origin `/media/...` proxy).
 */
export function resolveMediaUrl(
    path?: string | null,
    fallback: string | null = null
): string | null {
    if (!path) return fallback;

    const trimmed = path.trim();
    if (!trimmed) return fallback;

    if (trimmed.startsWith("blob:") || trimmed.startsWith("data:")) {
        return trimmed;
    }

    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
        try {
            const parsed = new URL(trimmed);
            if (
                parsed.hostname === "127.0.0.1" ||
                parsed.hostname === "localhost"
            ) {
                return `${parsed.pathname}${parsed.search}`;
            }
        } catch {
            return trimmed;
        }
        return trimmed;
    }

    if (trimmed.startsWith("/")) {
        if (API_URL.startsWith("http://") || API_URL.startsWith("https://")) {
            try {
                const apiOrigin = new URL(API_URL).origin;
                return `${apiOrigin}${trimmed}`;
            } catch {
                return trimmed;
            }
        }
        return trimmed;
    }

    if (API_URL.startsWith("http://") || API_URL.startsWith("https://")) {
        try {
            const apiOrigin = new URL(API_URL).origin;
            return `${apiOrigin}/${trimmed}`;
        } catch {
            return `/${trimmed}`;
        }
    }

    return `/${trimmed}`;
}
