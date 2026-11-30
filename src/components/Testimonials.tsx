import { store } from "@/config/store";
import { StarIcon } from "./Icons";

export type TestimonialView = { id: number; author: string; text: string; date: Date };

/** Curated real quotes (admin-managed) + link to all Google reviews. Never fabricated. */
export function Testimonials({ items }: { items: TestimonialView[] }) {
  return (
    <section aria-labelledby="reviews-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="reviews-title" className="h2">
            What customers say
          </h2>
          <p className="mt-2 flex items-center gap-2 text-slate-700">
            <span className="flex text-amber-500" aria-hidden>
              {[0, 1, 2, 3, 4].map((i) => (
                <StarIcon key={i} className="h-5 w-5" />
              ))}
            </span>
            <span>
              <strong className="text-slate-900">{store.google.rating}</strong> on Google from {store.google.reviewCount.toLocaleString("en-US")} reviews
            </span>
          </p>
        </div>
        <a href={store.google.mapsUrl} className="btn-secondary" target="_blank" rel="noopener noreferrer">
          See all {store.google.reviewCount.toLocaleString("en-US")} reviews on Google
        </a>
      </div>
      {items.length > 0 && (
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {items.map((t) => (
            <li key={t.id} className="card p-5">
              <figure>
                <blockquote className="text-slate-800">&ldquo;{t.text}&rdquo;</blockquote>
                <figcaption className="mt-3 text-sm text-slate-600">
                  {t.author}, Google review,{" "}
                  {t.date.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" })}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
