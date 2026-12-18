
"use client";
import Button from "@/components/ui/Button";

import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";

import { showNotificationModal } from "@/components/ui/NotificationModalProvider";
import { productService, getMediaUrl } from "../services/productService";
import type { Product, ProductCategory } from "../types/product";

type GalleryImage = {
  id: number;
  image: string;
  created_at?: string;
};

type ProductWithMedia = Product & {
  product_images?: GalleryImage[];
  product_video?: string | null;
};

type Props = {
  mode: "create" | "edit";
  productId?: number;
  embedded?: boolean;
  onCancel?: () => void;
  onSuccess?: () => void;
};

const MAX_PRODUCT_IMAGES = 5;

const initialForm = {
  product_name: "",
  product_description: "",
  stocks: "0",
  meta_description: "",
  price: "0",
  product_type: "",
  is_import: false,
  is_best_seller: false,
  is_customizable: false,
};

const inputClass =
  "w-full rounded-xl border border-[#E5E1D8] bg-[#FCFBF8] px-4 py-3.5 text-sm text-[#25231F] outline-none transition-all placeholder:text-[#AAA59A] hover:border-[#C9BDA5] focus:border-[#B9975B] focus:bg-white focus:ring-4 focus:ring-[#B9975B]/10 disabled:cursor-not-allowed disabled:opacity-50";

const labelClass =
  "mb-2 block text-[11px] font-bold uppercase tracking-[0.13em] text-[#615D54]";

const sectionClass =
  "overflow-hidden rounded-2xl border border-[#EAE6DE] bg-white shadow-[0_3px_15px_rgba(35,30,20,0.025)]";

function getCategoryName(category: ProductCategory): string {
  return category.category_name || category.name || "Unnamed category";
}

function SectionIcon({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D6B574]/25 bg-[#D6B574]/10 text-[#9D7B3F]">
      {children}
    </span>
  );
}

function SectionHeader({
  number,
  title,
  description,
  icon,
}: {
  number: string;
  title: string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-4 border-b border-[#EEEAE2] px-5 py-5 sm:px-7 sm:py-6">
      <SectionIcon>{icon}</SectionIcon>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[9px] font-bold tracking-[0.18em] text-[#B9975B]">
            {number}
          </span>
          <h2 className="text-base font-bold tracking-tight text-[#25231F] sm:text-lg">
            {title}
          </h2>
        </div>
        <p className="mt-1 text-xs leading-6 text-[#918C81] sm:text-sm">
          {description}
        </p>
      </div>
    </div>
  );
}

function UploadHint({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <p className="mt-2 text-[11px] leading-5 text-[#989286]">
      {children}
    </p>
  );
}

function UploadIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-6 w-6"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path
        d="M12 16V4m0 0L7 9m5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ImageIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-5 w-5"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path
        d="m21 15-5-5L5 21"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function VideoIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-5 w-5"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m10 9 5 3-5 3V9Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ModelIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-5 w-5"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path
        d="m12 2 9 5v10l-9 5-9-5V7l9-5Z"
        strokeLinejoin="round"
      />
      <path
        d="m3.5 7.5 8.5 5 8.5-5M12 22V12.5M7.5 4.5l9 5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-4 w-4"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path
        d="m5 12 4 4L19 6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-4 w-4"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden="true"
    >
      <path
        d="M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function ProductForm({
  mode,
  productId,
  embedded = false,
  onCancel,
  onSuccess,
}: Props) {
  const router = useRouter();

  const [form, setForm] = useState(initialForm);

  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<number[]>([]);

  const [productImage, setProductImage] = useState<File | null>(null);
  const [currentImage, setCurrentImage] = useState<string | null>(null);

  const [galleryFiles, setGalleryFiles] = useState<File[]>([]);
  const [currentGallery, setCurrentGallery] = useState<GalleryImage[]>([]);
  const [deletedGalleryIds, setDeletedGalleryIds] = useState<number[]>([]);

  const [productVideo, setProductVideo] = useState<File | null>(null);
  const [currentVideo, setCurrentVideo] = useState<string | null>(null);
  const [removeCurrentVideo, setRemoveCurrentVideo] = useState(false);

  const [productGlb, setProductGlb] = useState<File | null>(null);
  const [currentGlb, setCurrentGlb] = useState<string | null>(null);

  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [primaryPreview, setPrimaryPreview] = useState<string | null>(null);
  const [galleryPreviews, setGalleryPreviews] = useState<string[]>([]);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!productImage) {
      setPrimaryPreview(null);
      return;
    }

    const url = URL.createObjectURL(productImage);
    setPrimaryPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [productImage]);

  useEffect(() => {
    const urls = galleryFiles.map((file) => URL.createObjectURL(file));
    setGalleryPreviews(urls);

    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [galleryFiles]);

  useEffect(() => {
    if (!productVideo) {
      setVideoPreview(null);
      return;
    }

    const url = URL.createObjectURL(productVideo);
    setVideoPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [productVideo]);

  useEffect(() => {
    let active = true;

    async function loadData() {
      try {
        const categoryData = await productService.categories();

        if (!active) return;

        setCategories(categoryData);

        if (mode === "edit" && productId) {
          const product = (await productService.get(
            productId
          )) as ProductWithMedia;

          if (!active) return;

          setForm({
            product_name: product.product_name || "",
            product_description: product.product_description || "",
            stocks: String(product.stocks ?? 0),
            meta_description: product.meta_description || "",
            price: String(product.price ?? 0),
            product_type: product.product_type || "",
            is_import: Boolean(product.is_import),
            is_best_seller: Boolean(product.is_best_seller),
            is_customizable: Boolean(product.is_customizable),
          });

          setCurrentImage(product.product_image || null);
          setCurrentGlb(product.product_glb || null);
          setCurrentVideo(product.product_video || null);
          setCurrentGallery(product.product_images || []);

          const categoryIds =
            product.category_ids ||
            product.categories?.map((category) => category.id) ||
            [];

          setSelectedCategories(categoryIds);
        }
      } catch (err) {
        console.error("Failed to load product form:", err);

        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load product information."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadData();

    return () => {
      active = false;
    };
  }, [mode, productId]);

  function updateField(
    field: keyof typeof initialForm,
    value: string | boolean
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function toggleCategory(categoryId: number) {
    setSelectedCategories((previous) =>
      previous.includes(categoryId)
        ? previous.filter((id) => id !== categoryId)
        : [...previous, categoryId]
    );
  }

  function appendCategories(
    formData: FormData,
    categoryList: ProductCategory[]
  ) {
    categoryList.forEach((category) => {
      if (selectedCategories.includes(category.id)) {
        formData.append("category_ids", String(category.id));
      }

      if (category.children?.length) {
        appendCategories(formData, category.children);
      }
    });
  }

  const remainingGallery = useMemo(
    () =>
      currentGallery.filter(
        (image) => !deletedGalleryIds.includes(image.id)
      ),
    [currentGallery, deletedGalleryIds]
  );

  const totalPictureCount =
    (productImage || currentImage ? 1 : 0) +
    remainingGallery.length +
    galleryFiles.length;

  const remainingImageSlots = Math.max(
    0,
    MAX_PRODUCT_IMAGES -
      (productImage || currentImage ? 1 : 0) -
      remainingGallery.length -
      galleryFiles.length
  );

  function handleGalleryFiles(files: FileList | null) {
    if (!files?.length) return;

    const selectedFiles = Array.from(files);
    const validFiles = selectedFiles.filter((file) =>
      ["image/jpeg", "image/png", "image/webp"].includes(file.type)
    );

    if (validFiles.length !== selectedFiles.length) {
      setError("Only JPG, PNG, and WEBP images are supported.");
    } else {
      setError("");
    }

    const availableSlots = Math.max(
      0,
      MAX_PRODUCT_IMAGES -
        ((productImage || currentImage) ? 1 : 0) -
        remainingGallery.length -
        galleryFiles.length
    );

    if (availableSlots <= 0) {
      setError("You can upload a maximum of 5 product pictures.");
      return;
    }

    if (validFiles.length > availableSlots) {
      setError(
        `You can only add ${availableSlots} more image${
          availableSlots === 1 ? "" : "s"
        }. The maximum is 5 product pictures.`
      );
    }

    setGalleryFiles((previous) => [
      ...previous,
      ...validFiles.slice(0, availableSlots),
    ]);
  }

  function removeGalleryFile(index: number) {
    setGalleryFiles((previous) =>
      previous.filter((_, fileIndex) => fileIndex !== index)
    );
  }

  function removeExistingGalleryImage(imageId: number) {
    setDeletedGalleryIds((previous) =>
      previous.includes(imageId) ? previous : [...previous, imageId]
    );
  }

  function handlePrimaryImageChange(file: File | null) {
    if (!file) {
      setProductImage(null);
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("The primary image must be JPG, PNG, or WEBP.");
      return;
    }

    setError("");
    setProductImage(file);
  }

  function handleVideoChange(file: File | null) {
    if (!file) return;

    const allowedTypes = ["video/mp4", "video/webm", "video/quicktime"];
    const allowedExtensions = /\.(mp4|webm|mov)$/i;

    if (
      !allowedTypes.includes(file.type) &&
      !allowedExtensions.test(file.name)
    ) {
      setError("The product video must be MP4, WEBM, or MOV.");
      return;
    }

    setError("");
    setProductVideo(file);
    setRemoveCurrentVideo(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setError("");

    try {
      const formData = new FormData();

      formData.append("product_name", form.product_name);
      formData.append("product_description", form.product_description);
      formData.append("stocks", form.stocks);
      formData.append("meta_description", form.meta_description);
      formData.append("price", form.price);
      formData.append("product_type", form.product_type);

      formData.append("is_import", String(form.is_import));
      formData.append("is_best_seller", String(form.is_best_seller));
      formData.append("is_customizable", String(form.is_customizable));

      appendCategories(formData, categories);

      if (productImage) {
        formData.append("product_image", productImage);
      }

      if (productGlb) {
        formData.append("product_glb", productGlb);
      }

      galleryFiles.forEach((file) => {
        formData.append("product_images_upload", file);
      });

      deletedGalleryIds.forEach((imageId) => {
        formData.append("delete_product_image_ids", String(imageId));
      });

      if (productVideo) {
        formData.append("product_video", productVideo);
      } else if (removeCurrentVideo) {
        formData.append("product_video", "");
      }

      if (mode === "edit" && productId) {
        await productService.update(productId, formData);

        showNotificationModal({
          tone: "success",
          title: "Product Updated",
          message: "Your product changes have been saved successfully.",
        });
      } else {
        await productService.create(formData);

        showNotificationModal({
          tone: "success",
          title: "Product Added",
          message: "The new product has been added to the catalog.",
        });
      }

      if (onSuccess) {
        onSuccess();
      } else {
        router.push("/admin/products");
        router.refresh();
      }
    } catch (err) {
      console.error("Product save failed:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to save product. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  function renderCategories(
    categoryList: ProductCategory[],
    level = 0
  ) {
    return categoryList.map((category) => {
      const selected = selectedCategories.includes(category.id);

      return (
        <div key={category.id}>
          <label
            className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 transition-colors ${
              selected
                ? "bg-[#F8F3E9]"
                : "hover:bg-[#F8F7F3]"
            }`}
            style={{ paddingLeft: `${12 + level * 20}px` }}
          >
            <input
              type="checkbox"
              checked={selected}
              onChange={() => toggleCategory(category.id)}
              className="h-4 w-4 rounded border-[#C9C2B5] accent-[#A9874D] focus:ring-[#B9975B]"
            />
            <span
              className={`text-sm ${
                selected
                  ? "font-semibold text-[#8B6D39]"
                  : "text-[#625F58]"
              }`}
            >
              {getCategoryName(category)}
            </span>
            {selected && (
              <span className="ml-auto text-[#A9874D]">
                <CheckIcon />
              </span>
            )}
          </label>

          {category.children?.length
            ? renderCategories(category.children, level + 1)
            : null}
        </div>
      );
    });
  }

  if (loading) {
    return (
      <div className="flex min-h-[350px] items-center justify-center bg-[#F8F7F3] p-8">
        <div className="text-center">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-[#E5DDCE] border-t-[#A9874D]" />
          <p className="mt-4 text-sm font-medium text-[#77746C]">
            Loading product information...
          </p>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex min-h-0 flex-col bg-[#F8F7F3]"
    >


      {/* FORM CONTENT */}
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-5 sm:space-y-6 sm:px-7 sm:py-7">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-700"
          >
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-100 font-bold">
              !
            </span>
            <div className="min-w-0 flex-1 leading-6">{error}</div>
            <Button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss error"
              className="text-red-500 transition hover:text-red-800"
            >
              ×
            </Button>
          </div>
        )}

        {/* BASIC INFORMATION */}
        <section className={sectionClass}>
          <SectionHeader
            number="01"
            title="Basic Information"
            description="The essential details customers will see in your product listing."
            icon={<ImageIcon />}
          />

          <div className="space-y-5 p-5 sm:p-7">
            <div>
              <label className={labelClass}>
                Product Name <span className="text-[#B9975B]">*</span>
              </label>
              <input
                required
                value={form.product_name}
                onChange={(event) =>
                  updateField("product_name", event.target.value)
                }
                className={inputClass}
                placeholder="Enter product name"
              />
            </div>

            <div>
              <label className={labelClass}>Product Description</label>
              <textarea
                rows={5}
                value={form.product_description}
                onChange={(event) =>
                  updateField("product_description", event.target.value)
                }
                className={`${inputClass} resize-y`}
                placeholder="Describe the product, its features, and what makes it special..."
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <label className={labelClass}>SEO Meta Description</label>
                <span className="text-[10px] text-[#AAA398]">
                  {form.meta_description.length}/160
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={160}
                value={form.meta_description}
                onChange={(event) =>
                  updateField("meta_description", event.target.value)
                }
                className={`${inputClass} resize-y`}
                placeholder="Write a short description for search engine results..."
              />
            </div>
          </div>
        </section>

        {/* PRICING */}
        <section className={sectionClass}>
          <SectionHeader
            number="02"
            title="Pricing & Inventory"
            description="Set the product price and manage available stock."
            icon={
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden="true"
              >
                <path
                  d="M12 2v20m5-15H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"
                  strokeLinecap="round"
                />
              </svg>
            }
          />

          <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-7">
            <div>
              <label className={labelClass}>
                Price <span className="text-[#B9975B]">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#A9874D]">
                  ₱
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={form.price}
                  onChange={(event) =>
                    updateField("price", event.target.value)
                  }
                  className={`${inputClass} pl-9`}
                  placeholder="0.00"
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>
                Available Stocks <span className="text-[#B9975B]">*</span>
              </label>
              <input
                type="number"
                min="0"
                required
                value={form.stocks}
                onChange={(event) =>
                  updateField("stocks", event.target.value)
                }
                className={inputClass}
                placeholder="0"
              />
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass}>Product Type</label>
              <input
                value={form.product_type}
                onChange={(event) =>
                  updateField("product_type", event.target.value)
                }
                className={inputClass}
                placeholder="e.g. Trophy, Plaque, Medal"
              />
            </div>
          </div>
        </section>

        {/* CATEGORIES */}
        <section className={sectionClass}>
          <SectionHeader
            number="03"
            title="Product Categories"
            description="Choose the categories where this product should appear."
            icon={
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="8" height="8" rx="1" />
                <rect x="13" y="3" width="8" height="8" rx="1" />
                <rect x="3" y="13" width="8" height="8" rx="1" />
                <rect x="13" y="13" width="8" height="8" rx="1" />
              </svg>
            }
          />

          <div className="p-5 sm:p-7">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-xs font-semibold text-[#625F58]">
                Available Categories
              </p>
              <span className="rounded-full bg-[#F5F0E6] px-3 py-1 text-[10px] font-bold text-[#96733D]">
                {selectedCategories.length} selected
              </span>
            </div>

            <div className="max-h-64 overflow-y-auto rounded-xl border border-[#EAE6DE] bg-[#FCFBF8] p-2">
              {categories.length ? (
                renderCategories(categories)
              ) : (
                <p className="p-5 text-center text-sm text-[#918C81]">
                  No categories available.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* SETTINGS */}
        <section className={sectionClass}>
          <SectionHeader
            number="04"
            title="Product Settings"
            description="Control how this product is classified and displayed."
            icon={
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="3" />
                <path
                  d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.6-1.4-2.4L7.3 15a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1 0 2Z"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            }
          />

          <div className="grid gap-3 p-5 sm:grid-cols-3 sm:p-7">
            {[
              {
                key: "is_import" as const,
                label: "Imported Product",
                description: "Identify imported products.",
              },
              {
                key: "is_best_seller" as const,
                label: "Best Seller",
                description: "Highlight this product.",
              },
              {
                key: "is_customizable" as const,
                label: "Customizable",
                description: "Allow customer customization.",
              },
            ].map((setting) => {
              const checked = form[setting.key];

              return (
                <label
                  key={setting.key}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-all duration-200 ${
                    checked
                      ? "border-[#C7A66B]/60 bg-[#F9F5EC]"
                      : "border-[#EAE6DE] bg-white hover:border-[#D4C8B1] hover:bg-[#FCFBF8]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(event) =>
                      updateField(setting.key, event.target.checked)
                    }
                    className="mt-1 h-4 w-4 rounded border-[#C9C2B5] accent-[#A9874D] focus:ring-[#B9975B]"
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-[#39362F]">
                      {setting.label}
                    </span>
                    <span className="mt-1 block text-[11px] leading-5 text-[#918C81]">
                      {setting.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </section>

        {/* PRODUCT PICTURES */}
        <section className={sectionClass}>
          <SectionHeader
            number="05"
            title="Product Pictures"
            description="Manage the primary product image and additional gallery photos."
            icon={<ImageIcon />}
          />

          <div className="space-y-7 p-5 sm:p-7">
            <div>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#39362F]">
                    Primary Product Image
                  </h3>
                  <p className="mt-1 text-xs text-[#918C81]">
                    The main image displayed in your product catalog.
                  </p>
                </div>
                <span className="rounded-full bg-[#F5F0E6] px-3 py-1.5 text-[10px] font-bold text-[#96733D]">
                  Main Image
                </span>
              </div>

              <div className="flex flex-col gap-4 rounded-xl border border-dashed border-[#DCD5C8] bg-[#FCFBF8] p-4 sm:flex-row sm:items-center sm:p-5">
                {(primaryPreview || currentImage) ? (
                  <div className="relative h-36 w-full shrink-0 overflow-hidden rounded-xl border border-[#EAE6DE] bg-white sm:w-36">
                    <img
                      src={
                        primaryPreview ||
                        getMediaUrl(currentImage || "") ||
                        ""
                      }
                      alt="Primary product"
                      className="h-full w-full object-contain p-2"
                    />
                    {primaryPreview && (
                      <span className="absolute inset-x-0 bottom-0 bg-[#171715]/85 py-1.5 text-center text-[9px] font-bold uppercase tracking-wider text-[#D6B574]">
                        New Image
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="flex h-36 w-full shrink-0 flex-col items-center justify-center rounded-xl border border-[#EAE6DE] bg-white text-[#B5AD9E] sm:w-36">
                    <ImageIcon />
                    <span className="mt-2 text-[10px]">No image selected</span>
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-[#DCD5C8] bg-white px-4 py-5 text-center transition hover:border-[#B9975B] hover:bg-[#FAF7F0]">
                    <span className="text-[#A9874D]">
                      <UploadIcon />
                    </span>
                    <span className="mt-2 text-xs font-bold text-[#39362F]">
                      Upload or replace primary image
                    </span>
                    <span className="mt-1 text-[10px] text-[#989286]">
                      Select JPG, PNG, or WEBP
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(event) =>
                        handlePrimaryImageChange(
                          event.target.files?.[0] || null
                        )
                      }
                      className="sr-only"
                    />
                  </label>

                  <UploadHint>
                    Uploading a new image replaces the current primary image.
                  </UploadHint>

                  {productImage && (
                    <Button
                      type="button"
                      onClick={() => setProductImage(null)}
                      className="mt-2 text-xs font-semibold text-red-600 hover:text-red-800"
                    >
                      Cancel new primary image
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {mode === "edit" && currentGallery.length > 0 && (
              <div className="border-t border-[#EEEAE2] pt-7">
                <div className="mb-4">
                  <h3 className="text-sm font-bold text-[#39362F]">
                    Existing Gallery
                  </h3>
                  <p className="mt-1 text-xs text-[#918C81]">
                    Remove existing photos or keep them in your gallery.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {currentGallery.map((image) => {
                    const isDeleted = deletedGalleryIds.includes(image.id);

                    return (
                      <div
                        key={image.id}
                        className={`relative overflow-hidden rounded-xl border bg-white transition ${
                          isDeleted
                            ? "border-red-200 opacity-50"
                            : "border-[#EAE6DE]"
                        }`}
                      >
                        <div className="aspect-square">
                          <img
                            src={getMediaUrl(image.image) || ""}
                            alt="Product gallery"
                            className="h-full w-full object-contain p-2"
                          />
                        </div>

                        {isDeleted ? (
                          <div className="absolute inset-0 flex items-center justify-center bg-white/80 p-2">
                            <span className="text-center text-[10px] font-bold text-red-600">
                              Marked for removal
                            </span>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            onClick={() =>
                              removeExistingGalleryImage(image.id)
                            }
                            aria-label="Remove existing image"
                            className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-[#171715]/85 text-white transition hover:bg-red-600"
                          >
                            <TrashIcon />
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {deletedGalleryIds.length > 0 && (
                  <Button
                    type="button"
                    onClick={() => setDeletedGalleryIds([])}
                    className="mt-4 text-xs font-bold text-[#96733D] transition hover:text-[#171715]"
                  >
                    Undo removed images
                  </Button>
                )}
              </div>
            )}

            <div className="border-t border-[#EEEAE2] pt-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#39362F]">
                    Additional Gallery Images
                  </h3>
                  <p className="mt-1 text-xs text-[#918C81]">
                    Add more product angles and details.
                  </p>
                </div>
                <span className="rounded-full bg-[#F5F0E6] px-3 py-1.5 text-[10px] font-bold text-[#96733D]">
                  {totalPictureCount}/5 pictures
                </span>
              </div>

              <label
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-5 py-7 text-center transition ${
                  remainingImageSlots > 0
                    ? "border-[#DCD5C8] bg-[#FCFBF8] hover:border-[#B9975B] hover:bg-[#FAF7F0]"
                    : "cursor-not-allowed border-[#EAE6DE] bg-[#F5F3EE] opacity-60"
                }`}
              >
                <span className="text-[#A9874D]">
                  <UploadIcon />
                </span>
                <span className="mt-3 text-xs font-bold text-[#39362F]">
                  {remainingImageSlots > 0
                    ? "Select additional images"
                    : "Maximum image limit reached"}
                </span>
                <span className="mt-1 text-[10px] text-[#989286]">
                  {remainingImageSlots} additional slot
                  {remainingImageSlots === 1 ? "" : "s"} available · JPG, PNG,
                  WEBP
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  disabled={remainingImageSlots <= 0}
                  onChange={(event) => {
                    handleGalleryFiles(event.target.files);
                    event.currentTarget.value = "";
                  }}
                  className="sr-only"
                />
              </label>

              {galleryFiles.length > 0 && (
                <div className="mt-5">
                  <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#A9874D]">
                    Newly Selected Images
                  </p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {galleryFiles.map((file, index) => (
                      <div
                        key={`${file.name}-${index}`}
                        className="relative overflow-hidden rounded-xl border border-[#E8D8B8] bg-white"
                      >
                        <div className="aspect-square">
                          <img
                            src={galleryPreviews[index]}
                            alt={file.name}
                            className="h-full w-full object-contain p-2"
                          />
                        </div>
                        <Button
                          type="button"
                          onClick={() => removeGalleryFile(index)}
                          aria-label="Remove selected image"
                          className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-[#171715]/85 text-white transition hover:bg-red-600"
                        >
                          <TrashIcon />
                        </Button>
                        <div className="truncate border-t border-[#EEEAE2] px-2 py-2 text-[10px] text-[#77746C]">
                          {file.name}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* VIDEO */}
        <section className={sectionClass}>
          <SectionHeader
            number="06"
            title="Product Video"
            description="Give customers a closer look at the product."
            icon={<VideoIcon />}
          />

          <div className="space-y-5 p-5 sm:p-7">
            {mode === "edit" &&
              currentVideo &&
              !removeCurrentVideo &&
              !videoPreview && (
                <div>
                  <p className={labelClass}>Current Product Video</p>
                  <video
                    key={currentVideo}
                    controls
                    preload="metadata"
                    className="max-h-72 w-full rounded-xl border border-[#EAE6DE] bg-black"
                  >
                    <source src={getMediaUrl(currentVideo) || ""} />
                    Your browser does not support video playback.
                  </video>
                  <Button
                    type="button"
                    onClick={() => {
                      setRemoveCurrentVideo(true);
                      setProductVideo(null);
                    }}
                    className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-red-600 hover:text-red-800"
                  >
                    <TrashIcon />
                    Remove current video
                  </Button>
                </div>
              )}

            {videoPreview && (
              <div>
                <p className={labelClass}>New Video Preview</p>
                <video
                  key={videoPreview}
                  controls
                  className="max-h-72 w-full rounded-xl border border-[#EAE6DE] bg-black"
                >
                  <source src={videoPreview} />
                  Your browser does not support video playback.
                </video>
                <Button
                  type="button"
                  onClick={() => setProductVideo(null)}
                  className="mt-3 text-xs font-semibold text-red-600 hover:text-red-800"
                >
                  Remove selected video
                </Button>
              </div>
            )}

            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#DCD5C8] bg-[#FCFBF8] px-5 py-7 text-center transition hover:border-[#B9975B] hover:bg-[#FAF7F0]">
              <span className="text-[#A9874D]">
                <UploadIcon />
              </span>
              <span className="mt-3 text-xs font-bold text-[#39362F]">
                {currentVideo && !removeCurrentVideo
                  ? "Replace product video"
                  : "Upload product video"}
              </span>
              <span className="mt-1 text-[10px] text-[#989286]">
                MP4, WEBM, or MOV
              </span>
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                onChange={(event) =>
                  handleVideoChange(event.target.files?.[0] || null)
                }
                className="sr-only"
              />
            </label>

            {removeCurrentVideo && !productVideo && (
              <p className="rounded-lg bg-red-50 px-4 py-3 text-xs font-medium text-red-600">
                The current video will be removed when you save.
              </p>
            )}
          </div>
        </section>

        {/* 3D MODEL */}
        <section className={sectionClass}>
          <SectionHeader
            number="07"
            title="3D Product Model"
            description="Upload a GLB model for products that support 3D customization."
            icon={<ModelIcon />}
          />

          <div className="space-y-5 p-5 sm:p-7">
            {mode === "edit" && currentGlb && (
              <div className="flex items-start gap-3 rounded-xl border border-[#EAE6DE] bg-[#FCFBF8] p-4">
                <span className="rounded-lg bg-[#F1EBDD] p-2 text-[#96733D]">
                  <ModelIcon />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#39362F]">
                    Current 3D Model
                  </p>
                  <p className="mt-1 break-all text-[11px] text-[#918C81]">
                    {currentGlb.split("/").pop()}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#EAF3EA] px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-[#4E7952]">
                  Uploaded
                </span>
              </div>
            )}

            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#DCD5C8] bg-[#FCFBF8] px-5 py-7 text-center transition hover:border-[#B9975B] hover:bg-[#FAF7F0]">
              <span className="text-[#A9874D]">
                <UploadIcon />
              </span>
              <span className="mt-3 text-xs font-bold text-[#39362F]">
                {mode === "edit"
                  ? "Replace 3D model"
                  : "Upload 3D model"}
              </span>
              <span className="mt-1 text-[10px] text-[#989286]">
                GLB format only
              </span>
              <input
                type="file"
                accept=".glb,model/gltf-binary"
                onChange={(event) =>
                  setProductGlb(event.target.files?.[0] || null)
                }
                className="sr-only"
              />
            </label>

            {productGlb && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[#E8D8B8] bg-[#FAF7F0] px-4 py-3">
                <p className="min-w-0 truncate text-xs font-medium text-[#6E5833]">
                  {productGlb.name}
                </p>
                <Button
                  type="button"
                  onClick={() => setProductGlb(null)}
                  className="shrink-0 text-xs font-bold text-red-600 hover:text-red-800"
                >
                  Remove
                </Button>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* STICKY FOOTER */}
      <div className="sticky bottom-0 z-20 flex flex-col-reverse gap-3 border-t border-[#E8E3D9] bg-white/95 px-4 py-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <p className="hidden text-[10px] text-[#A09A8F] sm:block">
          <span className="text-[#B9975B]">*</span> Required fields
        </p>

        <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
          {embedded && onCancel && (
            <Button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className="min-h-[46px] rounded-xl border border-[#E3DED4] bg-white px-6 py-3 text-xs font-bold text-[#625F58] transition hover:bg-[#F8F7F3] disabled:opacity-50"
            >
              Cancel
            </Button>
          )}

          <Button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#171715] px-7 py-3 text-xs font-bold uppercase tracking-[0.12em] text-[#D6B574] shadow-sm transition hover:bg-[#30291D] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#D6B574]/30 border-t-[#D6B574]" />
                Saving Product...
              </>
            ) : (
              <>
                {mode === "edit" ? "Save Changes" : "Create Product"}
                <span aria-hidden="true">→</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}
