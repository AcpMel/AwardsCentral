"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";

interface Category {
  id: number;
  category_name: string;
  slug: string;
  description?: string;
  category_image?: string | null;
  parent_name?: string;
  children?: Category[];
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";

function getApiEndpoint(path: string): string {
  return `${API_URL.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

const FALLBACK_IMAGE = "/images/collections/crystal-awards.jpg";

function getMediaUrl(image?: string | null): string {
  if (!image) return FALLBACK_IMAGE;

  if (image.startsWith("http://") || image.startsWith("https://")) {
    return image;
  }

  // Relative media paths should be served through the same-origin proxy.
  return `/${image.replace(/^\/+/, "")}`;
}

function collectSubCategories(
  categories: Category[],
  parentName = "",
): Category[] {
  const subs: Category[] = [];
  for (const cat of categories) {
    if (parentName && cat.id && cat.category_name) {
      subs.push({ ...cat, parent_name: parentName });
    }
    if (Array.isArray(cat.children) && cat.children.length > 0) {
      subs.push(...collectSubCategories(cat.children, cat.category_name));
    }
  }
  return subs;
}

function shuffleCategories(categories: Category[]): Category[] {
  const shuffled = [...categories];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const randomIndex = Math.floor(Math.random() * (i + 1));

    [shuffled[i], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[i]];
  }

  return shuffled.slice(0, 3);
}

export default function FeaturedCollections() {
  const [collections, setCollections] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(getApiEndpoint("categories/tree/"), {
          method: "GET",
          headers: {
            Accept: "application/json",
          },
          cache: "no-store",
        });
        if (!response.ok) {
          throw new Error("Unable to load featured collections.");
        }

        const data = await response.json();

        // Supports either a regular array or paginated response.
        const categories: Category[] = Array.isArray(data)
          ? data
          : Array.isArray(data.results)
            ? data.results
            : [];

        const validSubCategories = collectSubCategories(categories);
        const fallbackRootCategories = categories.filter(
          (category) => category.id && category.category_name,
        );

        setCollections(
          shuffleCategories(
            validSubCategories.length > 0
              ? validSubCategories
              : fallbackRootCategories,
          ),
        );
      } catch (err) {
        console.error("Featured collections error:", err);
        setError("Unable to load collections at the moment.");
      } finally {
        setLoading(false);
      }
    };

    fetchCategories();
  }, []);

  return (
    <section className="bg-[#171715] px-5 py-20 text-white sm:px-8 md:py-28 lg:px-16">
      <div className="mx-auto max-w-7xl">
        {/* HEADER */}
        <div className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#d8b45c] sm:text-xs">
              Made to be remembered
            </p>

            <h2 className="mt-4 max-w-xl font-serif text-4xl font-medium leading-tight sm:text-5xl">
              Collections that celebrate excellence.
            </h2>
          </div>

          <Link
            href="/products"
            className="group inline-flex w-fit items-center border-b border-[#d8b45c]/60 pb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#e5d5ad] transition hover:text-[#d8b45c]"
          >
            Explore All Products
            <span className="ml-4 text-lg transition-transform group-hover:translate-x-1">
              →
            </span>
          </Link>
        </div>

        {/* LOADING STATE */}
        {loading && (
          <div className="grid gap-5 md:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="min-h-[420px] animate-pulse bg-[#292824] sm:min-h-[480px]"
              />
            ))}
          </div>
        )}

        {/* ERROR STATE */}
        {!loading && error && (
          <div className="py-12 text-center text-sm text-white/60">{error}</div>
        )}

        {/* EMPTY STATE */}
        {!loading && !error && collections.length === 0 && (
          <div className="py-12 text-center text-sm text-white/60">
            No featured collections available yet.
          </div>
        )}

        {/* COLLECTION CARDS */}
        {!loading && collections.length > 0 && (
          <div className="grid gap-6 md:grid-cols-3">
            {collections.map((collection, index) => (
              <Link
                href={`/products?category=${encodeURIComponent(
                  collection.slug,
                )}`}
                key={collection.id}
                className="group relative isolate min-h-[430px] overflow-hidden rounded-2xl border border-white/10 bg-[#292824] shadow-[0_18px_45px_rgba(0,0,0,0.4)] transition-all duration-500 hover:-translate-y-1.5 hover:border-[#d8b45c]/50 sm:min-h-[490px]"
              >
                <Image
                  src={getMediaUrl(collection.category_image)}
                  alt={collection.category_name}
                  fill
                  unoptimized
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover transition duration-700 group-hover:scale-105"
                />

                {/* IMAGE OVERLAY */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-black/10 transition duration-500 group-hover:from-black/95 group-hover:via-black/45" />

                {/* TOP COLLECTION PILL */}
                <div className="absolute left-6 top-6 rounded-full border border-white/15 bg-black/50 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#e5c77d] backdrop-blur-md">
                  {collection.parent_name
                    ? collection.parent_name
                    : `Sub-Collection ${String(index + 1).padStart(2, "0")}`}
                </div>

                {/* CONTENT */}
                <div className="absolute inset-x-0 bottom-0 p-7 sm:p-8">
                  <h3 className="font-serif text-3xl font-medium text-white transition-colors group-hover:text-[#f0d690] sm:text-4xl">
                    {collection.category_name}
                  </h3>

                  <p className="mt-3 line-clamp-3 max-w-sm text-sm leading-7 text-white/75">
                    {collection.description ||
                      "Discover our collection of carefully crafted awards and recognition pieces."}
                  </p>

                  <div className="mt-6 flex items-center justify-between border-t border-white/20 pt-4 text-xs font-bold uppercase tracking-[0.16em] text-[#e5c77d] transition-colors group-hover:border-[#d8b45c]/60">
                    <span>Discover Collection</span>

                    <span className="text-lg transition-transform duration-300 group-hover:translate-x-2">
                      →
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
