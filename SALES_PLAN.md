# Mystic games — sales plan
Agreed direction, 13–15 December 2026.

## Offer
- Launch Memory Gardens and Mystic Treasures first. No ads or gambling.
- First 100 levels of Tree of Life free per game; £2.99 one-off upgrade (or bundle purchase) is available immediately at any level and crystal balance. It unlocks Tree of Life levels 101–500 and an immediate complimentary choice of one additional sanctuary with all 500 levels available. No crystals are required or spent for this first additional sanctuary. Further sanctuaries may be unlocked with 10 earned crystals or an optional £0.99 payment each. Retain earned progress.
- Paid target: 500 levels per sanctuary; four sanctuaries at launch (Tree of Life, Enchanted Forest, Tropical Paradise, Moonlight Sanctuary), additional sanctuaries post-launch; unlimited replay.
- Personalised bundles contain only games the player does not own. Prices for 2–6 games respectively: £4.99, £4.99, £5.99, £7.99, £8.99.
- Surprise cards at levels 25, 75, 150, 250, 375 and 500; mark reward milestones on the map without revealing the collectible identity. Crystal rules agreed: one per 25 first-time level completions, one per qualifying personal record, one bonus at level 100, two bonus at sanctuary completion (500). First additional sanctuary is complimentary immediately upon paid upgrade, with no crystal requirement; retain all crystals. Subsequent sanctuary unlocks cost ten crystals each or £0.99. Cash-only sanctuary bundles for unowned sanctuaries: 2 for £1.49, 3 for £1.99, 4 for £2.49, 5 for £2.99; permanent access, separate from cross-game bundles. Players may choose their next sanctuary and revisit unlocked ones. All purchasers, including bundle purchasers, receive the same immediate first-unlock benefit per newly purchased game. Exact personal-record qualification and anti-farming rules remain implementation details. Mystic Coins are included at launch (supersedes the earlier deferral).

## Free play and temporary guest progress — approved 17 December 2026

Both games offer ad-free Tree of Life levels 1–100 with free-tier rewards and the first two collectibles. Guests use a temporary browser-tab session. A confirmed account is required for payments and ownership.

- **Play as a guest** — No account needed. Your progress and rewards are lost when you leave your guest session or create an account later. You’ll have to start afresh at level 1 each time you return to play as a guest.
- **Create a free account** — Save your progress, coins, crystals and collectibles. Continue on another device and keep your rewards if you upgrade.
- **Before registration, sign-in or upgrade from guest play** — Guest progress and rewards cannot be transferred to an account. A new account starts at level 1. If you already have an account, your saved account progress will be restored.

Explicitly ending the guest session clears its state. Refresh and ordinary navigation in the same tab can resume it. A browser that restores the same tab session after interruption may restore its temporary state. No guest data is imported into a registered account. Draft terms remain subject to final review.

## Sanctuary access interface
- Free players: locked sanctuary cards display “Upgrade to unlock”.
- After purchasing the relevant game, while its complimentary first additional sanctuary remains unclaimed: eligible locked cards display “Unlock for free”; do not deduct crystals.
- After claiming that complimentary sanctuary: remaining locked cards offer “Unlock · 10 crystals” or “Unlock · £0.99”. Show the actual balance and prevent the crystal-funded unlock when fewer than ten crystals are available. Confirm and deduct ten crystals only on a successful unlock.
- Unlocked sanctuaries display “Play”, with clear, unblurred artwork and no padlock. Retain earned rewards and independent sanctuary progress. Implement these states when paid entitlements are integrated; do not simulate ownership in the free candidate.

## Mystic Coins
- Earn coins by completing gameplay: Memory Gardens +1 per completed level; Mystic Treasures Easy +1, Medium +2, Hard +3. No real-money coin sales.
- Spend coins on extra peeks and rare crystals. Previously discussed implementation values: 5 coins per additional peek and 200 coins per rare crystal. Shared wallet across games and coin earnings on replay are the previously proposed design; confirm any unresolved detail before finalising the economy.
- Mystic Treasures starts with 0/1/2 peeks on Easy/Medium/Hard. Memory Gardens offers peeks in Classic Pairs only. Extra peeks apply to the current round, unused peeks do not carry to a new round, and saved rounds retain their remaining peeks.
- Persist actual balances and atomic reward/spend transactions; no sample balances or duplicate completion awards.

## Friend invitations — launch direction updated 16 December 2026
- Both free and paying players may share unique referral links and earn 5 Mystic Coins for introducing a genuine new free player, or one rare crystal for introducing a new paying player. Free players can accumulate coins and crystals but cannot access additional sanctuaries until upgrading the relevant game. Retain all earned rewards on upgrade.
- MiMi now wants referrals included in the first-party platform launch, as the primary organic growth mechanism rather than paid advertising. Decide qualifying free-player activity, whether a later upgrade earns an additional reward, and anti-abuse rules before coding. Referrals are voluntary, with no forced sharing or advertising interruptions. Referral growth still requires an initial audience and is not guaranteed.
- Reliable cross-device attribution and payment verification require a shared trusted backend/database (not necessarily a new paid server). Assess reuse of existing Lumea infrastructure with separate game data and appropriate access isolation; never expose secrets in the static game. Verify paying referrals through confirmed payment events, not client-side claims.

## Value proposition
Affordable, relaxing, ad-free entertainment. Try 100 levels free before buying.
At an illustrative average of 90 seconds per completed level:
- One launch game: 2,000 levels, estimated 50 hours across all four sanctuaries; £2.99 unlocks the first 1,000 levels across Tree of Life and the first additional sanctuary. Remaining sanctuaries can be earned or purchased.
- Two launch games: 4,000 levels, estimated 100 hours across all launch sanctuaries.
- Future six-game bundle with ten sanctuaries per game: 30,000 levels, estimated 750 hours for £8.99 (about 1.2p/hour).
- Excludes retries and replay; actual playtime varies by game, mode and player.
These are planned content and pricing, not currently available product claims. Use figures publicly only after verifying implemented content and representative playtime. Future games and ten-sanctuary expansion are not launch requirements.

## Launch priorities
Finish reward/progression rules, independent sanctuary progress and save/resume; implement free/paid entitlements, shared ownership and Stripe checkout; launch on our own Mystic Games browser platform first, with voluntary referrals at launch; itch.io and downloadable/app-store distribution deferred as optional additional channels. Approved domain games.lumealuminaries.com; DNS and deployment not yet configured. Assess reuse of existing infrastructure, isolated game accounts/data and capacity before choosing hosting. Resolve secure browser payments, purchase restoration, tax handling, referral attribution and abuse protection before paid launch; focused mobile checks. No extra games before launch.

## Automatic sanctuary maps — approved 15 December 2026
- Generate 50 ten-level map segments per sanctuary from ten approved landscape assets, repeated five times; no new landscape art for levels 101–500. Use sanctuary-specific scene, water, wildlife and pebble definitions, indexed modulo ten, while level numbers and progression remain absolute 1–500.
- Prepare artwork and rules before launch; assemble maps and deterministic valid puzzles on device as needed. Keep independent game/sanctuary saves, free Tree of Life cap 100, paid cap 500, lock/replay behavior, and milestone rewards. Test 100/101, 200/201, 300/301, 400/401, 499/500, refresh/resume, both games, sanctuary switching, map animation alignment, reward duplication, and free/paid access boundaries using isolated developer fixtures. No production fake entitlements.
- Collectible sets include artwork, quote and object cards; reuse approved assets and backgrounds to conserve generation credits. Preserve existing approved Tree of Life cards.

## Rare crystal artwork
- Approved five-crystal sheet (Tree of Life, Moon, Tropical, Enchanted Forest, Crystal): https://gcdn.picsart.com/editing-temp/0ad52c9d-8734-46b4-993f-6b3e5acb1f5a.png
- Celestial star generated and filed in Picsart Drive; approved by MiMi: https://gcdn.picsart.com/editing-temp/c08f53c5-efcb-451e-9c62-405142126eb5.png
- Preserve approved designs; prepare individual transparent assets and permanent game hosting before integration.

## First implementation slice — free Tree of Life
- Implement free Tree of Life first in both games, 100 levels, earned cards at 25 and 75, earned crystals and personal records, save/resume, always-available upgrade button on main menu and collection, without fake payment or entitlement. Preserve existing player progress.
- Six Tree of Life cards approved: Seed of Life, Golden Butterfly, Sacred Blossom, Amber Acorn, Song of Life, Eternal Roots. Use subtle code-based animation for collected/full-screen cards and reward reveals; respect reduced motion. Do not regenerate approved artwork. Natural subject motion is optional pending feasibility.
- Approved card source URLs (in order):
- https://gcdn.picsart.com/editing-temp/4d36d24d-f2b7-40b1-aa5e-9a409d8aef76.png
- https://gcdn.picsart.com/editing-temp/907c76de-2a55-488b-9586-8350a095d749.png
- https://gcdn.picsart.com/editing-temp/bb940ee6-69c8-4735-bfb0-27f6b7db807c.png
- https://gcdn.picsart.com/editing-temp/d7ca67ab-9bf9-41ff-9983-390c545c5e05.png
- https://gcdn.picsart.com/editing-temp/71c48d26-5440-4e48-a907-5cfb837bebf7.png
- https://gcdn.picsart.com/editing-temp/8845c24a-b3e7-44f6-9984-a34221384dcf.png

## Approved animation baseline and later enhancement
- Tree of Life reward preview approved at commit 8125dfeb911a4779003fdb7fcdc7a42faaae4797. Preserve its fireflies, butterflies, water and typography.
- Later enhancement: Song of Life bird opens/closes beak with subtle head movement; optional synchronized birdsong when sound is enabled. Not a free-version launch blocker.

## Approved platform UX and functional foundation — 16 December 2026
- Approved platform-preview homepage, welcome, account and My Games designs; Memory Garden jade, Mystic Treasures amethyst; two-column game gateway grids throughout. Preserve these and all approved game artwork, motion, progression and controls.
- Preview navigation connects welcome → account → My Games → selected game; returning players use sign-in or My Games. No real credentials or paid entitlements exist in the preview.
- Current candidate stores progress and reward ledgers in IndexedDB and unfinished rounds in localStorage. Paid access is restricted to isolated developer fixtures. Production must not trust these client-side ledgers for purchase ownership, spendable currency or referral rewards.
- Backend assessment: Lumea active FastAPI entrypoint backend/app/main.py uses SQLAlchemy and a DATABASE_URL required on Render/production; development SQLite fallback. Existing dependencies include PostgreSQL drivers and Resend; CORS controlled by LUMEA_CORS_ORIGINS. Do not mix player identities with practitioner/client records. Assess actual Render capacity and an isolated game database/schema with separate credentials/permissions before deployment. No hosting or payment changes authorised by this note.
- First functional slice: secure game-only accounts, verified email and session management, separate game library and free access registration; staging only, preserve existing pages and save data. Then versioned account-bound save sync and validated server reward ledger; then Stripe Checkout/webhook entitlements (idempotent, server-side fixed pricing, test mode first); then referral attribution and anti-abuse. Do not enable real commerce or trust browser claims before server controls. Final privacy/terms, tax and launch checks remain required.
