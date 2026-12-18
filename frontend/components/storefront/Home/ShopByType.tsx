"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

interface MainCategory {
  id: number;
  category_name: string;
  slug: string;
  description?: string;
  category_image?: string | null;
  children?: MainCategory[];
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";

function getApiEndpoint(path: string): string {
    return `${API_URL.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

const FALLBACK_IMAGE = "/images/collections/crystal-awards.jpg";

import { resolveMediaUrl } from "@/lib/mediaUrl";

function getMediaUrl(image?: string | null): string {
    return resolveMediaUrl(image, FALLBACK_IMAGE) || FALLBACK_IMAGE;
}
export default function ShopByType() {
  const [categories, setCategories] = useState<MainCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchMainCategories() {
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
          throw new Error("Unable to load main categories.");
        }

        const data = await response.json();
        const list: MainCategory[] = Array.isArray(data)
          ? data
          : Array.isArray(data.results)
            ? data.results
            : [];

        if (active) {
          setCategories(list.filter((c) => c.id && c.category_name));
        }
      } catch (err) {
        console.error("ShopByType categories error:", err);
        if (active) {
          setError("Unable to load categories at the moment.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void fetchMainCategories();

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="bg-[#FAF9F6] px-6 py-24 md:px-10">
      <div className="mx-auto max-w-7xl">
        <div className="text-center">
          <div className="mb-4 inline-flex items-center gap-3">
            <span className="h-px w-8 bg-[#C6A15B]" />
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#987537]">
              Find Your Perfect Award
            </p>
            <span className="h-px w-8 bg-[#C6A15B]" />
          </div>

          <h2 className="font-serif text-4xl font-medium text-[#171717] md:text-5xl">
            Shop by Award Type
          </h2>

          <p className="mx-auto mt-5 max-w-2xl leading-8 text-[#6E6A61]">
            Explore our main award categories—crafted for every achievement,
            milestone, and celebration.
          </p>
        </div>

        {loading && (
          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="h-80 animate-pulse rounded-2xl border border-[#E6E1D6] bg-white"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="mt-12 rounded-2xl border border-red-200 bg-white p-8 text-center text-sm text-red-600">
            {error}
          </div>
        )}

        {!loading && !error && categories.length === 0 && (
          <div className="mt-12 rounded-2xl border border-[#E6E1D6] bg-white p-10 text-center text-sm text-[#6E6A61]">
            No main categories available yet.
          </div>
        )}

        {!loading && !error && categories.length > 0 && (
          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category, index) => (
              <Link
                href={`/products?category=${encodeURIComponent(category.slug)}`}
                key={category.id}
                className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#E6E1D6] bg-white shadow-[0_8px_28px_rgba(23,23,23,0.03)] transition-all duration-300 hover:-translate-y-1.5 hover:border-[#D4AF37] hover:shadow-[0_18px_40px_rgba(23,23,23,0.08)]"
              >
                <div className="relative h-52 w-full overflow-hidden bg-[#ECE8DF]">
                  <Image
                    src={getMediaUrl(category.category_image)}
                    alt={category.category_name}
                    fill
                    unoptimized
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />

                  <div className="absolute left-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/90 font-serif text-sm font-semibold text-[#987537] shadow-sm backdrop-blur-sm transition-colors group-hover:bg-[#171717] group-hover:text-[#E6C77E]">
                    {String(index + 1).padStart(2, "0")}
                  </div>

                  <span className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-sm text-[#171717] shadow-sm backdrop-blur-sm transition-all duration-300 group-hover:bg-[#D4AF37] group-hover:text-black">
                    ↗
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <h3 className="font-serif text-2xl font-medium text-[#171717] transition-colors group-hover:text-[#987537]">
                      {category.category_name}
                    </h3>

                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#6E6A61]">
                      {category.description ||
                        "Explore handcrafted awards and recognition pieces in this category."}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-[#F1EDE4] pt-4 text-xs font-semibold uppercase tracking-[0.16em] text-[#A8843D]">
                    <span>Browse {category.category_name}</span>
                    <span className="transition-transform duration-300 group-hover:translate-x-1">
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
