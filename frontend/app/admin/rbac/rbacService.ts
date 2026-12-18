
import {
    ADMIN_ACCESS_KEY,
    clearAdminSession,
    isTokenExpired,
} from "@/services/authSession";

import type {
    RBACRole,
    RBACPermission,
    CreateRolePayload,
    UpdateRolePayload,
    RBACUser,
    UserRoleAssignment,
    AssignRolePayload,
} from "./types";

const API_URL = (
    process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api"
).replace(/\/+$/, "");

const RBAC_URL = `${API_URL}/auth/rbac`;

type ApiOptions = {
    method?: string;
    body?: unknown;
};

export interface RBACUserPage {
    count: number;
    next: string | null;
    previous: string | null;
    results: RBACUser[];
}

async function apiRequest<T>(
    url: string,
    options: ApiOptions = {}
): Promise<T> {
    const token =
        typeof window !== "undefined"
            ? localStorage.getItem(ADMIN_ACCESS_KEY)
            : null;

    if (token && isTokenExpired(token)) {
        clearAdminSession(true);
        throw new Error("Your session has expired. Please sign in again.");
    }

    const headers: HeadersInit = {
        Accept: "application/json",
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    if (options.body !== undefined) {
        headers["Content-Type"] = "application/json";
    }

    const response = await fetch(url, {
        method: options.method || "GET",
        headers,
        body:
            options.body !== undefined
                ? JSON.stringify(options.body)
                : undefined,
        cache: "no-store",
    });

    if (response.status === 401) {
        clearAdminSession(true);
        throw new Error("Your session has expired. Please sign in again.");
    }

    if (response.status === 204) {
        return undefined as T;
    }

    const responseText = await response.text();

    let data: unknown = null;

    if (responseText) {
        try {
            data = JSON.parse(responseText);
        } catch {
            data = responseText;
        }
    }

    if (!response.ok) {
        let message = `Request failed (${response.status}).`;

        if (typeof data === "string" && data.trim()) {
            message = data;
        } else if (data && typeof data === "object") {
            const errorData = data as Record<string, unknown>;

            if (typeof errorData.detail === "string") {
                message = errorData.detail;
            } else if (typeof errorData.message === "string") {
                message = errorData.message;
            } else {
                message = Object.entries(errorData)
                    .map(([key, value]) => {
                        const formattedValue = Array.isArray(value)
                            ? value.join(", ")
                            : typeof value === "string"
                              ? value
                              : JSON.stringify(value);

                        return `${key}: ${formattedValue}`;
                    })
                    .join(" | ");
            }
        }

        throw new Error(message);
    }

    return data as T;
}

async function apiRequestAllPages<T>(url: string): Promise<T[]> {
    const items: T[] = [];
    for (let page = 1; page <= 1000; page += 1) {
        const separator = url.includes("?") ? "&" : "?";
        const data = await apiRequest<unknown>(`${url}${separator}page=${page}`);
        if (Array.isArray(data)) return page === 1 ? (data as T[]) : items.concat(data as T[]);
        if (!data || typeof data !== "object") return items;

        const response = data as { results?: unknown; next?: unknown };
        if (!Array.isArray(response.results)) return items;
        items.push(...(response.results as T[]));
        if (!response.next) return items;
    }
    throw new Error("The server returned too many pages for this list.");
}

export const rbacService = {
    // =====================================================
    // ROLES
    // =====================================================

    async getRoles(): Promise<RBACRole[]> {
        return apiRequestAllPages<RBACRole>(`${RBAC_URL}/roles/`);
    },

    async getRole(id: number): Promise<RBACRole> {
        return apiRequest<RBACRole>(
            `${RBAC_URL}/roles/${id}/`
        );
    },

    async createRole(payload: CreateRolePayload): Promise<RBACRole> {
        return apiRequest<RBACRole>(
            `${RBAC_URL}/roles/`,
            {
                method: "POST",
                body: payload,
            }
        );
    },

    async updateRole(
        id: number,
        payload: UpdateRolePayload
    ): Promise<RBACRole> {
        return apiRequest<RBACRole>(
            `${RBAC_URL}/roles/${id}/`,
            {
                method: "PATCH",
                body: payload,
            }
        );
    },

    async deleteRole(id: number): Promise<void> {
        await apiRequest<void>(
            `${RBAC_URL}/roles/${id}/`,
            {
                method: "DELETE",
            }
        );
    },

    // =====================================================
    // PERMISSIONS
    // =====================================================

    async getPermissions(): Promise<RBACPermission[]> {
        return apiRequestAllPages<RBACPermission>(`${RBAC_URL}/permissions/`);
    },

    // =====================================================
    // USERS
    // =====================================================

    async getUsers(params: { page?: number; page_size?: number; search?: string; access?: string } = {}): Promise<RBACUserPage> {
        const query = new URLSearchParams({
            page: String(params.page ?? 1),
            page_size: String(params.page_size ?? 10),
        });
        if (params.search) query.set("search", params.search);
        if (params.access) query.set("access", params.access);
        return apiRequest<RBACUserPage>(`${API_URL}/auth/profiles/?${query.toString()}`);
    },

    async updateUserAccess(
        userId: number,
        payload: {
            is_staff?: boolean;
            is_active?: boolean;
        }
    ): Promise<RBACUser> {
        return apiRequest<RBACUser>(
            `${API_URL}/auth/profiles/${userId}/access/`,
            {
                method: "PATCH",
                body: payload,
            }
        );
    },

    // =====================================================
    // SUPERUSER MANAGEMENT
    // =====================================================
    // Backend restricts this endpoint to authenticated
    // Django superusers. Never rely on frontend checks alone.

    async updateUserSuperuser(
        userId: number,
        isSuperuser: boolean
    ): Promise<RBACUser> {
        return apiRequest<RBACUser>(
            `${API_URL}/auth/profiles/${userId}/superuser/`,
            {
                method: "PATCH",
                body: {
                    is_superuser: isSuperuser,
                },
            }
        );
    },

    // =====================================================
    // USER ROLE ASSIGNMENTS
    // =====================================================

    async getUserRoles(
        userId?: number
    ): Promise<UserRoleAssignment[]> {
        const params = new URLSearchParams();
        if (userId !== undefined) params.set("user_id", String(userId));
        const query = params.size ? `?${params.toString()}` : "";

        return apiRequestAllPages<UserRoleAssignment>(`${RBAC_URL}/user-roles/${query}`);
    },

    async assignRole(
        payload: AssignRolePayload
    ): Promise<UserRoleAssignment> {
        return apiRequest<UserRoleAssignment>(
            `${RBAC_URL}/user-roles/`,
            {
                method: "POST",
                body: payload,
            }
        );
    },

    async removeRoleAssignment(
        assignmentId: number
    ): Promise<void> {
        await apiRequest<void>(
            `${RBAC_URL}/user-roles/${assignmentId}/`,
            {
                method: "DELETE",
            }
        );
    },
};
