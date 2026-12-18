
import OrdersPageClient from "./OrdersPageClient";

export const instant = false;

export default function AdminOrdersPage() {
    return <OrdersPageClient view="orders" />;
}
