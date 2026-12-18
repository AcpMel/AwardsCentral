"use client";
import Button from "@/components/ui/Button";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useRBACPermissions } from "../../hooks/useRBACPermissions";
import ExportCsvButton from "@/components/admin/ExportCsvButton";
import AdminPageActions from "@/components/admin/AdminPageActions";
import { AdminPageSkeleton, CardGridSkeleton } from "@/components/ui/Skeleton";
import { showNotificationModal } from "@/components/ui/NotificationModalProvider";
import { rbacService } from "../rbacService";
import type {
    CreateRolePayload,
    RBACPermission,
    RBACRole,
} from "../types";

type RoleFormData = {
    name: string;
    code: string;
    description: string;
    permission_ids: number[];
};

const EMPTY_FORM: RoleFormData = {
    name: "",
    code: "",
    description: "",
    permission_ids: [],
};

function formatName(value: string) {
    return value
        .replace(/[_-]/g, " ")
        .replace(/\b\w/g, (character) => character.toUpperCase());
}

function slugifyCode(value: string) {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

function getPageViewPermission(
    pagePermissions: RBACPermission[]
): RBACPermission | undefined {
    return (
        pagePermissions.find(
            (p) => p.action.toLowerCase() === "view"
        ) ||
        pagePermissions.find((p) =>
            p.action.toLowerCase().endsWith("_view")
        ) ||
        pagePermissions[0]
    );
}

function ToggleSwitch({
    checked,
    onChange,
    disabled = false,
}: {
    checked: boolean;
    onChange: () => void;
    disabled?: boolean;
}) {
    return (
        <Button
            type="button"
            role="switch"
            aria-checked={checked}
            disabled={disabled}
            onClick={onChange}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-transparent transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40 ${
                checked ? "bg-[#171717]" : "bg-gray-300"
            } disabled:cursor-not-allowed disabled:opacity-50`}
        >
            <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${
                    checked ? "translate-x-5" : "translate-x-0"
                }`}
            />
        </Button>
    );
}

export default function RolesPage() {
    const { hasPermission, isSuperuser, loading: permissionsLoading } = useRBACPermissions();
    const canViewRoles = isSuperuser || hasPermission("roles.view");
    const canManageRoles = isSuperuser || hasPermission("roles.manage");

    const [roles, setRoles] = useState<RBACRole[]>([]);
    const [permissions, setPermissions] = useState<RBACPermission[]>([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [search, setSearch] = useState("");
    const [permSearch, setPermSearch] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [showModal, setShowModal] = useState(false);
    const [editingRole, setEditingRole] = useState<RBACRole | null>(null);
    const [codeEditedManually, setCodeEditedManually] = useState(false);
    const [deletingRole, setDeletingRole] = useState<RBACRole | null>(null);

    const [form, setForm] = useState<RoleFormData>(EMPTY_FORM);
    const [formError, setFormError] = useState("");

    const fetchData = useCallback(async () => {
        if (!canViewRoles) return;

        try {
            const [rolesData, permissionsData] = await Promise.all([
                rbacService.getRoles(),
                rbacService.getPermissions(),
            ]);

            setRoles(Array.isArray(rolesData) ? rolesData : []);
            setPermissions(
                Array.isArray(permissionsData) ? permissionsData : []
            );
            setError("");
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Failed to load roles and permissions."
            );
        } finally {
            setLoading(false);
        }
    }, [canViewRoles]);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");
        await fetchData();
    }, [fetchData]);

    useEffect(() => {
        if (permissionsLoading) return;
        let cancelled = false;
        (async () => {
            if (!cancelled) {
                await fetchData();
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [permissionsLoading, fetchData]);

    const filteredRoles = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) return roles;
        return roles.filter(
            (r) =>
                r.name.toLowerCase().includes(term) ||
                r.code.toLowerCase().includes(term) ||
                (r.description || "").toLowerCase().includes(term)
        );
    }, [roles, search]);

    const permissionGroups = useMemo(() => {
        const term = permSearch.trim().toLowerCase();
        return permissions.reduce<Record<string, RBACPermission[]>>(
            (groups, permission) => {
                if (
                    term &&
                    !permission.name.toLowerCase().includes(term) &&
                    !permission.code.toLowerCase().includes(term) &&
                    !permission.page.toLowerCase().includes(term)
                ) {
                    return groups;
                }

                const page = permission.page || "other";
                if (!groups[page]) {
                    groups[page] = [];
                }
                groups[page].push(permission);
                return groups;
            },
            {}
        );
    }, [permissions, permSearch]);

    const openCreateModal = () => {
        setEditingRole(null);
        setForm(EMPTY_FORM);
        setCodeEditedManually(false);
        setPermSearch("");
        setFormError("");
        setShowModal(true);
    };

    const openEditModal = (role: RBACRole) => {
        if (role.is_system && !isSuperuser) return;

        setEditingRole(role);
        setForm({
            name: role.name,
            code: role.code,
            description: role.description || "",
            permission_ids: (role.permissions || []).map((p) => p.id),
        });
        setCodeEditedManually(true);
        setPermSearch("");
        setFormError("");
        setShowModal(true);
    };

    const closeModal = () => {
        if (saving) return;
        setShowModal(false);
        setEditingRole(null);
        setForm(EMPTY_FORM);
        setFormError("");
    };

    const handleNameChange = (name: string) => {
        setForm((prev) => ({
            ...prev,
            name,
            code:
                !editingRole && !codeEditedManually
                    ? slugifyCode(name)
                    : prev.code,
        }));
    };

    const isSelected = (permissionId: number) =>
        form.permission_ids.includes(permissionId);

    const togglePermission = (
        permission: RBACPermission,
        pagePermissions: RBACPermission[]
    ) => {
        setForm((previous) => {
            const exists = previous.permission_ids.includes(permission.id);
            let nextIds = exists
                ? previous.permission_ids.filter((id) => id !== permission.id)
                : [...previous.permission_ids, permission.id];

            const viewPerm = getPageViewPermission(pagePermissions);
            if (viewPerm && permission.id === viewPerm.id && exists) {
                const pageIds = pagePermissions.map((p) => p.id);
                nextIds = nextIds.filter((id) => !pageIds.includes(id));
            } else if (viewPerm && permission.id !== viewPerm.id && !exists) {
                nextIds = Array.from(new Set([...nextIds, viewPerm.id]));
            }

            return {
                ...previous,
                permission_ids: nextIds,
            };
        });
    };

    const togglePageAccess = (pagePermissions: RBACPermission[]) => {
        const viewPermission = getPageViewPermission(pagePermissions);
        if (!viewPermission) return;

        const anySelected = pagePermissions.some((p) =>
            form.permission_ids.includes(p.id)
        );

        setForm((previous) => {
            const pageIds = pagePermissions.map((p) => p.id);
            if (anySelected) {
                return {
                    ...previous,
                    permission_ids: previous.permission_ids.filter(
                        (id) => !pageIds.includes(id)
                    ),
                };
            }
            return {
                ...previous,
                permission_ids: Array.from(
                    new Set([...previous.permission_ids, viewPermission.id])
                ),
            };
        });

        setFormError("");
    };

    const setPagePermissionsAll = (
        pagePermissions: RBACPermission[],
        selectAll: boolean
    ) => {
        const pageIds = pagePermissions.map((p) => p.id);
        setForm((prev) => ({
            ...prev,
            permission_ids: selectAll
                ? Array.from(new Set([...prev.permission_ids, ...pageIds]))
                : prev.permission_ids.filter((id) => !pageIds.includes(id)),
        }));
    };

    const handleSave = async () => {
        setFormError("");

        if (!form.name.trim()) {
            setFormError("Role name is required.");
            return;
        }
        if (!form.code.trim()) {
            setFormError("Role code is required.");
            return;
        }

        setSaving(true);
        try {
            const payload: CreateRolePayload = {
                name: form.name.trim(),
                code: slugifyCode(form.code),
                description: form.description.trim(),
                permission_ids: form.permission_ids,
            };

            if (editingRole) {
                await rbacService.updateRole(editingRole.id, payload);
                const msg = `Role "${payload.name}" updated successfully.`;
                setSuccess(msg);
                showNotificationModal({
                    tone: "success",
                    title: "Role Updated",
                    message: msg,
                });
            } else {
                await rbacService.createRole(payload);
                const msg = `Role "${payload.name}" created successfully.`;
                setSuccess(msg);
                showNotificationModal({
                    tone: "success",
                    title: "Role Created",
                    message: msg,
                });
            }

            setShowModal(false);
            setEditingRole(null);
            setForm(EMPTY_FORM);
            await loadData();
        } catch (err) {
            setFormError(
                err instanceof Error ? err.message : "Failed to save role."
            );
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!deletingRole || deletingRole.is_system) return;

        setSaving(true);
        setError("");
        try {
            await rbacService.deleteRole(deletingRole.id);
            const delMsg = `Deleted role "${deletingRole.name}".`;
            setSuccess(delMsg);
            showNotificationModal({
                tone: "success",
                title: "Role Deleted",
                message: delMsg,
            });
            setDeletingRole(null);
            await loadData();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to delete role."
            );
        } finally {
            setSaving(false);
        }
    };

    if (permissionsLoading) {
        return <AdminPageSkeleton statsCount={3} rows={4} />;
    }

    if (!canViewRoles) {
        return (
            <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
                <h2 className="text-lg font-bold text-gray-900">
                    Access Denied
                </h2>
                <p className="mt-2 text-sm text-gray-500">
                    You need the <code>roles.view</code> permission to view roles and permissions.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <header className="flex flex-col gap-5 border-b border-gray-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#a17a2b]">Access management</p>
                    <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-950">Roles &amp; Permissions</h1>
                    <p className="mt-1 max-w-2xl text-sm leading-6 text-gray-500">Define administrator roles and control which pages and actions each role can access.</p>
                </div>
                <AdminPageActions>
                    <ExportCsvButton filename="rbac-roles" rows={filteredRoles} columns={[
                        { header: "Role", value: (role) => role.name },
                        { header: "Code", value: (role) => role.code },
                        { header: "Type", value: (role) => role.is_system ? "System" : "Custom" },
                        { header: "Users", value: (role) => role.user_count },
                        { header: "Permissions", value: (role) => role.permissions?.map((permission) => permission.code).join("; ") || "None" },
                        { header: "Description", value: (role) => role.description },
                    ]} />
                    <Link href="/admin/rbac/users" className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:border-amber-300 hover:bg-amber-50">Manage Users</Link>
                    {canManageRoles && <Button type="button" onClick={openCreateModal} className="rounded-lg bg-gradient-to-r from-[#C6A15B] to-[#E6C77E] px-4 py-2.5 text-sm font-bold text-[#171717] shadow-sm transition hover:from-[#D4AF37] hover:to-[#F0D58F]">+ Create New Role</Button>}
                </AdminPageActions>
            </header>

            {/* STATS */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Total Roles
                    </p>
                    <p className="mt-2 text-2xl font-bold text-gray-900">
                        {roles.length}
                    </p>
                </div>
                <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Custom Roles
                    </p>
                    <p className="mt-2 text-2xl font-bold text-gray-900">
                        {roles.filter((r) => !r.is_system).length}
                    </p>
                </div>
                <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Available Permissions
                    </p>
                    <p className="mt-2 text-2xl font-bold text-gray-900">
                        {permissions.length}
                    </p>
                </div>
            </div>

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}
            {success && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    {success}
                </div>
            )}

            {/* SEARCH */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4">
                <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search roles by name, code, or description..."
                    className="w-full max-w-md rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#D4AF37]"
                />
                <span className="text-xs text-gray-500">
                    Showing {filteredRoles.length} of {roles.length} roles
                </span>
            </div>

            {/* ROLES GRID */}
            {loading ? (
                <CardGridSkeleton count={6} columnsClass="grid-cols-1 lg:grid-cols-2" cardHeightClass="h-52" />
            ) : filteredRoles.length === 0 ? (
                <div className="rounded-xl border border-gray-200 bg-white p-12 text-center text-sm text-gray-500">
                    No roles found.
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {filteredRoles.map((role) => (
                        <div
                            key={role.id}
                            className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
                        >
                            <div>
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h2 className="text-lg font-bold text-gray-900">
                                                {role.name}
                                            </h2>
                                            <span className="rounded bg-gray-100 px-2 py-0.5 font-mono text-[11px] text-gray-600">
                                                {role.code}
                                            </span>
                                            {role.is_system && (
                                                <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-[10px] font-semibold text-purple-800">
                                                    System Role
                                                </span>
                                            )}
                                        </div>
                                        <p className="mt-1 text-xs text-gray-500">
                                            {role.description ||
                                                "No description provided."}
                                        </p>
                                    </div>

                                    <div className="text-right text-xs">
                                        <p className="font-semibold text-gray-900">
                                            {role.user_count ?? 0} user(s)
                                        </p>
                                        <p className="text-gray-500">
                                            {role.permissions?.length ?? 0}{" "}
                                            permission(s)
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-4 flex flex-wrap gap-1.5">
                                    {(role.permissions || []).length === 0 ? (
                                        <span className="text-xs text-gray-400">
                                            No permissions assigned
                                        </span>
                                    ) : (
                                        <>
                                            {(role.permissions || [])
                                                .slice(0, 6)
                                                .map((perm) => (
                                                    <span
                                                        key={perm.id}
                                                        className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-900"
                                                    >
                                                        {perm.code}
                                                    </span>
                                                ))}
                                            {(role.permissions || []).length >
                                                6 && (
                                                <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-medium text-gray-600">
                                                    +
                                                    {role.permissions.length -
                                                        6}{" "}
                                                    more
                                                </span>
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>

                            {canManageRoles && (
                                <div className="mt-5 flex items-center justify-end gap-2 border-t border-gray-100 pt-3">
                                    {role.is_system && !isSuperuser ? (
                                        <span className="text-xs text-gray-400">
                                            System roles cannot be edited
                                        </span>
                                    ) : (
                                        <>
                                            <Button
                                                type="button"
                                                onClick={() =>
                                                    openEditModal(role)
                                                }
                                                className="rounded-lg border border-gray-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                                            >
                                                Edit Permissions
                                            </Button>
                                            {!role.is_system && (
                                                <Button
                                                    type="button"
                                                    onClick={() =>
                                                        setDeletingRole(role)
                                                    }
                                                    className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                                                >
                                                    Delete
                                                </Button>
                                            )}
                                        </>
                                    )}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* CREATE / EDIT ROLE MODAL */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4">
                    <div className="my-8 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50 px-6 py-4">
                            <div>
                                <h2 className="text-lg font-bold text-gray-900">
                                    {editingRole
                                        ? `Edit Role: ${editingRole.name}`
                                        : "Create New Role"}
                                </h2>
                                <p className="mt-0.5 text-xs text-gray-500">
                                    Configure role metadata and toggle permissions per admin section.
                                </p>
                            </div>
                            <Button
                                type="button"
                                onClick={closeModal}
                                className="rounded-lg px-2.5 py-1 text-sm text-gray-500 hover:bg-gray-200"
                            >
                                ✕
                            </Button>
                        </div>

                        <div className="flex-1 space-y-5 overflow-y-auto p-6">
                            {formError && (
                                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                                    {formError}
                                </div>
                            )}

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-gray-700">
                                        Role Name
                                    </label>
                                    <input
                                        type="text"
                                        value={form.name}
                                        onChange={(e) =>
                                            handleNameChange(e.target.value)
                                        }
                                        placeholder="e.g. Order Manager"
                                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#D4AF37]"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-gray-700">
                                        Role Code (Slug)
                                    </label>
                                    <input
                                        type="text"
                                        value={form.code}
                                        onChange={(e) => {
                                            setCodeEditedManually(true);
                                            setForm((prev) => ({
                                                ...prev,
                                                code: e.target.value,
                                            }));
                                        }}
                                        placeholder="e.g. order-manager"
                                        className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm outline-none focus:border-[#D4AF37]"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-gray-700">
                                    Description
                                </label>
                                <textarea
                                    rows={2}
                                    value={form.description}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            description: e.target.value,
                                        }))
                                    }
                                    placeholder="Describe what this role is responsible for..."
                                    className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-[#D4AF37]"
                                />
                            </div>

                            {/* PERMISSIONS TOOLBAR */}
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4">
                                <div>
                                    <h3 className="text-sm font-bold text-gray-900">
                                        Permissions ({form.permission_ids.length}{" "}
                                        selected)
                                    </h3>
                                    <p className="text-xs text-gray-500">
                                        Toggle page access or individual actions below.
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <input
                                        type="text"
                                        value={permSearch}
                                        onChange={(e) =>
                                            setPermSearch(e.target.value)
                                        }
                                        placeholder="Filter permissions..."
                                        className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs outline-none focus:border-[#D4AF37]"
                                    />
                                    <Button
                                        type="button"
                                        onClick={() =>
                                            setForm((prev) => ({
                                                ...prev,
                                                permission_ids: permissions.map(
                                                    (p) => p.id
                                                ),
                                            }))
                                        }
                                        className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                                    >
                                        Select All
                                    </Button>
                                    <Button
                                        type="button"
                                        onClick={() =>
                                            setForm((prev) => ({
                                                ...prev,
                                                permission_ids: [],
                                            }))
                                        }
                                        className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                                    >
                                        Clear All
                                    </Button>
                                </div>
                            </div>

                            {/* PERMISSION GROUPS */}
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                {Object.entries(permissionGroups).map(
                                    ([page, pagePermissions]) => {
                                        const anyPageEnabled =
                                            pagePermissions.some((p) =>
                                                isSelected(p.id)
                                            );

                                        return (
                                            <div
                                                key={page}
                                                className="rounded-xl border border-gray-200 bg-gray-50/70 p-4"
                                            >
                                                <div className="flex items-center justify-between border-b border-gray-200 pb-3">
                                                    <div>
                                                        <p className="text-sm font-bold text-gray-900">
                                                            {formatName(page)}
                                                        </p>
                                                        <div className="mt-0.5 flex gap-2 text-[11px]">
                                                            <Button
                                                                type="button"
                                                                onClick={() =>
                                                                    setPagePermissionsAll(
                                                                        pagePermissions,
                                                                        true
                                                                    )
                                                                }
                                                                className="font-semibold text-[#9a7622] hover:underline"
                                                            >
                                                                All
                                                            </Button>
                                                            <span className="text-gray-300">
                                                                |
                                                            </span>
                                                            <Button
                                                                type="button"
                                                                onClick={() =>
                                                                    setPagePermissionsAll(
                                                                        pagePermissions,
                                                                        false
                                                                    )
                                                                }
                                                                className="font-semibold text-gray-500 hover:underline"
                                                            >
                                                                None
                                                            </Button>
                                                        </div>
                                                    </div>

                                                    <ToggleSwitch
                                                        checked={anyPageEnabled}
                                                        onChange={() =>
                                                            togglePageAccess(
                                                                pagePermissions
                                                            )
                                                        }
                                                    />
                                                </div>

                                                <div className="mt-3 space-y-2">
                                                    {pagePermissions.map(
                                                        (permission) => {
                                                            const enabled =
                                                                isSelected(
                                                                    permission.id
                                                                );
                                                            const isView =
                                                                permission.action.toLowerCase() ===
                                                                "view";

                                                            return (
                                                                <div
                                                                    key={
                                                                        permission.id
                                                                    }
                                                                    className={`flex items-center justify-between gap-3 rounded-lg border p-2.5 text-xs transition-colors ${
                                                                        enabled
                                                                            ? "border-[#D4AF37]/60 bg-amber-50/30"
                                                                            : "border-gray-200/80 bg-white hover:border-[#D4AF37]"
                                                                    }`}
                                                                >
                                                                    <div className="min-w-0 flex-1">
                                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                                            <span className="font-semibold text-gray-900">
                                                                                {
                                                                                    permission.name
                                                                                }
                                                                            </span>
                                                                            <span
                                                                                className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                                                                                    isView
                                                                                        ? "bg-blue-50 text-blue-700"
                                                                                        : "bg-amber-50 text-[#9a7622]"
                                                                                }`}
                                                                            >
                                                                                {isView
                                                                                    ? "Page"
                                                                                    : "Button"}
                                                                            </span>
                                                                        </div>
                                                                        <span className="mt-0.5 block font-mono text-[10px] text-gray-400">
                                                                            {
                                                                                permission.code
                                                                            }
                                                                        </span>
                                                                    </div>

                                                                    <ToggleSwitch
                                                                        checked={
                                                                            enabled
                                                                        }
                                                                        onChange={() =>
                                                                            togglePermission(
                                                                                permission,
                                                                                pagePermissions
                                                                            )
                                                                        }
                                                                    />
                                                                </div>
                                                            );
                                                        }
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    }
                                )}
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-3 border-t border-gray-200 bg-gray-50 px-6 py-4">
                            <Button
                                type="button"
                                onClick={closeModal}
                                disabled={saving}
                                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                onClick={() => void handleSave()}
                                disabled={saving}
                                className="rounded-lg bg-[#171717] px-5 py-2 text-xs font-semibold text-white hover:bg-[#D4AF37] hover:text-black disabled:opacity-50"
                            >
                                {saving
                                    ? "Saving..."
                                    : editingRole
                                      ? "Save Role Changes"
                                      : "Create Role"}
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* DELETE CONFIRMATION MODAL */}
            {deletingRole && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
                    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
                        <h3 className="text-lg font-bold text-gray-900">
                            Delete Role &ldquo;{deletingRole.name}&rdquo;?
                        </h3>
                        <p className="mt-2 text-sm text-gray-600">
                            Users assigned to this role will lose the permissions granted by it. This action cannot be undone.
                        </p>
                        <div className="mt-6 flex justify-end gap-3">
                            <Button
                                type="button"
                                onClick={() => setDeletingRole(null)}
                                disabled={saving}
                                className="rounded-lg border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                onClick={() => void handleDelete()}
                                disabled={saving}
                                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
                            >
                                {saving ? "Deleting..." : "Delete Role"}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
