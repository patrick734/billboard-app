import type { Address } from "viem";
import { SITE } from "@/config/site";

export type AdInfo = {
  id: bigint;
  coin: Address;
  holder: Address;
  startsAt: number;
  endsAt: number;
  closedAt: number;
  cleared: boolean;
  paid: bigint;
  settled: bigint;
  text: string;
  link: string;
};

export const toAd = (id: bigint, x: unknown): AdInfo => {
  const a = x as Record<string, unknown>;
  return {
    id,
    coin: a.coin as Address,
    holder: a.holder as Address,
    startsAt: Number(a.startsAt),
    endsAt: Number(a.endsAt),
    closedAt: Number(a.closedAt),
    cleared: Boolean(a.cleared),
    paid: a.paid as bigint,
    settled: a.settled as bigint,
    text: String(a.text ?? ""),
    link: String(a.link ?? ""),
  };
};

/** Same limits as the contract. */
export const MAX_TEXT = 80;
export const MAX_LINK = 120;

export const bytes = (s: string) => new TextEncoder().encode(s).length;

/** The contract's link rule: empty, or https:// with printable ASCII and no spaces, quotes, <, >, \ or `. */
export const linkOk = (l: string) => l === "" || (l.length > 8 && bytes(l) <= MAX_LINK && /^https:\/\/[\x21-\x7e]+$/.test(l) && !/["'<>\\`]/.test(l));

export const hidden = (id: bigint) => (SITE.hiddenAds as readonly number[]).includes(Number(id));

/** Live (running), ended (ran its course), outbid, or cleared by the coin's creator. */
export type AdState = "live" | "ended" | "outbid" | "cleared";

export function adState(a: AdInfo, now: number): AdState {
  if (a.cleared) return "cleared";
  if (a.closedAt) return "outbid";
  return now < a.endsAt ? "live" : "ended";
}

/** "3d 4h", "5h 10m", "12m". */
export function span(seconds: number) {
  const s = Math.max(0, seconds);
  if (s >= 86_400) return `${Math.floor(s / 86_400)}d${Math.floor((s % 86_400) / 3600) ? ` ${Math.floor((s % 86_400) / 3600)}h` : ""}`;
  if (s >= 3600) return `${Math.floor(s / 3600)}h${Math.floor((s % 3600) / 60) ? ` ${Math.floor((s % 3600) / 60)}m` : ""}`;
  return `${Math.max(1, Math.ceil(s / 60))}m`;
}
