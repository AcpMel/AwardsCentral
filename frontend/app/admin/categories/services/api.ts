
const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "/api";

export class ApiError extends Error {
    status: number;
    data: any;

    constructor(message: string, status: number, data?: any) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.data = data;
    }
}

export async function apiRequest<T = any>(
    endpoint: string,
    options: RequestInit = {}
): Promise<T> {
    const token =
        typeof window !== "undefined"
            ? localStorage.getItem("awardscentral_admin_access")
            : null;

    const headers = new Headers(options.headers);

    // Admin authentication
    if (token) {
        headers.set("Authorization", `Bearer ${token}`);
    }

    const isFormData =
        typeof FormData !== "undefined" &&
        options.body instanceof FormData;

    if (isFormData) {
        // Let the browser generate the multipart boundary.
        headers.delete("Content-Type");
    } else if (options.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }

    headers.set("Accept", "application/json");

    const url = endpoint.startsWith("http")
        ? endpoint
        : `${API_URL.replace(/\/$/, "")}/${endpoint.replace(/^\//, "")}`;

    const response = await fetch(url, {
        ...options,
        headers,
    });

    // Handle expired admin sessions
    if (response.status === 401) {
        if (typeof window !== "undefined") {
            localStorage.removeItem("awardscentral_admin_access");
            localStorage.removeItem("awardscentral_admin_refresh");

            window.location.href = "/admin/login";
        }

        throw new ApiError(
            "Your session has expired. Please log in again.",
            401
        );
    }

    // Parse response
    const contentType = response.headers.get("content-type") || "";

    let data: any = null;

    if (response.status !== 204) {
        if (contentType.includes("application/json")) {
            data = await response.json();
        } else {
            data = await response.text();
        }
    }

    // Handle API errors
    if (!response.ok) {
        const message =
            typeof data === "object" && data !== null
                ? data?.detail ||
                  data?.error ||
                  data?.message ||
                  "Something went wrong."
                : data || "Something went wrong.";

        throw new ApiError(message, response.status, data);
    }

    return data as T;
}
