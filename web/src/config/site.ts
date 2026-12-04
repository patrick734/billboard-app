/**
 * Every setting for the Billboard site lives here. Until Billboard's address is set, the site shows its pre-launch state.
 */

export const SITE = {
  brand: {
    name: "Billboard",
    ticker: "SIGN",
    tagline: "One ad slot per Montra coin on Elysium. Pay only for the time your ad runs; anyone can take it for the value left plus 10%, and you get that back.",
  },

  /** On-chain addresses on Elysium mainnet (chain 99901). Empty = not deployed yet. */
  addresses: {
    billboard: "0xA2908EA480BBC17b59Efb317b1c0aFF1A63834Fe" as `0x${string}` | "",
    feeVault: "0x709cBc1090ecD545c81970Dc5340089b999e5c5d" as `0x${string}` | "",
    /** The $SIGN token, once launched on Montra. */
    token: "0xc5E9fB8e114f9906f22eb667c3F94c9ddE38c9dc" as `0x${string}` | "",
  },
  /** Block Billboard was deployed at. */
  deployBlock: 17206739,

  /**
   * Ad ids this site won't show (text or link), e.g. scams or abuse. The ad stays on-chain and its slot still works;
   * the coin's creator can also clear it on-chain.
   */
  hiddenAds: [] as readonly number[],

  /** ElyNames on Elysium, for showing names next to wallets. */
  elyNames: {
    resolver: "0xa4E247B5ACE7c8dCD0215018B296e6FBE2AD0B25" as `0x${string}`,
    reverse: "0xCa82F7456C08E7412F5F861D1eBA488428D9f283" as `0x${string}`,
  },

  /** How ipfs:// links (coin metadata and images) are fetched. */
  ipfsGateway: "https://ipfs.io/ipfs/",
  /** Quick picks above the minimum price when renting, in percent extra. More makes the slot costlier to take. */
  rentExtras: [0, 25, 100],
  /** How many of the newest ads the home page lists. */
  adsShown: 30,

  links: {
    /** The site's own address: share cards and links on X use it. NEXT_PUBLIC_SITE_URL overrides it. */
    site: process.env.NEXT_PUBLIC_SITE_URL || "https://billboard.example",
    montraTrade: "https://montramarkets.xyz",
    x: "",
    telegram: "",
  },
} as const;

/** Elysium mainnet (Kinetiq's Hyperliquid L2). */
export const ELYSIUM = {
  id: 99901,
  name: "Elysium",
  rpc: process.env.NEXT_PUBLIC_ELYSIUM_RPC_URL || "https://rpc.elysium.kinetiq.xyz",
  explorer: "https://elysium.kinetiq.xyz/explorer",
  multicall3: "0xcA11bde05977b3631167028862bE2a173976CA11" as `0x${string}`,
} as const;

/** Live once Billboard's address is set. */
export const IS_LIVE = Boolean(SITE.addresses.billboard);
