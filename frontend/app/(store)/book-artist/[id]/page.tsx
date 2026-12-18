import { Suspense } from "react";
import BookArtistPage from "@/components/storefront/Appointments/BookArtistPage";

interface BookArtistRouteProps {
    params: Promise<{
        id: string;
    }>;
}

export default function BookArtistRoute({ params }: BookArtistRouteProps) {
    return (
        <Suspense
            fallback={
                <main className="flex min-h-screen items-center justify-center bg-[#f8f7f3]">
                    <p className="text-gray-600">
                        Loading artist booking...
                    </p>
                </main>
            }
        >
            <BookArtistContent params={params} />
        </Suspense>
    );
}

async function BookArtistContent({ params }: BookArtistRouteProps) {
    const { id } = await params;
    return <BookArtistPage productId={id} />;
}
