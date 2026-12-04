import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { BOARD, POSTS } from "@/components/logo";
import { SITE } from "@/config/site";

export const alt = `${SITE.brand.name} ($${SITE.brand.ticker})`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The card shown when the site's link is shared on X, Telegram and elsewhere. */
export default async function OpengraphImage() {
  const [semibold, medium] = await Promise.all([
    readFile(path.join(process.cwd(), "assets", "InterDisplay-SemiBold.otf")),
    readFile(path.join(process.cwd(), "assets", "Inter-Medium.otf")),
  ]);
  const chips: [string, string][] = [
    ["One slot per coin", "#A3E635"],
    ["Outbid = paid back + 10%", "#FB7185"],
    ["Elysium mainnet", "#7D8A96"],
  ];
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 70,
        background: "#050607",
        backgroundImage: "linear-gradient(rgba(163,230,53,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(163,230,53,0.05) 1px, transparent 1px)",
        backgroundSize: "44px 44px",
        color: "#E6EDF3",
        fontFamily: "Inter",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
        <svg width="84" height="84" viewBox="0 0 64 64" fill="none">
          <path d={BOARD} fill="#A3E635" fillRule="evenodd" />
          <path d={POSTS} fill="#FB7185" />
        </svg>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              fontSize: 56,
              fontWeight: 600,
              letterSpacing: -1.5,
            }}
          >
            <span style={{ color: "#A3E635" }}>{SITE.brand.name}</span>
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 24,
              fontWeight: 500,
              color: "#7D8A96",
              letterSpacing: 2,
            }}
          >{`$${SITE.brand.ticker} · AD SLOTS · ELYSIUM`}</div>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          fontSize: 62,
          fontWeight: 600,
          lineHeight: 1.12,
          letterSpacing: -1.5,
        }}
      >
        <span>One ad slot per coin.</span>
        <span style={{ color: "#A3E635" }}>Pay only for the time it runs.</span>
      </div>
      <div style={{ display: "flex", gap: 16, fontSize: 24, fontWeight: 500 }}>
        {chips.map(([t, c]) => (
          <div
            key={t}
            style={{
              display: "flex",
              border: `2px solid ${c}`,
              color: c,
              padding: "8px 16px",
            }}
          >
            {t}
          </div>
        ))}
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "Inter", data: semibold, weight: 600, style: "normal" },
        { name: "Inter", data: medium, weight: 500, style: "normal" },
      ],
    },
  );
}
