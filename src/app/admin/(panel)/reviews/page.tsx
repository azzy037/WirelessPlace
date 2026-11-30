import { db } from "@/lib/db";
import { store } from "@/config/store";
import { AdminForm, AField, ACheck } from "@/components/admin/AdminForm";
import { deleteTestimonial, saveTestimonial } from "../../actions/settings";

export const metadata = { title: "Reviews" };

type T = { id: number; author: string; text: string; date: Date; active: boolean; sortOrder: number };

function Fields({ t }: { t?: T }) {
  return (
    <div className="grid gap-3 sm:grid-cols-4">
      {t && <input type="hidden" name="id" value={t.id} />}
      <AField label="First name" name="author" defaultValue={t?.author} required />
      <AField label="Review date" name="date" type="date" defaultValue={t?.date.toISOString().slice(0, 10)} required />
      <AField label="Order" name="sortOrder" inputMode="numeric" defaultValue={t?.sortOrder ?? 0} />
      <div className="flex items-end"><ACheck label="Show" name="active" defaultChecked={t?.active ?? true} /></div>
      <div className="sm:col-span-4">
        <label className="label" htmlFor={`txt-${t?.id ?? "new"}`}>Quote (short, copied exactly)</label>
        <textarea id={`txt-${t?.id ?? "new"}`} name="text" defaultValue={t?.text} className="input min-h-20" maxLength={400} required />
      </div>
      <div className="sm:col-span-4"><ACheck label="This is a real customer review copied word for word from Google" name="confirmReal" defaultChecked={!!t} /></div>
    </div>
  );
}

export default async function ReviewsAdmin() {
  const list = await db.testimonial.findMany({ orderBy: [{ sortOrder: "asc" }, { date: "desc" }] });
  return (
    <div className="max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold text-slate-900">Reviews on the home page</h1>
      <p className="text-slate-700">
        Add 3–6 short quotes from your <a href={store.google.mapsUrl} className="link" target="_blank" rel="noopener noreferrer">Google reviews</a>. Only real reviews, first name only. The site always links to all {store.google.reviewCount} reviews on Google.
        Rating ({store.google.rating}) and count are set in <code>src/config/store.ts</code>; update them occasionally.
      </p>
      {list.map((t) => (
        <div key={t.id} className="card p-4">
          <AdminForm action={saveTestimonial}><Fields t={t} /></AdminForm>
          <form action={deleteTestimonial} className="mt-2"><input type="hidden" name="id" value={t.id} /><button className="text-sm text-red-700 hover:underline">Delete</button></form>
        </div>
      ))}
      <section className="card p-4">
        <h2 className="mb-2 font-semibold">Add a quote</h2>
        <AdminForm action={saveTestimonial} submitLabel="Add" resetOnSuccess><Fields /></AdminForm>
      </section>
    </div>
  );
}
