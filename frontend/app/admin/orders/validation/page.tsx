import OrdersPageClient from "../OrdersPageClient";

export const instant = false;

export default function AdminOrderValidationPage() {
    return <OrdersPageClient view="validation" />;
}
