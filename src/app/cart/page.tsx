import type { Metadata } from "next";
import { CartView } from "@/components/forms/CartView";
import { getSlotConfig } from "@/lib/booking";
import { bookableDates } from "@/lib/slots";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pickup cart", robots: { index: false } };

export default async function CartPage() {
  const cfg = await getSlotConfig();
  const dates = bookableDates({ ...cfg, capacity: 1, leadMinutes: 30, daysAhead: 7 }, new Date());
  return (
    <div className="container-page py-8">
      <h1 className="h1">Pickup cart</h1>
      <CartView dates={dates} />
    </div>
  );
}
