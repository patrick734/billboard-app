import { Contracts } from "@/components/contracts";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { LatestAds, Mine } from "@/components/home-boxes";
import { Lookup } from "@/components/lookup";

export default function Home() {
  return (
    <div id="top">
      <Header />
      <main className="mx-auto max-w-[1240px] space-y-4 px-4 pb-16 sm:px-6">
        <div className="py-8 sm:py-12">
          <span className="label !text-sea">Ad slots on Elysium mainnet</span>
          <h1 className="mt-3 max-w-[900px] text-[32px] font-semibold leading-[1.08] tracking-tight sm:text-[48px]">
            One slot per coin. <span className="text-gold">Pay for the time it runs. Get paid when you&apos;re outbid.</span>
          </h1>
          <p className="mt-4 max-w-[720px] text-[15px] leading-relaxed text-soft">
            Every coin launched on Montra has one ad slot: a line of text and a link at the top of its page. Your HYPE is used up evenly over a day, so you only pay for
            the time your ad runs. Anyone can take the slot by paying the value left plus 10%, and you get the value left back plus that 10%.
          </p>
        </div>
        <Lookup />
        <LatestAds index="02" />
        <Mine index="03" />
        <Contracts />
      </main>
      <Footer />
    </div>
  );
}
