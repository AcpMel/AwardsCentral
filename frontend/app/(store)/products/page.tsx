
"use client";
import Button from "@/components/ui/Button";

import Image from "next/image";
import Link from "next/link";
import {
    Suspense,
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";

import type { Product } from "@/types/product";
import CustomerLoginModal from "@/components/auth/CustomerLoginModal";
import { useCustomerAuth } from "@/components/auth/hooks/useCustomerAuth";
import { useCart } from "@/components/storefront/Cart/CartContext";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";

interface ProductCategory {
    id: number;
    category_name: string;
    slug: string;
    description?: string;
    parent?: number | null;
    children?: ProductCategory[];
}

type CategorizedProduct = Product & {
    categories?: ProductCategory[];
    slug?: string;
};

type SortOption =
    | "recommended"
    | "newest"
    | "price-low"
    | "price-high";

function createProductSlug(name: string): string {
    return name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

function getImageUrl(image?: string | null): string {
    if (!image) {
        return "/images/product-placeholder.png";
    }

    if (image.startsWith("http://") || image.startsWith("https://")) {
        try {
            const imageUrl = new URL(image);

            if (
                imageUrl.hostname === "127.0.0.1" ||
                imageUrl.hostname === "localhost"
            ) {
                return `${imageUrl.pathname}${imageUrl.search}`;
            }

            return image;
        } catch {
            return "/images/product-placeholder.png";
        }
    }

    return image.startsWith("/") ? image : `/${image}`;
}

function formatPrice(price: number | string): string {
    return new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP",
        minimumFractionDigits: 2,
    }).format(Number(price) || 0);
}

function getProductList(data: any): CategorizedProduct[] {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
}

function getCategoryList(data: any): ProductCategory[] {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
}

function getDescendantCategoryIds(
    category: ProductCategory
): number[] {
    const ids = [category.id];

    category.children?.forEach((child) => {
        ids.push(...getDescendantCategoryIds(child));
    });

    return ids;
}

function getProductCategoryNames(
    product: CategorizedProduct
): string[] {
    return (
        product.categories?.map(
            (category) => category.category_name
        ) || []
    );
}

function getProductCategoryIds(
    product: CategorizedProduct
): number[] {
    return (
        product.categories?.map(
            (category) => category.id
        ) || []
    );
}

function SearchIcon({
    className = "h-5 w-5",
}: {
    className?: string;
}) {
    return (
        <svg
            className={className}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
        >
            <circle cx="11" cy="11" r="7" />
            <path d="m16 16 4 4" strokeLinecap="round" />
        </svg>
    );
}

function CartIcon() {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <circle cx="9" cy="21" r="1" />
            <circle cx="20" cy="21" r="1" />
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
        </svg>
    );
}

function ProductSkeleton() {
    return (
        <div className="animate-pulse">
            <div className="aspect-[4/5] rounded-xl bg-[#eae7df]" />
            <div className="mt-5 h-2.5 w-1/3 rounded bg-[#eae7df]" />
            <div className="mt-3 h-4 w-4/5 rounded bg-[#eae7df]" />
            <div className="mt-2 h-4 w-2/3 rounded bg-[#eae7df]" />
            <div className="mt-5 h-5 w-1/2 rounded bg-[#eae7df]" />
            <div className="mt-5 h-11 rounded-lg bg-[#eae7df]" />
        </div>
    );
}

// =====================================================
// PRODUCTS PAGE CONTENT
// =====================================================

function ProductsPageContent() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const customizableOnly =
        searchParams.get("customizable") === "true";

    const { addToCart, openCart } = useCart();

    const handleAddToCart = (product: CategorizedProduct) => {
        addToCart(product);
        openCart();
    };

    const {
        isAuthenticated,
        isLoading: authLoading,
    } = useCustomerAuth();

    const [products, setProducts] = useState<CategorizedProduct[]>([]);
    const [categories, setCategories] = useState<ProductCategory[]>([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [selectedCategory, setSelectedCategory] = useState<number | null>(
        null
    );

    const [sortBy, setSortBy] = useState<SortOption>("recommended");

    const [maxPrice, setMaxPrice] = useState(0);
    const [reloadKey, setReloadKey] = useState(0);

    const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
    const [sortOpen, setSortOpen] = useState(false);

    const loadProducts = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const customerToken =
                typeof window !== "undefined"
                    ? localStorage.getItem("awardscentral_customer_access")
                    : null;

            if (!customerToken) {
                throw new Error(
                    "Your session has expired. Please log in again."
                );
            }

            const headers = {
                Authorization: `Bearer ${customerToken}`,
            };

            const [productsResponse, categoriesResponse] =
                await Promise.all([
                    fetch(`${API_URL.replace(/\/$/, "")}/products/`, {
                        cache: "no-store",
                        headers,
                    }),
                    fetch(`${API_URL.replace(/\/$/, "")}/categories/tree/`, {
                        cache: "no-store",
                        headers,
                    }),
                ]);

            if (
                productsResponse.status === 401 ||
                productsResponse.status === 403
            ) {
                throw new Error(
                    "Your session is no longer authorized. Please log in again."
                );
            }

            if (!productsResponse.ok) {
                throw new Error("Unable to load products.");
            }

            const productsData = await productsResponse.json();
            const productList = getProductList(productsData);

            setProducts(productList);

            if (categoriesResponse.ok) {
                const categoriesData = await categoriesResponse.json();
                setCategories(getCategoryList(categoriesData));
            } else {
                setCategories([]);
            }

            const highestPrice = productList.reduce(
                (highest, product) =>
                    Math.max(highest, Number(product.price) || 0),
                0
            );

            setMaxPrice((previous) =>
                previous === 0
                    ? highestPrice
                    : Math.max(previous, highestPrice)
            );
        } catch (err) {
            console.error("Product loading error:", err);

            setError(
                err instanceof Error
                    ? err.message
                    : "Something went wrong while loading products."
            );

            setProducts([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (authLoading) return;

        if (!isAuthenticated) {
            setProducts([]);
            setCategories([]);
            setLoading(false);
            setError("");
            return;
        }

        loadProducts();
    }, [authLoading, isAuthenticated, loadProducts, reloadKey]);

    const highestPrice = useMemo(() => {
        return products.reduce(
            (highest, product) =>
                Math.max(highest, Number(product.price) || 0),
            0
        );
    }, [products]);

    const selectedCategoryIds = useMemo(() => {
        if (selectedCategory === null) return [];

        const findCategory = (
            categoryList: ProductCategory[]
        ): ProductCategory | null => {
            for (const category of categoryList) {
                if (category.id === selectedCategory) {
                    return category;
                }

                const found = findCategory(category.children || []);

                if (found) return found;
            }

            return null;
        };

        const category = findCategory(categories);

        return category
            ? getDescendantCategoryIds(category)
            : [selectedCategory];
    }, [categories, selectedCategory]);

    const filteredProducts = useMemo(() => {
        let result = [...products];

        if (customizableOnly) {
            result = result.filter((product) => product.is_customizable);
        }

        if (selectedCategory !== null) {
            result = result.filter((product) => {
                const productCategoryIds =
                    getProductCategoryIds(product);

                return productCategoryIds.some((id) =>
                    selectedCategoryIds.includes(id)
                );
            });
        }

        if (search.trim()) {
            const searchTerm = search.toLowerCase().trim();

            result = result.filter((product) => {
                const categoryNames = getProductCategoryNames(product)
                    .join(" ")
                    .toLowerCase();

                return (
                    product.product_name
                        ?.toLowerCase()
                        .includes(searchTerm) ||
                    product.product_description
                        ?.toLowerCase()
                        .includes(searchTerm) ||
                    categoryNames.includes(searchTerm)
                );
            });
        }

        if (maxPrice > 0) {
            result = result.filter(
                (product) => Number(product.price) <= maxPrice
            );
        }

        switch (sortBy) {
            case "newest":
                result.sort(
                    (a, b) =>
                        new Date(b.created_at).getTime() -
                        new Date(a.created_at).getTime()
                );
                break;

            case "price-low":
                result.sort(
                    (a, b) => Number(a.price) - Number(b.price)
                );
                break;

            case "price-high":
                result.sort(
                    (a, b) => Number(b.price) - Number(a.price)
                );
                break;

            case "recommended":
            default:
                break;
        }

        return result;
    }, [
        products,
        selectedCategory,
        selectedCategoryIds,
        search,
        maxPrice,
        sortBy,
        customizableOnly,
    ]);

    const hasActiveFilters =
        selectedCategory !== null ||
        search.trim() !== "" ||
        sortBy !== "recommended" ||
        (maxPrice > 0 && maxPrice < highestPrice);

    const clearFilters = () => {
        setSelectedCategory(null);
        setSearch("");
        setSortBy("recommended");
        setMaxPrice(highestPrice);
    };

    const handleCategorySelect = (categoryId: number | null) => {
        setSelectedCategory(categoryId);
        setMobileFilterOpen(false);
    };

    const sortOptions: {
        value: SortOption;
        label: string;
    }[] = [
        { value: "recommended", label: "Recommended" },
        { value: "newest", label: "Newest Arrivals" },
        { value: "price-low", label: "Price: Low to High" },
        { value: "price-high", label: "Price: High to Low" },
    ];

    const selectedSortLabel =
        sortOptions.find((option) => option.value === sortBy)?.label ||
        "Recommended";

    const renderCategories = (
        categoryList: ProductCategory[],
        depth = 0
    ) => {
        return categoryList.map((category) => (
            <div key={category.id}>
                <Button
                    type="button"
                    onClick={() => handleCategorySelect(category.id)}
                    className={`group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition-all ${
                        selectedCategory === category.id
                            ? "bg-[#f3eee2] font-semibold text-[#99752f]"
                            : "text-[#777168] hover:bg-[#f7f5f0] hover:text-[#99752f]"
                    }`}
                    style={{ paddingLeft: `${12 + depth * 14}px` }}
                >
                    <span>{category.category_name}</span>

                    {selectedCategory === category.id && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#a27b31]" />
                    )}
                </Button>

                {category.children && category.children.length > 0 && (
                    <div className="ml-3 mt-1 border-l border-[#e9e4d9] pl-1">
                        {renderCategories(category.children, depth + 1)}
                    </div>
                )}
            </div>
        ));
    };

    const handleLoginSuccess = () => {
        // CustomerAuthProvider updates isAuthenticated.
    };

    if (authLoading || !isAuthenticated) {
        return (
            <>
                <main className="flex min-h-screen items-center justify-center bg-[#090909] px-5">
                    <div className="text-center">
                        {authLoading ? (
                            <>
                                <div className="mx-auto mb-5 h-9 w-9 animate-spin rounded-full border-2 border-white/15 border-t-[#c6a15b]" />

                                <p className="text-[10px] font-medium uppercase tracking-[0.25em] text-[#c6a15b]">
                                    Verifying your account
                                </p>
                            </>
                        ) : (
                            <>
                                <p className="mb-4 text-[10px] font-semibold uppercase tracking-[0.3em] text-[#c6a15b]">
                                    Awards Central Philippines
                                </p>

                                <h1 className="font-serif text-3xl text-white sm:text-4xl">
                                    Account Required
                                </h1>

                                <p className="mx-auto mt-4 max-w-sm text-sm leading-7 text-[#99958c]">
                                    Please log in or create an account to explore
                                    our complete collection of awards.
                                </p>
                            </>
                        )}
                    </div>
                </main>

                <CustomerLoginModal
                    isOpen={!authLoading && !isAuthenticated}
                    onClose={() => router.replace("/")}
                    onSuccess={handleLoginSuccess}
                />
            </>
        );
    }

    return (
        <main className="min-h-screen bg-[#f8f7f3]">
            {/* PAGE HEADER */}
            <section className="border-b border-[#ebe7de] bg-white">
                <div className="mx-auto max-w-[1800px] px-5 py-7 sm:px-8 sm:py-8 lg:px-12 xl:px-16">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                            <div className="mb-2 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.15em] text-[#a27b31]">
                                <Link
                                    href="/"
                                    className="transition hover:text-[#76571e]"
                                >
                                    Home
                                </Link>

                                <span className="text-[#c6a15b]">/</span>

                                <span>Products</span>
                            </div>

                            <h1 className="text-2xl font-semibold tracking-tight text-[#292722] sm:text-3xl">
                                Our Products
                            </h1>

                            <p className="mt-1 text-sm text-[#8d887e]">
                                Discover awards made for every achievement.
                            </p>
                        </div>

                        <p className="text-xs text-[#8d887e]">
                            <span className="font-semibold text-[#292722]">
                                {loading ? "—" : products.length}
                            </span>{" "}
                            products available
                        </p>
                    </div>
                </div>
            </section>

            {/* MOBILE CATEGORY NAVIGATION */}
            <section className="border-b border-[#e9e5dc] bg-white lg:hidden">
                <div className="scrollbar-hide flex gap-2 overflow-x-auto px-5 py-4">
                    <Button
                        type="button"
                        onClick={() => handleCategorySelect(null)}
                        className={`shrink-0 rounded-full border px-5 py-2.5 text-xs font-medium transition ${
                            selectedCategory === null
                                ? "border-[#171715] bg-[#171715] text-white"
                                : "border-[#e8e3d9] bg-white text-[#777168]"
                        }`}
                    >
                        All Products
                    </Button>

                    {categories.map((category) => (
                        <Button
                            key={category.id}
                            type="button"
                            onClick={() => handleCategorySelect(category.id)}
                            className={`shrink-0 rounded-full border px-5 py-2.5 text-xs font-medium transition ${
                                selectedCategory === category.id
                                    ? "border-[#171715] bg-[#171715] text-white"
                                    : "border-[#e8e3d9] bg-white text-[#777168]"
                            }`}
                        >
                            {category.category_name}
                        </Button>
                    ))}
                </div>
            </section>

            {/* PRODUCTS SECTION */}
            <section className="mx-auto max-w-[1800px] px-5 py-8 sm:px-8 lg:px-12 lg:py-10 xl:px-16">
                {/* MOBILE TOOLBAR */}
                <div className="mb-6 flex items-center justify-between lg:hidden">
                    <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#a27b31]">
                            Our Collection
                        </p>

                        <p className="mt-1 text-xs text-[#8a857b]">
                            {filteredProducts.length} products
                        </p>
                    </div>

                    <Button
                        type="button"
                        onClick={() => setMobileFilterOpen(!mobileFilterOpen)}
                        aria-expanded={mobileFilterOpen}
                        className="flex items-center gap-2 rounded-lg border border-[#ded8cb] bg-white px-4 py-3 text-xs font-semibold text-[#35322d] shadow-sm transition hover:border-[#a27b31]"
                    >
                        <svg
                            className="h-4 w-4"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            aria-hidden="true"
                        >
                            <path
                                d="M4 6h16M7 12h10m-7 6h4"
                                strokeLinecap="round"
                            />
                        </svg>

                        Filters
                    </Button>
                </div>

                <div className="grid grid-cols-1 gap-9 lg:grid-cols-[245px_minmax(0,1fr)] lg:gap-10 xl:gap-12">
                    {/* DESKTOP FILTER SIDEBAR */}
                    <aside className="hidden lg:block">
                        <div className="sticky top-28 rounded-2xl border border-[#ebe7de] bg-white p-6 shadow-[0_5px_25px_rgba(0,0,0,0.025)]">
                            <div className="mb-6 flex items-center justify-between">
                                <h2 className="text-xs font-bold uppercase tracking-[0.17em] text-[#292722]">
                                    Refine Selection
                                </h2>

                                {hasActiveFilters && (
                                    <Button
                                        type="button"
                                        onClick={clearFilters}
                                        className="text-[10px] font-medium text-[#a27b31] hover:underline"
                                    >
                                        Reset
                                    </Button>
                                )}
                            </div>

                            <div>
                                <h3 className="mb-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#a27b31]">
                                    Categories
                                </h3>

                                <Button
                                    type="button"
                                    onClick={() => handleCategorySelect(null)}
                                    className={`mb-2 flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition ${
                                        selectedCategory === null
                                            ? "bg-[#f3eee2] font-semibold text-[#99752f]"
                                            : "text-[#777168] hover:bg-[#f7f5f0]"
                                    }`}
                                >
                                    All Products

                                    {selectedCategory === null && (
                                        <span className="h-1.5 w-1.5 rounded-full bg-[#a27b31]" />
                                    )}
                                </Button>

                                <div className="space-y-1">
                                    {renderCategories(categories)}
                                </div>
                            </div>

                            <div className="my-7 border-t border-[#eeeae2]" />

                            <div>
                                <h3 className="mb-5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#a27b31]">
                                    Maximum Price
                                </h3>

                                <input
                                    type="range"
                                    min={0}
                                    max={highestPrice || 10000}
                                    step={100}
                                    value={Math.min(
                                        maxPrice || highestPrice,
                                        highestPrice || 10000
                                    )}
                                    onChange={(event) =>
                                        setMaxPrice(Number(event.target.value))
                                    }
                                    className="h-1 w-full cursor-pointer appearance-none rounded-full bg-[#e5e0d5] accent-[#a27b31]"
                                />

                                <div className="mt-4 flex items-center justify-between">
                                    <span className="text-[10px] text-[#aaa49a]">
                                        ₱0
                                    </span>

                                    <span className="rounded-lg bg-[#f7f4ed] px-3 py-2 text-xs font-semibold text-[#292722]">
                                        {formatPrice(maxPrice || highestPrice)}
                                    </span>
                                </div>
                            </div>

                            <div className="mt-7 border-t border-[#eeeae2] pt-5">
                                <p className="text-[10px] leading-5 text-[#aaa49a]">
                                    Discover the right award for every
                                    achievement and special occasion.
                                </p>
                            </div>
                        </div>
                    </aside>

                    {/* PRODUCT RESULTS */}
                    <div className="min-w-0">
                        {/* SEARCH AND SORT TOOLBAR */}
                        <div className="mb-8 rounded-2xl border border-[#ebe7de] bg-white p-4 shadow-[0_5px_25px_rgba(0,0,0,0.025)] sm:p-5">
                            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                                {/* SEARCH */}
                                <div className="relative w-full sm:max-w-md">
                                    <SearchIcon className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#aaa49a]" />

                                    <input
                                        id="product-search"
                                        type="search"
                                        value={search}
                                        onChange={(event) =>
                                            setSearch(event.target.value)
                                        }
                                        placeholder="Search trophies, plaques, medals..."
                                        className="h-12 w-full rounded-xl border border-[#eeeae2] bg-[#faf9f6] pl-11 pr-4 text-sm text-[#292722] outline-none transition placeholder:text-[#aaa49a] focus:border-[#b18a40] focus:bg-white focus:ring-2 focus:ring-[#b18a40]/10"
                                    />
                                </div>

                                {/* SORT */}
                                <div
                                    className="relative w-full sm:w-60"
                                    onBlur={(event) => {
                                        if (
                                            !event.currentTarget.contains(
                                                event.relatedTarget as Node | null
                                            )
                                        ) {
                                            setSortOpen(false);
                                        }
                                    }}
                                    onKeyDown={(event) => {
                                        if (event.key === "Escape") {
                                            setSortOpen(false);
                                        }
                                    }}
                                >
                                    <Button
                                        type="button"
                                        onClick={() =>
                                            setSortOpen((previous) => !previous)
                                        }
                                        aria-haspopup="listbox"
                                        aria-expanded={sortOpen}
                                        className="flex h-12 w-full items-center justify-between rounded-xl border border-[#eeeae2] bg-[#faf9f6] px-4 text-left transition hover:border-[#b18a40]"
                                    >
                                        <span>
                                            <span className="block text-[9px] font-semibold uppercase tracking-[0.13em] text-[#aaa49a]">
                                                Sort products
                                            </span>

                                            <span className="mt-1 block text-xs font-semibold text-[#292722]">
                                                {selectedSortLabel}
                                            </span>
                                        </span>

                                        <svg
                                            className={`h-4 w-4 text-[#a27b31] transition-transform ${
                                                sortOpen ? "rotate-180" : ""
                                            }`}
                                            viewBox="0 0 20 20"
                                            fill="none"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M5 7.5L10 12.5L15 7.5"
                                                stroke="currentColor"
                                                strokeWidth="1.5"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            />
                                        </svg>
                                    </Button>

                                    {sortOpen && (
                                        <div
                                            role="listbox"
                                            aria-label="Sort products"
                                            className="absolute right-0 top-full z-30 mt-2 w-full rounded-xl border border-[#e8e3d8] bg-white p-2 shadow-[0_12px_35px_rgba(0,0,0,0.10)]"
                                        >
                                            {sortOptions.map((option) => (
                                                <Button
                                                    key={option.value}
                                                    type="button"
                                                    role="option"
                                                    aria-selected={
                                                        sortBy === option.value
                                                    }
                                                    onClick={() => {
                                                        setSortBy(option.value);
                                                        setSortOpen(false);
                                                    }}
                                                    className={`flex w-full items-center justify-between rounded-lg px-4 py-3 text-left text-xs transition ${
                                                        sortBy === option.value
                                                            ? "bg-[#f5f0e5] font-semibold text-[#99752f]"
                                                            : "text-[#625e56] hover:bg-[#faf9f6]"
                                                    }`}
                                                >
                                                    {option.label}

                                                    {sortBy === option.value && (
                                                        <span className="h-1.5 w-1.5 rounded-full bg-[#a27b31]" />
                                                    )}
                                                </Button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="mt-4 flex items-center justify-between border-t border-[#f0ede6] pt-4">
                                <p className="text-[11px] text-[#8d887e]">
                                    Showing{" "}
                                    <span className="font-semibold text-[#292722]">
                                        {filteredProducts.length}
                                    </span>{" "}
                                    products
                                </p>

                                {hasActiveFilters && (
                                    <Button
                                        type="button"
                                        onClick={clearFilters}
                                        className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#a27b31] transition hover:text-[#76571e]"
                                    >
                                        Clear filters
                                    </Button>
                                )}
                            </div>
                        </div>

                        {/* MOBILE FILTER PANEL */}
                        {mobileFilterOpen && (
                            <div className="mb-7 rounded-2xl border border-[#ebe7de] bg-white p-5 shadow-sm lg:hidden">
                                <div className="mb-5 flex items-center justify-between">
                                    <h3 className="text-xs font-bold uppercase tracking-[0.15em] text-[#292722]">
                                        Filter Products
                                    </h3>

                                    <Button
                                        type="button"
                                        onClick={() => setMobileFilterOpen(false)}
                                        aria-label="Close filters"
                                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f5f3ee] text-[#777168]"
                                    >
                                        ×
                                    </Button>
                                </div>

                                <h4 className="mb-3 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#a27b31]">
                                    Categories
                                </h4>

                                <Button
                                    type="button"
                                    onClick={() => handleCategorySelect(null)}
                                    className={`mb-2 w-full rounded-lg px-3 py-2.5 text-left text-sm ${
                                        selectedCategory === null
                                            ? "bg-[#f3eee2] font-semibold text-[#99752f]"
                                            : "text-[#777168]"
                                    }`}
                                >
                                    All Products
                                </Button>

                                <div className="space-y-1">
                                    {renderCategories(categories)}
                                </div>

                                <div className="my-5 border-t border-[#eeeae2]" />

                                <h4 className="mb-4 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#a27b31]">
                                    Maximum Price
                                </h4>

                                <input
                                    type="range"
                                    min={0}
                                    max={highestPrice || 10000}
                                    step={100}
                                    value={Math.min(
                                        maxPrice || highestPrice,
                                        highestPrice || 10000
                                    )}
                                    onChange={(event) =>
                                        setMaxPrice(Number(event.target.value))
                                    }
                                    className="h-1 w-full cursor-pointer appearance-none rounded-full bg-[#e5e0d5] accent-[#a27b31]"
                                />

                                <div className="mt-3 flex items-center justify-between text-xs">
                                    <span className="text-[#aaa49a]">₱0</span>
                                    <span className="font-semibold text-[#292722]">
                                        {formatPrice(maxPrice || highestPrice)}
                                    </span>
                                </div>

                                <div className="mt-6 flex gap-3">
                                    <Button
                                        type="button"
                                        onClick={clearFilters}
                                        className="flex-1 rounded-lg border border-[#ded8cb] py-3 text-xs font-semibold text-[#777168]"
                                    >
                                        Reset
                                    </Button>

                                    <Button
                                        type="button"
                                        onClick={() => setMobileFilterOpen(false)}
                                        className="flex-1 rounded-lg bg-[#171715] py-3 text-xs font-semibold text-white transition hover:bg-[#a27b31]"
                                    >
                                        Apply Filters
                                    </Button>
                                </div>
                            </div>
                        )}

                        {/* ACTIVE FILTERS */}
                        {hasActiveFilters && (
                            <div className="mb-6 flex flex-wrap items-center gap-2">
                                {selectedCategory !== null && (
                                    <span className="rounded-full border border-[#e7dfce] bg-white px-3 py-2 text-[10px] text-[#777168]">
                                        Category selected
                                    </span>
                                )}

                                {search.trim() !== "" && (
                                    <span className="rounded-full border border-[#e7dfce] bg-white px-3 py-2 text-[10px] text-[#777168]">
                                        Search: {search}
                                    </span>
                                )}

                                {sortBy !== "recommended" && (
                                    <span className="rounded-full border border-[#e7dfce] bg-white px-3 py-2 text-[10px] text-[#777168]">
                                        {selectedSortLabel}
                                    </span>
                                )}
                            </div>
                        )}

                        {/* LOADING STATE */}
                        {loading ? (
                            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 2xl:grid-cols-6 2xl:gap-x-5">
                                {Array.from({ length: 12 }).map((_, index) => (
                                    <ProductSkeleton key={index} />
                                ))}
                            </div>
                        ) : error ? (
                            <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-[#ebe7de] bg-white px-6 text-center">
                                <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#f5f0e5]">
                                    <SearchIcon className="h-7 w-7 text-[#a27b31]" />
                                </div>

                                <h3 className="font-serif text-2xl text-[#292722]">
                                    Unable to Load Products
                                </h3>

                                <p className="mt-3 max-w-md text-sm leading-6 text-[#99938a]">
                                    {error}
                                </p>

                                <Button
                                    type="button"
                                    onClick={() =>
                                        setReloadKey((previous) => previous + 1)
                                    }
                                    className="mt-7 rounded-lg bg-[#171715] px-7 py-3.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-white transition hover:bg-[#a27b31]"
                                >
                                    Try Again
                                </Button>
                            </div>
                        ) : filteredProducts.length === 0 ? (
                            <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-[#ebe7de] bg-white px-6 text-center">
                                <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-[#f5f0e5]">
                                    <SearchIcon className="h-7 w-7 text-[#a27b31]" />
                                </div>

                                <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#a27b31]">
                                    No matching results
                                </p>

                                <h3 className="font-serif text-2xl text-[#292722]">
                                    Nothing found just yet.
                                </h3>

                                <p className="mt-3 max-w-sm text-sm leading-7 text-[#99938a]">
                                    Try adjusting your search or removing
                                    some filters to discover more products.
                                </p>

                                <Button
                                    type="button"
                                    onClick={clearFilters}
                                    className="mt-7 rounded-lg border border-[#c6a15b] px-7 py-3.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#99752f] transition hover:bg-[#c6a15b] hover:text-white"
                                >
                                    Clear All Filters
                                </Button>
                            </div>
                        ) : (
                            /* SIX-COLUMN PRODUCT GRID */
                            <div className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-11 lg:grid-cols-4 2xl:grid-cols-6 2xl:gap-x-5">
                                {filteredProducts.map((product) => {
                                    const productSlug =
                                        product.slug ||
                                        createProductSlug(
                                            product.product_name || ""
                                        );

                                    const imageUrl = getImageUrl(
                                        product.product_image
                                    );

                                    const categoryNames =
                                        getProductCategoryNames(product);

                                    const stockValue = Math.max(
                                        0,
                                        Number(product.stocks) || 0
                                    );

                                    const isImportOutOfStock =
                                        Boolean(product.is_import) &&
                                        stockValue <= 0;

                                    return (
                                        <article
                                            key={product.id}
                                            className="group flex min-w-0 flex-col"
                                        >
                                            {/* PRODUCT IMAGE */}
                                            <Link
                                                href={`/products/${productSlug}`}
                                                className="relative block"
                                            >
                                                <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-[#eeece5] shadow-[0_4px_20px_rgba(0,0,0,0.035)] transition-all duration-500 group-hover:shadow-[0_14px_35px_rgba(0,0,0,0.10)]">

                                                    {/* COMPACT PRODUCT BADGES */}
                                                    <div className="absolute inset-x-2 top-2 z-20 flex items-start justify-between gap-1.5 sm:inset-x-3 sm:top-3 sm:gap-2">

                                                        {/* STOCK RIBBON - TOP LEFT */}
                                                        <div
                                                            className={`inline-flex min-h-[21px] shrink-0 items-center gap-1 rounded-full border px-1.5 py-1 shadow-[0_2px_7px_rgba(0,0,0,0.07)] backdrop-blur-md sm:min-h-[23px] sm:gap-1.5 sm:px-2 ${
                                                                !isImportOutOfStock
                                                                    ? "border-white/70 bg-white/90 text-[#49694f]"
                                                                    : "border-[#e7c9c2] bg-[#fff8f6]/95 text-[#9b5147]"
                                                            }`}
                                                        >
                                                            <span
                                                                className={`relative flex h-1 w-1 shrink-0 items-center justify-center rounded-full sm:h-1.5 sm:w-1.5 ${
                                                                    !isImportOutOfStock
                                                                        ? "bg-[#63866a]"
                                                                        : "bg-[#b96a5d]"
                                                                }`}
                                                            >
                                                                {!isImportOutOfStock && (
                                                                    <span className="absolute h-2 w-2 animate-ping rounded-full bg-[#63866a]/30 sm:h-2.5 sm:w-2.5" />
                                                                )}
                                                            </span>

                                                            <span className="whitespace-nowrap text-[6px] font-bold uppercase leading-none tracking-[0.07em] sm:text-[7px] sm:tracking-[0.09em]">
                                                                {stockValue > 0
                                                                    ? `${stockValue} In Stock`
                                                                    : isImportOutOfStock
                                                                      ? "Out of Stock"
                                                                      : "In Stock"}
                                                            </span>
                                                        </div>

                                                        {/* PERSONALIZED RIBBON - TOP RIGHT */}
                                                        {product.is_customizable && (
                                                            <div className="inline-flex min-h-[21px] shrink-0 items-center gap-1 rounded-full border border-[#d4b77c]/70 bg-[#171715]/90 px-1.5 py-1 text-[#e8d2a3] shadow-[0_2px_7px_rgba(0,0,0,0.12)] backdrop-blur-md sm:min-h-[23px] sm:gap-1.5 sm:px-2">
                                                                <svg
                                                                    viewBox="0 0 12 12"
                                                                    className="h-1.5 w-1.5 shrink-0 text-[#d4b77c] sm:h-2 sm:w-2"
                                                                    fill="currentColor"
                                                                    aria-hidden="true"
                                                                >
                                                                    <path d="M6 0.8L7.3 4.7L11.2 6L7.3 7.3L6 11.2L4.7 7.3L0.8 6L4.7 4.7L6 0.8Z" />
                                                                </svg>

                                                                <span className="whitespace-nowrap text-[6px] font-bold uppercase leading-none tracking-[0.07em] sm:text-[7px] sm:tracking-[0.09em]">
                                                                    Personalized
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>

                                                    <Image
                                                        src={imageUrl}
                                                        alt={
                                                            product.product_name ||
                                                            "Awards Central product"
                                                        }
                                                        fill
                                                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1536px) 25vw, 16.66vw"
                                                        unoptimized
                                                        className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                                                        onError={(event) => {
                                                            const target =
                                                                event.currentTarget;

                                                            if (
                                                                !target.src.endsWith(
                                                                    "/images/product-placeholder.png"
                                                                )
                                                            ) {
                                                                target.src =
                                                                    "/images/product-placeholder.png";
                                                            }
                                                        }}
                                                    />

                                                    {/* IMAGE OVERLAY */}
                                                    <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-black/[0.04] opacity-70 transition-opacity duration-500 group-hover:opacity-100" />

                                                    {/* VIEW PRODUCT HOVER */}
                                                    <div className="absolute inset-x-0 bottom-0 translate-y-full p-3 transition-transform duration-300 ease-out group-hover:translate-y-0 sm:p-4">
                                                        <div className="flex items-center justify-center gap-2 rounded-xl bg-white/95 py-3 text-[9px] font-bold uppercase tracking-[0.15em] text-[#292722] shadow-lg backdrop-blur-md sm:text-[10px]">
                                                            View Product

                                                            <svg
                                                                className="h-3.5 w-3.5"
                                                                viewBox="0 0 20 20"
                                                                fill="none"
                                                                aria-hidden="true"
                                                            >
                                                                <path
                                                                    d="M4 10H16M10 4L16 10L10 16"
                                                                    stroke="currentColor"
                                                                    strokeWidth="1.5"
                                                                    strokeLinecap="round"
                                                                    strokeLinejoin="round"
                                                                />
                                                            </svg>
                                                        </div>
                                                    </div>
                                                </div>
                                            </Link>

                                            {/* PRODUCT INFORMATION */}
                                            <div className="flex flex-1 flex-col pt-4 sm:pt-5">
                                                {categoryNames.length > 0 ? (
                                                    <p className="mb-2 truncate text-[8px] font-bold uppercase tracking-[0.17em] text-[#a27b31] sm:text-[9px]">
                                                        {categoryNames.join(" / ")}
                                                    </p>
                                                ) : (
                                                    <p className="mb-2 text-[8px] font-bold uppercase tracking-[0.17em] text-[#aaa49a] sm:text-[9px]">
                                                        Awards Collection
                                                    </p>
                                                )}

                                                <Link
                                                    href={`/products/${productSlug}`}
                                                    className="block"
                                                >
                                                    <h3 className="line-clamp-2 min-h-[42px] text-xs font-semibold leading-5 text-[#292722] transition-colors duration-300 group-hover:text-[#99752f] sm:text-sm sm:leading-6">
                                                        {product.product_name}
                                                    </h3>
                                                </Link>

                                                <div className="mt-auto pt-3">
                                                    <p className="text-sm font-bold tracking-tight text-[#292722] sm:text-base">
                                                        {formatPrice(product.price)}
                                                    </p>

                                                    {/* ADD TO CART OR CONTACT US */}
                                                    {isImportOutOfStock ? (
                                                        <Link
                                                            href="/contact"
                                                            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-[#a27b31] bg-[#FAF6EC] px-2 py-3.5 text-[9px] font-bold uppercase tracking-[0.12em] text-[#8B6A29] transition-all duration-300 hover:bg-[#a27b31] hover:text-white sm:text-[10px]"
                                                        >
                                                            Contact Us →
                                                        </Link>
                                                    ) : (
                                                        <Button
                                                            type="button"
                                                            onClick={() =>
                                                                handleAddToCart(product)
                                                            }
                                                            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#171715] px-2 py-3.5 text-[9px] font-semibold uppercase tracking-[0.11em] text-white transition-all duration-300 hover:bg-[#a27b31] hover:shadow-[0_6px_18px_rgba(162,123,49,0.20)] active:scale-[0.98] sm:text-[10px]"
                                                        >
                                                            <CartIcon />
                                                            <span>Add to Cart</span>
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        )}

                        {/* RESULTS FOOTER */}
                        {!loading &&
                            !error &&
                            filteredProducts.length > 0 && (
                                <div className="mt-14 border-t border-[#e9e5dc] pt-7 text-center">
                                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#aaa49a]">
                                        Showing{" "}
                                        <span className="font-bold text-[#292722]">
                                            {filteredProducts.length}
                                        </span>{" "}
                                        of{" "}
                                        <span className="font-bold text-[#292722]">
                                            {products.length}
                                        </span>{" "}
                                        products
                                    </p>

                                    <div className="mx-auto mt-4 h-px w-12 bg-[#c6a15b]" />
                                </div>
                            )}
                    </div>
                </div>
            </section>
        </main>
    );
}

// =====================================================
// PAGE EXPORT WITH SUSPENSE
// =====================================================

export default function ProductsPage() {
    return (
        <Suspense
            fallback={
                <main className="flex min-h-screen items-center justify-center bg-[#f8f7f3] px-5">
                    <div className="text-center">
                        <div className="mx-auto mb-5 h-9 w-9 animate-spin rounded-full border-2 border-[#e5e0d5] border-t-[#c6a15b]" />

                        <p className="text-[10px] font-medium uppercase tracking-[0.25em] text-[#a27b31]">
                            Loading products
                        </p>
                    </div>
                </main>
            }
        >
            <ProductsPageContent />
        </Suspense>
    );
}
