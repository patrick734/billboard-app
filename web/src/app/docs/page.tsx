import type { Metadata } from "next";
import { Bullets, DocLayout, type DocSection } from "@/components/doc-layout";
import { ELYSIUM, SITE } from "@/config/site";
import { explorerAddress } from "@/lib/chain";

export const metadata: Metadata = { title: `Docs · ${SITE.brand.name}` };

function A({ address }: { address?: string }) {
  if (!address) return <span className="num text-[12px] text-dim">at launch</span>;
  return (
    <a href={explorerAddress(address)} target="_blank" rel="noreferrer" className="num break-all text-[12px] text-sea hover:underline">
      {address} ↗
    </a>
  );
}

export default function Docs() {
  const t = SITE.brand.ticker;
  const sections: DocSection[] = [
    {
      id: "what",
      title: "What Billboard does",
      body: (
        <p>
          Every coin launched on Montra on Elysium (chain {ELYSIUM.id}) gets one ad slot: a line of text and a link at the top of its page here. Your HYPE is used up evenly
          over the ad&apos;s run (a day), so you pay only for the time it&apos;s up. If someone takes the slot, you get the unused part back plus 10%.
        </p>
      ),
    },
    {
      id: "rent",
      title: "Renting a slot",
      body: (
        <Bullets
          items={[
            <>Open a coin, write up to 80 characters and an optional https:// link, and pay at least the price shown: 0.1 HYPE for a free slot.</>,
            <>Paying more than the minimum keeps your ad longer in practice: whoever takes it must pay what&apos;s left of yours plus 10%.</>,
            <>When your ad is outbid or cleared, its unused value (plus 10% if outbid) waits for you under My ads. Press Withdraw.</>,
          ]}
        />
      ),
    },
    {
      id: "creators",
      title: "For coin creators",
      body: (
        <Bullets
          items={[
            <>Half of the rent on your coin&apos;s slot is yours. Claim it any time under My ads.</>,
            <>You can clear an ad on your coin&apos;s slot; its holder gets the unused value back. Use it for scams or abuse.</>,
          ]}
        />
      ),
    },
    {
      id: "token",
      title: `Fees and $${t}`,
      body: (
        <p>
          The rent an ad uses while it runs is the only cost: half to the coin&apos;s creator, half to the fee vault, which sends it only to the treasury. Outbid
          refunds and bonuses are never charged. The owner can change the creator&apos;s share, the raise (up to 50%), the run of new ads (1 hour to 7 days) and the
          floor. ${t} is Billboard&apos;s token on Montra.
        </p>
      ),
    },
    {
      id: "contracts",
      title: "Contracts & addresses",
      body: (
        <div className="space-y-2">
          {[
            ["Billboard", SITE.addresses.billboard],
            ["Fee vault", SITE.addresses.feeVault],
            [`$${t} token`, SITE.addresses.token],
          ].map(([k, v]) => (
            <div key={k} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-2">
              <span className="text-text">{k}</span>
              <A address={v || undefined} />
            </div>
          ))}
        </div>
      ),
    },
    {
      id: "devs",
      title: "For developers",
      body: (
        <p>
          <span className="num">rent(coin, text, link)</span> (payable), <span className="num">clear(coin)</span>, <span className="num">settle(coin)</span>,{" "}
          <span className="num">withdraw()</span>, <span className="num">claim(wallet)</span>. Reads: <span className="num">slot(coin)</span> (live, id, value left, min price),{" "}
          <span className="num">getAd(s)</span>, <span className="num">adsForCoin</span>, <span className="num">adsBy</span>, <span className="num">adCount</span>,{" "}
          <span className="num">unsettled</span>, <span className="num">refunds</span>. Events: <span className="num">Rented</span>, <span className="num">Outbid</span>,{" "}
          <span className="num">Cleared</span>, <span className="num">Settled</span>. Bots and sites can show a coin&apos;s live ad by reading <span className="num">slot</span> then{" "}
          <span className="num">getAd</span>.
        </p>
      ),
    },
  ];
  return (
    <DocLayout
      label="Docs"
      title={`How ${SITE.brand.name} works`}
      summary={<p>One ad slot per Montra coin: pay only for the time your ad runs, and get paid back plus 10% when you&apos;re outbid.</p>}
      sections={sections}
    />
  );
}
