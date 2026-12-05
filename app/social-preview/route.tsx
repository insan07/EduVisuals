import { ImageResponse } from "next/og";

export const dynamic = "force-static";

export function GET() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#073238", color: "white", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", fontSize: 36, color: "#86efac", marginBottom: 40 }}>LearnPik</div>
      <div style={{ display: "flex", fontSize: 64, fontWeight: 700, lineHeight: 1.15 }}>Learn with diagrams, mind maps and study visuals.</div>
      <div style={{ display: "flex", fontSize: 26, color: "#d1e7e5", marginTop: 40 }}>Resources for students and educators • www.learnpik.com</div>
    </div>,
    { width: 1200, height: 630 },
  );
}
