
"use client";
import Button from "@/components/ui/Button";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/types/product";
import { resolveMediaUrl } from "@/lib/mediaUrl";
import { useCart } from "@/components/storefront/Cart/CartContext";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api";

const MAX_RELATED_PRODUCTS = 4;

type GalleryImage = {
    id: number;
    image: string;
    created_at?: string;
};

type ProductWithMedia = Product & {
    product_images?: GalleryImage[];
    product_video?: string | null;
    product_glb?: string | null;
    is_customizable?: boolean;
};

type ProductMedia = {
    id: string;
    type: "image" | "video";
    url: string;
    label: string;
};

function getImageUrl(path?: string | null): string {
    return (
        resolveMediaUrl(path, "/images/product-placeholder.png") ||
        "/images/product-placeholder.png"
    );
}

function createProductSlug(name: string): string {
    return name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

function formatPrice(price: string | number): string {
    return new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP",
        minimumFractionDigits: 2,
    }).format(Number(price) || 0);
}

function getProductMedia(product: ProductWithMedia): ProductMedia[] {
    const media: ProductMedia[] = [];

    if (product.product_image) {
        media.push({
            id: "primary-image",
            type: "image",
            url: getImageUrl(product.product_image),
            label: "Main image",
        });
    }

    product.product_images?.forEach((image) => {
        if (image.image) {
            media.push({
                id: `gallery-${image.id}`,
                type: "image",
                url: getImageUrl(image.image),
                label: "Product image",
            });
        }
    });

    if (product.product_video) {
        media.push({
            id: "product-video",
            type: "video",
            url: getImageUrl(product.product_video),
            label: "Product video",
        });
    }

    return media;
}

function ProductPlaceholder() {
    return (
        <div className="flex h-full w-full items-center justify-center bg-[#eeece7]">
            <div className="text-center">
                <span className="text-4xl text-[#b99b61]">ACP</span>
                <p className="mt-2 text-xs tracking-[0.25em] text-[#777]">
                    AWARDS CENTRAL
                </p>
            </div>
        </div>
    );
}

interface ProductDetailsClientProps {
    slug: string;
}

export default function ProductDetailsClient({
    slug,
}: ProductDetailsClientProps) {
    const { addToCart, openCart } = useCart();

    const [product, setProduct] = useState<ProductWithMedia | null>(null);
    const [products, setProducts] = useState<ProductWithMedia[]>([]);
    const [activeMediaId, setActiveMediaId] = useState("primary-image");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const videoRef = useRef<HTMLVideoElement>(null);

    const fetchProducts = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const response = await fetch(`${API_URL}/products/`, {
                cache: "no-store",
            });

            if (!response.ok) {
                throw new Error("Unable to load products.");
            }

            const data = await response.json();

            const productList: ProductWithMedia[] = Array.isArray(data)
                ? data
                : data.results || [];

            setProducts(productList);

            const selectedProduct = productList.find(
                (item) => createProductSlug(item.product_name) === slug
            );

            if (!selectedProduct) {
                setProduct(null);
                setError("The product you are looking for could not be found.");
                return;
            }

            setProduct(selectedProduct);

            const media = getProductMedia(selectedProduct);

            setActiveMediaId(media[0]?.id || "primary-image");
        } catch (err) {
            console.error("Product details error:", err);
            setError("Unable to load this product. Please try again later.");
        } finally {
            setLoading(false);
        }
    }, [slug]);

    useEffect(() => {
        if (slug) {
            fetchProducts();
        }
    }, [slug, fetchProducts]);

    const mediaItems = useMemo(
        () => (product ? getProductMedia(product) : []),
        [product]
    );

    const activeMedia =
        mediaItems.find((media) => media.id === activeMediaId) ||
        mediaItems[0];

    const relatedProducts = useMemo(() => {
        if (!product) return [];

        return products
            .filter(
                (item) =>
                    item.id !== product.id &&
                    item.product_type === product.product_type
            )
            .slice(0, MAX_RELATED_PRODUCTS);
    }, [product, products]);

    // Automatically play the video when the selected media is a video.
    useEffect(() => {
        if (activeMedia?.type !== "video") return;

        const video = videoRef.current;

        if (!video) return;

        video.load();

        const playVideo = async () => {
            try {
                await video.play();
            } catch (error) {
                // Some browsers block autoplay depending on their settings.
                console.info("Video autoplay was blocked by the browser:", error);
            }
        };

        playVideo();
    }, [activeMedia?.id, activeMedia?.url]);

    const handleMediaChange = (media: ProductMedia) => {
        setActiveMediaId(media.id);
    };

    const handleAddToCart = () => {
        if (!product) return;

        addToCart(product);
        openCart();
    };

    if (loading) {
        return (
            <div className="flex min-h-[70vh] items-center justify-center bg-[#f8f8f8]">
                <div className="text-center">
                    <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-[#e5dfd3] border-t-[#b99b61]" />
                    <p className="mt-5 text-sm tracking-[0.15em] text-[#777]">
                        LOADING PRODUCT
                    </p>
                </div>
            </div>
        );
    }

    if (error || !product) {
        return (
            <section className="flex min-h-[70vh] items-center justify-center bg-[#f8f8f8] px-6">
                <div className="max-w-md text-center">
                    <p className="text-xs font-semibold tracking-[0.3em] text-[#b99b61]">
                        AWARDS CENTRAL
                    </p>

                    <h1 className="mt-5 text-3xl font-semibold text-[#171717]">
                        Product unavailable
                    </h1>

                    <p className="mt-3 text-sm leading-7 text-[#777]">
                        {error || "This product could not be found."}
                    </p>

                    <Link
                        href="/products"
                        className="mt-8 inline-flex items-center justify-center border border-[#b99b61] bg-[#171717] px-8 py-3 text-xs font-semibold tracking-[0.15em] text-white transition hover:bg-[#b99b61]"
                    >
                        BACK TO PRODUCTS
                    </Link>
                </div>
            </section>
        );
    }

    return (
        <div className="min-h-screen bg-[#f8f8f8]">
            {/* PRODUCT DETAILS */}
            <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10 lg:py-16">
                {/* BREADCRUMB */}
                <div className="mb-8 flex flex-wrap items-center gap-2 text-xs text-[#888]">
                    <Link
                        href="/"
                        className="transition hover:text-[#b99b61]"
                    >
                        Home
                    </Link>

                    <span>/</span>

                    <Link
                        href="/products"
                        className="transition hover:text-[#b99b61]"
                    >
                        Products
                    </Link>

                    <span>/</span>

                    <span className="max-w-[200px] truncate text-[#171717]">
                        {product.product_name}
                    </span>
                </div>

                <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-16">
                    {/* PRODUCT GALLERY */}
                    <div className="min-w-0">
                        <div className="group relative aspect-square overflow-hidden rounded-sm border border-[#e9e5dd] bg-white shadow-[0_15px_50px_rgba(0,0,0,0.04)]">
                            {activeMedia?.type === "video" ? (
                                <video
                                    key={activeMedia.url}
                                    ref={videoRef}
                                    src={activeMedia.url}
                                    controls
                                    autoPlay
                                    playsInline
                                    muted
                                    preload="auto"
                                    className="h-full w-full bg-black object-contain"
                                >
                                    Your browser does not support video playback.
                                </video>
                            ) : activeMedia?.type === "image" ? (
                                <Image
                                    key={activeMedia.url}
                                    src={activeMedia.url}
                                    alt={product.product_name}
                                    fill
                                    priority
                                    unoptimized
                                    onError={(event) => {
                                        event.currentTarget.style.display = "none";
                                    }}
                                    className="object-contain p-8 transition duration-700 group-hover:scale-[1.03] sm:p-12"
                                />
                            ) : (
                                <ProductPlaceholder />
                            )}

                            {/* MEDIA INDICATOR */}
                            {activeMedia?.type === "video" && (
                                <div className="pointer-events-none absolute left-4 top-4 z-10">
                                    <span className="bg-black/75 px-3 py-2 text-[10px] font-semibold tracking-[0.2em] text-white backdrop-blur-sm">
                                        PRODUCT VIDEO
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* THUMBNAILS */}
                        {mediaItems.length > 0 && (
                            <div className="mt-5">
                                <div className="mb-3 flex items-center justify-between">
                                    <p className="text-[10px] font-semibold tracking-[0.2em] text-[#777]">
                                        PRODUCT GALLERY
                                    </p>

                                    <p className="text-[10px] text-[#999]">
                                        {mediaItems.length}{" "}
                                        {mediaItems.length === 1 ? "ITEM" : "ITEMS"}
                                    </p>
                                </div>

                                <div className="flex flex-wrap gap-3">
                                    {mediaItems.map((media, index) => {
                                        const isActive =
                                            activeMedia?.id === media.id;

                                        return (
                                            <Button
                                                key={media.id}
                                                type="button"
                                                onClick={() =>
                                                    handleMediaChange(media)
                                                }
                                                aria-label={
                                                    media.type === "video"
                                                        ? "Play product video"
                                                        : `View product image ${index + 1}`
                                                }
                                                aria-pressed={isActive}
                                                className={`group relative h-20 w-20 overflow-hidden border bg-white transition-all duration-300 sm:h-24 sm:w-24 ${
                                                    isActive
                                                        ? "border-[#b99b61] ring-1 ring-[#b99b61]"
                                                        : "border-[#e5e1d9] hover:border-[#b99b61]"
                                                }`}
                                            >
                                                {media.type === "image" ? (
                                                    <Image
                                                        src={media.url}
                                                        alt={`${product.product_name} - Image ${index + 1}`}
                                                        fill
                                                        unoptimized
                                                        className="object-contain p-2 transition duration-500 group-hover:scale-110"
                                                    />
                                                ) : (
                                                    <div className="relative flex h-full w-full items-center justify-center bg-[#171717]">
                                                        <video
                                                            src={media.url}
                                                            muted
                                                            preload="metadata"
                                                            className="absolute inset-0 h-full w-full object-cover opacity-60"
                                                        />

                                                        <span className="relative z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/70 bg-black/40 text-white transition group-hover:scale-110 group-hover:bg-[#b99b61]">
                                                            <svg
                                                                viewBox="0 0 24 24"
                                                                fill="currentColor"
                                                                className="ml-0.5 h-4 w-4"
                                                                aria-hidden="true"
                                                            >
                                                                <path d="M8 5.14v13.72c0 .78.85 1.26 1.52.86l11.43-6.86a1 1 0 0 0 0-1.72L9.52 4.28A1 1 0 0 0 8 5.14Z" />
                                                            </svg>
                                                        </span>

                                                        <span className="absolute bottom-1.5 left-0 right-0 z-10 text-center text-[8px] font-semibold tracking-[0.15em] text-white">
                                                            VIDEO
                                                        </span>
                                                    </div>
                                                )}

                                                {isActive && (
                                                    <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[#b99b61]" />
                                                )}
                                            </Button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* PRODUCT INFORMATION */}
                    <div className="flex flex-col pt-1 lg:pt-4">
                        <div className="mb-5 flex items-center gap-3">
                            <span className="h-px w-8 bg-[#b99b61]" />

                            <span className="text-[10px] font-semibold tracking-[0.3em] text-[#a18450]">
                                AWARDS CENTRAL COLLECTION
                            </span>
                        </div>

                        <h1 className="max-w-xl text-3xl font-semibold leading-tight tracking-[-0.03em] text-[#171717] sm:text-4xl lg:text-[42px]">
                            {product.product_name}
                        </h1>

                        <div className="mt-6">
                            <p className="text-xs font-medium tracking-[0.2em] text-[#999]">
                                PRICE
                            </p>

                            <p className="mt-2 text-3xl font-semibold tracking-tight text-[#a18450]">
                                {formatPrice(product.price)}
                            </p>
                        </div>

                        <div className="my-8 h-px w-full bg-[#e6e2da]" />

                        {/* PRODUCT DESCRIPTION */}
                        <div>
                            <h2 className="text-xs font-semibold tracking-[0.2em] text-[#171717]">
                                PRODUCT DESCRIPTION
                            </h2>

                            <p className="mt-4 whitespace-pre-line text-sm leading-8 text-[#777]">
                                {product.product_description ||
                                    "Contact us for more information about this product."}
                            </p>
                        </div>

                        {/* PRODUCT INFORMATION */}
                        <div className="mt-8 grid grid-cols-2 gap-4 border-y border-[#e6e2da] py-6">
                            <div>
                                <p className="text-[10px] font-semibold tracking-[0.18em] text-[#999]">
                                    PRODUCT TYPE
                                </p>

                                <p className="mt-2 text-sm font-medium text-[#292929]">
                                    {product.product_type || "General"}
                                </p>
                            </div>

                            <div>
                                <p className="text-[10px] font-semibold tracking-[0.18em] text-[#999]">
                                    AVAILABILITY
                                </p>

                                <p
                                    className={`mt-2 text-sm font-medium ${
                                        product.is_import && product.stocks <= 0
                                            ? "text-[#a66b59]"
                                            : "text-[#667c55]"
                                    }`}
                                >
                                    {product.stocks > 0
                                        ? `${product.stocks} in stock`
                                        : product.is_import
                                          ? "Contact us"
                                          : "Instock"}
                                </p>
                            </div>
                        </div>

                        {/* ACTION BUTTONS */}
                        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                            {Boolean(product.is_import) &&
                            Number(product.stocks) <= 0 ? (
                                <Link
                                    href="/contact"
                                    className="inline-flex min-h-14 flex-1 items-center justify-center border border-[#a27b31] bg-[#FAF6EC] px-7 text-center text-xs font-bold tracking-[0.16em] text-[#8B6A29] transition duration-300 hover:bg-[#a27b31] hover:text-white"
                                >
                                    CONTACT US →
                                </Link>
                            ) : (
                                <Button
                                    type="button"
                                    onClick={handleAddToCart}
                                    className="inline-flex min-h-14 flex-1 items-center justify-center gap-3 bg-[#b99b61] px-7 text-center text-xs font-semibold tracking-[0.16em] text-white transition duration-300 hover:bg-[#171717]"
                                >
                                    <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.7"
                                        className="h-5 w-5"
                                        aria-hidden="true"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            d="M3 3h2l2.2 11.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 2-1.6L21 7H6"
                                        />
                                        <circle cx="10" cy="20" r="1" />
                                        <circle cx="18" cy="20" r="1" />
                                    </svg>
                                    ADD TO CART
                                </Button>
                            )}

                            {Boolean(product.is_import) &&
                            Number(product.stocks) <= 0 ? (
                                <Button
                                    type="button"
                                    disabled
                                    className="inline-flex min-h-14 flex-1 cursor-not-allowed items-center justify-center bg-[#d8d2c7] px-7 text-center text-xs font-semibold tracking-[0.16em] text-[#7c776d]"
                                >
                                    {product.is_customizable ||
                                    product.product_glb
                                        ? "CUSTOMIZE (AFTER PAYMENT)"
                                        : "BOOK AN ARTIST (AFTER PAYMENT)"}
                                </Button>
                            ) : product.is_customizable ||
                              product.product_glb ? (
                                <Link
                                    href={`/customize/${product.id}`}
                                    className="inline-flex min-h-14 flex-1 items-center justify-center bg-[#171717] px-7 text-center text-xs font-semibold tracking-[0.16em] text-white transition duration-300 hover:bg-[#a18450]"
                                >
                                    CUSTOMIZE (AFTER PAYMENT)
                                </Link>
                            ) : (
                                <Link
                                    href={`/book-artist/${product.id}`}
                                    className="inline-flex min-h-14 flex-1 items-center justify-center bg-[#171717] px-7 text-center text-xs font-semibold tracking-[0.16em] text-white transition duration-300 hover:bg-[#a18450]"
                                >
                                    BOOK AN ARTIST (AFTER PAYMENT)
                                </Link>
                            )}

                            <Link
                                href="/products"
                                className="inline-flex min-h-14 flex-1 items-center justify-center border border-[#d8d2c7] bg-transparent px-7 text-center text-xs font-semibold tracking-[0.16em] text-[#292929] transition duration-300 hover:border-[#171717] hover:bg-[#171717] hover:text-white"
                            >
                                BACK TO PRODUCTS
                            </Link>
                        </div>

                        <div className="mt-8 flex items-center gap-3">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#b99b61]" />

                            <p className="text-[10px] tracking-[0.12em] text-[#999]">
                                CRAFTED FOR RECOGNITION. MADE TO BE REMEMBERED.
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* RELATED PRODUCTS */}
            {relatedProducts.length > 0 && (
                <section className="border-t border-[#e9e5dd] bg-white">
                    <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-10 lg:py-20">
                        <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                            <div>
                                <p className="text-[10px] font-semibold tracking-[0.3em] text-[#a18450]">
                                    YOU MAY ALSO LIKE
                                </p>

                                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#171717]">
                                    Related Products
                                </h2>

                                <p className="mt-2 text-sm text-[#888]">
                                    Explore more products from this collection.
                                </p>
                            </div>

                            <Link
                                href="/products"
                                className="w-fit border-b border-[#b99b61] pb-1 text-xs font-semibold tracking-[0.15em] text-[#171717] transition hover:text-[#a18450]"
                            >
                                VIEW ALL PRODUCTS
                            </Link>
                        </div>

                        <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-4">
                            {relatedProducts.map((item) => (
                                <Link
                                    key={item.id}
                                    href={`/products/${createProductSlug(
                                        item.product_name
                                    )}`}
                                    className="group"
                                >
                                    <div className="relative aspect-square overflow-hidden border border-[#eeeae3] bg-[#f8f8f8]">
                                        {item.product_image ? (
                                            <Image
                                                src={getImageUrl(
                                                    item.product_image
                                                )}
                                                alt={item.product_name}
                                                fill
                                                unoptimized
                                                className="object-contain p-5 transition duration-700 group-hover:scale-105"
                                            />
                                        ) : (
                                            <ProductPlaceholder />
                                        )}

                                        <div className="absolute inset-x-0 bottom-0 h-1 bg-[#b99b61] transition-transform duration-300 [transform:scaleX(0)] group-hover:[transform:scaleX(1)]" />
                                    </div>

                                    <div className="pt-4">
                                        <p className="line-clamp-2 text-sm font-medium text-[#292929] transition group-hover:text-[#a18450]">
                                            {item.product_name}
                                        </p>

                                        <p className="mt-2 text-sm font-semibold text-[#a18450]">
                                            {formatPrice(item.price)}
                                        </p>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </div>
                </section>
            )}
        </div>
    );
}
