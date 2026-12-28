# Mystic Mosaics development catalogue

From the development directory run `python3 catalogue/import.py /path/to/MysticGamesDesigns.zip` to rebuild the original pattern data and structural findings. Run `node catalogue/verify.cjs` to replay the **committed** queues. Neither command searches for new plans or changes the curated route.

* The 155 source records retain both grids and palettes. Four also supply existing onboarding art. The separate introductory Daisy comes from the game. Crescent Moon keeps the original disconnected-region rule.
* The original manifest freezes the route and two plans per admitted design. Its initial order uses gem count plus difficulty offsets (Easy 0, Moderate 200, Hard 600, Super Hard 1200), skipping adjacent repeats of the same motif. Keep published keys stable across later changes.
* The map is for play only. Colours with fewer than ten gems share the nearest eligible logical colour by squared RGB distance. The existing glass sampler derives the visible vessel and gem tint from the underlying artwork. Neither grid is rewritten.
* Standard catalogue plans list [colour ID, capacity] in round-robin lane order. They were found offline by bounded search prioritising accessible colours, trying different capacities and backtracking on stalls. Replay takes the next lane after all pending work settles, committing simultaneous reservations in order. This checks one path, without optional developer obstacles. It does not guarantee every order or animation timing.
* See quarantine.json for each excluded key. Failure to find a plan is inconclusive. Keep these records available for animation tests only until both plans pass. Legacy tests are separate from the catalogue.

## Opening queues and recovery

Run commands from mystic-tapestries-development. The original palettes.js queues are the benchmark and remain available for obstacle trials. intro-plans.js stores the new ordinary queues and lane indices. Some lanes end earlier to reduce the number of competing fronts. All four docks remain available. Existing active saves supply their own queues.

* `node catalogue/report.cjs` prints the playability table in PLAYABILITY.md. `node catalogue/intro.cjs` regenerates opening queues by scoring deterministic splits and lane layouts. The latter overwrites intro-plans.js.
* To reproduce the 75-pattern search, use a scratch copy of this directory and restore **only** catalogue/manifest.js and catalogue/quarantine.json from commit 72874b9 in that copy. The input reads the current quarantine, so running against the published version instead targets the remaining 21 connected records.

```sh
g++ -std=c++17 -O3 catalogue/search.cpp -o search
node catalogue/input.cjs | ./search > candidates.txt
node catalogue/admit.cjs < candidates.txt
node catalogue/verify.cjs
```

Search prioritizes exposed colours, retries with a scarcity bias, memoizes settled boards with remaining supplies and hands, and backtracks with a node budget per attempt. It proposes queues only. Admission replays both phases against the JavaScript runtime before appending keys. The 54 additions keep the first 77 levels intact.

## Variable capacities and Daisy swap

From mystic-tapestries-development, the following rebuilds the capacity changes in a scratch checkout. Use the specified baseline for the comparisons. The assembly step writes manifest.js. The batch covers 126 catalogue records. All 10 existing introductory phase plans also pass through the repetition audit and remain unchanged. The loader exchanges the two Daisy slots, and keeps the original board for isolated obstacle trials and compatible saves. Earlier opening reports above describe the pre-swap route.

```sh
git show 5ad271e:mystic-tapestries-development/catalogue/manifest.js > before.js
g++ -std=c++17 -O3 catalogue/search.cpp -o search
node catalogue/batches.cjs before.js > jobs
./search < jobs > proposed
node catalogue/validate-batches.cjs before.js proposed > checked
python3 catalogue/retry.py ./search jobs proposed > retry
node catalogue/validate-batches.cjs before.js retry > checked-retry
node catalogue/focus.cjs before.js proposed > focus
node catalogue/assemble.cjs before.js focus checked checked-retry
node catalogue/sample.cjs before.js
node catalogue/verify.cjs
```

A phase is flagged when one capacity of 20 or less accounts for at least 40% of selections. The solver tries large varied batches first, then smaller ones. Target upper bounds are 30/50/75/100. Minimum ordinary capacity is always 10. Colour tails and blocked hands can finish below the preferred Hard and Super Hard bands. Search failures get narrower retries. A retained queue is preferable to an unverified replacement. The focus step splits early vessels on selected boards for additional routes and checks the resulting lane schedules with actual selectors.

The sample compares four starting lanes in each phase under two deterministic policies. Visible prefers exposed colours or Restore-ready fronts, rotating on ties. Scan takes the least-used enabled lane, breaking ties left to right. W indicates completion, - a stall. The last columns count distinct successful paths and opening lanes. Trials wait for settled moves. These are probes of choice sensitivity, not player success rates or a stopwatch test.

## Relaxed development trial

Use `?dev=1&relaxed=daisy-5` or `?dev=1&relaxed=mermaid-4`. Each opens only that design and uses its own save. Obstacle tests take precedence. Ordinary plans, artwork data, palettes and campaign order are unchanged.

Run these commands from the game directory. Only the two trial designs are selected. The generator writes relaxed-plans.js. The search reports expanded settled states on stderr by key and phase (0 Shatter, 1 Restore), before lane tuning. The comparison uses the actual published schedules and commits reservations in order, waiting for vessels to settle before selecting again.

```sh
g++ -std=c++17 -O3 catalogue/search.cpp -o search
node catalogue/trial-input.cjs > trial.in
./search --strict < trial.in > strict.out
./search --relaxed < trial.in > relaxed.out
node catalogue/relaxed.cjs < relaxed.out
node catalogue/relaxed-check.cjs
node catalogue/compare-relaxed.cjs
```

Each strategy starts once in each lane. Rotate cycles lanes. Scan takes the least-used enabled lane, leftmost first. Small prefers an exposed or ready colour then small capacity (a simulation using engine readiness, no on-screen guide). Capacity simply picks the smallest enabled vessel and was excluded from tuning. W marks completion and - a stall. Counts include overlap across strategies. The sample measures queue sensitivity, not human success rates.

## Relaxed campaign (supersedes the historical trial and capacity instructions)

All campaign entries now use relaxed rules. The two old trial URLs remain isolated for save compatibility. Older reports and queue-generation recipes describe their original builds. The solver defaults to relaxed rules, with --strict available for historical comparisons. After the seed, Restore requires a placed neighbour until no connected target remains. Only then can one new component start. No blanks are filled.

From the game directory run:

```sh
node catalogue/finish-check.cjs
node catalogue/verify.cjs
git show 476c2e4:mystic-tapestries-development/catalogue/manifest.js > previous.js
node catalogue/sample.cjs previous.js
```

The sample compares strict and relaxed queues on six boards with each of four starting lanes. Columns after version are clockwise, least-used lane with leftmost ties, smallest capacity with clockwise ties, unique winning paths, and distinct winning starts. W means a complete replay and - a stall. New runs include the automatic finish planner. Existing saves always retain their queued vessels. Replay assumes ordered reservations and waits for settled moves. Replay measurements are not player success rates.

To rebuild the promotion in a scratch copy, first restore manifest.js and quarantine.json from 476c2e4. Run:

```sh
g++ -std=c++17 -O3 catalogue/search.cpp -o search
node catalogue/audit.cjs > repairs.in
./search < repairs.in > repairs.out
node catalogue/promote.cjs < repairs.out
node catalogue/input.cjs > candidates.in
./search < candidates.in > candidates.out
node catalogue/admit.cjs < candidates.out
node catalogue/verify.cjs
```

New candidates use their own logical colours without merges. Admission rejects sub-ten colour supplies and failed replays. The original catalogue keeps its exact existing maps.

### Stage 1 campaign checks

From mystic-tapestries-development, run:

```sh
node catalogue/finish-check.cjs
node catalogue/verify.cjs
node catalogue/stage-check.cjs
```

The base replay covers both phases of the 147 original campaign entries.
The stage replay checks both phases of the 142 entries after the introduction,
including the original Daisy moved to slot 18. It uses the shipped stage table,
the runtime queue builder, lock checks, obstacle transitions, key region,
schedulers and exact-fill planner. It settles manual selections and checks for
a possible automatic finish after each reservation pass. Animation time is
omitted. This demonstrates a winning route, not a guarantee for every choice.

To rebuild the feature table after a queue change, use
`node catalogue/stage-check.cjs --build` and rerun the checks. This tries
deterministic alternatives before falling back to a verified plain queue.
It does not regenerate puzzle solutions. First encounters use single
mechanics on levels 6–19. Pairs begin at 20 and triples at 41.
Version 1 saves carry the phase features, queue, barriers, key region and
pending unlock. Legacy saves restore the original queue until a fresh phase.

### Balanced route (version 2)

Fresh journeys use the frozen order in variety.js. Unversioned and version 1
journeys keep catalogueRoute, including the original Daisy at 18. The loader
swaps the two Daisies in both versions before resolving saves. Keep both
route tables immutable for existing saves. Use ?dev=1&variety=1 for an
independent version 2 test save.

Run `node catalogue/variety-check.cjs` to reproduce the seeded order and
check membership, spacing, introductions and diversity. Workload uses the
difficulty label, gem count and combined base selections for both phases.
Small turtle designs provide occasional lighter rounds. The first five stay
fixed. Single-mechanic lessons run from 6 through 12, practice through 19,
pairs from 20 and triples from 41. Run
`node catalogue/stage-check.cjs --variety` to replay only the overrides in
variety-stages.js. Other configurations use the verified catalogue IDs.

### Journey v3

New journeys use pace.js. Existing unversioned and v1 saves keep their original sequence, and v2 saves keep variety.js. The first 20 levels match v2. All later entries carry their v2 stage configurations by catalogue ID.

Run `node catalogue/pace-check.cjs` from the game directory to verify the frozen ordering, spacing and workload bands. The ordering heuristic counts gems plus 18 points per planned selection and 90 per mechanic across both phases. These weights approximate effort and do not change difficulty labels. Keep the shipped order immutable for saved journeys.

Use `?dev=1&pace=1` for the separate v3 sandbox. Append `&boosters=all` for temporary access to all four boosters on the same save.
