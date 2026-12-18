export interface Artist {
    id: number;
    name: string;
    email: string;
    phone_number: string;
    specialty: string;
    bio: string;
    user: number | null;
    is_active: boolean;
    assigned_count: number;
    created_at: string;
    updated_at: string;
}

export interface PaymentRecord {
    id: number;
    provider: string;
    hitpay_payment_request_id: string | null;
    hitpay_payment_id: string;
    reference_number: string;
    checkout_url: string;
    amount: string;
    currency: string;
    status: "pending" | "completed" | "failed" | "expired";
    payment_method: string;
    is_simulated: boolean;
    paid_at: string | null;
    receipt_number: string | null;
    receipt_emailed_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface OrderCustomizationSummary {
    id: number;
    customization_name: string;
    design_data: Record<string, unknown>;
    preview_image: string | null;
    logo_file: string | null;
    status: "draft" | "submitted";
    created_at: string;
    updated_at: string;
}

export interface ArtistAppointment {
    id: number;
    customer: number;
    customer_name: string;
    customer_email: string;
    order: number;
    order_number: string;
    order_payment_status: "pending" | "completed" | "failed" | "refunded";
    order_item: number | null;
    product: number | null;
    product_name: string | null;
    customization: number | null;
    customization_details: OrderCustomizationSummary | null;
    project_title: string;
    preferred_date: string;
    preferred_time_slot: string;
    meeting_type: "online";
    notes: string;
    assigned_artist: number | null;
    artist_details: Artist | null;
    assigned_by: number | null;
    assigned_by_email: string | null;
    assigned_at: string | null;
    status: "pending_assignment" | "assigned" | "completed" | "cancelled";
    admin_notes: string;
    created_at: string;
    updated_at: string;
}

export interface OrderItem {
    id: number;
    order_id: number;
    product: number;
    product_name: string;
    product_type?: string;
    product_image: string | null;
    product_glb: string | null;
    unit_price: string;
    quantity: number;
    line_total: string;
    is_customizable: boolean;
    customizations: OrderCustomizationSummary[];
    appointments: ArtistAppointment[];
    order_appointments?: ArtistAppointment[];
    order_number?: string;
    order_status?: string;
    validation_status?: string;
    paid_at?: string | null;
    created_at: string;
}

export interface OrderAttachment {
    id: number;
    attachment_type: "namelist" | "logo";
    file: string;
    original_name: string;
    file_size: number;
    uploaded_at: string;
}

export interface Order {
    id: number;
    order_number: string;
    customer: number;
    status:
        | "pending_payment"
        | "paid"
        | "validated"
        | "in_production"
        | "completed"
        | "cancelled"
        | "payment_failed";
    payment_status: "pending" | "completed" | "failed" | "refunded";
    validation_status: "pending" | "approved" | "rejected";
    validation_notes: string;
    validated_by: number | null;
    validated_by_email: string | null;
    validated_at: string | null;
    preferred_deadline: string;
    order_notes: string;
    currency: string;
    subtotal: string;
    total_amount: string;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    shipping_address: string;
    paid_at: string | null;
    receipt_number: string | null;
    receipt_emailed_at: string | null;
    created_at: string;
    updated_at: string;
    items: OrderItem[];
    payments: PaymentRecord[];
    latest_payment: PaymentRecord | null;
    appointments: ArtistAppointment[];
    attachments?: OrderAttachment[];
    is_quotation: boolean;
}

export interface CustomizationAccessResponse {
    has_access: boolean;
    paid_order_items: OrderItem[];
    selected_order_item: OrderItem | null;
    pending_order_number: string | null;
}

export interface CheckoutResponse {
  order: Order;
  payment_url?: string | null;
  reference_number?: string | null;
  mode?: string | null;
  is_quotation?: boolean;
}

export interface AdminCustomer {
    id: number;
    email: string;
    first_name: string;
    last_name: string;
    full_name: string;
    phone_number: string | null;
    street_address: string;
    barangay: string;
    city: string;
    province: string;
    postal_code: string;
    country: string;
    is_active: boolean;
    date_joined: string;
    orders_count: number;
    paid_orders_count: number;
    total_spent: string;
    last_order_at: string | null;
}

export interface AdminCustomerOrdersResponse {
    customer: AdminCustomer;
    orders: Order[];
}
