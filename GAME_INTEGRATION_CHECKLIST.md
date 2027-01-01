# Mystic Games — New game integration checklist

Approved by MiMi, 31 December 2026. Applies to Theo and Rowan for every new Mystic Games title.

**Reuse first, extend second, rebuild only when necessary and explicitly approved.**

## Checklist

- [ ] Existing infrastructure: inspect GitHub, Render, Stripe and previous handoff results before proposing work. Record completed, reusable, incremental and genuinely missing work, with evidence.
- [ ] Game design: agree mechanics, artwork, difficulty and pricing.
- [ ] Shared components: reuse existing sounds, animations, boosters and rewards where appropriate.
- [ ] Player accounts: integrate existing authentication, cloud saves and guest play.
- [ ] Shared wallet: integrate golden gems, rare gems and exchange functionality.
- [ ] Shop: add the game to the existing tick-to-select shop and approved bundles.
- [ ] Payments: extend existing checkout and ownership protection.
- [ ] Gateway: add approved desktop and mobile artwork.
- [ ] Developer test area: add the game to the consolidated testing area.
- [ ] Hosting and database: reuse existing infrastructure and apply only necessary changes.
- [ ] Testing: test new functionality and affected shared components without unnecessarily repeating previous tests.
- [ ] Launch: verify readiness and obtain MiMi's approval before publishing.

## Mandatory working rules

- Check what has already been completed. Do not confuse an unverified item with missing infrastructure.
- Preserve existing accounts and purchases in both test and live environments. Keep test entitlements out of production.
- Preserve all approved designs, behaviour, pricing, wording, assets and workflows.
- Complete only explicitly approved scope. Obtain MiMi's permission before changing existing functionality, incurring costs or deploying live. Report proposed changes, reasons and impact before proceeding.
- Avoid unnecessary spending, regeneration, repeated development and broad regression testing.
- Theo completes authorised tasks directly where possible. If Rowan is needed, use AI_GAME_HANDOFF.md on LumeaChat/lumea-prototype main, specifying the READY scope and exact destination branch. Rowan reports in AI_HANDOFF_RESULT.md on ai-handoff-results. Theo verifies results and remote commits.
- Update this checklist after each successful integration. Track per-game completion separately so the master checklist remains reusable.

## Existing infrastructure baseline

Verified 31 December 2026: Render already has separate logical databases for Lumea, Mystic Games staging and Mystic Games production. Effective CONNECT permissions for their three runtime roles allow only their respective database. Mystic hosting, database, mail and Stripe configuration keys exist; their values and functionality were not reverified. Reuse these resources rather than provisioning them again. Check compatibility of incremental game changes with existing deployment and database contracts. Backup recovery, detailed grants, capacity and hosted release readiness must be assessed against existing evidence; repeat only checks necessary for changed conditions.

