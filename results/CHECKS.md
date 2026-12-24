# Checks of the design

Written by `npm run checks`. Each row is the last result of that check (design, section 14).
A row that says **miss** did not reach its target. It is listed, not hidden.
The last column says which commit of the code the row was measured on.

| # | Check | Target | Measured | Result | Date | Code |
|---|---|---|---|---|---|---|
| 1 | Same seed, settings and events give the same state at tick 2000. A replayed session too. | equal state | ran tests/determinism.test.ts, tests/events.test.ts, tests/invariants.test.ts | pass | 2026-12-24 | fffbc3f + changes |
| 2 | No energy from nothing. | the books balance: after 2,000 ticks, and after every single tick of four smaller worlds | ran tests/ledger.test.ts, tests/hunting.test.ts, tests/strays.test.ts, tests/invariants.test.ts (the difference must stay below one billionth of the energy moved) | pass | 2026-12-24 | fffbc3f + changes |
| 3 | `rules` mode, people and plants only: the number of people settles at a level, and the level is lower with rain 0.5. | lower with rain 0.5. In both worlds the level of the last 2,000 ticks is within 15% of the level of the 2,000 ticks before. | rain 1.0: 6280 ± 539 people, level changes by 4%, the count moves 3% up and down inside a run. rain 0.5: 1919 ± 250 people, level changes by 4%, the count moves 3% up and down inside a run (see note A). | pass | 2026-12-24 |  |
| 4 | `blank` mode (networks start random), people and plants only, farming gain 0: the networks learn to find food. | at tick 10,000 at least 70% of the people of `rules` mode, on 4 of 5 seeds | rules: 216 ± 26.4 people. blank: 180 ± 11.0 people (167, 177, 185, 175, 196). 5 of 5 seeds reach 152. | pass | 2026-12-24 |  |
| 5 | Farming appears only when it pays (people and plants only). | with farming: more than 30% of the people settled at tick 10,000, and more people. With farming gain 0: fewer than 5% settled. | with farming: 59% settled (55%, 64%, 62%, 59%, 56%), 2141 ± 961 people. farming gain 0: 1% settled (4%, 0%, 1%, 1%, 0%), 185 ± 6.86 people. | pass | 2026-12-24 |  |
| 6 | Villages appear with the default settings, and not with farming gain 0 (people and plants only). | at least one village at tick 10,000 on 4 of 5 seeds. None with farming gain 0. | with farming: 6.69, 6.34, 10.4, 8.05, 6.40 villages (the largest has 623, 434, 1194, 322, 370 people). farming gain 0: 0.070, 0, 0, 0, 0 villages. | pass | 2026-12-24 |  |
| 7 | Skill spreads by copying (people and plants only). | mean skill at tick 10,000 is higher with the default copy chance than with copy chance 0 | default copy chance: skill 3.04 ± 0.259, 2141 ± 961 people. copy chance 0: skill 0.112 ± 0.012, 759 ± 113 people. | pass | 2026-12-24 |  |
| 8 | A drought of 300 ticks lowers the number of people, compared with the same seeds without it. | fewer people in the 1,000 ticks from the start of the drought | without drought: 2215 ± 1239 people (2179, 2991, 3836, 786, 1283). with drought: 182 ± 93.8 people (184, 227, 312, 79.7, 106). Fewer on 5 of 5 seeds. | pass | 2026-12-24 |  |
| 9 | With the default settings, people, grazers and predators live together. | all three species alive at tick 10,000 on 3 of 5 seeds | 2 of 5 seeds. At tick 10,000 (people / grazers / predators): 2158 / 173 / 0, 3284 / 24 / 17, 3924 / 89 / 0, 775 / 132 / 42, 1428 / 137 / 0. See note E. | **miss** | 2026-12-24 |  |
| 10 | Each lever changes at least one measurement between its lowest and its highest value. | for each lever, one measurement whose 3 low runs and 3 high runs do not overlap and whose means are more than a tenth apart | rain: people 0 → 3000; seasonStrength: settledShare 0.575 → 0.309; regrow: people 0 → 3000; farmGain: grazers 440 → 0; soilWear: sick 0.260 → 0; soilRecover: largestVillage 17.2 → 72.3; storeCap: people 0 → 216; spoilage: collapses 0 → 2.09; ideaChance: meanSkill 0 → 2.09; teachLoss: NO CLEAR CHANGE; copyChance: meanSkill 0.070 → 1.19; skillGain: sick 0.030 → 4.45; disease: sick 0 → 0.810; mutation: grazers 286 → 121; huntPeople: killed 0 → 0.230; strays: collapses 0 → 1.92; size: collapses 2.83 → 0; water: collapses 2.33 → 0; mountains: grazers 402 → 95.2; brainMode: grazers 301 → 0; startPeople: people 0 → 485; startGrazers: killed 2.81 → 0.173; startPredators: sick 0.163 → 0. Without a clear change: teachLoss (see note F). | **miss** | 2026-12-24 |  |
| 11 | Speed: at least 60 ticks each second with 3,000 creatures. | 60 or more | 49 ticks each second in Node, with 2938 creatures alive on average. The numbers in the browser were measured by hand (note H). | **miss** | 2026-12-24 |  |
| 12 | The understanding document exists and each section points to the code it explains. | every file and every name under "In the code" exists | 19 sections point to 30 files and 50 names in them. Not found: none. | pass | 2026-12-24 | fffbc3f + changes |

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

1. Five numbers of the species table: defence of people 3 → 40, defence of grazers 1 → 20, attack of predators 3 → 2, birth energy of predators 100 → 115, cost of a tick for predators 0.8 → 0.5. Start counts: 100 grazers (was 300), 4 predators (was 20).
2. One new rule, which the design allows for this case (section 16): now and then an animal walks in at the edge of the map. The lever "Animals from outside" sets how often (default 0.02 for each tick, about one animal in three is a predator). Set it to 0 for a closed island.

What the tuning showed on the way:

- A predator that can kill a lone person in a few tries hunts people to death one by one, even when each try rarely works: it is twice as fast as a person, so it stays next to its prey. Only when a kill costs more tries than the meat is worth do predators leave people alone.
- The world has two stable states. With many people, the people hunt the grazers down and have the wild plants and their fields to themselves. With few people (after predators killed most of them early), the grazers multiply, eat the land bare and raid the fields, and the people stay in one village of about 250 for thousands of ticks. Which state a world ends in is decided in its first 1,000 ticks.
- Where people do well, they hunt the grazers out, unless a grazer is hard to kill. That is why the defence of grazers ended at 20.
- Grazers and predators rise and fall in waves: many grazers, then many predators, then few grazers, then few predators.
- The balance is thin, and check 9 sits right at its target. In one full run of the checks all three species were alive at tick 10,000 on 3 of 5 seeds (a pass), in the next run, after disease was added, on 2 of 5 (a miss). People and grazers were there on all 5 seeds. The predators are the ones that come and go: a few walk in, hunt for a while, and die out until the next ones come. Turn "Animals from outside" up to have them around more often.

**F. One lever does almost nothing at the default settings: Teaching loss (check 10).** Every other lever clearly changes at least one measurement between its lowest and highest value. Teaching loss does not, because of copying: a child that got only half of its parent's skill copies the rest back from its neighbours within a few years.

| | Teaching loss 0 | Teaching loss 0.5 |
|---|---|---|
| Mean skill, default copy chance | 1.77 ± 0.38 | 1.52 ± 0.22 |
| Mean skill, copy chance 0 | 0.121 ± 0.034 | 0.021 ± 0.002 |

(5 seeds, 6,000 ticks, people only.) So the lever works, but copying hides it. The design says that a lever without effect is removed or repaired. It was kept, with a hint that says when it shows. This is a decision for you: keep it as it is, remove it, or make copying slower by default so that teaching matters more (that would change how fast skill grows, and the other numbers would need tuning again).

**G. A drought is a catastrophe for a farming society (check 8).** A drought of 300 ticks (two and a half years with a fifth of the rain) at tick 9,000 leaves about 180 of about 2,200 people. The fields give a fifth of their food, the stores last a few months, and the villages starve. The wild-plant foragers of the same world lose far fewer, because there are so few of them.

**H. Speed (check 11).** The target is 60 ticks each second with 3,000 creatures.

| Where | Ticks each second | Creatures |
|---|---|---|
| Engine alone, in Node 26 | 120 | 2,938 |
| Engine alone, in the browser pane of the Claude app (Chromium 156, on the RTX 2050) | 114 | 2,938 |
| Whole page at "Max", with the island drawn | about 49, seen once | 3,664 people |

The engine is fast enough. The number for the whole page is one reading from the title card while the island was on screen, not a careful measurement: when I tried to measure it properly, the browser pane was in the background and got only one picture each second, which makes any reading wrong. After that reading, the time the page spends on ticks at "Max" was raised from 24 to 40 milliseconds for each picture, which should bring the page above 60. Please read the line "ticks each second" in the title card on your own screen, at "Max" with about 3,000 creatures.
