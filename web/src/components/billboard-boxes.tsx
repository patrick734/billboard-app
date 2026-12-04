"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { formatEther, parseEther, type Address } from "viem";
import { useAccount, useBalance, usePublicClient, useReadContract, useWriteContract } from "wagmi";
import { ELYSIUM, IS_LIVE, SITE } from "@/config/site";
import { billboard, useCoin, useNames, useTickers } from "@/lib/coins";
import { explorerTx } from "@/lib/chain";
import { amount as fmt, short } from "@/lib/format";
import { confirmed, explain, useNow, useReadyWallet } from "@/lib/hooks";
import { MAX_LINK, MAX_TEXT, adState, bytes, hidden, linkOk, span, toAd, type AdInfo, type AdState } from "@/lib/ads";

type Msg = { text: string; tx?: string } | null;
type Hash = `0x${string}`;
const chip = (on: boolean) => `chip ${on ? "border-gold/60 text-gold" : "text-muted"}`;

/** Runs a write: wallet checks, confirmation, a message, and a refresh. */
export function useSend() {
  const qc = useQueryClient();
  const pc = usePublicClient({ chainId: ELYSIUM.id });
  const { ensure } = useReadyWallet();
  const { writeContractAsync } = useWriteContract();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const run = async (steps: (w: typeof writeContractAsync) => Promise<Hash>, done: string) => {
    setMsg(null);
    try {
      setBusy("Preparing…");
      await ensure();
      setBusy("Confirm in your wallet…");
      const hash = await steps(writeContractAsync);
      setBusy("Confirming…");
      await confirmed(pc!, hash);
      setMsg({ text: done, tx: hash });
      await qc.invalidateQueries();
      return true;
    } catch (e) {
      setMsg({ text: explain(e) });
      return false;
    } finally {
      setBusy(null);
    }
  };
  return { busy, msg, run };
}

export function Note({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return (
    <p className="num text-[12px] text-soft">
      {msg.text}{" "}
      {msg.tx && (
        <a href={explorerTx(msg.tx)} target="_blank" rel="noreferrer" className="text-sea hover:underline">
          tx ↗
        </a>
      )}
    </p>
  );
}

/** Reads ads by id. */
export function useAds(ids: readonly bigint[]) {
  const data = useReadContract({ ...billboard, functionName: "getAds", args: [ids as bigint[]], query: { enabled: IS_LIVE && ids.length > 0, refetchInterval: 15_000 } });
  const list = ((data.data as unknown[] | undefined) ?? []).map((x, i) => toAd(ids[i], x));
  return { list, isLoading: data.isLoading && ids.length > 0 };
}

/** A coin's slot right now: whether an ad is live, its id, the value left in it and the least it takes to rent. */
export function useSlot(coin: Address) {
  const s = useReadContract({ ...billboard, functionName: "slot", args: [coin], query: { enabled: IS_LIVE, refetchInterval: 10_000 } });
  const [live, id, valueLeft, minPrice] = (s.data as readonly [boolean, bigint, bigint, bigint] | undefined) ?? [false, 0n, 0n, undefined];
  const ad = useAds(live ? [id] : []).list[0];
  return { live, id, valueLeft, minPrice, ad: live ? ad : undefined, refetch: s.refetch };
}

/** An ad's text and link, as plain text: nothing from an ad is ever rendered as HTML. Hidden ads show a placeholder. */
export function AdBody({ ad, big = false }: { ad: AdInfo; big?: boolean }) {
  if (hidden(ad.id)) return <p className="text-[13px] italic text-muted">This ad is hidden on this site.</p>;
  return (
    <div className="min-w-0 space-y-1">
      <p className={`break-words font-semibold leading-snug ${big ? "text-[22px] sm:text-[28px]" : "text-[15px]"}`}>{ad.text}</p>
      {ad.link && linkOk(ad.link) && (
        <a href={ad.link} target="_blank" rel="nofollow noopener noreferrer ugc" className="num block truncate text-[12px] text-sea hover:underline">
          {ad.link.replace(/^https:\/\//, "")} ↗
        </a>
      )}
    </div>
  );
}

/** The big slot at the top of a coin's page. */
export function SlotView({ coin }: { coin: Address }) {
  const s = useSlot(coin);
  const now = useNow();
  const names = useNames(s.ad ? [s.ad.holder] : []);
  if (!s.ad) {
    return (
      <div className="border border-dashed border-line-2 bg-panel-2 p-5 text-center">
        <p className="text-[15px] font-semibold text-soft">This slot is free.</p>
        <p className="mt-1 text-[12.5px] text-muted">Put your message here from {s.minPrice != null ? fmt(s.minPrice) : "0.1"} HYPE for a day. You only pay for the time it runs.</p>
      </div>
    );
  }
  return (
    <div className="border border-gold/40 bg-panel-2 p-4 sm:p-5">
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="num border border-gold/60 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-gold">ad</span>
        <span className="num text-[11.5px] text-muted">{span(s.ad.endsAt - now)} left</span>
        <span className="num ml-auto text-[11px] text-dim">by {names(s.ad.holder) ?? short(s.ad.holder)}</span>
      </div>
      <AdBody ad={s.ad} big />
      <p className="num mt-3 text-[11.5px] text-dim">
        {fmt(s.valueLeft)} HYPE of value left · take it for {s.minPrice != null ? fmt(s.minPrice) : "…"} HYPE
      </p>
    </div>
  );
}

/** Rent or take a coin's slot. */
export function RentForm({ coin }: { coin: Address }) {
  const { address } = useAccount();
  const c = useCoin(coin);
  const s = useSlot(coin);
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [extra, setExtra] = useState<number>(SITE.rentExtras[0]);
  const [custom, setCustom] = useState("");
  const { busy, msg, run } = useSend();
  const hype = useBalance({ address, chainId: ELYSIUM.id, query: { enabled: !!address } }).data?.value;
  const q = { enabled: IS_LIVE };
  const raiseBps = useReadContract({ ...billboard, functionName: "raiseBps", query: q }).data as number | undefined;
  const holdFor = useReadContract({ ...billboard, functionName: "holdFor", query: q }).data as bigint | undefined;
  const base = s.minPrice ?? 0n;
  let v = (base * BigInt(100 + extra)) / 100n;
  if (custom) {
    try {
      v = parseEther(custom);
    } catch {
      v = 0n;
    }
  }
  const t = text.trim();
  const l = link.trim();
  const problem =
    !t
      ? "Write your ad."
      : bytes(t) > MAX_TEXT
        ? `The ad is up to ${MAX_TEXT} characters.`
        : !linkOk(l)
          ? `The link must start with https:// and have no spaces or quotes (up to ${MAX_LINK} characters).`
          : v < base
            ? `It takes at least ${fmt(base)} HYPE.`
            : hype != null && v > hype
              ? "Not that much HYPE in your wallet."
              : null;
  const hours = holdFor != null ? Number(holdFor) / 3600 : 24;
  return (
    <div className="space-y-3">
      <span className="label block">{s.ad ? "Take this slot" : "Rent this slot"}</span>
      <div>
        <div className="flex items-baseline justify-between">
          <span className="label">Your ad</span>
          <span className={`num text-[11px] ${bytes(t) > MAX_TEXT ? "text-red" : "text-dim"}`}>
            {bytes(t)}/{MAX_TEXT}
          </span>
        </div>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="ad text"
          placeholder={`What ${c.symbol ? `$${c.symbol}` : "this coin's"} holders should see`}
          className="mt-1 h-10 w-full border border-line bg-panel-2 px-3 text-[13px] outline-none focus:border-gold/60"
        />
      </div>
      <input
        value={link}
        onChange={(e) => setLink(e.target.value)}
        aria-label="link"
        placeholder="https://… (optional)"
        className="num h-10 w-full border border-line bg-panel-2 px-3 text-[12.5px] outline-none focus:border-gold/60"
      />
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="label">Pay</span>
        {SITE.rentExtras.map((x) => (
          <button key={x} onClick={() => (setExtra(x), setCustom(""))} className={chip(!custom && extra === x)}>
            {x === 0 ? "minimum" : `+${x}%`}
          </button>
        ))}
        <input
          value={custom}
          onChange={(e) => setCustom(e.target.value.replace(/[^0-9.]/g, ""))}
          inputMode="decimal"
          aria-label="custom HYPE"
          placeholder={base ? formatEther(base) : "HYPE"}
          className="num h-8 w-28 border border-line bg-panel-2 px-2 text-[12px] outline-none focus:border-gold/60"
        />
      </div>
      <p className="text-[12px] leading-relaxed text-muted">
        Your HYPE is used up evenly over {hours % 24 === 0 ? `${hours / 24} day${hours === 24 ? "" : "s"}` : `${hours} hours`}. If someone takes the slot, you get the unused
        part back plus {(raiseBps ?? 1000) / 100}%. Paying more than the minimum makes it costlier to take.
        {s.ad ? ` The current ad gets ${fmt(s.valueLeft + (s.valueLeft * BigInt(raiseBps ?? 1000)) / 10_000n)} HYPE back.` : ""}
      </p>
      <button
        onClick={() =>
          void run((w) => w({ ...billboard, functionName: "rent", args: [coin, t, l], value: v }), "Your ad is up.").then((ok) => ok && (setText(""), setLink(""), setCustom("")))
        }
        disabled={!IS_LIVE || !!busy || !!problem}
        className="btn btn-gold h-12 w-full"
      >
        {busy ?? (!IS_LIVE ? "Opens at launch" : (problem ?? `${s.ad ? "Take it" : "Rent it"} · ${fmt(v)} HYPE`))}
      </button>
      <Note msg={msg} />
    </div>
  );
}

/** The coin's creator can take the current ad down; its holder gets the unused value back. */
export function ClearButton({ coin }: { coin: Address }) {
  const { address } = useAccount();
  const c = useCoin(coin);
  const s = useSlot(coin);
  const { busy, msg, run } = useSend();
  if (!s.ad || !address || !c.creator || address.toLowerCase() !== c.creator.toLowerCase()) return null;
  return (
    <div className="space-y-1.5">
      <button
        onClick={() => void run((w) => w({ ...billboard, functionName: "clear", args: [coin] }), "Cleared. Its holder can withdraw the unused value.")}
        disabled={!!busy}
        className="btn h-10 w-full border-red/70 text-red"
      >
        {busy ?? "Clear this ad (you launched this coin)"}
      </button>
      <Note msg={msg} />
    </div>
  );
}

const BADGE: Record<AdState, [string, string]> = {
  live: ["live", "border-gold/60 text-gold"],
  ended: ["ran its course", "border-line-2 text-muted"],
  outbid: ["outbid", "border-sea/60 text-sea"],
  cleared: ["cleared", "border-red/70 text-red"],
};

export function AdRow({ ad, showCoin = false }: { ad: AdInfo; showCoin?: boolean }) {
  const now = useNow();
  const tickers = useTickers(showCoin ? [ad.coin] : []);
  const names = useNames([ad.holder]);
  const st = adState(ad, now);
  const [label, cls] = BADGE[st];
  return (
    <div className="space-y-2 border border-line bg-panel-2 p-3.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="num text-[11px] text-dim">#{String(ad.id)}</span>
        {showCoin && (
          <Link href={`/coin/${ad.coin}`} className="num text-[12px] text-sea hover:underline">
            {tickers(ad.coin) ?? short(ad.coin)}
          </Link>
        )}
        <span className={`num border px-1.5 py-0.5 text-[10px] uppercase tracking-wider ${cls}`}>{label}</span>
        <span className="num text-[11.5px] text-muted">{st === "live" ? `${span(ad.endsAt - now)} left` : `${span(now - (ad.closedAt || ad.endsAt))} ago`}</span>
        <span className="num ml-auto text-[11px] text-dim">
          {fmt(ad.paid)} HYPE · {names(ad.holder) ?? short(ad.holder)}
        </span>
      </div>
      <AdBody ad={ad} />
    </div>
  );
}

export function AdList({ list, showCoin = false, empty }: { list: readonly AdInfo[]; showCoin?: boolean; empty: string }) {
  if (!list.length) return <p className="text-[13px] text-muted">{empty}</p>;
  return (
    <div className="space-y-2.5">
      {[...list]
        .sort((a, b) => (b.id > a.id ? 1 : -1))
        .map((a) => (
          <AdRow key={String(a.id)} ad={a} showCoin={showCoin} />
        ))}
    </div>
  );
}

/** Refunds and bonuses from outbid or cleared ads, with a button to withdraw them. */
export function RefundBox() {
  const { address } = useAccount();
  const refund = useReadContract({ ...billboard, functionName: "refunds", args: [address!], query: { enabled: IS_LIVE && !!address, refetchInterval: 15_000 } })
    .data as bigint | undefined;
  const { busy, msg, run } = useSend();
  if (!refund && !msg) return null;
  return (
    <div className="space-y-2 border border-gold/40 bg-panel-2 p-3.5">
      <span className="label block">Refunds</span>
      <p className="text-[13px] text-soft">Your outbid or cleared ads left you {fmt(refund ?? 0n)} HYPE, bonuses included.</p>
      <button onClick={() => void run((w) => w({ ...billboard, functionName: "withdraw" }), "Withdrawn.")} disabled={!!busy || !refund} className="btn btn-gold h-10 w-full">
        {busy ?? `Withdraw ${fmt(refund ?? 0n)} HYPE`}
      </button>
      <Note msg={msg} />
    </div>
  );
}

/** A coin creator's share of the rent, with a button to claim it. Shows nothing when there's nothing owed. */
export function ClaimBox() {
  const { address } = useAccount();
  const owed = useReadContract({ ...billboard, functionName: "owed", args: [address!], query: { enabled: IS_LIVE && !!address, refetchInterval: 15_000 } }).data as
    | bigint
    | undefined;
  const { busy, msg, run } = useSend();
  if (!owed && !msg) return null;
  return (
    <div className="space-y-2 border border-sea/40 bg-panel-2 p-3.5">
      <span className="label block">Creator earnings</span>
      <p className="text-[13px] text-soft">Ads on coins you launched earned you {fmt(owed ?? 0n)} HYPE in rent.</p>
      <button onClick={() => void run((w) => w({ ...billboard, functionName: "claim", args: [address!] }), "Claimed.")} disabled={!!busy || !owed} className="btn btn-sea h-10 w-full">
        {busy ?? `Claim ${fmt(owed ?? 0n)} HYPE`}
      </button>
      <Note msg={msg} />
    </div>
  );
}
