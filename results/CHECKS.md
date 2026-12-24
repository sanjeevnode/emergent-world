# Checks of the design

Written by `npm run checks`. Each row is the last result of that check (design, section 14).
A row that says **miss** did not reach its target. It is listed, not hidden.

| # | Check | Target | Measured | Result | Date |
|---|---|---|---|---|---|
| 1 | Same seed, settings and events give the same state at tick 2000. A replayed session too. | equal state | tested by `npm test`: tests/determinism.test.ts and tests/events.test.ts | pass | 2026-12-24 |
| 2 | No energy from nothing. | the books balance | tested by `npm test`: tests/ledger.test.ts (2,000 ticks, difference below one billionth of the energy moved) | pass | 2026-12-24 |
| 3 | `rules` mode, people and plants only: the number of people settles at a level, and the level is lower with rain 0.5. | lower with rain 0.5. In both worlds the level of the last 2,000 ticks is within 15% of the level of the 2,000 ticks before. | rain 1.0: 6399 ± 550 people, level changes by 4%, the count moves 2% up and down inside a run. rain 0.5: 1939 ± 263 people, level changes by 4%, the count moves 3% up and down inside a run (see note A). | pass | 2026-12-24 |
| 4 | `blank` mode (networks start random), people and plants only, farming gain 0: the networks learn to find food. | at tick 10,000 at least 70% of the people of `rules` mode, on 4 of 5 seeds | rules: 213 ± 33.4 people. blank: 180 ± 9.67 people (168, 178, 184, 175, 193). 5 of 5 seeds reach 149. | pass | 2026-12-24 |
| 5 | Farming appears only when it pays (people and plants only). | with farming: more than 30% of the people settled at tick 10,000, and more people. With farming gain 0: fewer than 5% settled. | with farming: 58% settled (58%, 54%, 50%, 62%, 67%), 2611 ± 1057 people. farming gain 0: 1% settled (3%, 0%, 1%, 1%, 0%), 183 ± 7.46 people. | pass | 2026-12-24 |
| 6 | Villages appear with the default settings, and not with farming gain 0 (people and plants only). | at least one village at tick 10,000 on 4 of 5 seeds. None with farming gain 0. | with farming: 6.82, 6.32, 11.0, 4.61, 11.0 villages (the largest has 786, 601, 1024, 676, 284 people). farming gain 0: 0, 0.010, 0, 0, 0 villages. | pass | 2026-12-24 |
| 7 | Skill spreads by copying (people and plants only). | mean skill at tick 10,000 is higher with the default copy chance than with copy chance 0 | default copy chance: skill 3.24 ± 0.295, 2611 ± 1057 people. copy chance 0: skill 0.100 ± 0.014, 862 ± 228 people. | pass | 2026-12-24 |
| 9 | With the default settings, people, grazers and predators live together. | all three species alive at tick 10,000 on 3 of 5 seeds | 3 of 5 seeds. At tick 10,000 (people / grazers / predators): 3257 / 127 / 0, 1336 / 152 / 31, 3080 / 0 / 42, 3151 / 106 / 7, 1197 / 357 / 34. See note E. | pass | 2026-12-24 |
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

**D. Skill only goes up inside a village, so two numbers were tuned (step 6).** Design values: idea chance 0.02, skill gain 1. Final values: idea chance 0.0005, skill gain 0.05 for each point of skill. Farming gain went from 60 to 50 at the same time. In a village everybody copies the most skilled person in view, and a child gets back what it lost in teaching within a few years. So skill never falls there. With the design values, fields grew four times as much food after 1,500 ticks and the world filled up to its limit of 20,000 creatures. With the final values the people grow slowly as skill grows: about 600 at tick 2,500, about 2,600 at tick 10,000. Turn "Skill gain" up to see the explosion. With copy chance 0, mean skill stays near 0.1 and there are about 860 people.

**E. Three species only live together with help (step 7).** With the design's numbers the predators grew from 8 to 98 in the first 100 ticks, killed every grazer and nine people in ten, and then starved. Two things were changed:

1. Four numbers of the species table: defence of people 3 → 40, defence of grazers 1 → 8, attack of predators 3 → 2, birth energy of predators 100 → 115. Start counts: 100 grazers (was 300), 4 predators (was 20).
2. One new rule, which the design allows for this case (section 16): now and then an animal walks in at the edge of the map. The lever "Animals from outside" sets how often (default 0.02 for each tick, one animal in five is a predator). Set it to 0 for a closed island.

What the tuning showed on the way:

- A predator that can kill a lone person in a few tries hunts people to death one by one, even when each try rarely works: it is twice as fast as a person, so it stays next to its prey. Only when a kill costs more tries than the meat is worth do predators leave people alone.
- The world has two stable states. With many people, the people hunt the grazers down and have the wild plants and their fields to themselves. With few people (after predators killed most of them early), the grazers multiply, eat the land bare and raid the fields, and the people stay in one village of about 250 for thousands of ticks. Which state a world ends in is decided in its first 1,000 ticks.
- Grazers and predators rise and fall in waves: many grazers, then many predators, then few grazers, then few predators.
