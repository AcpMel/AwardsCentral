
export interface RBACPermission {
    id: number;
    code: string;
    name: string;
    page: string;
    action: string;
    description: string;
    created_at?: string;
}

export interface RBACRole {
    id: number;
    name: string;
    code: string;
    description: string;
    is_system: boolean;
    permissions: RBACPermission[];
    user_count: number;
    created_at: string;
    updated_at: string;
}

export interface CreateRolePayload {
    name: string;
    code: string;
    description: string;
    permission_ids: number[];
}

export interface UpdateRolePayload {
    name?: string;
    code?: string;
    description?: string;
    permission_ids?: number[];
}

export interface RBACUser {
    id: number;
    email: string;
    first_name?: string;
    last_name?: string;
    full_name?: string;
    is_active?: boolean;
    is_staff?: boolean;
    is_superuser?: boolean;
}

export interface UserRoleAssignment {
    id: number;
    user: number;
    user_email?: string;
    role: number;
    role_name?: string;
    assigned_by?: number | null;
    assigned_by_email?: string | null;
    created_at?: string;
}

export interface AssignRolePayload {
    user: number;
    role: number;
}
