
"use client";
import Button from "@/components/ui/Button";

import { FormEvent, useEffect, useState } from "react";
import {
    Category,
    CategoryPayload,
} from "../services/categoryService";

interface CategoryFormProps {
    categories: Category[];
    editingCategory: Category | null;
    onSubmit: (data: CategoryPayload) => Promise<void>;
    onCancel: () => void;
}

export default function CategoryForm({
    categories,
    editingCategory,
    onSubmit,
    onCancel,
}: CategoryFormProps) {
    const [categoryName, setCategoryName] = useState("");
    const [description, setDescription] = useState("");
    const [parent, setParent] = useState("");

    const [categoryImage, setCategoryImage] = useState<File | null>(null);
    const [categoryVideo, setCategoryVideo] = useState<File | null>(null);

    const [imagePreview, setImagePreview] = useState("");
    const [videoPreview, setVideoPreview] = useState("");

    const [removeImage, setRemoveImage] = useState(false);
    const [removeVideo, setRemoveVideo] = useState(false);

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        setCategoryName(editingCategory?.category_name || "");
        setDescription(editingCategory?.description || "");

        setParent(
            editingCategory?.parent != null
                ? String(editingCategory.parent)
                : ""
        );

        setCategoryImage(null);
        setCategoryVideo(null);

        setImagePreview(editingCategory?.category_image || "");
        setVideoPreview(editingCategory?.category_video || "");

        setRemoveImage(false);
        setRemoveVideo(false);
        setError("");
    }, [editingCategory]);

    // Generate image preview.
    useEffect(() => {
        if (!categoryImage) return;

        const url = URL.createObjectURL(categoryImage);
        setImagePreview(url);

        return () => URL.revokeObjectURL(url);
    }, [categoryImage]);

    // Generate video preview.
    useEffect(() => {
        if (!categoryVideo) return;

        const url = URL.createObjectURL(categoryVideo);
        setVideoPreview(url);

        return () => URL.revokeObjectURL(url);
    }, [categoryVideo]);

    const flattenCategories = (
        items: Category[],
        result: Category[] = []
    ): Category[] => {
        items.forEach((item) => {
            if (item.id !== editingCategory?.id) {
                result.push(item);
                flattenCategories(item.children || [], result);
            }
        });

        return result;
    };

    const handleImageChange = (file?: File) => {
        setError("");

        if (!file) return;

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp",
        ];

        if (!allowedTypes.includes(file.type)) {
            setError("Please select a JPG, PNG, or WEBP image.");
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            setError("Image size must not exceed 10 MB.");
            return;
        }

        setCategoryImage(file);
        setRemoveImage(false);
    };

    const handleVideoChange = (file?: File) => {
        setError("");

        if (!file) return;

        const allowedTypes = [
            "video/mp4",
            "video/webm",
            "video/quicktime",
        ];

        const extension = file.name.split(".").pop()?.toLowerCase();

        if (
            !allowedTypes.includes(file.type) &&
            !["mp4", "webm", "mov"].includes(extension || "")
        ) {
            setError("Please select an MP4, WEBM, or MOV video.");
            return;
        }

        if (file.size > 100 * 1024 * 1024) {
            setError("Video size must not exceed 100 MB.");
            return;
        }

        setCategoryVideo(file);
        setRemoveVideo(false);
    };

    const handleRemoveImage = () => {
        setCategoryImage(null);
        setImagePreview("");
        setRemoveImage(true);
    };

    const handleRemoveVideo = () => {
        setCategoryVideo(null);
        setVideoPreview("");
        setRemoveVideo(true);
    };

    const resetForm = () => {
        setCategoryName("");
        setDescription("");
        setParent("");

        setCategoryImage(null);
        setCategoryVideo(null);

        setImagePreview("");
        setVideoPreview("");

        setRemoveImage(false);
        setRemoveVideo(false);
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!categoryName.trim()) {
            setError("Category name is required.");
            return;
        }

        try {
            setSaving(true);
            setError("");

            const payload: CategoryPayload = {
                category_name: categoryName.trim(),
                description: description.trim(),
                parent: parent ? Number(parent) : null,
                category_image: categoryImage,
                category_video: categoryVideo,
                remove_category_image: removeImage,
                remove_category_video: removeVideo,
            };

            // Temporary debugging: verify actual File objects.
            console.log("Category image:", payload.category_image);
            console.log(
                "Is image a File:",
                payload.category_image instanceof File
            );
            console.log("Category video:", payload.category_video);
            console.log(
                "Is video a File:",
                payload.category_video instanceof File
            );

            await onSubmit(payload);

            if (!editingCategory) {
                resetForm();
            }
        } catch (err: any) {
            setError(err.message || "Unable to save category.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
        >
            <h2 className="mb-4 text-lg font-semibold text-gray-900">
                {editingCategory ? "Edit Category" : "Add Category"}
            </h2>

            {error && (
                <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {/* Category Name */}
            <div className="mb-4">
                <label className="mb-1 block text-sm font-medium text-gray-700">
                    Category Name
                </label>

                <input
                    type="text"
                    value={categoryName}
                    onChange={(e) => setCategoryName(e.target.value)}
                    placeholder="Enter category name"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 outline-none focus:border-blue-500"
                    required
                />
            </div>

            {/* Description */}
            <div className="mb-4">
                <label className="mb-1 block text-sm font-medium text-gray-700">
                    Description
                </label>

                <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Enter category description"
                    rows={3}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 outline-none focus:border-blue-500"
                />
            </div>

            {/* Category Image */}
            <div className="mb-5">
                <label className="mb-2 block text-sm font-medium text-gray-700">
                    Category Image
                </label>

                <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) =>
                        handleImageChange(e.target.files?.[0])
                    }
                    className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:text-sm file:font-medium file:text-blue-700 hover:file:bg-blue-100"
                />

                <p className="mt-1 text-xs text-gray-500">
                    JPG, PNG, or WEBP. Maximum size: 10 MB.
                </p>

                {imagePreview && !removeImage && (
                    <div className="relative mt-3 w-full max-w-xs overflow-hidden rounded-lg border border-gray-200">
                        <img
                            src={imagePreview}
                            alt="Category preview"
                            className="h-40 w-full object-cover"
                        />

                        <Button
                            type="button"
                            onClick={handleRemoveImage}
                            className="absolute right-2 top-2 rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                        >
                            Remove Image
                        </Button>
                    </div>
                )}

                {removeImage && (
                    <p className="mt-2 text-xs text-amber-700">
                        The existing image will be removed when you save.
                    </p>
                )}
            </div>

            {/* Category Video */}
            <div className="mb-5">
                <label className="mb-2 block text-sm font-medium text-gray-700">
                    Category Video
                </label>

                <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    onChange={(e) =>
                        handleVideoChange(e.target.files?.[0])
                    }
                    className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:text-sm file:font-medium file:text-blue-700 hover:file:bg-blue-100"
                />

                <p className="mt-1 text-xs text-gray-500">
                    MP4, WEBM, or MOV. Maximum size: 100 MB.
                </p>

                {videoPreview && !removeVideo && (
                    <div className="relative mt-3 w-full max-w-sm overflow-hidden rounded-lg border border-gray-200 bg-black">
                        <video
                            key={videoPreview}
                            src={videoPreview}
                            controls
                            playsInline
                            className="max-h-64 w-full"
                        />

                        <Button
                            type="button"
                            onClick={handleRemoveVideo}
                            className="absolute right-2 top-2 rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                        >
                            Remove Video
                        </Button>
                    </div>
                )}

                {removeVideo && (
                    <p className="mt-2 text-xs text-amber-700">
                        The existing video will be removed when you save.
                    </p>
                )}
            </div>

            {/* Parent Category */}
            <div className="mb-5">
                <label className="mb-1 block text-sm font-medium text-gray-700">
                    Parent Category
                </label>

                <select
                    value={parent}
                    onChange={(e) => setParent(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 outline-none focus:border-blue-500"
                >
                    <option value="">None (Main Category)</option>

                    {flattenCategories(categories).map((category) => (
                        <option key={category.id} value={category.id}>
                            {category.category_name}
                        </option>
                    ))}
                </select>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-2">
                <Button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {saving
                        ? "Saving..."
                        : editingCategory
                        ? "Update Category"
                        : "Add Category"}
                </Button>

                {editingCategory && (
                    <Button
                        type="button"
                        onClick={onCancel}
                        disabled={saving}
                        className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                        Cancel
                    </Button>
                )}
            </div>
        </form>
    );
}
