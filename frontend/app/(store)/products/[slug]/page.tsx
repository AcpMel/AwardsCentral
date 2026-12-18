
import { Suspense } from "react";
import ProductDetailsClient from "./ProductDetailsClient";

interface PageProps {
    params: Promise<{
        slug: string;
    }>;
}

async function ProductDetailsContent({ params }: PageProps) {
    const { slug } = await params;

    return <ProductDetailsClient slug={slug} />;
}

export default function ProductDetailsPage({ params }: PageProps) {
    return (
        <Suspense
            fallback={
                <div className="flex min-h-screen items-center justify-center">
                    <div className="text-center">
                        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-gray-300 border-t-black" />
                        <p className="mt-4 text-sm text-gray-500">
                            Loading product details...
                        </p>
                    </div>
                </div>
            }
        >
            <ProductDetailsContent params={params} />
        </Suspense>
    );
}
