import { NextResponse } from "next/server";
import { getModelBySlug, getModelPrices } from "@/lib/catalog";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const model = await getModelBySlug(slug);
  if (!model) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const rows = await getModelPrices(model.id);
  return NextResponse.json(
    { rows },
    // Short CDN cache; admin price edits show up within a minute.
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
