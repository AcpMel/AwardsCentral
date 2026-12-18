import { ADMIN_ACCESS_KEY, clearAdminSession, isTokenExpired } from "@/services/authSession";

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api").replace(/\/+$/, "");

export interface AuditLog {
    id: number;
    actor_email: string | null;
    actor_name: string;
    object_type: string;
    object_id: string;
    action: string;
    details: Record<string, unknown>;
    created_at: string;
}

export interface AuditLogPage {
    count: number;
    next: string | null;
    previous: string | null;
    results: AuditLog[];
}

export async function getAuditLogs(filters: Record<string, string | number>): Promise<AuditLogPage> {
    const token = localStorage.getItem(ADMIN_ACCESS_KEY);
    if (token && isTokenExpired(token)) {
        clearAdminSession(true);
        throw new Error("Your session has expired. Please sign in again.");
    }
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
        if (String(value).trim()) params.set(key, String(value));
    }
    const response = await fetch(`${API_URL}/auth/rbac/audit-logs/?${params}`, {
        headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        cache: "no-store",
    });
    if (response.status === 401) {
        clearAdminSession(true);
        throw new Error("Your session has expired. Please sign in again.");
    }
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Unable to load change history.");
    return data as AuditLogPage;
}