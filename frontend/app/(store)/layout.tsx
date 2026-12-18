
import { Suspense } from "react";

import CustomerAuthProvider from "@/components/auth/CustomerAuthProvider";
import Navbar from "@/components/storefront/navbar";
import Footer from "@/components/storefront/footer";

import CartDrawer from "@/components/storefront/Cart/CartDrawer";
import { CartProvider } from "@/components/storefront/Cart/CartContext";

import RespondIOWidget from "@/components/storefront/RespondIOWidget";

export default function StoreLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <CustomerAuthProvider>
            <CartProvider>
                <Suspense
                    fallback={
                        <div
                            className="h-20 w-full"
                            aria-hidden="true"
                        />
                    }
                >
                    <Navbar />
                </Suspense>

                <main>
                    {children}
                </main>

                <Footer />

                <CartDrawer />

                <RespondIOWidget />
            </CartProvider>
        </CustomerAuthProvider>
    );
}
