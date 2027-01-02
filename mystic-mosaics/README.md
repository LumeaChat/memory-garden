# Mystic Mosaics

Serve the repository root over HTTP. Open `mystic-mosaics/index.html` for the Enchanted Forest campaign. The developer hub adds `?dev=1&boosters=all`. The artwork converter lives beside the game.

## Compatibility

- The development index, forest and converter pages and the preview and feather indexes forward bookmarks with the original query and fragment. Keep these files when publishing.
- Preserve the origin and the `mtDevelopmentJourney1Player`, `mtDevelopmentJourney1Test` and `mtRelaxed1:` namespaces, including route and trial suffixes. Realm progress uses `mtRealmPreviewProgress1` and reads `mtDevelopmentProgress1` when absent.
- Keep `unravel` (Shatter), `weave` (Restore), spool and stitch names in the save, plan and solver code. The converter uses the internal ID `imported-tapestry`. Existing wallet, purchase and settings keys remain unchanged.
- The standalone intro and feather demos used incompatible boards and counters. Their local data stays intact. The campaign does not import those counters as wins or currency.
- Historical catalogue commands target old commits. The separate Stage 4 hosting build also archives a pinned earlier revision. Update its extraction paths, verification scripts and artifact digest together before adopting this tree.

## Themed developer preview

The hub opens the ordinary developer campaign with all four choices. The player campaign keeps its original access and order. Obstacle and single-design trials remain separate sandboxes with backdrop selection only.

Each collection filters the saved route in order. The numeric level and catalogue key stay fixed, so the existing difficulty sequence, palette, solver lanes, stage features and reward slot travel with each design. The exact family keys are in `catalogue/loader.js`. All admitted variants follow their family.

| Realm | Entries | Designs |
| --- | ---: | --- |
| Enchanted Forest | 45 | Both daisies, dragonfly, tulip, butterfly, woodland leaf, magical mushroom, mushroom house, parrot, rose, fox, elephant, stag, tree of life, mandala bloom, songbird, owl and hummingbird |
| Celestial | 34 | Crescent moon, phoenix, dreamcatcher, wolf, fairy, celestial hourglass, unicorn, Pegasus, sun and moon, celestial lion, mystical feather and dragon |
| Crystal | 38 | Enchanted heart, crown, key, lantern, harp, magic book, Celtic knot, geode, potion, compass, jewelled chameleon and crystal castle |
| Mystic Waters | 30 | Sea turtle, lotus, seashell, koi, seahorse, octopus, swan and mermaid |

The original campaign snapshot stays at the root as Forest, even for an unfinished design assigned elsewhere. Finish it in place. Next Mosaic advances to the next Forest entry after its original position. Its own themed route can replay that design, with the same reward and treasure IDs. No receipt is reset. A missing selection means Forest.

The other three boards live under `realmBoards`. A single write commits the board, `selectedRealm`, shared wallet (including inventory and receipts), claims, highest level and revision under the existing journey key and Web Lock. Keep using the updated client after switching realms. An older build cannot preserve fields it does not know when rewriting the save.

Run `node catalogue/realms-check.cjs` here to check all three route versions and replay a sample from each theme.

## Skip for now

The themed developer campaign offers Skip for now on unfinished homepage boards. Confirming costs 100 Golden Gems or 1 Rare Gem the first time per design family. Later skips still require confirmation and cost nothing. The wallet stores family keys in `skippedFamilies`. The numbered opening designs map to their catalogue families, both daisies share one key, and other variants drop only their final numeric suffix. Rights apply across phases and realms within the same test wallet.

The realm's `later` queue stores board snapshots without copies of the shared wallet, claims, revision or other queued boards. The existing locked, revision-checked journey write commits the new active board, queue, debit and entitlement together. Skipping never invokes reward settlement. Older saves start with no queue or entitlements.

Regular mosaics come first. After the last one, `reviewing` keeps the realm in first-in, first-out order. A repeat skip moves that board to the back. When only one unfinished board remains, skipping parks it on the homepage with a Return button. Switching realms or reloading preserves it. Play resumes only on request. The original board, including its phase and pending moves, remains intact.

Run `node catalogue/skip-check.cjs` from this directory for focused payment, receipt and queue checks.
