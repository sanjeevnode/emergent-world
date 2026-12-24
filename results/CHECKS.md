# Checks of the design

Written by `npm run checks`. Each row is the last result of that check (design, section 14).
A row that says **miss** did not reach its target. It is listed, not hidden.

| # | Check | Target | Measured | Result | Date |
|---|---|---|---|---|---|
| 1 | Same seed, settings and events give the same state at tick 2000. A replayed session too. | equal state | tested by `npm test`: tests/determinism.test.ts and tests/events.test.ts | pass | 2026-12-24 |
| 2 | No energy from nothing. | the books balance | tested by `npm test`: tests/ledger.test.ts (2,000 ticks, difference below one billionth of the energy moved) | pass | 2026-12-24 |
| 3 | `rules` mode, people and plants only: the number of people settles at a level, and the level is lower with rain 0.5. | lower with rain 0.5. In both worlds the level of the last 2,000 ticks is within 15% of the level of the 2,000 ticks before. | rain 1.0: 190 ± 8.65 people, level changes by 0%, the count moves 5% up and down inside a run. rain 0.5: 98.5 ± 3.42 people, level changes by 3%, the count moves 31% up and down inside a run (see note A). | pass | 2026-12-24 |
| 4 | `blank` mode (networks start random), people and plants only, farming gain 0: the networks learn to find food. | at tick 10,000 at least 70% of the people of `rules` mode, on 4 of 5 seeds | rules: 190 ± 8.65 people. blank: 182 ± 7.82 people (176, 181, 185, 174, 194). 5 of 5 seeds reach 133. | pass | 2026-12-24 |
| 5 | Farming appears only when it pays (people and plants only). | with farming: more than 30% of the people settled at tick 10,000, and more people. With farming gain 0: fewer than 5% settled. | with farming: 58% settled (58%, 54%, 50%, 62%, 67%), 2611 ± 1057 people. farming gain 0: 1% settled (3%, 0%, 1%, 1%, 0%), 183 ± 7.46 people. | pass | 2026-12-24 |
| 6 | Villages appear with the default settings, and not with farming gain 0 (people and plants only). | at least one village at tick 10,000 on 4 of 5 seeds. None with farming gain 0. | with farming: 6.82, 6.32, 11.0, 4.61, 11.0 villages (the largest has 786, 601, 1024, 676, 284 people). farming gain 0: 0, 0.010, 0, 0, 0 villages. | pass | 2026-12-24 |
| 7 | Skill spreads by copying (people and plants only). | mean skill at tick 10,000 is higher with the default copy chance than with copy chance 0 | default copy chance: skill 3.24 ± 0.295, 2611 ± 1057 people. copy chance 0: skill 0.100 ± 0.014, 862 ± 228 people. | pass | 2026-12-24 |
| 11 | Speed: at least 60 ticks each second with 3,000 creatures. | 60 or more | 220 ticks each second in Node, with 3887 creatures alive on average. The number in the browser is measured by hand (see below). | pass | 2026-12-24 |

## Notes

**A. Half the rain does more than halve the people.** With rain 1.0 the number of people sits near one level (it moves about 5% up and down). With rain 0.5 the level is about half, but the number does not sit still: it rises and falls in waves of about 8 years (about 1,000 ticks), between roughly 45 and 155 people. The people eat the slow-growing plants faster than they come back, many starve, the plants recover, and the wave starts again. No rule says this. Check 3 therefore tests "the level no longer drifts" and reports the size of the waves, instead of asking that the count sits still.

**B. Three numbers were tuned so that settled farming lasts (step 5).** No rule was changed.

| Number | Design value | Final value |
|---|---|---|
| A field's fading each tick without work (`tilledFade`) | 0.01 | 0.05 |
| Farming gain (`farmGain`) | 40 | 60 |
| Soil wear (`soilWear`) | 0.0005 | 0.0003 |

With the design values, farming appeared and the people grew from about 190 to more than 1,000. But a family did best when it kept several fields and walked between them, so only about 5% of the people were settled, and the settled ones died out when the soil wore down. A field that fades fast is only worth having if somebody stays on it, and with a little more gain and a little less wear one good field feeds one family that works it all the time. Result with the final values: 62% settled, 5 to 8 villages on every seed, all of them on the fertile land near water. Also tried and not kept: a smaller bite for people (foragers then died out without farming), and dearer steps for families with a store.

**C. The fixed rules do not settle.** In `rules` mode a person tills whatever cell it stands on and walks on. The whole island becomes one loosely worked field with about 5,800 people and nobody settled. The evolved networks do it differently: fewer people (about 4,200), most of them settled on the best land. So "more people" and "settled life" are not the same thing here.
