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
