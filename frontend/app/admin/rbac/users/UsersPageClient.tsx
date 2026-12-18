
"use client";
import Button from "@/components/ui/Button";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useRBACPermissions } from "../../hooks/useRBACPermissions";
import ExportCsvButton from "@/components/admin/ExportCsvButton";
import AdminPageActions from "@/components/admin/AdminPageActions";
import AdminTablePagination, { useAdminTablePage } from "@/components/admin/AdminTablePagination";
import { AdminPageSkeleton, TableSkeleton } from "@/components/ui/Skeleton";
import { showNotificationModal } from "@/components/ui/NotificationModalProvider";
import { rbacService } from "../rbacService";
import type {
    CreateRolePayload,
    RBACPermission,
    RBACRole,
    RBACUser,
    UserRoleAssignment,
} from "../types";

type AssignmentMap = Record<number, UserRoleAssignment[]>;

type NewRoleForm = {
    name: string;
    code: string;
    description: string;
    permission_ids: number[];
};

const EMPTY_ROLE: NewRoleForm = {
    name: "",
    code: "",
    description: "",
    permission_ids: [],
};

function getUserName(user: RBACUser) {
    if (user.full_name) return user.full_name;

    const fullName = `${user.first_name || ""} ${user.last_name || ""}`.trim();

    return fullName || user.email;
}

function slugifyCode(value: string) {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

export default function UserManagementPage() {
    const { hasPermission, loading: permissionsLoading } =
        useRBACPermissions();

    const canViewUsers = hasPermission("users.roles.view");
    const canManageUsers = hasPermission("users.roles.manage");

    const [users, setUsers] = useState<RBACUser[]>([]);
    const [usersCount, setUsersCount] = useState(0);
    const [userPage, setUserPage] = useState(1);
    const [roles, setRoles] = useState<RBACRole[]>([]);
    const [permissions, setPermissions] = useState<RBACPermission[]>([]);
    const [assignments, setAssignments] = useState<AssignmentMap>({});

    const [selectedUsers, setSelectedUsers] = useState<number[]>([]);
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");

    const [accessFilter, setAccessFilter] = useState<
        "all" | "admin" | "pending"
    >("all");

    const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [showAssignModal, setShowAssignModal] = useState(false);
    const [modalTargetUsers, setModalTargetUsers] = useState<number[]>([]);
    const [selectedRoles, setSelectedRoles] = useState<number[]>([]);

    const [showCreateRole, setShowCreateRole] = useState(false);
    const [newRole, setNewRole] = useState<NewRoleForm>(EMPTY_ROLE);
    const [modalError, setModalError] = useState("");
    const cachedAuxiliaryData = useRef<{
        roles: RBACRole[];
        permissions: RBACPermission[];
        assignments: UserRoleAssignment[];
    } | null>(null);

    useEffect(() => {
        const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
        return () => window.clearTimeout(timer);
    }, [search]);

    // =====================================================
    // FETCH DATA
    // =====================================================

    const fetchData = useCallback(async () => {
        if (!canViewUsers) {
            setLoading(false);
            return;
        }

        try {
            const [usersData, auxiliaryData] = await Promise.all([
                rbacService.getUsers({
                    page: userPage,
                    page_size: 10,
                    search: debouncedSearch,
                    access: accessFilter === "all" ? "" : accessFilter,
                }),
                cachedAuxiliaryData.current
                    ? Promise.resolve(cachedAuxiliaryData.current)
                    : Promise.all([
                          rbacService.getRoles(),
                          rbacService.getPermissions().catch(() => [] as RBACPermission[]),
                          rbacService.getUserRoles().catch(() => [] as UserRoleAssignment[]),
                      ]).then(([roles, permissions, assignments]) => ({ roles, permissions, assignments })),
            ]);
            cachedAuxiliaryData.current = auxiliaryData;
            setUsers(usersData.results);
            setUsersCount(usersData.count);
            setRoles(auxiliaryData.roles);
            setPermissions(auxiliaryData.permissions);

            const assignmentMap: AssignmentMap = {};
            for (const user of usersData.results) {
                assignmentMap[user.id] = [];
            }
            for (const assignment of auxiliaryData.assignments) {
                if (!assignmentMap[assignment.user]) {
                    assignmentMap[assignment.user] = [];
                }
                assignmentMap[assignment.user].push(assignment);
            }

            setAssignments(assignmentMap);
            setError("");
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load user management data."
            );
        } finally {
            setLoading(false);
        }
    }, [canViewUsers, userPage, debouncedSearch, accessFilter]);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");

        await fetchData();
    }, [fetchData]);

    useEffect(() => {
        if (permissionsLoading) return;

        const timer = window.setTimeout(() => {
            void fetchData();
        }, 0);
        return () => window.clearTimeout(timer);
    }, [permissionsLoading, fetchData]);

    // =====================================================
    // FILTERED USERS
    // =====================================================

    const filteredUsers = useMemo(() => {
        const term = search.trim().toLowerCase();

        return users.filter((user) => {
            if (accessFilter === "admin" && !user.is_staff && !user.is_superuser) return false;
            if (accessFilter === "pending" && (user.is_staff || user.is_superuser)) return false;
            if (!term) return true;
            return getUserName(user).toLowerCase().includes(term) || user.email.toLowerCase().includes(term);
        });
    }, [users, search, accessFilter]);
    const userPagination = useAdminTablePage(filteredUsers);

    const permissionGroups = useMemo(() => {
        return permissions.reduce<Record<string, RBACPermission[]>>(
            (groups, permission) => {
                const page = permission.page || "other";

                if (!groups[page]) {
                    groups[page] = [];
                }

                groups[page].push(permission);

                return groups;
            },
            {}
        );
    }, [permissions]);

    const allVisibleSelected =
        userPagination.pageItems.length > 0 &&
        userPagination.pageItems.every((user) => selectedUsers.includes(user.id));

    // =====================================================
    // USER SELECTION
    // =====================================================

    const toggleUser = (userId: number) => {
        setSelectedUsers((previous) =>
            previous.includes(userId)
                ? previous.filter((id) => id !== userId)
                : [...previous, userId]
        );
    };

    const toggleAllUsers = () => {
        if (allVisibleSelected) {
            const visibleIds = userPagination.pageItems.map((user) => user.id);

            setSelectedUsers((previous) =>
                previous.filter((id) => !visibleIds.includes(id))
            );
        } else {
            setSelectedUsers((previous) =>
                Array.from(
                    new Set([
                        ...previous,
                        ...userPagination.pageItems.map((user) => user.id),
                    ])
                )
            );
        }
    };

    // =====================================================
    // ROLE ASSIGNMENT MODAL
    // =====================================================

    const openAssignModalFor = (userIds: number[]) => {
        const eligibleIds = userIds.filter((id) => {
            const user = users.find((item) => item.id === id);

            return user && !user.is_superuser;
        });

        if (eligibleIds.length === 0) {
            setError(
                "Super Users already have unrestricted access and do not need role assignments."
            );

            return;
        }

        setModalTargetUsers(eligibleIds);
        setSelectedRoles([]);
        setNewRole(EMPTY_ROLE);
        setShowCreateRole(false);
        setModalError("");
        setShowAssignModal(true);
    };

    const closeAssignModal = () => {
        if (saving) return;

        setShowAssignModal(false);
        setShowCreateRole(false);
        setModalTargetUsers([]);
        setSelectedRoles([]);
        setNewRole(EMPTY_ROLE);
        setModalError("");
    };

    const toggleRole = (roleId: number) => {
        setSelectedRoles((previous) =>
            previous.includes(roleId)
                ? previous.filter((id) => id !== roleId)
                : [...previous, roleId]
        );
    };

    const togglePermission = (permissionId: number) => {
        setNewRole((previous) => ({
            ...previous,
            permission_ids: previous.permission_ids.includes(permissionId)
                ? previous.permission_ids.filter(
                      (id) => id !== permissionId
                  )
                : [...previous.permission_ids, permissionId],
        }));
    };

    // =====================================================
    // ASSIGN ROLES
    // =====================================================

    const handleAssignSubmit = async () => {
        setModalError("");
        setError("");
        setSuccess("");

        if (modalTargetUsers.length === 0) {
            setModalError("Please select at least one user.");
            return;
        }

        setSaving(true);

        try {
            const roleIdsToAssign = [...selectedRoles];

            if (showCreateRole) {
                if (!newRole.name.trim()) {
                    setModalError("Please enter a role name.");
                    return;
                }

                const payload: CreateRolePayload = {
                    name: newRole.name.trim(),
                    code: slugifyCode(newRole.code || newRole.name),
                    description: newRole.description.trim(),
                    permission_ids: newRole.permission_ids,
                };

                const created = await rbacService.createRole(payload);

                roleIdsToAssign.push(created.id);
            }

            if (roleIdsToAssign.length === 0) {
                setModalError(
                    "Select at least one role or create a new role."
                );

                return;
            }

            let createdCount = 0;

            for (const userId of modalTargetUsers) {
                const existing = assignments[userId] || [];

                for (const roleId of roleIdsToAssign) {
                    if (existing.some((assignment) => assignment.role === roleId)) {
                        continue;
                    }

                    await rbacService.assignRole({
                        user: userId,
                        role: roleId,
                    });

                    createdCount += 1;
                }
            }

            const assignMsg =
                createdCount > 0
                    ? `Assigned ${createdCount} role(s) and enabled admin access.`
                    : "Selected roles were already assigned.";

            setSuccess(assignMsg);

            showNotificationModal({
                tone: "success",
                title: "Roles Assigned",
                message: assignMsg,
            });

            setSelectedUsers([]);
            setShowAssignModal(false);

            await loadData();
        } catch (err) {
            setModalError(
                err instanceof Error
                    ? err.message
                    : "Unable to assign roles."
            );
        } finally {
            setSaving(false);
        }
    };

    // =====================================================
    // REMOVE ROLE ASSIGNMENT
    // =====================================================

    const handleRemoveAssignment = async (
        assignment: UserRoleAssignment,
        userEmail: string
    ) => {
        setError("");
        setSuccess("");

        try {
            await rbacService.removeRoleAssignment(assignment.id);

            const removeMsg = `Removed role "${assignment.role_name || assignment.role}" from ${userEmail}.`;

            setSuccess(removeMsg);

            showNotificationModal({
                tone: "success",
                title: "Role Removed",
                message: removeMsg,
            });

            await loadData();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to remove role assignment."
            );
        }
    };

    // =====================================================
    // ADMIN ACCESS
    // =====================================================

    const handleToggleStaff = async (user: RBACUser) => {
        setUpdatingUserId(user.id);
        setError("");
        setSuccess("");

        try {
            const updated = await rbacService.updateUserAccess(user.id, {
                is_staff: !user.is_staff,
            });

            setUsers((prev) =>
                prev.map((u) =>
                    u.id === user.id ? { ...u, ...updated } : u
                )
            );

            const staffMsg = updated.is_staff
                ? `Granted administration access to ${user.email}.`
                : `Revoked administration access from ${user.email}.`;

            setSuccess(staffMsg);

            showNotificationModal({
                tone: "success",
                title: "Admin Access Updated",
                message: staffMsg,
            });
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to update user access."
            );
        } finally {
            setUpdatingUserId(null);
        }
    };

    // =====================================================
    // SUPERUSER ACCESS
    // =====================================================

    const handleToggleSuperuser = async (user: RBACUser) => {
        const granting = !user.is_superuser;

        const confirmed = window.confirm(
            granting
                ? `Grant Superuser access to ${user.email}? This account will receive unrestricted administrative permissions.`
                : `Revoke Superuser access from ${user.email}?`
        );

        if (!confirmed) return;

        setUpdatingUserId(user.id);
        setError("");
        setSuccess("");

        try {
            const updated = await rbacService.updateUserSuperuser(
                user.id,
                granting
            );

            setUsers((prev) =>
                prev.map((u) =>
                    u.id === user.id ? { ...u, ...updated } : u
                )
            );

            const message = updated.is_superuser
                ? `Granted Superuser access to ${user.email}.`
                : `Revoked Superuser access from ${user.email}.`;

            setSuccess(message);

            showNotificationModal({
                tone: "success",
                title: "Superuser Access Updated",
                message,
            });

            await loadData();
        } catch (err) {
            const message =
                err instanceof Error
                    ? err.message
                    : "Unable to update superuser access.";

            setError(message);

            showNotificationModal({
                tone: "error",
                title: "Superuser Update Failed",
                message,
            });
        } finally {
            setUpdatingUserId(null);
        }
    };

    // =====================================================
    // ACCOUNT STATUS
    // =====================================================

    const handleToggleActive = async (user: RBACUser) => {
        setUpdatingUserId(user.id);
        setError("");
        setSuccess("");

        try {
            const updated = await rbacService.updateUserAccess(user.id, {
                is_active: user.is_active === false,
            });

            setUsers((prev) =>
                prev.map((u) =>
                    u.id === user.id ? { ...u, ...updated } : u
                )
            );

            const activeMsg = updated.is_active
                ? `Activated ${user.email}.`
                : `Deactivated ${user.email}.`;

            setSuccess(activeMsg);

            showNotificationModal({
                tone: "success",
                title: "User Status Updated",
                message: activeMsg,
            });
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to update account status."
            );
        } finally {
            setUpdatingUserId(null);
        }
    };

    // =====================================================
    // STATISTICS
    // =====================================================

    const stats = useMemo(() => {
        const total = users.length;

        const adminEnabled = users.filter(
            (u) => u.is_staff || u.is_superuser
        ).length;

        const superusers = users.filter(
            (u) => u.is_superuser
        ).length;

        const pending = total - adminEnabled;

        return {
            total,
            adminEnabled,
            superusers,
            pending,
        };
    }, [users]);

    const modalUsersList = users.filter((user) =>
        modalTargetUsers.includes(user.id)
    );

    // =====================================================
    // LOADING / ACCESS CONTROL
    // =====================================================

    if (permissionsLoading) {
        return <AdminPageSkeleton statsCount={4} rows={5} />;
    }

    if (!canViewUsers) {
        return (
            <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
                <h2 className="text-lg font-bold text-gray-900">
                    Access Denied
                </h2>

                <p className="mt-2 text-sm text-gray-500">
                    You need the{" "}
                    <code>users.roles.view</code> permission to view
                    administrator users.
                </p>
            </div>
        );
    }

    // =====================================================
    // PAGE
    // =====================================================

    return (
        <div className="space-y-6">
            <header className="flex flex-col gap-5 border-b border-gray-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#a17a2b]">Access management</p>
                    <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-950">Administrator Users &amp; Access Control</h1>
                    <p className="mt-1 max-w-2xl text-sm leading-6 text-gray-500">Review portal accounts, grant administration access, and assign RBAC roles.</p>
                </div>
                <AdminPageActions>
                    <ExportCsvButton filename={`rbac-users-page-${userPage}`} label="Export Page" rows={filteredUsers} columns={[
                        { header: "Name", value: (user) => getUserName(user) },
                        { header: "Email", value: (user) => user.email },
                        { header: "Active", value: (user) => user.is_active ? "Yes" : "No" },
                        { header: "Admin access", value: (user) => user.is_staff || user.is_superuser ? "Yes" : "No" },
                        { header: "Superuser", value: (user) => user.is_superuser ? "Yes" : "No" },
                        { header: "Roles", value: (user) => assignments[user.id]?.map((assignment) => assignment.role_name).filter(Boolean).join("; ") || "None" },
                    ]} />
                    <Link href="/admin/rbac/roles" className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:border-amber-300 hover:bg-amber-50">Manage Roles &amp; Permissions</Link>
                    {canManageUsers && <Button type="button" onClick={() => openAssignModalFor(selectedUsers)} disabled={selectedUsers.length === 0} className="rounded-lg bg-gradient-to-r from-[#C6A15B] to-[#E6C77E] px-4 py-2.5 text-sm font-bold text-[#171717] shadow-sm transition hover:from-[#D4AF37] hover:to-[#F0D58F] disabled:cursor-not-allowed disabled:opacity-40">Assign Roles{selectedUsers.length > 0 && ` (${selectedUsers.length})`}</Button>}
                </AdminPageActions>
            </header>

            {/* STATS */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Total Portal Users
                    </p>

                    <p className="mt-2 text-2xl font-bold text-gray-900">
                        {stats.total}
                    </p>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                        Admin Access Enabled
                    </p>

                    <p className="mt-2 text-2xl font-bold text-emerald-900">
                        {stats.adminEnabled}
                    </p>
                </div>

                <div className="rounded-xl border border-purple-200 bg-purple-50/40 p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-purple-700">
                        Superusers
                    </p>

                    <p className="mt-2 text-2xl font-bold text-purple-900">
                        {stats.superusers}
                    </p>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                        Pending Approval
                    </p>

                    <p className="mt-2 text-2xl font-bold text-amber-900">
                        {stats.pending}
                    </p>
                </div>
            </div>

            {/* NOTIFICATIONS */}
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

            {/* FILTERS & TABLE */}
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="flex flex-col justify-between gap-3 border-b border-gray-200 p-5 sm:flex-row sm:items-center">
                    <div>
                        <h2 className="font-semibold text-gray-900">
                            All Portal Users
                        </h2>

                        <p className="mt-0.5 text-xs text-gray-500">
                            Grant admin access or assign roles directly per
                            user or in bulk.
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => { setSearch(e.target.value); setUserPage(1); }}
                            placeholder="Search name or email..."
                            className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#D4AF37]"
                        />

                        <select
                            value={accessFilter}
                            onChange={(e) => {
                                setAccessFilter(e.target.value as "all" | "admin" | "pending");
                                setUserPage(1);
                            }}
                            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none"
                        >
                            <option value="all">All Users</option>
                            <option value="admin">Admin Access Only</option>
                            <option value="pending">Pending Approval</option>
                        </select>
                    </div>
                </div>

                {loading ? (
                    <TableSkeleton rows={6} columns={6} />
                ) : filteredUsers.length === 0 ? (
                    <div className="p-12 text-center text-sm text-gray-500">
                        No users match your filters.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="admin-data-table w-full text-left text-sm">
                            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                                <tr>
                                    <th className="w-12 px-4 py-3.5">
                                        <input
                                            type="checkbox"
                                            checked={allVisibleSelected}
                                            onChange={toggleAllUsers}
                                            className="h-4 w-4 rounded"
                                        />
                                    </th>

                                    <th className="px-4 py-3.5">
                                        User
                                    </th>

                                    <th className="px-4 py-3.5">
                                        Admin Access
                                    </th>

                                    <th className="px-4 py-3.5">
                                        Assigned Roles
                                    </th>

                                    <th className="px-4 py-3.5">
                                        Status
                                    </th>

                                    <th className="px-4 py-3.5 text-right">
                                        Actions
                                    </th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-gray-100">
                                {userPagination.pageItems.map((user) => {
                                    const userAssignments =
                                        assignments[user.id] || [];

                                    const isUpdating =
                                        updatingUserId === user.id;

                                    return (
                                        <tr
                                            key={user.id}
                                            className="hover:bg-gray-50"
                                        >
                                            {/* SELECT */}
                                            <td className="px-4 py-4">
                                                <input
                                                    type="checkbox"
                                                    disabled={Boolean(
                                                        user.is_superuser
                                                    )}
                                                    checked={selectedUsers.includes(
                                                        user.id
                                                    )}
                                                    onChange={() =>
                                                        toggleUser(user.id)
                                                    }
                                                    className="h-4 w-4 rounded disabled:opacity-40"
                                                />
                                            </td>

                                            {/* USER */}
                                            <td className="px-4 py-4">
                                                <p className="font-semibold text-gray-900">
                                                    {getUserName(user)}
                                                </p>

                                                <p className="text-xs text-gray-500">
                                                    {user.email}
                                                </p>
                                            </td>

                                            {/* ADMIN ACCESS */}
                                            <td className="px-4 py-4">
                                                {user.is_superuser ? (
                                                    <span className="rounded-full bg-purple-100 px-2.5 py-1 text-xs font-semibold text-purple-800">
                                                        Super User
                                                    </span>
                                                ) : user.is_staff ? (
                                                    <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                                                        Admin Access
                                                    </span>
                                                ) : (
                                                    <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                                                        Pending Approval
                                                    </span>
                                                )}
                                            </td>

                                            {/* ASSIGNED ROLES */}
                                            <td className="px-4 py-4">
                                                <div className="flex max-w-sm flex-wrap items-center gap-1.5">
                                                    {user.is_superuser ? (
                                                        <span className="text-xs font-medium text-purple-700">
                                                            All permissions (*)
                                                        </span>
                                                    ) : userAssignments.length > 0 ? (
                                                        userAssignments.map(
                                                            (assignment) => (
                                                                <span
                                                                    key={
                                                                        assignment.id
                                                                    }
                                                                    className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700"
                                                                >
                                                                    {assignment.role_name ||
                                                                        `Role #${assignment.role}`}

                                                                    {canManageUsers && (
                                                                        <Button
                                                                            type="button"
                                                                            title="Remove role"
                                                                            onClick={() =>
                                                                                void handleRemoveAssignment(
                                                                                    assignment,
                                                                                    user.email
                                                                                )
                                                                            }
                                                                            className="ml-0.5 text-blue-500 hover:text-red-600"
                                                                        >
                                                                            ×
                                                                        </Button>
                                                                    )}
                                                                </span>
                                                            )
                                                        )
                                                    ) : (
                                                        <span className="text-xs text-gray-400">
                                                            No roles assigned
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* STATUS */}
                                            <td className="px-4 py-4">
                                                {user.is_active === false ? (
                                                    <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-medium text-red-700">
                                                        Inactive
                                                    </span>
                                                ) : (
                                                    <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-700">
                                                        Active
                                                    </span>
                                                )}
                                            </td>

                                            {/* ACTIONS */}
                                            <td className="px-4 py-4 text-right">
                                                {canManageUsers && (
                                                    <div className="flex flex-wrap justify-end gap-2">
                                                        {/* SUPERUSER BUTTON */}
                                                        <Button
                                                            type="button"
                                                            disabled={isUpdating}
                                                            onClick={() =>
                                                                void handleToggleSuperuser(
                                                                    user
                                                                )
                                                            }
                                                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                                                user.is_superuser
                                                                    ? "border border-purple-300 bg-purple-50 text-purple-800 hover:bg-purple-100"
                                                                    : "bg-purple-700 text-white hover:bg-purple-800"
                                                            }`}
                                                        >
                                                            {isUpdating
                                                                ? "Updating..."
                                                                : user.is_superuser
                                                                  ? "Revoke Superuser"
                                                                  : "Grant Superuser"}
                                                        </Button>

                                                        {/* OTHER ACTIONS */}
                                                        {!user.is_superuser && (
                                                            <>
                                                                <Button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        openAssignModalFor(
                                                                            [user.id]
                                                                        )
                                                                    }
                                                                    className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                                                                >
                                                                    + Role
                                                                </Button>

                                                                <Button
                                                                    type="button"
                                                                    disabled={
                                                                        isUpdating
                                                                    }
                                                                    onClick={() =>
                                                                        void handleToggleStaff(
                                                                            user
                                                                        )
                                                                    }
                                                                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                                                                        user.is_staff
                                                                            ? "border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                                                            : "bg-[#171717] text-white hover:bg-[#D4AF37] hover:text-black"
                                                                    }`}
                                                                >
                                                                    {user.is_staff
                                                                        ? "Revoke Admin"
                                                                        : "Grant Admin"}
                                                                </Button>

                                                                <Button
                                                                    type="button"
                                                                    disabled={
                                                                        isUpdating
                                                                    }
                                                                    onClick={() =>
                                                                        void handleToggleActive(
                                                                            user
                                                                        )
                                                                    }
                                                                    className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                                                >
                                                                    {user.is_active ===
                                                                    false
                                                                        ? "Activate"
                                                                        : "Deactivate"}
                                                                </Button>
                                                            </>
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                <AdminTablePagination
                    page={userPage}
                    pageSize={10}
                    totalItems={usersCount}
                    onPageChange={setUserPage}
                />

                <div className="border-t border-gray-200 px-5 py-3 text-xs text-gray-500">
                    {usersCount} users match the current filters
                </div>
            </div>

            {/* ASSIGN ROLES MODAL */}
            {showAssignModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4">
                    <div className="my-8 flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
                        {/* MODAL HEADER */}
                        <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50 px-6 py-4">
                            <div>
                                <h2 className="text-lg font-bold text-gray-900">
                                    Assign Roles & Administration Access
                                </h2>

                                <p className="mt-0.5 text-xs text-gray-500">
                                    Assigning roles to {modalTargetUsers.length}{" "}
                                    user(s) also enables their Admin Portal login.
                                </p>
                            </div>

                            <Button
                                type="button"
                                onClick={closeAssignModal}
                                disabled={saving}
                                className="rounded-lg px-2.5 py-1 text-sm text-gray-500 hover:bg-gray-200"
                            >
                                ✕
                            </Button>
                        </div>

                        {/* MODAL BODY */}
                        <div className="flex-1 space-y-5 overflow-y-auto p-6">
                            {modalError && (
                                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                                    {modalError}
                                </div>
                            )}

                            {/* SELECTED USERS */}
                            <div>
                                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-500">
                                    Selected Users
                                </p>

                                <div className="flex flex-wrap gap-2">
                                    {modalUsersList.map((user) => (
                                        <span
                                            key={user.id}
                                            className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-800"
                                        >
                                            {getUserName(user)} ({user.email})
                                        </span>
                                    ))}
                                </div>
                            </div>

                            {/* SELECT ROLES */}
                            <div>
                                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-500">
                                    Select Roles to Assign
                                </p>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    {roles.map((role) => (
                                        <label
                                            key={role.id}
                                            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                                                selectedRoles.includes(role.id)
                                                    ? "border-[#171717] bg-amber-50/50"
                                                    : "border-gray-200 hover:bg-gray-50"
                                            }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={selectedRoles.includes(
                                                    role.id
                                                )}
                                                onChange={() =>
                                                    toggleRole(role.id)
                                                }
                                                className="mt-1 h-4 w-4 rounded accent-[#171717]"
                                            />

                                            <span className="min-w-0 flex-1">
                                                <span className="block text-sm font-semibold text-gray-900">
                                                    {role.name}
                                                </span>

                                                <span className="mt-0.5 block text-xs text-gray-500">
                                                    {role.description ||
                                                        role.code}
                                                </span>

                                                <span className="mt-1 block text-[11px] text-gray-400">
                                                    {role.permissions?.length ??
                                                        0}{" "}
                                                    permission(s)
                                                </span>
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {/* CREATE NEW ROLE */}
                            <div className="overflow-hidden rounded-xl border border-gray-200">
                                <Button
                                    type="button"
                                    onClick={() =>
                                        setShowCreateRole(!showCreateRole)
                                    }
                                    className="flex w-full items-center justify-between bg-gray-50 px-4 py-3 text-left text-xs font-semibold text-gray-800 hover:bg-gray-100"
                                >
                                    <span>
                                        + Or Create a New Role & Assign
                                        Immediately
                                    </span>

                                    <span>
                                        {showCreateRole ? "−" : "+"}
                                    </span>
                                </Button>

                                {showCreateRole && (
                                    <div className="space-y-3 border-t border-gray-200 p-4">
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                            <input
                                                type="text"
                                                value={newRole.name}
                                                onChange={(e) =>
                                                    setNewRole((prev) => ({
                                                        ...prev,
                                                        name: e.target.value,
                                                        code: slugifyCode(
                                                            e.target.value
                                                        ),
                                                    }))
                                                }
                                                placeholder="Role Name"
                                                className="rounded-lg border border-gray-300 px-3 py-2 text-xs"
                                            />

                                            <input
                                                type="text"
                                                value={newRole.code}
                                                onChange={(e) =>
                                                    setNewRole((prev) => ({
                                                        ...prev,
                                                        code: e.target.value,
                                                    }))
                                                }
                                                placeholder="role-code"
                                                className="rounded-lg border border-gray-300 px-3 py-2 font-mono text-xs"
                                            />
                                        </div>

                                        <div className="grid max-h-48 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
                                            {Object.entries(
                                                permissionGroups
                                            ).map(([page, perms]) => (
                                                <div
                                                    key={page}
                                                    className="rounded-lg border border-gray-200 p-2.5 text-xs"
                                                >
                                                    <p className="mb-1.5 font-semibold capitalize text-gray-800">
                                                        {page.replaceAll(
                                                            "_",
                                                            " "
                                                        )}
                                                    </p>

                                                    <div className="space-y-1">
                                                        {perms.map((p) => (
                                                            <label
                                                                key={p.id}
                                                                className="flex items-center gap-2 text-[11px] text-gray-700"
                                                            >
                                                                <input
                                                                    type="checkbox"
                                                                    checked={newRole.permission_ids.includes(
                                                                        p.id
                                                                    )}
                                                                    onChange={() =>
                                                                        togglePermission(
                                                                            p.id
                                                                        )
                                                                    }
                                                                />

                                                                {p.name}
                                                            </label>
                                                        ))}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* MODAL FOOTER */}
                        <div className="flex justify-end gap-3 border-t border-gray-200 bg-gray-50 px-6 py-4">
                            <Button
                                type="button"
                                onClick={closeAssignModal}
                                disabled={saving}
                                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700"
                            >
                                Cancel
                            </Button>

                            <Button
                                type="button"
                                onClick={() => void handleAssignSubmit()}
                                disabled={saving}
                                className="rounded-lg bg-[#171717] px-5 py-2 text-xs font-semibold text-white hover:bg-[#D4AF37] hover:text-black disabled:opacity-50"
                            >
                                {saving ? "Assigning..." : "Assign Roles"}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
