"use client";

import type { Address } from "viem";
import { useAccount, useReadContract } from "wagmi";
import { IS_LIVE, SITE } from "@/config/site";
import { billboard, lastIds } from "@/lib/coins";
import { amount as fmt } from "@/lib/format";
import { AdList, ClaimBox, RefundBox, useAds } from "./billboard-boxes";
import { Section } from "./ui";

/** The newest ads, across every coin. */
export function LatestAds({ index }: { index: string }) {
  const q = { enabled: IS_LIVE, refetchInterval: 15_000 };
  const count = useReadContract({ ...billboard, functionName: "adCount", query: q }).data as bigint | undefined;
  const total = useReadContract({ ...billboard, functionName: "totalPaid", query: q }).data as bigint | undefined;
  const { list, isLoading } = useAds(lastIds(count, SITE.adsShown));
  return (
    <Section
      id="ads"
      index={index}
      title="Latest ads"
      right={
        <span className="num text-[11.5px] text-muted">
          {String(count ?? 0n)} ads · {fmt(total ?? 0n)} HYPE paid
        </span>
      }
    >
      <AdList list={list} showCoin empty={!IS_LIVE ? "Ads appear here once Billboard is live." : isLoading ? "Loading…" : "No ads yet. Open any coin above to rent its slot."} />
    </Section>
  );
}

/** The connected wallet's ads, refunds and creator earnings. */
export function Mine({ index }: { index: string }) {
  const { address } = useAccount();
  const ids = (useReadContract({ ...billboard, functionName: "adsBy", args: [address as Address], query: { enabled: IS_LIVE && !!address, refetchInterval: 15_000 } })
    .data as readonly bigint[] | undefined) ?? [];
  const { list } = useAds(ids);
  return (
    <Section id="mine" index={index} title="My ads">
      {!address ? (
        <p className="text-[13px] text-muted">Connect a wallet to see your ads and withdraw refunds from ads that were outbid.</p>
      ) : (
        <div className="space-y-3">
          <RefundBox />
          <ClaimBox />
          <AdList list={list} showCoin empty="You haven't rented a slot yet." />
        </div>
      )}
    </Section>
  );
}
