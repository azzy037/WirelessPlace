import { ImageResponse } from "next/og";
import { store } from "@/config/store";

export const alt = `${store.shortName}: phone and iPad repair in Plano, TX`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#ffffff", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ width: 88, height: 88, borderRadius: 22, background: store.brand.accent, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 44, fontWeight: 800 }}>WP</div>
          <div style={{ fontSize: 48, fontWeight: 800, color: "#0f172a" }}>{store.shortName}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 72, fontWeight: 800, color: "#0f172a", lineHeight: 1.1 }}>{"iPhone, iPad & phone repair in Plano"}</div>
          <div style={{ fontSize: 36, color: store.brand.accent, marginTop: 20 }}>Same-day repairs · Free diagnostic · Instant estimate</div>
        </div>
        <div style={{ fontSize: 30, color: "#334155" }}>{`Inside Jusgo Supermarket · 240 Legacy Dr #202 · ${store.phone.display}`}</div>
      </div>
    ),
    size,
  );
}
