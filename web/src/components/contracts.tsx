"use client";

import { SITE } from "@/config/site";
import { explorerAddress } from "@/lib/chain";
import { Section } from "./ui";

/** What the contracts guarantee, and every address worth checking. */
export function Contracts() {
  const a = SITE.addresses;
  const rows: [string, string][] = [
    ["Billboard", a.billboard],
    ["Fee vault", a.feeVault],
    ["$" + SITE.brand.ticker + " token", a.token],
  ];
  const rules = [
    "An ad's HYPE is used up evenly over its run (a day). Only the used part is rent: half to the coin's creator, half to the fee vault.",
    "Anyone can take a slot for the value left plus 10%. The replaced ad gets the value left plus that 10%, credited in the contract for its holder to withdraw.",
    "The coin's creator can clear an ad; its holder gets the value left back. Nobody else can take an ad down or touch refunds, including the Billboard team.",
    "The team can change only the creator's share, the raise (never above 50%), the run of new ads (1 hour to 7 days) and the floor price. Ads already running keep their run.",
  ];
  return (
    <Section id="contracts" index="04" title="Contracts & guarantees">
      <div className="grid gap-5 lg:grid-cols-2">
        <ul className="space-y-2 text-[13.5px] leading-relaxed text-soft">
          {rules.map((r) => (
            <li key={r} className="flex gap-2.5">
              <span className="num text-gold">›</span>
              {r}
            </li>
          ))}
        </ul>
        <div className="divide-y divide-line self-start border border-line">
          {rows.map(([label, addr]) => (
            <div key={label} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3.5 py-2.5">
              <span className="text-[13px] text-soft">{label}</span>
              {addr ? (
                <a href={explorerAddress(addr)} target="_blank" rel="noreferrer" className="num break-all text-[11.5px] text-sea hover:underline">
                  {addr} ↗
                </a>
              ) : (
                <span className="num text-[11.5px] text-dim">at launch</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}
