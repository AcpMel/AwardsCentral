
import { apiRequest } from "./api";

export interface Category {
    id: number;
    category_name: string;
    slug?: string;
    description?: string;
    parent: number | null;
    children?: Category[];
    category_image?: string | null;
    category_video?: string | null;
}

export interface CategoryPayload {
    category_name: string;
    description?: string;
    parent: number | null;

    category_image?: File | null;
    category_video?: File | null;

    remove_category_image?: boolean;
    remove_category_video?: boolean;
}

/**
 * Converts category payload into multipart FormData.
 * Supports image/video uploads and media removal flags.
 */
function createCategoryFormData(
    payload: CategoryPayload
): FormData {
    const formData = new FormData();

    formData.append("category_name", payload.category_name);
    formData.append("description", payload.description ?? "");

    formData.append(
        "parent",
        payload.parent === null ? "" : String(payload.parent)
    );

    if (payload.category_image instanceof File) {
        formData.append(
            "category_image",
            payload.category_image
        );
    }

    if (payload.category_video instanceof File) {
        formData.append(
            "category_video",
            payload.category_video
        );
    }

    if (payload.remove_category_image) {
        formData.append("remove_category_image", "true");
    }

    if (payload.remove_category_video) {
        formData.append("remove_category_video", "true");
    }

    return formData;
}

export const categoryService = {
    async getTree(): Promise<Category[]> {
        const response = await apiRequest<any>("categories/tree/");

        if (Array.isArray(response)) {
            return response;
        }

        return response?.results || response?.categories || [];
    },

    async create(payload: CategoryPayload): Promise<Category> {
        const formData = createCategoryFormData(payload);

        return apiRequest<Category>("categories/", {
            method: "POST",
            body: formData,
        });
    },

    async update(
        id: number,
        payload: CategoryPayload
    ): Promise<Category> {
        const formData = createCategoryFormData(payload);

        return apiRequest<Category>(`categories/${id}/`, {
            method: "PATCH",
            body: formData,
        });
    },

    async delete(id: number): Promise<void> {
        await apiRequest(`categories/${id}/`, {
            method: "DELETE",
        });
    },
};
