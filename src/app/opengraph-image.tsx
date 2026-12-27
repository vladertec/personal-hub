import { ImageResponse } from "next/og";

export const alt = "Personal Hub";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Picture of a shared link. Latin letters only: the built-in font has no Cyrillic. */
export default function Preview() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 36, padding: 96, background: "#0b1220", color: "#e8eefc" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
          <svg width="112" height="112" viewBox="0 0 24 24" fill="#16294a" stroke="#5b9dff" strokeWidth="2">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          </svg>
          <div style={{ fontSize: 92, letterSpacing: -2 }}>Personal Hub</div>
        </div>
        <div style={{ display: "flex", fontSize: 38, color: "#9fb0cf" }}>World statistics · Crypto · Sweden</div>
      </div>
    ),
    size,
  );
}
