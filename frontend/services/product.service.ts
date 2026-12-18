
import type { Product } from "@/types/product";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";

function getApiEndpoint(path: string): string {
    return `${API_URL.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

export async function getBestSellerProducts(): Promise<Product[]> {
    const endpoint = getApiEndpoint(
        "products/best-sellers/?limit=6"
    );

    console.log("API Request:", endpoint);

    try {
        const response = await fetch(endpoint, {
            method: "GET",
            headers: {
                Accept: "application/json",
            },
            cache: "no-store",
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(
                `API Error ${response.status}: ${error}`
            );
        }

        return await response.json();
    } catch (error) {
        console.error("Best Sellers Fetch Error:", error);
        throw error;
    }
}

export async function getProductById(id: number): Promise<Product> {
    const endpoint = getApiEndpoint(`products/${id}/`);

    const response = await fetch(endpoint, {
        method: "GET",
        headers: {
            Accept: "application/json",
        },
        cache: "no-store",
    });

    if (!response.ok) {
        throw new Error(
            `Failed to fetch product: ${response.status}`
        );
    }

    return response.json();
}
