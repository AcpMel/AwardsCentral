
import {
  ADMIN_ACCESS_KEY,
  CUSTOMER_ACCESS_KEY,
  clearAdminSession,
  clearCustomerSession,
  isTokenExpired,
} from "./authSession";
import type {
  AdminCustomer,
  AdminCustomerOrdersResponse,
  Artist,
  ArtistAppointment,
  CheckoutResponse,
  CustomizationAccessResponse,
  Order,
  OrderCustomizationSummary,
} from "@/types/order";

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "/api").replace(/\/+$/, "");

export interface ApiPage<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

function getCustomerToken(): string | null {
  if (typeof window === "undefined") return null;
  const token = localStorage.getItem(CUSTOMER_ACCESS_KEY);
  if (token && isTokenExpired(token)) {
    clearCustomerSession(true);
    return null;
  }
  return token;
}

function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  const token = localStorage.getItem(ADMIN_ACCESS_KEY);
  if (token && isTokenExpired(token)) {
    clearAdminSession(true);
    return null;
  }
  return token;
}

async function requestJson<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    auth?: "customer" | "admin";
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (options.auth === "customer") {
    const token = getCustomerToken();
    if (!token) {
      throw new Error("Please sign in to your customer account.");
    }
    headers.Authorization = `Bearer ${token}`;
  } else if (options.auth === "admin") {
    const token = getAdminToken();
    if (!token) {
      throw new Error("Administrator session missing. Please sign in again.");
    }
    headers.Authorization = `Bearer ${token}`;
  }

  if (options.body instanceof FormData) {
    // Let the browser set the multipart/form-data boundary automatically.
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API_URL}/${path.replace(/^\/+/, "")}`, {
    method: options.method || "GET",
    headers,
    body:
      options.body instanceof FormData
        ? options.body
        : options.body !== undefined
          ? JSON.stringify(options.body)
          : undefined,
    cache: "no-store",
  });

  if (response.status === 429) {
    throw new Error(
      "Too many requests. Please wait a moment before trying again.",
    );
  }

  if (response.status === 401) {
    if (options.auth === "customer") {
      clearCustomerSession(true);
    } else if (options.auth === "admin") {
      clearAdminSession(true);
    }
    throw new Error("Your session has expired. Please sign in again.");
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let data: unknown = {};

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text };
    }
  }

  if (!response.ok) {
    let message = `Request failed (${response.status}).`;

    if (data && typeof data === "object") {
      const err = data as Record<string, unknown>;

      if (typeof err.detail === "string") {
        message = err.detail;
      } else if (typeof err.message === "string") {
        message = err.message;
      } else {
        const first = Object.entries(err)
          .map(([k, v]) => {
            const val = Array.isArray(v) ? v.join(", ") : String(v);
            return `${k}: ${val}`;
          })
          .join(" | ");

        if (first) message = first;
      }
    }

    throw new Error(message);
  }

  return data as T;
}

function unwrapList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];

  if (data && typeof data === "object") {
    const obj = data as { results?: unknown };
    if (Array.isArray(obj.results)) return obj.results as T[];
  }

  return [];
}

async function requestAllPages<T>(
  path: string,
  options: { auth?: "customer" | "admin" } = {},
): Promise<T[]> {
  const items: T[] = [];

  for (let page = 1; page <= 1000; page += 1) {
    const separator = path.includes("?") ? "&" : "?";
    const data = await requestJson<unknown>(
      `${path}${separator}page=${page}`,
      options,
    );

    if (Array.isArray(data)) {
      return page === 1 ? (data as T[]) : items.concat(data as T[]);
    }

    if (!data || typeof data !== "object") return items;

    const response = data as { results?: unknown; next?: unknown };

    if (!Array.isArray(response.results)) return items;

    items.push(...(response.results as T[]));

    if (!response.next) return items;
  }

  throw new Error("The server returned too many pages for this list.");
}

async function requestPage<T>(
  path: string,
  options: { auth?: "customer" | "admin" } = {},
): Promise<ApiPage<T>> {
  const data = await requestJson<unknown>(path, options);

  if (Array.isArray(data)) {
    return {
      count: data.length,
      next: null,
      previous: null,
      results: data as T[],
    };
  }

  if (!data || typeof data !== "object") {
    return {
      count: 0,
      next: null,
      previous: null,
      results: [],
    };
  }

  const page = data as Partial<ApiPage<T>>;

  return {
    count: Number(page.count) || 0,
    next: typeof page.next === "string" ? page.next : null,
    previous: typeof page.previous === "string" ? page.previous : null,
    results: Array.isArray(page.results) ? page.results : [],
  };
}

export const orderService = {
  // =====================================================
  // CUSTOMER CHECKOUT & HITPAY
  // =====================================================
  async createCheckout(payload: {
    items: { product_id: number; quantity: number }[];
    preferred_deadline: string;
    turnstile_token?: string;
    save_as_quotation?: boolean;
    order_notes?: string;
    customer_name?: string;
    customer_email?: string;
    customer_phone?: string;
    shipping_address?: string;
    idempotency_key?: string;
    namelist_files?: File[];
    logo_files?: File[];
  }): Promise<CheckoutResponse> {
    const hasFiles =
      Boolean(payload.namelist_files?.length) ||
      Boolean(payload.logo_files?.length);

    // -----------------------------------------------------
    // JSON CHECKOUT (NO FILE UPLOADS)
    // -----------------------------------------------------
    if (!hasFiles) {
      const {
        namelist_files: _namelistFiles,
        logo_files: _logoFiles,
        ...jsonPayload
      } = payload;

      return requestJson<CheckoutResponse>("orders/checkout/", {
        method: "POST",
        body: jsonPayload,
        auth: "customer",
      });
    }

    // -----------------------------------------------------
    // MULTIPART CHECKOUT (WITH FILE UPLOADS)
    // -----------------------------------------------------
    const formData = new FormData();

    formData.append("items", JSON.stringify(payload.items));
    formData.append("preferred_deadline", payload.preferred_deadline);

    // Always send the quotation flag so the backend receives
    // an explicit true or false value.
    formData.append(
      "save_as_quotation",
      String(payload.save_as_quotation ?? false),
    );

    // Turnstile is only appended when a token is supplied.
    // The backend must still enforce verification for payments.
    if (payload.turnstile_token) {
      formData.append("turnstile_token", payload.turnstile_token);
    }

    if (payload.order_notes) {
      formData.append("order_notes", payload.order_notes);
    }

    if (payload.customer_name) {
      formData.append("customer_name", payload.customer_name);
    }

    if (payload.customer_email) {
      formData.append("customer_email", payload.customer_email);
    }

    if (payload.customer_phone) {
      formData.append("customer_phone", payload.customer_phone);
    }

    if (payload.shipping_address) {
      formData.append("shipping_address", payload.shipping_address);
    }

    if (payload.idempotency_key) {
      formData.append("idempotency_key", payload.idempotency_key);
    }

    // Upload namelist files.
    for (const file of payload.namelist_files || []) {
      formData.append("namelist_files", file);
    }

    // Upload logo files.
    for (const file of payload.logo_files || []) {
      formData.append("logo_files", file);
    }

    return requestJson<CheckoutResponse>("orders/checkout/", {
      method: "POST",
      body: formData,
      auth: "customer",
    });
  },

  async verifyHitPay(payload: {
    order_number: string;
    reference_number?: string;
    action?: "complete" | "fail";
  }): Promise<{ order: Order; simulated_pending: boolean }> {
    return requestJson<{ order: Order; simulated_pending: boolean }>(
      "orders/hitpay/verify/",
      {
        method: "POST",
        body: payload,
        auth: "customer",
      },
    );
  },

  async getMyOrders(): Promise<Order[]> {
    const data = await requestJson<unknown>("orders/my-orders/", {
      auth: "customer",
    });

    return unwrapList<Order>(data);
  },

  async retryPayment(orderNumber: string): Promise<CheckoutResponse> {
    return requestJson<CheckoutResponse>(
      `orders/my-orders/${encodeURIComponent(orderNumber)}/retry-payment/`,
      {
        method: "POST",
        auth: "customer",
      },
    );
  },

  // =====================================================
  // CUSTOMIZATION ACCESS & SAVING
  // =====================================================
  async checkCustomizationAccess(
    productId: number,
    orderItemId?: number | null,
  ): Promise<CustomizationAccessResponse> {
    const params = new URLSearchParams({
      product_id: String(productId),
    });

    if (orderItemId) {
      params.set("order_item_id", String(orderItemId));
    }

    return requestJson<CustomizationAccessResponse>(
      `orders/customization-access/?${params.toString()}`,
      { auth: "customer" },
    );
  },

  async saveCustomization(payload: {
    id?: number;
    product: number;
    order_item: number;
    order_number?: string;
    customization_name: string;
    design_data: Record<string, unknown>;
    previewBlob?: Blob | null;
    submit?: boolean;
  }): Promise<OrderCustomizationSummary> {
    const { id, submit, previewBlob, order_number, ...body } = payload;

    let requestBody: FormData | Record<string, unknown> = body;

    if (previewBlob) {
      const formData = new FormData();

      formData.append("product", String(body.product));
      formData.append("order_item", String(body.order_item));
      formData.append("customization_name", body.customization_name);
      formData.append("design_data", JSON.stringify(body.design_data));

      const safeOrderRef = (order_number || String(body.order_item)).replace(
        /[^a-zA-Z0-9_-]/g,
        "-",
      );

      formData.append(
        "preview_image",
        new File([previewBlob], `customization-${safeOrderRef}.png`, {
          type: "image/png",
        }),
      );

      requestBody = formData;
    }

    const saved = id
      ? await requestJson<OrderCustomizationSummary>(
          `customizations/${id}/`,
          {
            method: "PATCH",
            body: requestBody,
            auth: "customer",
          },
        )
      : await requestJson<OrderCustomizationSummary>("customizations/", {
          method: "POST",
          body: requestBody,
          auth: "customer",
        });

    if (submit) {
      const res = await requestJson<{
        customization: OrderCustomizationSummary;
      }>(`customizations/${saved.id}/submit/`, {
        method: "POST",
        auth: "customer",
      });

      return res.customization;
    }

    return saved;
  },

  // =====================================================
  // CUSTOMER ARTIST APPOINTMENTS
  // =====================================================
  async getMyAppointments(): Promise<ArtistAppointment[]> {
    const data = await requestJson<unknown>("orders/appointments/", {
      auth: "customer",
    });

    return unwrapList<ArtistAppointment>(data);
  },

  async createAppointment(payload: {
    order_id: number;
    customization?: number | null;
    project_title: string;
    preferred_date: string;
    preferred_time_slot: string;
    meeting_type?: "online";
    notes?: string;
  }): Promise<ArtistAppointment> {
    return requestJson<ArtistAppointment>("orders/appointments/", {
      method: "POST",
      body: {
        ...payload,
        meeting_type: "online",
      },
      auth: "customer",
    });
  },

  async updateAppointment(
    appointmentId: number,
    payload: Partial<{
      project_title: string;
      preferred_date: string;
      preferred_time_slot: string;
      meeting_type: "online";
      notes: string;
    }>,
  ): Promise<ArtistAppointment> {
    return requestJson<ArtistAppointment>(
      `orders/appointments/${appointmentId}/`,
      {
        method: "PATCH",
        body: payload,
        auth: "customer",
      },
    );
  },

  // =====================================================
  // ADMIN: ORDERS VALIDATION & HITPAY RE-CHECK
  // =====================================================
  async adminGetOrders(params?: {
    search?: string;
    payment_status?: string;
    validation_status?: string;
    status?: string;
    page?: number;
    page_size?: number;
  }): Promise<ApiPage<Order>> {
    const query = new URLSearchParams();

    query.set("page", String(params?.page ?? 1));
    query.set("page_size", String(params?.page_size ?? 10));

    if (params?.search) query.set("search", params.search);
    if (params?.payment_status) {
      query.set("payment_status", params.payment_status);
    }
    if (params?.validation_status) {
      query.set("validation_status", params.validation_status);
    }
    if (params?.status) query.set("status", params.status);

    return requestPage<Order>(
      `orders/admin/orders/?${query.toString()}`,
      {
        auth: "admin",
      },
    );
  },

  async adminValidateOrder(
    orderId: number,
    payload: {
      validation_status: "approved" | "rejected" | "pending";
      validation_notes?: string;
    },
  ): Promise<{ message: string; order: Order }> {
    return requestJson<{ message: string; order: Order }>(
      `orders/admin/orders/${orderId}/validate/`,
      {
        method: "POST",
        body: payload,
        auth: "admin",
      },
    );
  },

  async adminUpdateOrderStatus(
    orderId: number,
    status: Order["status"],
  ): Promise<{ message: string; order: Order }> {
    return requestJson<{ message: string; order: Order }>(
      `orders/admin/orders/${orderId}/status/`,
      {
        method: "PATCH",
        body: { status },
        auth: "admin",
      },
    );
  },

  async adminVerifyHitPay(
    orderId: number,
  ): Promise<{ message: string; order: Order }> {
    return requestJson<{ message: string; order: Order }>(
      `orders/admin/orders/${orderId}/verify-hitpay/`,
      {
        method: "POST",
        auth: "admin",
      },
    );
  },

  // =====================================================
  // ADMIN: ARTISTS & APPOINTMENTS ASSIGNMENT
  // =====================================================
  async adminGetAppointments(params?: {
    search?: string;
    status?: string;
    page?: number;
    page_size?: number;
  }): Promise<ApiPage<ArtistAppointment>> {
    const query = new URLSearchParams();

    query.set("page", String(params?.page ?? 1));
    query.set("page_size", String(params?.page_size ?? 10));

    if (params?.search) query.set("search", params.search);
    if (params?.status) query.set("status", params.status);

    return requestPage<ArtistAppointment>(
      `orders/admin/appointments/?${query.toString()}`,
      { auth: "admin" },
    );
  },

  async adminAssignArtist(
    appointmentId: number,
    payload: {
      artist_id: number;
      status?: ArtistAppointment["status"];
      admin_notes?: string;
    },
  ): Promise<{ message: string; appointment: ArtistAppointment }> {
    return requestJson<{ message: string; appointment: ArtistAppointment }>(
      `orders/admin/appointments/${appointmentId}/assign-artist/`,
      {
        method: "POST",
        body: payload,
        auth: "admin",
      },
    );
  },

  async adminGetArtists(): Promise<Artist[]> {
    return requestAllPages<Artist>("orders/admin/artists/", {
      auth: "admin",
    });
  },

  async adminCreateArtist(payload: {
    name: string;
    email: string;
    phone_number?: string;
    specialty?: string;
    bio?: string;
    is_active?: boolean;
  }): Promise<Artist> {
    return requestJson<Artist>("orders/admin/artists/", {
      method: "POST",
      body: payload,
      auth: "admin",
    });
  },

  async adminUpdateArtist(
    artistId: number,
    payload: Partial<{
      name: string;
      email: string;
      phone_number: string;
      specialty: string;
      bio: string;
      is_active: boolean;
    }>,
  ): Promise<Artist> {
    return requestJson<Artist>(`orders/admin/artists/${artistId}/`, {
      method: "PATCH",
      body: payload,
      auth: "admin",
    });
  },

  async adminDeleteArtist(artistId: number): Promise<void> {
    await requestJson<void>(`orders/admin/artists/${artistId}/`, {
      method: "DELETE",
      auth: "admin",
    });
  },

  // =====================================================
  // ADMIN: CUSTOMERS & ORDER HISTORY
  // =====================================================
  async adminGetCustomers(params?: {
    search?: string;
    is_active?: string;
    has_orders?: string;
    page?: number;
    page_size?: number;
  }): Promise<ApiPage<AdminCustomer>> {
    const query = new URLSearchParams();

    query.set("page", String(params?.page ?? 1));
    query.set("page_size", String(params?.page_size ?? 10));

    if (params?.search) query.set("search", params.search);
    if (params?.is_active) query.set("is_active", params.is_active);
    if (params?.has_orders) query.set("has_orders", params.has_orders);

    return requestPage<AdminCustomer>(
      `orders/admin/customers/?${query.toString()}`,
      { auth: "admin" },
    );
  },

  async adminGetCustomerOrders(
    customerId: number,
  ): Promise<AdminCustomerOrdersResponse> {
    return requestJson<AdminCustomerOrdersResponse>(
      `orders/admin/customers/${customerId}/orders/`,
      { auth: "admin" },
    );
  },
};
