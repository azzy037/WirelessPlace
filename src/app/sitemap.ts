import type { MetadataRoute } from "next";
import { store } from "@/config/store";
import { getRepairPageCombos } from "@/lib/catalog";
import { db } from "@/lib/db";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = store.url;
  const [combos, products] = await Promise.all([
    getRepairPageCombos(),
    db.product.findMany({ where: { active: true }, select: { slug: true, updatedAt: true } }),
  ]);
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/estimate`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/repairs`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/book`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/shop`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${base}/contact`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/track`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/policies`, changeFrequency: "yearly", priority: 0.3 },
  ];
  return [
    ...staticPages,
    ...combos.map((c) => ({ url: `${base}/repairs/${c.slug}`, changeFrequency: "monthly" as const, priority: 0.6 })),
    ...products.map((p) => ({ url: `${base}/shop/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "weekly" as const, priority: 0.4 })),
  ];
}
