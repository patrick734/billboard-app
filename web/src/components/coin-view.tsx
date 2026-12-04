"use client";

import type { Address } from "viem";
import { useReadContract } from "wagmi";
import { IS_LIVE } from "@/config/site";
import { billboard, useCoin } from "@/lib/coins";
import { explorerAddress } from "@/lib/chain";
import { short } from "@/lib/format";
import { CoinArt } from "./coin-art";
import { AdList, ClearButton, RentForm, SlotView, useAds } from "./billboard-boxes";

/** A coin's slot: the live ad, the form to rent or take it, the creator's clear button, and every ad it has had. */
export function CoinView({ coin }: { coin: Address }) {
  const c = useCoin(coin);
  const ids = (useReadContract({ ...billboard, functionName: "adsForCoin", args: [coin], query: { enabled: IS_LIVE, refetchInterval: 15_000 } }).data as
    | readonly bigint[]
    | undefined) ?? [];
  const { list } = useAds(ids);
  return (
    <div className="space-y-4">
      <div className="panel space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-4">
          <CoinArt src={c.image} symbol={c.symbol} size={72} />
          <div className="min-w-0 flex-1">
            <span className="label">Billboard</span>
            <h1 className="mt-1 break-words text-[24px] font-semibold tracking-tight sm:text-[32px]">
              {c.name ?? "…"} <span className="text-gold">{c.symbol ? `$${c.symbol}` : ""}</span>
            </h1>
            <a href={explorerAddress(coin)} target="_blank" rel="noreferrer" className="num text-[12px] text-muted hover:text-sea">
              {short(coin)} ↗
            </a>
          </div>
        </div>
        <SlotView coin={coin} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="panel p-4 sm:p-5">
          <span className="label block">Every ad on {c.symbol ? `$${c.symbol}` : "this coin"}</span>
          <div className="mt-3">
            <AdList list={list} empty={!IS_LIVE ? "Ads appear here once Billboard is live." : "Nobody has rented this slot yet."} />
          </div>
        </div>
        <div className="panel space-y-4 self-start p-4 sm:p-5">
          <RentForm coin={coin} />
          <ClearButton coin={coin} />
        </div>
      </div>
    </div>
  );
}
