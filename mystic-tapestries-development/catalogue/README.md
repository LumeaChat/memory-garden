# Mystic Mosaics development catalogue

From the development directory run `python3 catalogue/import.py /path/to/MysticGamesDesigns.zip` to rebuild the original pattern data and structural findings. Run `node catalogue/verify.cjs` to replay the **committed** queues. Neither command searches for new plans or changes the curated route.

* The 155 source records retain both grids and palettes. Four also supply existing onboarding art. The separate introductory Daisy comes from the game. Crescent Moon keeps the original disconnected-region rule.
* The manifest freezes the route and two plans per admitted design. Its initial order uses gem count plus difficulty offsets (Easy 0, Moderate 200, Hard 600, Super Hard 1200), skipping adjacent repeats of the same motif. Keep published keys stable across later changes.
* The map is for play only. Colours with fewer than ten gems share the nearest eligible logical colour by squared RGB distance. The existing glass sampler derives the visible vessel and gem tint from the underlying artwork. Neither grid is rewritten.
* Plans list [colour ID, capacity] in round-robin lane order. They were found offline by bounded search prioritising accessible colours, trying different capacities and backtracking on stalls. Replay takes the next lane after all pending work settles, committing simultaneous reservations in order. This checks one path, without optional developer obstacles. It does not guarantee every order or animation timing.
* See quarantine.json for each excluded key. Failure to find a plan is inconclusive. Keep these records available for animation tests only until both plans pass. Legacy tests are separate from the catalogue.
