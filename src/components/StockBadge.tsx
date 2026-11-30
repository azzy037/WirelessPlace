import type { StockLevel } from "@/lib/shop";

export function StockBadge({ level, stock }: { level: StockLevel; stock: number }) {
  if (level === "out") return <span className="chip bg-slate-100 text-slate-700">Out of stock</span>;
  if (level === "low") return <span className="chip bg-amber-50 text-amber-900 ring-1 ring-amber-200">Low stock · {stock} left</span>;
  return <span className="chip bg-green-50 text-green-800 ring-1 ring-green-200">In stock</span>;
}
