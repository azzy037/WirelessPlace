import { getSessionUser } from "@/lib/auth";
import { TEMPLATE_CSV } from "@/lib/csv-import";

export async function GET() {
  if (!(await getSessionUser())) return new Response("Unauthorized", { status: 401 });
  return new Response(TEMPLATE_CSV, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="prices-template.csv"` },
  });
}
