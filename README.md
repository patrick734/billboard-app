# Billboard ($SIGN)

One ad slot per coin launched on Montra on **Elysium mainnet** (chain 99901): a line of text and a link at the top of
the coin's page. Renting costs HYPE that is used up evenly over the ad's run (a day). Anyone can take the slot by paying
the unused value left plus 10%; the ad they replace gets its unused value back plus that 10%. So an ad only ever pays
for the time it ran, and being outbid pays a bonus.

| Folder | What's in it |
|---|---|
| `contracts/` | Foundry: `Billboard`, `BillboardFeeVault`, tests (incl. a fuzz test that every wei paid ends up as rent or a refund and a fork test with $ROOM's real creator), deploy and verify scripts |
| `web/` | Next.js site: each coin's slot, renting and outbidding, refunds, the creator's clear button, latest ads, yours, docs |
| `brand/` | Token image, X profile picture and banner |

## The contract

- **Rent.** `rent(coin, text, link)` (payable): text up to 80 bytes; the link is empty or `https://…` up to 120 bytes
  without spaces, quotes, `<`, `>`, backslashes or backticks. Send at least `minPrice`: the floor (0.1 HYPE) for an
  empty or finished slot, or the unused value left in the current ad plus `raiseBps` (10%).
- **Run.** An ad's value is used up evenly from start to end (`holdFor`, 1 day). The used part is rent: `settle(coin)`
  (anyone; also done on every rent and clear) credits `creatorShareBps` (half) to the coin's `creator()` and sends the
  rest to the fee vault.
- **Outbid.** The replaced ad's holder is credited its unused value plus the 10% bonus, taken from the new payment, and
  withdraws it with `withdraw()`.
- **Clear.** The coin's creator can take the current ad down with `clear(coin)`; its holder is credited the unused value.
- **Creators.** `claim(wallet)` sends a coin creator its share of the rent.
- **Reading.** `slot(coin)` (live, ad id, value left, min price), `unsettled`, `getAd(s)`, `adsForCoin`, `adsBy`,
  `adCount`, `totalPaid`, `refunds`, `owed`/`earned`; events `Rented`, `Outbid`, `Cleared`, `Settled`, `Withdrawn`,
  `Claimed`.
- **Owner:** can change only the creator's share, the raise (at most 50%), the run of new ads (1 hour to 7 days) and
  the floor (at most 10 HYPE). Running ads keep their run. It can't touch refunds or ads.

## Tests

```bash
cd contracts && npm install && forge test        # 5 tests incl. a fuzz test: rent + refunds = everything paid
ELYSIUM_RPC_URL=https://rpc.elysium.kinetiq.xyz forge test --match-contract BillboardFork -vv   # real $ROOM creator
cd ../web && npm install && npm run typecheck && npm run build
```

On the fork, a first ad paid 0.8 HYPE for $ROOM's slot; 6 hours later a second paid 2 HYPE and the first got 0.66 HYPE
back (0.6 unused + 0.06 bonus). Three hours on, $ROOM's real creator cleared the second ad, which got back all but the
3 hours it ran. The creator claimed half the rent, the vault got the other half, and the contract was left empty.

## Launch runbook

1. **Deploy** from a fresh wallet: `forge script script/Deploy.s.sol --rpc-url https://rpc.elysium.kinetiq.xyz --broadcast --account <keystore>`.
   Optional env: `OWNER`, `TREASURY`, `CREATOR_SHARE_BPS`, `RAISE_BPS`, `HOLD_FOR`, `FLOOR`.
2. **Verify**: `OWNER=0x… ./script/verify.sh <vault> <billboard>`.
3. **Fill in `web/src/config/site.ts`** (`billboard`, `feeVault`, `deployBlock`) and put the site on Vercel (root `web`).
4. **Before launching $SIGN**: `python3 tools/launch-check.py bots` from the Flip repo; afterwards its `report` command.
5. **After $SIGN launches**: set `addresses.token`. Renting $SIGN's own slot first shows people how it works.
