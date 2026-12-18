
"use client";

import { useCallback, useEffect, useState } from "react";

interface PermissionResponse {
    is_superuser: boolean;
    permissions: string[];
}

export function useRBACPermissions() {
    const [permissions, setPermissions] = useState<string[]>([]);
    const [isSuperuser, setIsSuperuser] = useState(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;

        async function loadPermissions() {
            const token = localStorage.getItem(
                "awardscentral_admin_access"
            );

            const API_URL =
                process.env.NEXT_PUBLIC_API_URL ||
                "/api";

            if (!token) {
                if (active) {
                    setPermissions([]);
                    setIsSuperuser(false);
                    setLoading(false);
                }
                return;
            }

            try {
                const response = await fetch(
                    `${API_URL}/auth/rbac/me/permissions/`,
                    {
                        method: "GET",
                        headers: {
                            Authorization: `Bearer ${token}`,
                            "Content-Type": "application/json",
                        },
                        cache: "no-store",
                    }
                );

                if (!response.ok) {
                    throw new Error("Unable to load permissions.");
                }

                const data: PermissionResponse = await response.json();

                if (active) {
                    setPermissions(
                        Array.isArray(data.permissions)
                            ? data.permissions
                            : []
                    );

                    setIsSuperuser(Boolean(data.is_superuser));
                }
            } catch (error) {
                console.error("RBAC permission error:", error);

                if (active) {
                    setPermissions([]);
                    setIsSuperuser(false);
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        void loadPermissions();

        return () => {
            active = false;
        };
    }, []);

    const hasPermission = useCallback(
        (permissionCode: string) => {
            return (
                isSuperuser ||
                permissions.includes("*") ||
                permissions.includes(permissionCode)
            );
        },
        [permissions, isSuperuser]
    );

    return {
        permissions,
        isSuperuser,
        loading,
        hasPermission,
    };
}
