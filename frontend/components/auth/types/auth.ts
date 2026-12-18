export interface CustomerLoginRequest {
    email: string;
    password: string;
    turnstile_token: string;
}

export interface CustomerLoginResponse {
    access: string;
    refresh: string;
}

export interface Customer {
    id?: number;
    email: string;
    first_name?: string;
    last_name?: string;
    username?: string;
    phone_number?: string | null;
    street_address?: string;
    barangay?: string;
    city?: string;
    province?: string;
    postal_code?: string;
    country?: string;
}

export interface CustomerAuthContextType {
    customer: Customer | null;
    isAuthenticated: boolean;
    isLoading: boolean;

    login: (
        credentials: CustomerLoginRequest
    ) => Promise<void>;

    loginWithGoogle: (
        credential: string,
        turnstileToken: string
    ) => Promise<void>;

    logout: () => void;
}

export interface CustomerRegisterRequest {
    first_name: string;
    last_name: string;
    email: string;
    phone_number: string;
    street_address: string;
    barangay: string;
    city: string;
    province: string;
    postal_code: string;
    country: string;
    password: string;
    confirm_password: string;
}
