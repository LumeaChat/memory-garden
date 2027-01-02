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

## Treasure collections

The themed developer campaign uses 24 local RGBA sprites. Each original 2448 × 1632 sheet was split into six 816 × 816 cells in row order. See [treasures.js](treasures.js) for the name, file and permanent reward slot of each item. A variant's reward slot stays distinct from a skip family or a position in a realm route.

| Sheet | Reward slots in reading order |
| --- | --- |
| enchanted-forest.png | 1, woodland-leaf-3, tree-of-life-4, 5, tropical-parrot-4, owl-3 |
| celestial.png | 2, unicorn-5, phoenix-3, celestial-hourglass-5, sun-and-moon-4, celestial-lion-5 |
| crystal.png | crystal-geode-4, enchanted-heart-3, royal-crown-2, enchanted-key-5, magical-harp-3, crystal-castle-4 |
| mystic-waters.png | sea-turtle-1, enchanted-seahorse-3, seashell-5, royal-swan-4, mermaid-5, sea-turtle-9 |

All six prior hash hits keep their tile and receipt. The other 18 slots use the same tile calculation without the one-in-twenty filter. A Shatter checkpoint that sees the target removed settles the existing one Rare Gem award through the locked journey write. A successful write triggers the reveal. Skip only stores the unfinished board. When an older unfinished Shatter has already removed a new target, the next gameplay checkpoint recognizes it.

The gallery reads the shared wallet directly. A matching found receipt, Shatter win or completion counts as collected, including past wins before this gallery existed. There is no save rewrite, retroactive currency or additional completion award. Other receipts remain untouched. Player and isolated trial routes keep the original hash filter.

Run `node catalogue/treasures-check.cjs` to check all three route versions, legacy hits, sprite metadata, prior wins and repeat settlement.
