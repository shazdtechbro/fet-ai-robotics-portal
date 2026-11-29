import { ImageResponse } from "next/og";

export const alt = "AI & Robotics Bloc learning portal, Forum for Emerging Technology, University of Lagos";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#FBFAF7", padding: 72 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 56, height: 56, borderRadius: 14, background: "#1E6F5C", display: "flex" }} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 28, color: "#1B1C1A" }}>AI &amp; Robotics Bloc</div>
            <div style={{ fontSize: 22, color: "#45474A" }}>Forum for Emerging Technology · University of Lagos</div>
          </div>
        </div>
        <div style={{ fontSize: 76, lineHeight: 1.08, color: "#1B1C1A", maxWidth: 960 }}>Learn AI and robotics by building, in eight weeks.</div>
        <div style={{ display: "flex", fontSize: 26, color: "#1E6F5C" }}>Weekly lessons · Practical tasks · Timed trivia · Certificate</div>
      </div>
    ),
    size,
  );
}
