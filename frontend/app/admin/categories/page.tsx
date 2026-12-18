"use client";
import Button from "@/components/ui/Button";

import { useEffect, useMemo, useState } from "react";
import ExportCsvButton from "@/components/admin/ExportCsvButton";
import AdminPageActions from "@/components/admin/AdminPageActions";
import AdminTablePagination, { useAdminTablePage } from "@/components/admin/AdminTablePagination";

import { showNotificationModal } from "@/components/ui/NotificationModalProvider";
import CategoryForm from "./components/CategoryForm";
import DeleteCategory from "./components/DeleteCategory";
import ProductAssignment from "./components/ProductAssignment";

import { useCategories } from "./hooks/useCategories";
import { useProductAssignments } from "./hooks/useProductAssignments";

import { Category, CategoryPayload } from "./services/categoryService";

type CategoryFormData = {
  category_name: string;
  description: string;
  parent: number | null;
  category_image: File | null;
  category_video: File | null;
  remove_category_image: boolean;
  remove_category_video: boolean;
};

type ModalType = "add" | "edit" | "view" | "delete" | null;

function findCategory(categories: Category[], id: number): Category | null {
  for (const category of categories) {
    if (category.id === id) return category;

    const found = findCategory(category.children || [], id);

    if (found) return found;
  }

  return null;
}

function getCategoryAndDescendantIds(category: Category): number[] {
  const ids = [category.id];

  for (const child of category.children || []) {
    ids.push(...getCategoryAndDescendantIds(child));
  }

  return ids;
}

function flattenCategories(
  categories: Category[],
  level = 0,
  parentName = "",
): Array<{
  category: Category;
  level: number;
  parentName: string;
}> {
  return categories.flatMap((category) => [
    {
      category,
      level,
      parentName,
    },
    ...flattenCategories(
      category.children || [],
      level + 1,
      category.category_name,
    ),
  ]);
}

function countDescendants(category: Category): number {
  return (category.children || []).reduce(
    (total, child) => total + 1 + countDescendants(child),
    0,
  );
}

function CategoryModal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/50 px-3 py-4 backdrop-blur-sm sm:px-5 sm:py-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="my-auto flex max-h-[calc(100dvh-32px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:max-h-[calc(100dvh-48px)]">
        <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-5 py-4 sm:px-6">
          <h2 className="text-lg font-semibold text-gray-900">{title}</h2>

          <Button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-xl text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
          >
            &times;
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {children}
        </div>
      </div>
    </div>
  );
}

function CategoryDetails({
  category,
  categories,
}: {
  category: Category;
  categories: Category[];
}) {
  const categoryData = category;

  const parent =
    category.parent != null ? findCategory(categories, category.parent) : null;

  const image = categoryData.category_image;
  const video = categoryData.category_video;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
          Category name
        </p>
        <h3 className="mt-1 text-xl font-semibold text-gray-900">
          {category.category_name}
        </h3>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-gray-50 p-4">
          <p className="text-xs font-medium text-gray-500">Category type</p>
          <p className="mt-1 text-sm font-semibold text-gray-900">
            {category.parent == null ? "Main Category" : "Subcategory"}
          </p>
        </div>

        <div className="rounded-xl bg-gray-50 p-4">
          <p className="text-xs font-medium text-gray-500">Parent Category</p>
          <p className="mt-1 text-sm font-semibold text-gray-900">
            {parent?.category_name || "None"}
          </p>
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
          Description
        </p>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-700">
          {category.description || "No description provided."}
        </p>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-400">
          Subcategories ({category.children?.length || 0})
        </p>

        {category.children?.length ? (
          <div className="flex flex-wrap gap-2">
            {category.children.map((child) => (
              <span
                key={child.id}
                className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700"
              >
                {child.category_name}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500">No subcategories.</p>
        )}
      </div>

      <div>
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
          Category Image
        </p>

        {image ? (
          <img
            src={image}
            alt={category.category_name}
            className="max-h-64 w-full rounded-xl border border-gray-200 object-cover"
          />
        ) : (
          <div className="rounded-xl border border-dashed border-gray-300 px-4 py-8 text-center text-sm text-gray-400">
            No category image uploaded.
          </div>
        )}
      </div>

      <div>
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
          Category Video
        </p>

        {video ? (
          <video
            src={video}
            controls
            playsInline
            className="max-h-72 w-full rounded-xl bg-black"
          />
        ) : (
          <div className="rounded-xl border border-dashed border-gray-300 px-4 py-8 text-center text-sm text-gray-400">
            No category video uploaded.
          </div>
        )}
      </div>
    </div>
  );
}

export default function CategoriesPage() {
  const {
    categories,
    loading: categoriesLoading,
    error: categoryError,
    fetchCategories,
    addCategory,
    editCategory,
    deleteCategory,
  } = useCategories();

  const {
    products,
    loading: productsLoading,
    error: productError,
    fetchProducts,
    assignProducts,
    removeProduct,
  } = useProductAssignments();

  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    null,
  );
  const [categorySearch, setCategorySearch] = useState("");
  const [categoryTypeFilter, setCategoryTypeFilter] = useState("all");

  const [activeCategory, setActiveCategory] = useState<Category | null>(null);

  const [modal, setModal] = useState<ModalType>(null);
  const [pageError, setPageError] = useState("");

  const selectedCategory = useMemo(() => {
    if (selectedCategoryId === null) return null;

    return findCategory(categories, selectedCategoryId);
  }, [categories, selectedCategoryId]);

  const tableCategories = useMemo(
    () => flattenCategories(categories),
    [categories],
  );
  const filteredTableCategories = useMemo(() => {
    const query = categorySearch.trim().toLowerCase();
    return tableCategories.filter(({ category, level, parentName }) => {
      const matchesQuery = !query || `${category.category_name} ${category.slug || ""} ${category.description || ""} ${parentName}`.toLowerCase().includes(query);
      const matchesType = categoryTypeFilter === "all" ||
        (categoryTypeFilter === "main" && level === 0) ||
        (categoryTypeFilter === "sub" && level > 0);
      return matchesQuery && matchesType;
    });
  }, [tableCategories, categorySearch, categoryTypeFilter]);
  const categoryPagination = useAdminTablePage(filteredTableCategories);

  const mainCategoryCount = categories.length;
  const totalCategoryCount = tableCategories.length;

  useEffect(() => {
    const token = localStorage.getItem("awardscentral_admin_access");

    if (!token) {
      window.location.href = "/admin/login";
    }
  }, []);

  const openAddModal = () => {
    setPageError("");
    setActiveCategory(null);
    setModal("add");
  };

  const openEditModal = (category: Category) => {
    setPageError("");
    setActiveCategory(category);
    setModal("edit");
  };

  const openViewModal = (category: Category) => {
    setActiveCategory(category);
    setModal("view");
  };

  const openDeleteModal = (category: Category) => {
    setPageError("");
    setActiveCategory(category);
    setModal("delete");
  };

  const closeModal = () => {
    setModal(null);
    setActiveCategory(null);
  };

  const handleCategorySubmit = async (data: CategoryPayload) => {
    setPageError("");

    try {
      if (modal === "edit" && activeCategory) {
        await editCategory(activeCategory.id, data);
        showNotificationModal({
          tone: "success",
          title: "Category Updated",
          message: `Category "${data.category_name}" has been updated.`,
        });
      } else {
        await addCategory(data);
        showNotificationModal({
          tone: "success",
          title: "Category Added",
          message: `Category "${data.category_name}" has been created.`,
        });
      }

      closeModal();
      await fetchCategories();
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Unable to save the category.");

      throw error;
    }
  };
  const handleDeleteCategory = async (id: number) => {
    setPageError("");

    const categoryToDelete = findCategory(categories, id);

    if (!categoryToDelete) {
      throw new Error("Category not found.");
    }

    const affectedIds = getCategoryAndDescendantIds(categoryToDelete);

    try {
      await deleteCategory(id);

      if (
        selectedCategoryId !== null &&
        affectedIds.includes(selectedCategoryId)
      ) {
        setSelectedCategoryId(null);
      }

      closeModal();
      await fetchCategories();
      showNotificationModal({
        tone: "success",
        title: "Category Deleted",
        message: `Category "${categoryToDelete.category_name}" has been deleted.`,
      });
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Unable to delete the category.");
      throw error;
    }
  };

  const handleAssignProducts = async (
    productIds: number[],
    categoryId: number,
  ) => {
    await assignProducts(productIds, categoryId);
    await fetchProducts();
    showNotificationModal({
      tone: "success",
      title: "Products Assigned",
      message: `${productIds.length} product(s) assigned to category.`,
    });
  };

  const handleRemoveProduct = async (productId: number, categoryId: number) => {
    await removeProduct(productId, categoryId);
    await fetchProducts();
    showNotificationModal({
      tone: "success",
      title: "Product Unassigned",
      message: "Product removed from category.",
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6">
      <div className="mx-auto max-w-7xl">
        <header className="mb-7 flex flex-col gap-5 border-b border-gray-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#a17a2b]">Catalog management</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-950">Product Categories</h1>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-gray-500">Manage categories, subcategories, media, and product assignments.</p>
          </div>
          <AdminPageActions>
            <Button type="button" onClick={openAddModal} className="rounded-lg bg-gradient-to-r from-[#C6A15B] to-[#E6C77E] px-5 py-2.5 text-sm font-bold text-[#171717] shadow-sm transition hover:from-[#D4AF37] hover:to-[#F0D58F]">
              <span className="mr-1 text-lg leading-none">+</span> Add Category
            </Button>
          </AdminPageActions>
        </header>

        {(pageError || categoryError || productError) && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {pageError || categoryError || productError}
          </div>
        )}

        {/* CATEGORY SUMMARY */}
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <p className="text-sm text-gray-500">Total Categories</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">
              {totalCategoryCount}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <p className="text-sm text-gray-500">Main Categories</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">
              {mainCategoryCount}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <p className="text-sm text-gray-500">Subcategories</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">
              {totalCategoryCount - mainCategoryCount}
            </p>
          </div>
        </div>

        {/* CATEGORY TABLE */}
        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-gray-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Category List</h2>
              <p className="mt-1 text-xs text-gray-500">View and manage all main categories and subcategories.</p>
            </div>
            <AdminPageActions className="sm:justify-end">
              <ExportCsvButton filename="categories" rows={filteredTableCategories} columns={[
                { header: "ID", value: (row) => row.category.id },
                { header: "Category", value: (row) => row.category.category_name },
                { header: "Slug", value: (row) => row.category.slug || "" },
                { header: "Level", value: (row) => row.level === 0 ? "Main" : "Subcategory" },
                { header: "Parent", value: (row) => row.parentName },
                { header: "Description", value: (row) => row.category.description || "" },
              ]} />
              <Button type="button" onClick={fetchCategories} disabled={categoriesLoading} className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:border-amber-300 hover:bg-amber-50 disabled:opacity-50">
                {categoriesLoading ? "Refreshing..." : "Refresh"}
              </Button>
            </AdminPageActions>
          </div>
          <div className="admin-filter-bar flex flex-col gap-2 border-b border-gray-100 bg-white px-5 py-3 sm:flex-row">
            <input value={categorySearch} onChange={(event) => setCategorySearch(event.target.value)} placeholder="Search categories" aria-label="Search categories" className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-xs" />
            <select value={categoryTypeFilter} onChange={(event) => setCategoryTypeFilter(event.target.value)} aria-label="Filter category type" className="rounded-lg border border-gray-300 px-3 py-2 text-xs">
              <option value="all">All category types</option>
              <option value="main">Main categories</option>
              <option value="sub">Subcategories</option>
            </select>
            <Button type="button" onClick={() => { setCategorySearch(""); setCategoryTypeFilter("all"); }} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs">Clear</Button>
          </div>
          {categoriesLoading ? (
            <div className="py-16 text-center text-sm text-gray-500">
              Loading categories...
            </div>
          ) : filteredTableCategories.length === 0 ? (
            <div className="px-5 py-16 text-center">
              <p className="text-sm font-medium text-gray-700">
                No categories found.
              </p>
              <p className="mt-1 text-xs text-gray-400">
                Add your first category to get started.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="admin-data-table w-full min-w-[850px] text-left">
                <thead className="bg-gray-50">
                  <tr className="border-b border-gray-100">
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Category
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Type
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Parent Category
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Media
                    </th>
                    <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {categoryPagination.pageItems.map(({ category, level, parentName }) => {
                    const categoryData = category;

                    const hasImage = !!categoryData.category_image;

                    const hasVideo = !!categoryData.category_video;

                    const isSelected = selectedCategoryId === category.id;

                    return (
                      <tr
                        key={category.id}
                        className={`transition hover:bg-gray-50 ${
                          isSelected ? "bg-blue-50/60" : ""
                        }`}
                      >
                        <td className="px-5 py-4">
                          <div
                            className="flex items-center gap-3"
                            style={{
                              paddingLeft: `${level * 22}px`,
                            }}
                          >
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-500">
                              <svg
                                className="h-5 w-5"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.7"
                              >
                                <path
                                  d="M3 7.5A1.5 1.5 0 0 1 4.5 6H10l2 2h7.5A1.5 1.5 0 0 1 21 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            </div>

                            <div className="min-w-0">
                              <Button
                                type="button"
                                onClick={() =>
                                  setSelectedCategoryId(category.id)
                                }
                                className="block max-w-xs truncate text-sm font-semibold text-gray-900 hover:text-blue-600"
                              >
                                {category.category_name}
                              </Button>

                              <p className="mt-0.5 max-w-xs truncate text-xs text-gray-400">
                                {category.description || "No description"}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                              level === 0
                                ? "bg-indigo-50 text-indigo-700"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {level === 0 ? "Main" : "Subcategory"}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-sm text-gray-600">
                          {parentName || "—"}
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-md px-2 py-1 text-[11px] font-medium ${
                                hasImage
                                  ? "bg-green-50 text-green-700"
                                  : "bg-gray-100 text-gray-400"
                              }`}
                            >
                              Image
                            </span>

                            <span
                              className={`rounded-md px-2 py-1 text-[11px] font-medium ${
                                hasVideo
                                  ? "bg-green-50 text-green-700"
                                  : "bg-gray-100 text-gray-400"
                              }`}
                            >
                              Video
                            </span>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-1">
                            <Button
                              type="button"
                              onClick={() => openViewModal(category)}
                              title="View category"
                              className="rounded-lg px-3 py-2 text-xs font-medium text-gray-600 transition hover:bg-gray-100 hover:text-gray-900"
                            >
                              View
                            </Button>

                            <Button
                              type="button"
                              onClick={() => openEditModal(category)}
                              title="Edit category"
                              className="rounded-lg px-3 py-2 text-xs font-medium text-blue-600 transition hover:bg-blue-50"
                            >
                              Edit
                            </Button>

                            <Button
                              type="button"
                              onClick={() => openDeleteModal(category)}
                              title="Delete category"
                              className="rounded-lg px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50"
                            >
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <AdminTablePagination
            page={categoryPagination.page}
            pageSize={categoryPagination.pageSize}
            totalItems={filteredTableCategories.length}
            onPageChange={categoryPagination.setPage}
          />

          <div className="flex flex-col justify-between gap-2 border-t border-gray-100 bg-gray-50/70 px-5 py-3 text-xs text-gray-400 sm:flex-row">
            <span>{totalCategoryCount} categories total</span>
            <span>Select a category name to manage its products.</span>
          </div>
        </section>

        {/* PRODUCT ASSIGNMENT */}
        <section className="mt-6 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Product Assignment
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                {selectedCategory
                  ? `Managing products for ${selectedCategory.category_name}.`
                  : "Select a category from the table to manage its products."}
              </p>
            </div>

            <Button
              type="button"
              onClick={fetchProducts}
              disabled={productsLoading}
              className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
            >
              {productsLoading ? "Refreshing..." : "Refresh Products"}
            </Button>
          </div>

          <ProductAssignment
            category={selectedCategory}
            products={products}
            loading={productsLoading}
            onAssign={handleAssignProducts}
            onRemove={handleRemoveProduct}
          />
        </section>
      </div>

      {/* ADD CATEGORY MODAL */}
      {modal === "add" && (
        <CategoryModal title="Add Category" onClose={closeModal}>
          <CategoryForm
            categories={categories}
            editingCategory={null}
            onSubmit={handleCategorySubmit}
            onCancel={closeModal}
          />
        </CategoryModal>
      )}

      {/* EDIT CATEGORY MODAL */}
      {modal === "edit" && activeCategory && (
        <CategoryModal title="Edit Category" onClose={closeModal}>
          <CategoryForm
            categories={categories}
            editingCategory={activeCategory}
            onSubmit={handleCategorySubmit}
            onCancel={closeModal}
          />
        </CategoryModal>
      )}

      {/* VIEW CATEGORY MODAL */}
      {modal === "view" && activeCategory && (
        <CategoryModal title="Category Details" onClose={closeModal}>
          <CategoryDetails category={activeCategory} categories={categories} />

          <div className="mt-6 flex justify-end">
            <Button
              type="button"
              onClick={closeModal}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Close
            </Button>
          </div>
        </CategoryModal>
      )}

      {/* DELETE CATEGORY MODAL */}
      {modal === "delete" && activeCategory && (
        <CategoryModal title="Delete Category" onClose={closeModal}>
          <DeleteCategory
            category={activeCategory}
            onDelete={handleDeleteCategory}
            onCancel={closeModal}
          />
        </CategoryModal>
      )}
    </div>
  );
}
