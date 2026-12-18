
import { apiRequest } from "./api";

export interface ProductCategoryReference {
    id: number;
    category_name?: string;
}

export interface AdminProduct {
    id: number;
    product_name: string;
    sku?: string;
    categories?: ProductCategoryReference[];
    category_ids?: number[];
}

interface PaginatedResponse<T> {
    results?: T[];
    next?: string | null;
}

function getCategoryIds(product: AdminProduct): number[] {
    if (Array.isArray(product.category_ids)) {
        return product.category_ids;
    }

    if (Array.isArray(product.categories)) {
        return product.categories.map((category) => category.id);
    }

    return [];
}

export const productAssignmentService = {
    /**
     * Get all products, including products from paginated responses.
     */
    async getAll(): Promise<AdminProduct[]> {
        let endpoint: string | null = "products/";

        const products: AdminProduct[] = [];

        while (endpoint) {
            const response: AdminProduct[] | PaginatedResponse<AdminProduct> =
                await apiRequest(endpoint);

            if (Array.isArray(response)) {
                products.push(...response);
                endpoint = null;
                continue;
            }

            products.push(...(response.results || []));

            endpoint = response.next || null;
        }

        return products;
    },

    /**
     * Assign multiple products to a category.
     * Existing category assignments are preserved.
     */
    async assignProducts(
        products: AdminProduct[],
        categoryId: number
    ): Promise<void> {
        const updates = products
            .filter(
                (product) =>
                    !getCategoryIds(product).includes(categoryId)
            )
            .map((product) => {
                const updatedCategoryIds = [
                    ...getCategoryIds(product),
                    categoryId,
                ];

                return apiRequest(`products/${product.id}/`, {
                    method: "PATCH",
                    body: JSON.stringify({
                        category_ids: updatedCategoryIds,
                    }),
                });
            });

        await Promise.all(updates);
    },

    /**
     * Remove a product from a specific category.
     * Other category assignments are preserved.
     */
    async removeProduct(
        product: AdminProduct,
        categoryId: number
    ): Promise<void> {
        const updatedCategoryIds = getCategoryIds(product).filter(
            (id) => id !== categoryId
        );

        await apiRequest(`products/${product.id}/`, {
            method: "PATCH",
            body: JSON.stringify({
                category_ids: updatedCategoryIds,
            }),
        });
    },
};
