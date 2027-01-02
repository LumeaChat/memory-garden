# Mystic Mosaics

Serve the repository root over HTTP. Open `mystic-mosaics/index.html` for the Enchanted Forest campaign. The developer hub adds `?dev=1&boosters=all`. The artwork converter lives beside the game.

## Compatibility

- The development index, forest and converter pages and the preview and feather indexes forward bookmarks with the original query and fragment. Keep these files when publishing.
- Preserve the origin and the `mtDevelopmentJourney1Player`, `mtDevelopmentJourney1Test` and `mtRelaxed1:` namespaces, including route and trial suffixes. Realm progress uses `mtRealmPreviewProgress1` and reads `mtDevelopmentProgress1` when absent.
- Keep `unravel` (Shatter), `weave` (Restore), spool and stitch names in the save, plan and solver code. The converter uses the internal ID `imported-tapestry`. Existing wallet, purchase and settings keys remain unchanged.
- The standalone intro and feather demos used incompatible boards and counters. Their local data stays intact. The campaign does not import those counters as wins or currency.
- Historical catalogue commands target old commits. The separate Stage 4 hosting build also archives a pinned earlier revision. Update its extraction paths, verification scripts and artifact digest together before adopting this tree.
