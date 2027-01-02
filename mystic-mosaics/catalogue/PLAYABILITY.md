# Opening playability check against 72874b9

For each phase, the first seven columns after the label are baseline results and the next seven are revised results. Each group gives clockwise, small, balance, distinct winning lane sequences, distinct winning first lanes, stalled trials out of 12, and a separate visible-choice check. W means complete and - means stalled, in initial lane order from left to right.

Clockwise takes the next enabled lane. Small and balance prefer a visible colour on an exposed edge in Shatter or a ready vessel in Restore, then the smallest capacity or least-used lane respectively. Ties rotate. The separate check prefers visible choices then rotates, without ranking size or usage. Each trial waits for all possible moves to settle before selecting again. The search scored the first three strategies. The separate check was excluded from scoring.

```
1 Shatter WWWW WWWW WWWW 9 4 0 WWWW WWWW WWWW WWWW 8 4 0 WWWW
1 Restore WWWW WWWW WWWW 11 4 0 WWWW WWWW WWWW WWWW 9 4 0 WWWW
2 Shatter WW-- ---- WW-- 2 2 8 WW-- W-WW WWWW W-WW 7 4 2 W-WW
2 Restore WW-- ---- WWW- 4 3 7 W-W- W-WW ---- W-WW 6 3 6 ----
3 Shatter W--- ---- W--- 1 1 10 W--- W-WW ---- W-WW 3 3 6 W-WW
3 Restore WWW- ---- WWW- 5 3 6 WWW- WWWW ---- WW-- 5 4 6 WWW-
4 Shatter W--- ---- W--- 1 1 10 W--- W-WW ---- W-WW 3 3 6 W-WW
4 Restore W--- ---- WW-- 2 2 9 W--- W--W ---- WW-W 3 3 7 W--W
5 Shatter W--W ---- W--W 2 2 8 W--W W-WW ---- W-WW 3 3 6 W-WW
5 Restore W--- ---- WWW- 3 3 8 W--- W--- -W-- WWW- 4 3 7 W---
Stalls /120 before, after and holdout stalls /40 before, after: 66 46 19 14
```

Stalls fell from 55% to 38.3% on the scored strategies and from 47.5% to 35% on the separate check. Results are deterministic probes, not human win rates. Some strategies remain brittle, especially smallest-first. Crescent Moon Restore regressed from two wins to zero on the separate check. Daisy retained all trial wins but fewer distinct paths. Selecting during animations can also change the result.
