
"use client";
import Button from "@/components/ui/Button";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from "react";

import {
    ADMIN_ACCESS_KEY,
    ADMIN_AUTH_EXPIRED_EVENT,
    clearAdminSession,
    isTokenExpired,
    parseJwtExpirationMs,
} from "@/services/authSession";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "/api";

interface PermissionResponse {
    is_superuser?: boolean;
    permissions?: string[];
}

interface NavigationItem {
    label: string;
    href: string;
    permission: string;
    alternatePermission?: string;
    additionalPermissions?: string[];
}

const navigation: NavigationItem[] = [
    {
        label: "Dashboard",
        href: "/admin",
        permission: "dashboard.view",
    },
    {
        label: "Products",
        href: "/admin/products",
        permission: "products.view",
    },
    {
        label: "Categories",
        href: "/admin/categories",
        permission: "categories.view",
    },
    {
        label: "Orders",
        href: "/admin/orders",
        permission: "orders.view",
        alternatePermission: "orders.manage",
        additionalPermissions: ["orders.validate"],
    },
    {
        label: "Order Validation",
        href: "/admin/orders/validation",
        permission: "orders.validate",
        alternatePermission: "orders.manage",
        additionalPermissions: ["orders.view"],
    },
    {
        label: "Artists & Appointments",
        href: "/admin/appointments",
        permission: "appointments.view",
    },
    {
        label: "Customers",
        href: "/admin/customers",
        permission: "customers.view",
    },
    {
        label: "Users",
        href: "/admin/rbac/users",
        permission: "users.roles.view",
    },
    {
        label: "Roles & Permissions",
        href: "/admin/rbac/roles",
        permission: "roles.view",
    },
    {
        label: "History",
        href: "/admin/rbac/audit-logs",
        permission: "audit_logs.view",
    },
];

function NavigationIcon({ href }: { href: string }) {
    const icon = (() => {
        switch (href) {
            case "/admin":
                return <><rect x="3.5" y="3.5" width="7" height="7" rx="1" /><rect x="13.5" y="3.5" width="7" height="7" rx="1" /><rect x="3.5" y="13.5" width="7" height="7" rx="1" /><rect x="13.5" y="13.5" width="7" height="7" rx="1" /></>;
            case "/admin/products":
                return <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.5 7.5 7.5 4 7.5-4M12 12v9" /></>;
            case "/admin/categories":
                return <><path d="M4 6h16M4 12h16M4 18h10" /><circle cx="18" cy="18" r="2" /></>;
            case "/admin/orders":
                return <><path d="M6 3.5h9l4 4V20a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2Z" /><path d="M14 3.5V8h5M8 12h8M8 16h8" /></>;
            case "/admin/orders/validation":
                return <><path d="M12 3 20 6v5c0 5-3.4 8.2-8 10-4.6-1.8-8-5-8-10V6l8-3Z" /><path d="m8.5 11.5 2.3 2.3 4.7-4.7" /></>;
            case "/admin/appointments":
                return <><rect x="3.5" y="5" width="17" height="16" rx="2" /><path d="M7.5 3v4M16.5 3v4M3.5 10h17M8 14h3M8 17h6" /></>;
            case "/admin/customers":
            case "/admin/rbac/users":
                return <><circle cx="9" cy="8" r="3.2" /><path d="M3.5 20v-1.4a5.5 5.5 0 0 1 11 0V20M16 5.2a3.2 3.2 0 0 1 0 6.1M17 14a5 5 0 0 1 3.5 4.8V20" /></>;
            case "/admin/rbac/roles":
                return <><path d="M12 3 20 6v5c0 5-3.4 8.2-8 10-4.6-1.8-8-5-8-10V6l8-3Z" /><path d="M9 12h6M12 9v6" /></>;
            default:
                return <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3 2M4 4l2 2" /></>;
        }
    })();

    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0">
            {icon}
        </svg>
    );
}

const routePermissions: {
    path: string;
    permission: string;
}[] = [
    {
        path: "/admin/products",
        permission: "products.view",
    },
    {
        path: "/admin/categories",
        permission: "categories.view",
    },
    {
        path: "/admin/orders",
        permission: "orders.view",
    },
    {
        path: "/admin/orders/validation",
        permission: "orders.validate",
    },
    {
        path: "/admin/appointments",
        permission: "appointments.view",
    },
    {
        path: "/admin/customers",
        permission: "customers.view",
    },
    {
        path: "/admin/rbac/users",
        permission: "users.roles.view",
    },
    {
        path: "/admin/rbac/roles",
        permission: "roles.view",
    },
    {
        path: "/admin/rbac/audit-logs",
        permission: "audit_logs.view",
    },
    {
        path: "/admin/rbac/permissions",
        permission: "permissions.view",
    },
];

export default function AdminLayout({
    children,
}: {
    children: ReactNode;
}) {
    const pathname = usePathname();
    const router = useRouter();

    const isLoginPage = pathname === "/admin/login";

    const [checking, setChecking] = useState(!isLoginPage);
    const [authorized, setAuthorized] = useState(isLoginPage);
    const [isSuperuser, setIsSuperuser] = useState(false);
    const [permissions, setPermissions] = useState<string[]>([]);
    const [permissionError, setPermissionError] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [sidebarPanel, setSidebarPanel] = useState<"profile" | "notifications" | null>(null);
    const sidebarActionsRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!sidebarPanel) return;

        const closeOnOutsideClick = (event: MouseEvent) => {
            if (!sidebarActionsRef.current?.contains(event.target as Node)) {
                setSidebarPanel(null);
            }
        };
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") setSidebarPanel(null);
        };

        document.addEventListener("mousedown", closeOnOutsideClick);
        document.addEventListener("keydown", closeOnEscape);
        return () => {
            document.removeEventListener("mousedown", closeOnOutsideClick);
            document.removeEventListener("keydown", closeOnEscape);
        };
    }, [sidebarPanel]);
    // =====================================================
    // ADMIN AUTHENTICATION AND PERMISSION VERIFICATION
    // =====================================================

    useEffect(() => {
        if (isLoginPage) {
            return;
        }

        let active = true;

        async function verifyAdmin() {
            setChecking(true);
            setAuthorized(false);
            setPermissionError(false);

            const token = localStorage.getItem(ADMIN_ACCESS_KEY);

            if (!token || isTokenExpired(token)) {
                clearAdminSession(false);
                router.replace("/admin/login");
                return;
            }

            try {
                // Verify admin JWT and retrieve RBAC permissions.
                // Do not use /auth/profile/ because that is the
                // customer profile endpoint.

                const permissionResponse = await fetch(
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

                if (
                    permissionResponse.status === 401 ||
                    permissionResponse.status === 403
                ) {
                    throw new Error("Session expired.");
                }

                if (!permissionResponse.ok) {
                    throw new Error(
                        "Unable to retrieve your account permissions."
                    );
                }

                const permissionData: PermissionResponse =
                    await permissionResponse.json();

                if (
                    !Array.isArray(permissionData.permissions)
                ) {
                    throw new Error(
                        "Invalid permissions response."
                    );
                }

                const superuser = Boolean(
                    permissionData.is_superuser
                );

                if (active) {
                    setIsSuperuser(superuser);

                    setPermissions(
                        superuser
                            ? ["*"]
                            : permissionData.permissions
                    );

                    setAuthorized(true);
                    setChecking(false);
                }
            } catch (error) {
                if (!active) return;

                const message =
                    error instanceof Error ? error.message : "";

                if (message === "Session expired.") {
                    localStorage.removeItem(
                        "awardscentral_admin_access"
                    );

                    localStorage.removeItem(
                        "awardscentral_admin_refresh"
                    );

                    router.replace("/admin/login");
                    return;
                }

                setPermissionError(true);
                setPermissions([]);
                setAuthorized(true);
                setChecking(false);
            }
        }

        verifyAdmin();

        return () => {
            active = false;
        };
    }, [pathname, isLoginPage, router]);

    // =====================================================
    // PERMISSION CHECKING
    // =====================================================

    const hasPermission = useCallback((permission: string) => {
        return (
            isSuperuser ||
            permissions.includes("*") ||
            permissions.includes(permission)
        );
    }, [isSuperuser, permissions]);

    const visibleNavigation = useMemo(() => {
        return navigation.filter((item) =>
            hasPermission(item.permission) ||
            Boolean(item.alternatePermission && hasPermission(item.alternatePermission)) ||
            Boolean(item.additionalPermissions?.some(hasPermission))
        );
    }, [hasPermission]);

    const requiredPermission = useMemo(() => {
        const matchingRoute = [...routePermissions]
            .sort((a, b) => b.path.length - a.path.length)
            .find(
                (item) =>
                    pathname === item.path ||
                    pathname.startsWith(`${item.path}/`)
            );

        if (pathname === "/admin") {
            return "dashboard.view";
        }

        return matchingRoute?.permission ?? null;
    }, [pathname]);

    const canAccessCurrentPage =
        !requiredPermission ||
        hasPermission(requiredPermission) ||
        ((requiredPermission === "orders.validate" || requiredPermission === "orders.view") &&
            (hasPermission("orders.manage") || hasPermission("orders.validate") || hasPermission("orders.view")));

    // =====================================================
    // ADMIN LOGOUT
    // =====================================================

    const handleLogout = useCallback(() => {
        clearAdminSession(false);
        router.replace("/admin/login");
    }, [router]);

    // Auto-logout admin when token expires (timer, tab focus, or 401 from any admin service)
    useEffect(() => {
        if (isLoginPage || !authorized) return;

        const onExpired = () => {
            handleLogout();
        };

        window.addEventListener(ADMIN_AUTH_EXPIRED_EVENT, onExpired);

        const checkExpiryOnFocus = () => {
            const token = localStorage.getItem(ADMIN_ACCESS_KEY);
            if (!token || isTokenExpired(token)) {
                handleLogout();
            }
        };

        window.addEventListener("focus", checkExpiryOnFocus);
        document.addEventListener("visibilitychange", checkExpiryOnFocus);

        const token = localStorage.getItem(ADMIN_ACCESS_KEY);
        const expMs = parseJwtExpirationMs(token);
        let timerId: number | undefined;

        if (expMs !== null) {
            const delay = Math.max(0, expMs - Date.now());
            const clampedDelay = Math.min(delay, 2_147_483_647);
            timerId = window.setTimeout(() => {
                const latestToken = localStorage.getItem(ADMIN_ACCESS_KEY);
                if (!latestToken || isTokenExpired(latestToken)) {
                    handleLogout();
                }
            }, clampedDelay);
        }

        return () => {
            window.removeEventListener(ADMIN_AUTH_EXPIRED_EVENT, onExpired);
            window.removeEventListener("focus", checkExpiryOnFocus);
            document.removeEventListener(
                "visibilitychange",
                checkExpiryOnFocus
            );
            if (timerId !== undefined) {
                window.clearTimeout(timerId);
            }
        };
    }, [isLoginPage, authorized, handleLogout]);

    // =====================================================
    // LOGIN PAGE
    // =====================================================

    if (isLoginPage) {
        return <>{children}</>;
    }

    // =====================================================
    // AUTHENTICATION LOADING
    // =====================================================

    if (checking || !authorized) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#111111] text-white">
                <div className="text-center">
                    <div className="w-10 h-10 border-4 border-[#D4AF37] border-t-transparent rounded-full animate-spin mx-auto mb-4" />

                    <p className="text-sm text-gray-300">
                        Verifying administrator access...
                    </p>
                </div>
            </div>
        );
    }

    // =====================================================
    // PERMISSION ERROR
    // =====================================================

    if (permissionError) {
        return (
            <div className="admin-shell min-h-screen flex items-center justify-center bg-[#141414] p-6">
                <div className="max-w-md w-full bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
                    <h2 className="text-xl font-bold text-gray-900 mb-3">
                        Unable to Verify Permissions
                    </h2>

                    <p className="text-sm text-gray-500 mb-6">
                        Your account permissions could not be loaded.
                        Please try again or contact your administrator.
                    </p>

                    <Button
                        onClick={() => window.location.reload()}
                        className="rounded-lg bg-[#171717] px-5 py-3 text-sm font-semibold text-white hover:bg-black"
                    >
                        Try Again
                    </Button>

                    <Button
                        onClick={handleLogout}
                        className="block w-full mt-4 text-sm text-red-500 hover:text-red-700"
                    >
                        Sign Out
                    </Button>
                </div>
            </div>
        );
    }

    // =====================================================
    // ADMIN LAYOUT
    // =====================================================

    return (
        <div className="admin-shell min-h-screen bg-[#141414] text-[#f2f2f0] flex">

            {sidebarOpen && (
                <Button
                    type="button"
                    variant="subtle"
                    aria-label="Close navigation"
                    onClick={() => setSidebarOpen(false)}
                    className="fixed inset-0 z-30 h-screen w-screen border-0 bg-black/60 lg:hidden"
                />
            )}

            {/* SIDEBAR */}
            <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-white/[0.08] bg-[#10100f] text-white shadow-2xl shadow-black/20 transition-all duration-200 lg:translate-x-0 lg:shadow-none ${sidebarCollapsed ? "lg:w-[4.5rem]" : "lg:w-64"} ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
                <div className={`flex h-16 shrink-0 items-center border-b border-white/[0.08] ${sidebarCollapsed ? "justify-center px-2 lg:px-0" : "justify-between px-4"}`}>
                    <div className="flex min-w-0 items-center">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#f4d484] to-[#b88b35] text-xs font-bold text-[#17130b] shadow-[0_4px_18px_rgba(212,175,55,0.16)]" title="Awards Central">AC</div>
                        <div className={`ml-3 min-w-0 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
                            <h1 className="truncate text-xs font-semibold tracking-[0.06em]">Awards Central</h1>
                            <p className="mt-0.5 text-[9px] tracking-[0.16em] text-[#c6a15b]">ADMIN PANEL</p>
                        </div>
                    </div>
                    <Button type="button" variant="subtle" size="icon" aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} aria-pressed={sidebarCollapsed} onClick={() => setSidebarCollapsed((collapsed) => !collapsed)} className="hidden h-8 w-8 shrink-0 text-[#8c8c87] hover:bg-white/[0.06] hover:text-white lg:inline-flex">
                        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={`h-4 w-4 transition-transform ${sidebarCollapsed ? "rotate-180" : ""}`}><rect x="2.75" y="3.25" width="14.5" height="13.5" rx="2" /><path d="M7.5 3.5v13" /></svg>
                    </Button>
                </div>
                <div className={`min-h-0 flex-1 overflow-y-auto py-5 ${sidebarCollapsed ? "px-2" : "px-3"}`}>
                    <p className={`mb-3 px-3 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#777773] ${sidebarCollapsed ? "lg:hidden" : ""}`}>Workspace</p>
                    <nav className="space-y-1" aria-label="Admin navigation">
                        {visibleNavigation.map((item) => {
                            const active = item.href === "/admin" ? pathname === "/admin" : pathname === item.href || pathname.startsWith(`${item.href}/`);
                            return (
                                <Link key={item.href} onClick={() => setSidebarOpen(false)} aria-current={active ? "page" : undefined} aria-label={sidebarCollapsed ? item.label : undefined} title={sidebarCollapsed ? item.label : undefined} href={item.href}
                                    className={`group flex items-center rounded-lg py-2.5 text-[12px] transition-colors ${sidebarCollapsed ? "justify-center px-2 lg:border-l-0" : "gap-3 border-l-2 px-3"} ${active ? "border-[#d8b45c] bg-[#24231f] font-semibold text-[#f3d995]" : "border-transparent text-[#aaa9a4] hover:bg-white/[0.05] hover:text-white"}`}>
                                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center ${active ? "text-[#e5c77d]" : "text-[#858580] group-hover:text-[#d8b45c]"}`}><NavigationIcon href={item.href} /></span>
                                    <span className={`truncate ${sidebarCollapsed ? "lg:hidden" : ""}`}>{item.label}</span>
                                </Link>
                            );
                        })}
                    </nav>
                </div>
                <div ref={sidebarActionsRef} className={`relative shrink-0 border-t border-white/[0.08] p-3 ${sidebarCollapsed ? "lg:px-[3px]" : ""}`}>
                    <div className={`flex items-center gap-1.5 ${sidebarCollapsed ? "lg:justify-center lg:gap-0.5" : ""}`}>
                        <Button type="button" variant="subtle" aria-haspopup="menu" aria-expanded={sidebarPanel === "profile"} aria-label="Admin profile menu" title={sidebarCollapsed ? "Admin profile" : undefined} onClick={() => setSidebarPanel((panel) => panel === "profile" ? null : "profile")} className={`flex h-10 min-w-0 items-center rounded-lg border border-transparent text-left text-[#d5d5d0] hover:border-white/[0.08] hover:bg-white/[0.05] ${sidebarCollapsed ? "lg:h-8 lg:w-8 lg:flex-none lg:justify-center lg:p-0" : "flex-1 gap-2 px-2"}`}>
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#d8b45c]/25 bg-[#28251d] text-[10px] font-semibold text-[#e5c77d]">{isSuperuser ? "S" : "A"}</span>
                            <span className={`min-w-0 flex-1 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
                                <span className="block truncate text-[11px] font-medium text-[#e1e1dc]">Admin account</span>
                                <span className="mt-0.5 block truncate text-[10px] text-[#777773]">{isSuperuser ? "Super User" : "Administrator"}</span>
                            </span>
                            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={`h-3.5 w-3.5 shrink-0 transition-transform ${sidebarPanel === "profile" ? "rotate-180" : ""} ${sidebarCollapsed ? "lg:hidden" : ""}`}><path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                        </Button>
                        <Button type="button" variant="subtle" size="icon" aria-label="Notifications" title="Notifications" aria-haspopup="dialog" aria-expanded={sidebarPanel === "notifications"} onClick={() => setSidebarPanel((panel) => panel === "notifications" ? null : "notifications")} className="h-8 w-8 shrink-0 rounded-lg text-[#999994] hover:bg-white/[0.06] hover:text-white">
                            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" className="h-4 w-4"><path d="M15.5 7.5a5.5 5.5 0 0 0-11 0c0 6-2 6-2 7.5h15c0-1.5-2-1.5-2-7.5ZM8 17h4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                        </Button>
                    </div>

                    {sidebarPanel === "profile" && (
                        <div role="menu" className={`absolute bottom-full left-3 right-3 z-50 mb-2 overflow-hidden rounded-xl border border-white/[0.1] bg-[#191918] p-1.5 shadow-2xl shadow-black/40 ${sidebarCollapsed ? "lg:left-[calc(100%+0.5rem)] lg:right-auto lg:bottom-0 lg:mb-0 lg:w-56" : ""}`}>
                            <div className="border-b border-white/[0.08] px-3 py-2.5">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#777773]">Signed in as</p>
                                <p className="mt-1 text-xs font-medium text-[#e8e8e4]">{isSuperuser ? "Super User" : "Administrator"}</p>
                            </div>
                            <Button type="button" role="menuitem" variant="subtle" onClick={() => { setSidebarPanel(null); handleLogout(); }} className="mt-1 flex w-full justify-start gap-2 rounded-lg px-3 py-2.5 text-xs text-[#c9c9c4] hover:bg-red-500/10 hover:text-red-300">
                                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-4 w-4"><path d="M10 17l5-5-5-5M15 12H3m9-8h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                                Sign out
                            </Button>
                        </div>
                    )}
                    {sidebarPanel === "notifications" && (
                        <div role="dialog" aria-label="Notifications" className={`absolute bottom-full left-3 right-3 z-50 mb-2 rounded-xl border border-white/[0.1] bg-[#191918] p-4 shadow-2xl shadow-black/40 ${sidebarCollapsed ? "lg:left-[calc(100%+0.5rem)] lg:right-auto lg:bottom-0 lg:mb-0 lg:w-64" : ""}`}>
                            <p className="text-xs font-semibold text-[#e8e8e4]">Notifications</p>
                            <p className="mt-2 text-[11px] leading-relaxed text-[#8d8d88]">You’re all caught up. New updates will appear here.</p>
                        </div>
                    )}

                    <Link href="/" onClick={() => setSidebarOpen(false)} aria-label="View storefront" title={sidebarCollapsed ? "View storefront" : undefined} className={`mt-2 flex items-center rounded-lg py-2 text-[11px] text-[#999994] transition hover:bg-white/[0.05] hover:text-white ${sidebarCollapsed ? "justify-center px-2 lg:px-0" : "gap-2.5 px-2.5"}`}>
                        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" className="h-4 w-4 shrink-0"><path d="M3 9.5 10 4l7 5.5v6.25A1.25 1.25 0 0 1 15.75 17H4.25A1.25 1.25 0 0 1 3 15.75V9.5Z" /><path d="M7.5 17v-5h5v5" /></svg>
                        <span className={sidebarCollapsed ? "lg:hidden" : ""}>View storefront</span>
                    </Link>
                </div>
            </aside>
            {/* MAIN CONTENT */}
            <div className={`ml-0 min-w-0 flex-1 transition-[margin] duration-200 ${sidebarCollapsed ? "lg:ml-[4.5rem]" : "lg:ml-64"}`}>

                <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/[0.08] bg-[#141414]/95 px-4 backdrop-blur-xl sm:px-5 lg:px-8">
                    <div className="flex min-w-0 items-center gap-3">
                        <Button
                            type="button"
                            variant="subtle"
                            size="icon"
                            aria-label="Open navigation"
                            aria-expanded={sidebarOpen}
                            onClick={() => setSidebarOpen((open) => !open)}
                            className="shrink-0 text-[#c4c4bf] hover:bg-white/[0.06] lg:hidden"
                        >
                            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-5 w-5"><path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" /></svg>
                        </Button>
                        <div className="min-w-0">
                        <p className="hidden text-[9px] font-medium uppercase tracking-[0.16em] text-[#777773] sm:block">
                            Awards Central <span className="px-1.5 text-[#555550]">/</span> Admin
                        </p>

                        <h2 className="truncate text-sm font-semibold capitalize text-[#f2f2f0] sm:mt-0.5">
                            {pathname === "/admin"
                                ? "Dashboard"
                                : pathname.startsWith("/admin/products/add")
                                ? "Add Product"
                                : pathname.startsWith("/admin/products")
                                ? "Product Management"
                                : pathname
                                      .split("/")
                                      .pop()
                                      ?.replaceAll("-", " ")}
                        </h2>
                        </div>
                    </div>

                </header>

                <main className="min-h-[calc(100vh-4rem)] bg-[#141414] p-5 lg:p-8">
                    {canAccessCurrentPage ? (
                        children
                    ) : (
                        <div className="min-h-[60vh] flex items-center justify-center">
                            <div className="max-w-md text-center bg-[#191918] border border-white/[0.08] rounded-xl p-8 shadow-sm">
                                <div className="text-4xl mb-4">
                                    <span aria-hidden="true">ðŸ”’</span>
                                </div>

                                <h2 className="text-xl font-bold text-[#f2f2f0] mb-2">
                                    Access Denied
                                </h2>

                                <p className="text-sm text-[#a2a29d] mb-6">
                                    You do not have permission to access
                                    this page. Please contact your
                                    administrator if you need access.
                                </p>

                                <Link
                                    href="/admin"
                                    className="inline-block rounded-lg bg-[#171717] px-5 py-3 text-sm font-semibold text-white hover:bg-black"
                                >
                                    Back to Dashboard
                                </Link>
                            </div>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
