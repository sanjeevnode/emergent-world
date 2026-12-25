# Understanding Emergent World

This document explains how the program works, one idea at a time. You do not need to read it in order.

Each part has the same four pieces:

- **The idea**: what it is, in plain words.
- **In the code**: the file and the function to open.
- **Try it**: one thing to do on the page or on the command line.
- **Measured**: what came out when the build tested it. The full table is in [results/CHECKS.md](../results/CHECKS.md).

Words that come up often:

| Word | Meaning |
|---|---|
| tick | One step of time, and the unit for everything that takes time. The whole world moves forward by one tick. A year is 360 ticks. The page says "tick" too. |
| cell | One square of the map. The default map has 128 by 128 cells. |
| creature | A person, a grazer or a predator. One person stands for one family group. |
| seed | A number that fixes all chance. The same seed gives the same world and the same history. |
| lever | A number of the world that you can change. The page shows the levers as sliders in the panel "Controls". Most levers change the world while it runs. The levers under "Map" and "Start" are used when you press "New world". |
| weight | One number inside a creature's brain. A brain has 259 of them. |

## 1. One tick of the world

**The idea.** Time moves in steps. In each tick the world does the same things in the same order:

1. Apply the lever changes and button presses that are booked for this tick.
2. Let the land grow: plants, soil, fields.
3. Maybe let one animal walk in from outside the map.
4. Let every living creature live through the tick, in a new random order. A creature that is free senses, decides and acts: its turn begins. A creature that is in the middle of a turn is busy: it only pays for living and gets older (section 6).
5. Every 10 ticks, write down the measurements.

Nothing else moves the world. There is no script that says what should happen in year 20.

**What one tick does to each thing.** The tick is the only clock the world has. Everything that takes time takes a number of ticks:

| Thing | In one tick |
|---|---|
| A person, a grazer, a predator | If it is free, it decides, and what it decided takes some ticks (the next table). If it is busy, it does nothing new. Either way it pays energy for living and gets one tick older, or five if it is sick. |
| The plants of a cell | They grow a little, more with rain and on good soil. |
| A field | It fades a little if nobody works it, and it wears its soil a little. Left alone, it is wild land again after 135 ticks at most. |
| Soil | It gets a little better by itself. |
| Food in a store | A small share of it rots. |
| Season and rain | They move one step along the year: 180 ticks from the driest tick to the wettest. |
| A drought, a plague | They last 300 and 100 ticks. |
| A river, a bridge | A river never changes. A bridge can be used from the tick in which its building begins, and it stays. |

**How long each action takes.** Since 2026-12-25 each creature has a clock of its own: what it decides to do takes some ticks, and the three kinds differ in that (section 6 says how a turn is put together).

| Action | Person | Grazer | Predator |
|---|---|---|---|
| One walk | 1 cell in 2 ticks | 1 cell in 1 tick | 2 cells in 1 tick |
| A meal of plants | 8 plants in a tick, for 2 ticks at most | 2 plants in a tick, for 3 ticks at most | eats no plants |
| Eating a kill | 2 ticks | | 4 ticks |
| Working the field | 3 ticks in one go | | |
| An attack | 1 tick | | 1 tick |
| Building a bridge | 10 ticks | | |
| A walk in a hurry | 2 cells in 2 ticks | 2 cells in 1 tick | 4 cells in 1 tick |
| A rest | 4 ticks | 4 ticks | 4 ticks |

Some lengths follow from the numbers of the world: a person with no food at all lasts about 100 ticks, and a person lives about 900 ticks. The page shows all of this in one table, in the group "Time" of the panel "Controls". Its numbers are read from the tables of the engine, so it cannot go out of date. Real time is not part of the world at all. It comes in only through the speed.

**The speed.** The slider at the bottom of the page sets how many ticks run in one second of real time. It has four stops:

| Stop | What the title card says | Ticks in one second |
|---|---|---|
| Slow | 1 second = 1 tick | 1 |
| Normal | 1 second = 7 ticks | 7. The page starts with this one. |
| Fast | 1 second = 30 ticks | 30 |
| Max | as many ticks as this computer can | as many as the computer can do |

The last line of the title card always says how real time and ticks stand to each other: "Speed: 1 second = 7 ticks". A computer cannot always run as many ticks as the stop asks for, above all when the world is full. Then the line says what the computer really reaches, and while the world runs at "Max" it always does.

**In the code.** `src/engine/step.ts`, function `stepWorld`. It is about 30 lines and calls the other parts. The lengths of the actions are in the table `SPECIES` (`walkTicks`, `eatTicks`, `workTicks`) and in `FIXED` (`attackTicks`, `bridgeTicks`) in `src/engine/config.ts`. The stops of the speed are the table `SPEEDS` in `src/ui/pace.ts`, and `advance` in `src/ui/sim.svelte.ts` runs the ticks that are due.

**Try it.** Press the "One tick" button (the triangle with a bar) a few times and watch the title card. Each press is one tick: "tick 1" becomes "tick 2", and the line below counts the ticks since the start. Then open "Controls" and the group "Time", and read how long each thing takes.

**Measured.** The engine runs 249 to 366 ticks each second, most often about 335, with about 2,900 creatures in Node, on the cloud machine that ran the checks on 2026-12-25 (check 11). That is about three times as fast as before the clock of that day (110 to 122 on the same machine): a creature that is busy does not look around, and looking around is the largest part of the work. That machine is shared, so its speed moves from minute to minute. On your laptop it was about 150 when the laptop was cool, and about 45 after an hour of full load, because a hot laptop slows itself down. The two laptop numbers are from the build, on older rules (note H).

## 2. Chance with a seed

**The idea.** The world needs chance: where creatures start, who acts first, how a child differs from its parent. A computer has no real dice. It uses a formula that makes numbers which look random. The formula starts from one number, the seed. The same seed always gives the same row of numbers, so the same world can be run again exactly.

The program never uses the browser's own random numbers, because those cannot be given a seed.

**In the code.** `src/engine/rng.ts`. `makeRng` makes a generator from a seed. `rand` gives the next number between 0 and 1. The generator is only 4 whole numbers, so it can be copied and compared.

**Try it.** Open "Controls" and in it the group "New world". Type seed 7, press "New world", press play, and press pause in year 3. Write down the tick and the people count. Do it again and stop on the same tick (the "One tick" button helps). The count is the same. Then try seed 8.

**Measured.** Two runs with the same seed and settings are equal in every number at tick 2,000. A run that was steered by hand (rain changed at tick 100, a drought at tick 400) is equal to its replay (check 1, tests `determinism.test.ts` and `events.test.ts`). And on 2026-12-24 a cloud machine gave exactly the numbers that the laptop had given for the same five seeds (the row of check 9 of that day).

## 3. The map

**The idea.** The map is made from the seed. First each cell gets a height from "noise": soft random hills, made by blending random numbers on a coarse grid. Then the lowest 20% of the cells become water and the highest 8% become mountain. Creatures walk on land, and over the bridges that people build (section 6).

Each land cell has a fertility from 0.2 to about 0.94 that never changes. Land next to water is the most fertile. This one fact decides later where villages appear.

**Rivers.** A new map also gets rivers: three, unless you change the lever "Rivers". A river starts on a land cell at the foot of a mountain and follows the lowest way down. It ends where it touches a lake, or where it touches another river and joins it.

"The lowest way" is the way whose highest point is as low as possible. Real water finds that way too: it fills a hollow until it runs over at the lowest place of the rim. The program finds it by spreading out from all lakes at once, and it always goes on from the lowest cell it has reached so far. So the first time it reaches a cell, it has come by the lowest way.

A river is water, so the two rules for water hold for it: nobody can walk on it, and the land beside it is fertile. A river helps the land less far than a lake does: its help ends 3 cells from it, a lake's 10 cells from it. So the cell at the bank gets two thirds of the full help, and the next cell one third.

Each cell of a river shares a side with the next one. So no creature can slip through between two of them: a river is a wall of water from its spring to its mouth. But a creature can often get to the other side by walking around the mountain or the lake at its ends.

Three smaller things. The land of this map is very smooth, and on a smooth slope the lowest way down is a dead straight line. So the way is looked for on heights with a small wobble added, and the river winds a little. A way from a spring to the water that is shorter than 8 cells makes no river, so a map can have fewer rivers than the lever asks for. And on a map without mountains the springs lie on the highest land.

**In the code.** `src/engine/map.ts`. `addNoise` makes one layer of hills, `distanceTo` measures how far each cell is from a lake or from a river, `makeMap` puts it together. `waysDown` finds the lowest way from every cell to the water, and `carveRivers` makes the rivers.

**Try it.** Open "Controls" and in it the group "New world". Under "Map", set "Water" to 0.40 and press "New world". There is more shore, so more good land. Then set "Rivers" to 8 and press "New world" again.

**Measured.** A map of the default size got 3 rivers on every one of seeds 1 to 10. A river was 10 to 80 cells long, 28 on average. The 30 rivers cut the land into 14 more pieces in all, and on two of the ten maps they cut off nothing. The largest piece of land always kept 82% or more of all land. So a river is more often a long way round than a closed wall (note J).

## 4. The land: seasons, rain, plants, soil

**The idea.** Each land cell holds plants (food) from 0 to 20. Each tick the plants grow by:

```
growth = regrowth × rain now × fertility × soil × field bonus
```

- **Rain now** goes up and down over the year: a dry half and a wet half, 180 ticks each. A drought multiplies it by 0.2 for 300 ticks, which is most of a year.
- **Soil** is the health of the cell's soil, from 0.05 to 1. It gets well by itself and a worked field wears it.
- **Field bonus** is 1 for wild land. For a fully worked field it is 51 (the lever "Farming gain" is 50), and more if a skilled person worked it (section 13).

So wild land grows slowly. One person who lives from wild plants needs about 50 cells: the default map has about 11,800 land cells, and about 240 people live on them without farming and without animals. A well-worked field on good land feeds one family from one cell.

**In the code.** `src/engine/land.ts`. `season` is the wave of the year, `rainNow` the rain of this tick, `growLand` the growth of every cell.

**Try it.** Set "Rain" to 0.25 and watch the lawn turn pale. The colour of the lawn is the amount of plants.

**Measured.** In `rules` mode (fixed rules, with farming, no animals), about 4,700 people live at rain 1.0 and about 660 at rain 0.5: a seventh (check 3). The count goes up and down with the seasons of each year: by 10% at rain 1.0 and by 7% at rain 0.5. Without farming, about 100 people live at rain 1.0, and their number moves between about 45 and about 155. With rain 0.5 and no farming, all people died, on 5 of 5 seeds, between tick 880 and tick 1,040: in their third year (note A).

## 5. Creatures are rows of numbers

**The idea.** All three species run on the same code. A species is one row in a table: what it eats, how far it sees, how fast it walks, what living costs, how strong it is. Almost no rule names a species. The exceptions: the lever "Predators hunt people", the animals from outside (a grazer or a predator), and skill, which is copied from people only. (The program is written for exactly these three. A fourth would also need its own sense and its own drive.)

A creature is not an object with methods. The world keeps one long list for each property: all x positions in one list, all energies in another. A creature is a "slot": the same place in every list. This is the fastest way to loop over thousands of creatures.

Each cell also keeps a chain of the creatures that stand on it. So "who is near me" looks at a few cells, not at every creature of the world.

**In the code.** The table is `SPECIES` in `src/engine/config.ts`. The lists are in the type `World` in `src/engine/world.ts`. Adding, removing and moving a creature is in `src/engine/creatures.ts` (`spawn`, `remove`, `moveTo`).

**Try it.** Click a creature on the island. The panel shows its numbers.

## 6. One creature's turn

**The idea.** A creature does not act in every tick. It decides, and what it decided takes some ticks. That stretch of ticks is its turn. A turn is up to three things in a row:

1. **Walk, work or build.** If the brain's work switch is on (people only), it works its cell and does not move. Otherwise it walks (section 8 says where). A person whose way leads into a river may build a bridge and stay where it is (below).
2. **A meal** of the plants on the cell where it then stands: one bite for each tick, up to what is there, up to what it can hold, and for no more ticks than a meal of its kind can last.
3. **An attack**, if it eats meat, has room for more food, and prey that it can beat is on its own cell or a neighbour cell (section 15). If the attack kills, it eats the kill.

The turn takes as many ticks as its parts together (section 1 has the lengths). A grazer that walks one cell and eats a full meal is busy for 1 + 3 = 4 ticks. A person that works its field and eats a full meal is busy for 3 + 2 = 5 ticks. A turn with none of the three parts takes one tick: the creature waits and decides again. (A fourth kind of turn, the rest, is described below.)

Everything of a turn happens in its first tick: the creature stands on the new cell at once, the whole meal is taken at once, and the work is done at once. It also pays for all of it in that tick (each step, the work, the attack). For the other ticks of the turn it is **busy**. A busy creature does not look around and does not decide. It cannot flee, either. It only lives: in every tick it pays for living, eats from its store if it is hungry (people), and gets older. When the turn is over, it senses and decides again.

In every tick, busy or not, a creature **dies** if its energy is gone or if it is too old. At the end of the first tick of a turn it **splits** in two if it has enough energy. A birth is a split: the child gets half of the energy and half of the store, and a copy of the brain with small changes. The child is free: it decides in its first tick.

**Pace: hurry and rest.** The network also chooses how fast its creature lives. Its seventh output says it:

- **Far above 0 (more than 0.5): it hurries.** Its walk goes twice as far in the same ticks: a person 2 cells in 2 ticks, a grazer 2 cells in 1 tick, a predator 4 cells in 1 tick. The walk costs twice as much: each step, and the living of the ticks of the walk. So a cell costs more energy in a hurry than at a walk. Only the walk is hurried. A meal, work and an attack take as long as always.
- **Far below 0 (less than -0.5): it rests.** The whole turn is a rest: 4 ticks of sleep, in which living costs a quarter of what it costs awake. A creature that rests does not walk, work, eat, attack or learn, and it cannot flee.
- **In between:** neither. Everything is as described above.

Nobody tells a creature when to hurry or when to rest. The output comes from the same network as the drives, so it can depend on everything the creature senses: its energy, the food around it, who is near, the season. Each first creature of a world has its own random habit, as with work. A habit that pays is handed down. The fixed rules of `rules` mode neither hurry nor rest.

Why it is built this way: until 2026-12-25 every creature did a whole turn in every tick. So all of them moved at the same moment and at the same pace, and you found that monotonous. Now each kind lives at its own pace, and each creature in its own rhythm (note K).

**Age.** Each creature has its own length of life. It is the number of its species (900 ticks for a person, 500 for a grazer, 700 for a predator), up to a fifth longer or shorter, so that a generation does not die at the same time. The lever "Life span" multiplies all of these, at once and for everybody who lives: with 2 every life is twice as long, with 0.5 half as long. A creature gets one tick older in each tick. A sick creature gets five ticks older (section 16), so it reaches the end of its life early.

**Bridges.** A river can lie in a creature's way. That is the case when a river cell fits the direction it wants to go better than every cell that it can walk on. A person in that place builds a bridge on that river cell, if it has 50 food in its store. It pays the 50 from the store, and building takes the place of its walk. The bridge can be used at once. Its builder is busy with it for 10 ticks. An animal cannot build, and a person with less in store cannot either: they take the best cell that they can walk on, as at a lake.

A bridge stays for good. Everybody can walk over it, grazers and predators too, so the far bank is no safe place. Nothing grows on a bridge and nobody can make a field on it. Nobody builds a bridge within 5 cells of another bridge. A person who wants to cross right next to a bridge takes it, if the bridge is one of the eight cells around that person and lies its way. Nothing leads a person to a bridge that is farther off. A lake cannot be bridged.

No rule says where a bridge is useful. A bridge appears where somebody with food to spare wanted to go.

**In the code.** `src/engine/turn.ts`. `takeTurn` is the first tick of a turn, and `busyTick` is a tick of a creature that is busy. Each rule is its own small function: `walk`, `buildBridge`, `work`, `eatPlants`, `hunt`, `settle` (paying), `split`. `src/engine/clock.ts` says how a turn is put together and how long a meal takes (`mealTicks`), and it answers the page's question what a creature is doing now (`doingNow`). The pace is read at the top of `takeTurn`: the output is `O_PACE` in `src/engine/brain.ts`, and its numbers are `hurryAbove`, `restBelow`, `hurrySteps`, `hurryCost`, `restTicks` and `restCost` in `FIXED`. `walkable` in `src/engine/creatures.ts` says where a creature can stand.

**Try it.** Set the speed to "Slow", zoom in and follow one person with a click. The line "Now" in the panel says what it is doing and for how many ticks it is still busy. Watch a grazer next to it: it walks a cell in one tick, where the person needs two, and then it eats for up to three ticks. The panel also says how old the person is and which age it can reach. Then let the world run for a year and look along a river for brown boards with a rail: those are bridges. The chart "Villages" counts them with a second line.

**Measured.** In the default world, 36 of 100 creatures begin a turn in a tick, and the others are busy. A turn of a person lasts 4.0 ticks on average, a turn of a grazer 2.3 and a turn of a predator 1.8. A person spends 55 of 100 ticks at work, 29 eating, 12 walking and 3 resting. A grazer eats in 54, walks in 40 and rests in 5. A predator walks in 52, attacks in 24, eats in 15 and rests in 6 (ticks 2,001 to 3,000 on seeds 1 to 3, notes K and L).

**Measured: do they use their pace with sense?** Rest, yes, a little. Hurry, no. After 10,000 ticks, on ten seeds, people rest about twice as often in the dry season as in the wet one (8 of 100 decisions against 3 to 4), and more often when they see no food (10 to 14 against 6). Hungry grazers rest in 7 to 10 of 100 decisions, full ones almost never. In a drought the creatures rest more than twice as much. Nobody wrote any of that. But the creatures hurry less and less while a world runs (9 to 13 of 100 walks at the start, 3 to 8 after 10,000 ticks), and no kind hurries clearly more in one state than in another. A grazer does not learn to hurry when it sees a hunter: a hurried walk costs more energy for each cell, and here safety lies in the herd, not in speed. I had told you that this might not appear. For rest, one number had to be tuned first: at half the cost of living, as I had named it, resting never paid (note L).

**Measured.** People build bridges, but few. On five seeds the first bridge was built at tick 172, 219, 302, 589 and 2,012, and there were 2 to 8 bridges after 6,000 ticks. Before the clock there were 8 to 13 (note J). With "Life span" at 0.2 the people die out within 2,500 ticks, on 5 of 5 seeds: a life of about 180 ticks is too short to raise the next generation. With 3 there were about 320 people at that time (note F).

**Measured.** No energy comes from nothing. The program keeps books of every bit of energy that is eaten, spent, lost or handed down. After 2,000 ticks the books and the creatures agree to one part in a billion (check 2, `ledger.test.ts`).

## 7. What a creature senses

**The idea.** Before it decides, a creature gets 13 numbers about itself and its surroundings. Each is scaled to about -1 to 1:

| Sense | What it is |
|---|---|
| energy, store, skill | its own state |
| plants here, soil here, field here | the cell it stands on |
| richest plants in view | the best cell it can see |
| person near, grazer near, predator near | how close the nearest one of each kind is (0 if none in view) |
| own kind in view | how crowded it is |
| season, season a quarter year on | where the year is. Two numbers, so that "getting wetter" and "getting drier" are different. |

A creature sees a square around it: 4 cells for people, 3 for grazers, 6 for predators. It knows nothing else. It has no memory of earlier ticks.

**In the code.** `src/engine/senses.ts`, function `sense`.

**Try it.** Click a person and watch the bars under "What it senses" while it walks.

## 8. The brain: a small neural network

**The idea.** The brain turns the 13 senses into 7 outputs:

- 4 **drives**: how much it wants to go toward (or away from) the richest cell, the nearest person, the nearest grazer, the nearest predator.
- 1 **wander** drive: keep going the way it is going.
- 1 **work switch**: above 0 means "work the land now" (people only).
- 1 **pace**: far above 0 means "hurry", far below 0 means "rest", and in between it means neither (section 6). It was added on 2026-12-25.

Each drive is an arrow that points to its target and is as long as the output. A negative output points away. The creature adds the arrows and takes the neighbour cell that fits the sum best. Nobody tells a creature what is food and what is danger. The outputs decide that.

The brain itself is a neural network with three layers: 13 inputs, 12 hidden neurons, 7 outputs. A neuron does one simple thing: it multiplies each of its inputs by a weight, adds them up, adds one more number (its bias), and squeezes the result into -1 to 1. The 259 weights and biases are the whole character of a creature.

The squeeze function here is `x / (1 + |x|)`. Most networks use a function called tanh. This one needs only a division, which gives exactly the same result on every computer.

**In the code.** `src/engine/brain.ts`. `forward` runs the network (14 lines), `squash` is the squeeze function. The walking is in `walk` in `src/engine/turn.ts`.

**Try it.** Click a person and look at "What it wants". A bar to the right means toward, a bar to the left means away.

## 9. Evolution

**The idea.** A network does not learn during its life here. Learning happens between generations:

1. A child gets a copy of its parent's 259 weights.
2. Each weight is changed by a small random amount. The lever "Mutation" sets how small.
3. A creature that feeds itself well gets more children. A creature that does not, dies without children.

That is all. No rule says which behaviour is good. Behaviour that keeps a creature alive becomes more common, because its owners have more children. This is called neuroevolution: evolution of neural networks.

**In the code.** `inheritBrain` in `src/engine/brain.ts` (6 lines). It is called from `split` in `src/engine/turn.ts`.

**Try it.** In "Controls", open the group "New world". Under "Start", set "Brains" to "blank" and press "New world". Now every brain starts with random weights. Most people walk away from food and starve. A few are lucky. Watch the people count fall and then recover.

**Measured.** In a world without farming and without animals, the blank world has 241 ± 10 people after 10,000 ticks. The world with fixed, hand-written rules has 96 ± 14. So brains that start random learn to find food, and since the clock of 2026-12-25 they do it better than the rules, on 5 of 5 seeds (check 4). Their number swings more, though: between about 135 and about 355, in waves of about 1,000 ticks. The number of the rule people stays between about 70 and about 140. (Before the clock it was the other way round: 186 blank people whose number stayed steady, and 209 rule people whose number swung between about 15 and about 570.)

## 10. Three ways to start the brains

| Mode | What it is |
|---|---|
| instinct (default) | The networks start with basic instincts: go to food, go to prey, run from what eats you, stay near your own kind. Then they evolve freely. Working the land is not an instinct: each person starts with its own random habit of working. The pace is not an instinct either: each creature starts with its own random habit of hurrying and resting. |
| blank | The networks start fully random. |
| rules | No network. Fixed drives and one fixed farming rule. Nothing evolves. It is the baseline to compare the networks against. |

**In the code.** `initBrain` (instinct and blank) and `rulesOutputs` (rules) in `src/engine/brain.ts`. The numbers of the instincts are `INSTINCT_START`, and the numbers of the fixed rules are `RULES_DRIVES`. Both are in `src/engine/config.ts`.

**Measured.** The fixed rules and the evolved networks farm in different ways. With the rules, a person tills whatever cell it stands on and walks on: the island becomes one loosely worked field (about 6,100 tilled cells) with about 4,700 people and nobody settled. The networks have far fewer people at tick 10,000, about 800 in a world without animals. But more than half of them are settled (56%), in about 8 villages on the best land (note C).

## 11. Farming, soil and why people settle

**The idea.** A person whose work switch is on works the cell it stands on, for 3 ticks in one go. Each tick of work adds 0.25 to the cell's "tilled" value (up to 1). A fully tilled cell grows 51 times as much food as wild land, and more if the worker has skill. But there are two costs:

- The field **fades**: each tick without work it loses 5% of its tilled value. A field is only worth having while somebody keeps working it.
- The field **wears its soil**. Worn soil grows less.

Staying in one place is not a rule. On good land it is worth staying: a family that stays on a fertile cell and works it gets enough food from that one cell. On poor land the same family starves, so it stays a wanderer. That is why the huts stand along the water.

**In the code.** `work` in `src/engine/turn.ts`. The growth and the fading are in `growLand` in `src/engine/land.ts`.

**Try it.** Let the default world run to about year 10 (at the speed "Fast" that takes two minutes). Then set "Farming gain" to 0. The fields no longer give more food than wild land, the villages die, and the survivors go back to wandering. Or set "Soil wear" to its highest value: a field then ruins its soil within a year, and almost all fields disappear.

**Measured.** In the default world, 67% of the people are settled at tick 10,000, and there are about 840 people. With farming gain 0 nobody is settled, and the people die out: next to grazers and predators, wild plants alone do not feed them (check 5). In a world without animals the numbers are 56% settled and about 800 people with farming, and about 240 wandering people without it. So the animals do not cost the people much, or not at all: 844 ± 273 people with them against 802 ± 98 without.

Three numbers had to be tuned to get there. With the design's first numbers, a family did best by keeping several fields and walking between them, and only 5% were settled. The fast fading of unworked fields is what made staying worth it (note B).

## 12. Storage

**The idea.** A person can hold 100 energy. Food above that goes into its store (up to 200). The store is what makes a birth possible: a family splits when energy plus store reaches 160. Each tick a little of the store rots. A family with a store also pays more for each step, so a rich family is slow to move.

**In the code.** `takeIn` (putting food into energy and store), `settle` (eating from the store, rotting) and `stepCost` in `src/engine/turn.ts`.

**Try it.** Set "Storage size" to 0. No family can reach 160 any more, so no child is born and the people die out within one lifetime.

**Measured.** With "Storage size" at 0 nobody is left after 2,500 ticks, on 5 of 5 seeds. With the fastest "Spoilage" there are almost no villages, against about 7 with no spoilage. Without a store that lasts, the people become few, or they live as wanderers (check 10, note F).

## 13. Skill

**The idea.** Each person has a skill number that starts at 0. A field grows more when a skilled person worked it. Skill changes in three ways:

| How | Rule |
|---|---|
| Idea | Each tick of work has a small chance to raise skill by 0.1. The higher the skill, the rarer the next idea. |
| Teaching | A child starts with its parent's skill minus 10%. |
| Copying | Now and then a person looks at the most skilled person it can see and closes a tenth of the gap. |

Copying is slow. With the default copy chance a person looks at a better neighbour about once in 50 ticks, so about 18 times in its life, and 18 looks close about 85% of the gap. So what a parent teaches its child matters, and skill is built up over many generations. A family that lives alone has nobody to copy from.

**In the code.** `maybeIdea` and `maybeCopy` in `src/engine/turn.ts`. Teaching is one line in `split`.

**Try it.** Set "Copy chance" to 0 at the start of a world and compare the "Skill" chart with a normal run. Then, in a normal run, turn "Skill gain" up to 0.5 and watch the people count.

**Measured.** At tick 10,000 mean skill is 0.74 with the default copy chance and 0.10 with copy chance 0. There are about 840 people with copying and about 560 without. With the wide spread between seeds that is no clear difference (check 7). The lever "Teaching loss" matters: after 4,000 ticks mean skill is about 0.43 when a child gets all of its parent's skill, and about 0.17 when it gets half (check 10). The design's first numbers for skill made the world fill up to its limit of 20,000 creatures within 1,500 ticks, so they were made much smaller. Later one look was made to close a tenth of the gap, where it had closed a half (note D). Since the clock a person has one look for each tick of its turn, so a long turn teaches as much as so many short ones. A person that rests does not look.

## 14. Villages are a measurement, not a thing

**The idea.** The rules know nothing about villages. A village is only something the program counts: a group of at least 8 settled people, each at most 2 cells from another one of the group. A person is "settled" when it has not moved for 20 ticks.

The huts on the island are the same kind of thing. The rules have no buildings. A hut is drawn on each cell where somebody is settled.

**In the code.** `findVillages` in `src/engine/measure.ts`.

**Try it.** Watch the tags on the island: each shows a village's square on the map (like C7) and its number of people.

**Measured.** In the default world, 5 to 10 villages stand at tick 10,000 on every one of 5 seeds. The largest one has 139 to 492 people. With farming gain 0 there are none (check 6). Before the clock there were 8 to 13 villages, and with the clock alone 4 to 8.

## 15. Animals, hunting and teamwork

**The idea.** Grazers eat plants. Predators eat grazers and people. People eat plants and grazers. A meat eater that has room for more food looks at the prey on its own cell and on the cells next to it. For each one, its chance of a kill is:

```
A = attack  × (1 + teamwork × friends next to the attacker)
D = defence × (1 + teamwork × friends next to the defender)
chance = A / (A + D)
```

A friend is one of the own kind at most 1 cell away. The hunter takes the prey with the best chance. If even that chance is below 8.6%, it does not attack at all: an attack costs energy and a tick, also when it fails.

An attack takes one tick. Eating a kill takes 4 ticks for a predator and 2 for a person. And prey that is busy with a meal does not run away: it does not look around until its turn is over (section 6).

A predator gets no help from other predators (its teamwork is 0). So for every predator (attack 4) this means:

| Prey | Chance for each try | What the predator does |
|---|---|---|
| A grazer alone | 16.7% | attacks |
| A grazer with 3 others beside it | 9.5% | attacks |
| A grazer with 4 others beside it | 8.3% | leaves it alone |
| A person alone | 9.1% | attacks |
| Two people side by side | 4.8% | leaves them alone |

So a tight herd is a safe place, and so is the cell next to another person. People have the highest teamwork: a person with a neighbour is safe, and a person alone is not. Nobody tells the creatures to stay together.

A predator has a cheap body. A tick costs it 0.3 energy and a step 0.1 (a person pays 1.0 and 0.3). It can hold 200 energy and has young only when it has 180. So with a full body it can go more than a year without a kill.

Now and then an animal walks in at the edge of the map (lever "Animals from outside"). Without this, the predators of such a small island die out on most seeds and never come back.

**In the code.** `hunt` and `hitChance` in `src/engine/turn.ts`. The newcomers are in `strays` in `src/engine/step.ts`.

**Try it.** Set "Predators hunt people" to "no" and compare. Or set "Animals from outside" to 0 for a closed island and see how long the predators last.

**Measured.** People, grazers and predators were all alive at tick 10,000 on 5 of 5 seeds, and on 4 of 5 more seeds (check 9, note E). On those ten seeds there were 704 to 1,713 people, 0 to 674 grazers and 4 to 58 predators at that tick: on one seed the grazers had died out. There were predators at every moment of the 10,000 ticks on 8 of the 10 seeds. What the tuning and the measurements found:

- With the design's first numbers the predators grew from 8 to 98 in 100 ticks, killed every grazer and nine people in ten, and then starved.
- With the first hunting rule ("attack the nearest prey") the predators starved among hundreds of grazers. With a cheaper body and the same rule they lived, but on 2 of 3 seeds they killed all the people in the first 2,000 ticks.
- The limit leaves little room. While the attack of a predator was 2, the limit was 4.5%: with 4% the grazers died out on 2 of 5 seeds, and with 6% the predators became few again. (That was measured before the rivers.)
- With the clock an attack takes a tick of its own, so a hunter attacks about half as often. With the attack of 2 the predators starved among 400 grazers: 2 to 5 of them were alive on average, and often none. So the attack of both hunters is 4 now, and the limit moved to 8.6%, so that exactly the same groups are safe as before (note E).
- Rivers made the world less safe for the grazers. Before the rivers all three kinds lasted on 10 of 10 seeds. The first run with rivers gave 2 of 5. Then the help of a river for the land was cut short: it ends 3 cells from the river now, where it had ended 10 cells away, as a lake's does. That gave 8 of 10. With the clock it was 10 of 10, and with hurry and rest it is 9 of 10.
- On a closed island the predators died out on 2 of 5 seeds and could not come back. On the other three, 15 to 34 of them were alive at tick 10,000. (With the clock alone they died out on 4 of 5 seeds, and before the clock on 5 of 5, all of them before tick 1,600.)

## 16. Disease, drought, plague

**The idea.** Crowding is dangerous. Each tick a creature that is well can get sick, with the chance

```
chance = disease × (own kind within 2 cells − 10)        never below 0
```

So up to ten neighbours cost nothing, and a dense village pays for its size.

A sick creature does not die at once. It lives on, works and can have children. But its age goes up by 5 in each tick, where a well creature's goes up by 1. So it reaches the end of its life early, and that death is counted as a death by the disease, not of old age. It never gets well again. Its children are born well. The disease does not pass from one creature to the next: only a crowd makes sick.

The picture draws a sick creature paler and a little green, and the creature panel says that it is sick. (Until 2026-12-25 the disease killed at once. You asked for sickness in its place.)

The "Plague" button multiplies disease by 20 for 100 ticks. The "Drought" button multiplies rain by 0.2 for 300 ticks.

**In the code.** `diseaseChance` in `src/engine/turn.ts`, and the last lines of `takeTurn` there. The buttons are events: `applyEvents` in `src/engine/events.ts`.

**Try it.** Press "Plague" when the villages are large, zoom in on a village and look for people who are pale and a little green. Click one: the panel says that it is sick, and its age goes up fast. Press "Drought" in a dry season.

**Measured.** Few people die of the disease in the default world: about 0.2 in 10 ticks, next to about 4 who die of old age. A plague made 2 to 9 of every 100 people die of the disease in the 400 ticks after it, and the number of people after it was not lower. So sickness is mild, and so is the "Plague" button (note I).

A drought of 300 ticks (most of a year) at tick 9,000 leaves few people. About 750 lived before it. After it people were left on 4 of 5 seeds, 1 to 5 of them at the lowest point, and on the fifth seed everybody died, at tick 9,370 (check 8, note G). Without rivers it is the same: 4 of 5. During the drought the creatures rest more than twice as much as without one: that is the pace of section 6 at work, and with the clock alone everybody died on 4 of 5 seeds. A farming society lives from its fields, and the stores do not last through a drought. People who live from wild plants alone come through it better: in a world without farming and without animals, 2 to 77 of about 240 people were alive at the lowest point, on 5 of 5 seeds. People do not come from outside the map, so after the last one the island belongs to the animals.

## 17. Levers, events and replay

**The idea.** Every lever is one row in a table: name, hint, lowest, highest and default value. The page builds its sliders from that table, and the compare command reads its names from it.

When you move a lever, the world does not change at once. The change is written down as an event with the number of the next tick, and it is applied when that tick starts. So a whole session is described by three things: the seed, the settings at the start, and the list of events. With these three the session can be run again exactly.

The levers under "Map" and "Start" are different. They write no event. They are used when you press "New world".

In the page all of this is in the panel "Controls". Its groups open and close with a click on their heading: "Time" (no control: it says what a tick is, how long each thing takes, and what the speeds mean), "New world" (the seed, the button, and the levers of the map and the start), "Events" (drought and plague), "Climate", "Land", "People", "Life" (the levers that change the running world), and "Sky" (day and night in the picture, which is no lever: it changes no rule).

**In the code.** The table `LEVERS` in `src/engine/config.ts`. `addEvent` and `applyEvents` in `src/engine/events.ts`.

**Measured.** Check 10 names one measurement for each lever and compares 5 runs at the lever's lowest value with 5 at its highest. All 25 levers clearly change their measurement on the set of seeds that the check ran last. The table of the check was tuned four times. On 2026-12-24, 8 of its rows were changed and the lever "Mutation" got a higher top value. On 2026-12-25, after sickness, rivers and bridges had come, the row of "Mountains" was changed. After the clock, later on that day, it took the five rounds that are allowed: three rows were changed, and "Mutation" was tried with four rows. After hurry and rest it took two rounds more: "Mutation" and "Rivers" got new rows. Each round ran on seeds that nobody had looked at. Of the eight sets of seeds since the clock, six missed with one or two levers, each time by one world of ten. With the clock alone the lever "Mutation" changed little that could be seen. With hurry and rest it is the clearest lever of all: without mutation about 5 of 100 walks are hurried, with the largest mutation about 85, because a child's network is then almost a new one and its outputs are extreme. Note F has the numbers of all 25 levers and says what was changed and why.

## 18. Measurements, and why one run proves nothing

**The idea.** Every 10 ticks the world writes down one record: how many of each species, births and deaths by cause, villages, the share of settled people, skill, wealth, the gap between rich and poor, tilled cells, bridges, rain, collapses. The charts draw these records.

The gap between rich and poor is the **Gini index**: 0 means every family has the same, 1 means one family has everything.

One run is one roll of the dice. To know what a lever does, the compare command runs the default world and the changed world with the same seeds, several times, and prints each measurement as **mean ± spread**. The spread says how much of a difference is just luck. If two means differ by less than their spreads, the lever did nothing you can be sure of.

```
npm run compare rain=0.5 seeds=8 ticks=10000
npm run compare drought@5000 seeds=5
npm run compare copyChance=0 base=startGrazers=0,startPredators=0,strays=0
```

(`base=` changes both worlds. A wrong lever name, a value outside the lever's range or a change after the end of the run stops the command with a sentence that names it.)

It also saves the numbers of every run as CSV files in `results/`.

**In the code.** `measure` and `gini` in `src/engine/measure.ts`. The command is `src/cli/compare.ts`. `src/cli/checks.ts` runs the checks of the design the same way.

## 19. The picture

**The idea.** The island is a 3D picture of the state. With one exception (day and night, below), each thing on it shows a part of the state. The brush strokes and the ink lines are only the style of the drawing. What each thing shows:

| Picture | Shows |
|---|---|
| Lawn colour, from straw to deep green | plants and soil of the cells, and the rain now |
| Trees and bushes that grow and shrink | plants of the cell they stand on (about one land cell in twelve has one) |
| Brown bed with crops | a tilled cell. The crop is as high as the plants on it. |
| Hut | a cell where somebody is settled |
| Figure with a straw hat, pale animal, dark animal | person, grazer, predator |
| Tag | one village and its number of people (the 12 largest villages have one). The creature that you clicked has a tag too. |
| Clouds, and their shadows on the land | the rain now. Normal rain gives half of the 14 clouds, a drought almost none. |
| Lit windows at night | nothing new: a hut still means "somebody is settled here" |

**Day and night are only for the eye.** The rules of the world do not know them. The picture adds them with a clock of its own, and that clock counts in ticks: one day and one night together take 24 ticks (`DAY_TICKS`). So for the sun one tick is like one hour. The first tick of a day is the early morning, a little after sunrise. The sun goes over the island and sets after about two thirds of the day. The night lasts until the next sunrise. A year of 360 ticks has 15 such days. The two were not made to fit a calendar: the year belongs to the rules, and the day to the picture.

You see day and night at the speed "Slow", where a day takes 24 seconds, and at "Normal", where it takes about three and a half seconds. At "Fast" a day would take less than one second. Light and dark that fast would be a flicker, so at "Fast" and "Max" the light stays at noon. The rule is that a day must last at least 2 seconds on the screen (`showsDays`). The switch "Day and night" in the group "Sky" of the panel "Controls" turns day and night off. If your system is set to "less motion", they start switched off and the clouds stand still. If you switch them on then, the sun keeps its place and only the light changes.

The engine moves a creature from cell to cell in one jump. The picture makes that look natural with a little mathematics:

- **Easing.** A step starts slowly and ends slowly. The curve is `t × t × (3 − 2t)`.
- **A hop.** During a step the creature rises and falls like a thrown ball: `height = 4 × top × t × (1 − t)`, a parabola.
- **A slow walk.** A person needs 2 ticks for one cell. The picture draws that as two small steps, one in each tick, each with its own hop (`walkShown`, `stepShown`). Somebody who eats or waits stands still, a person bends down only in the ticks of its work, and somebody who rests is drawn lower and wider: it lies down.
- **Squash and stretch.** In the middle of a hop it is a little taller and thinner. Its width changes by `1 / square root of the stretch`, so its volume stays the same, like a soft real body.
- **Ink lines.** The thin dark line around a thing is the thing itself, drawn a second time: a little larger, in a dark version of its own colour, and only its far side. The real thing covers all of it but a thin rim. "Larger" means that every corner is pushed outward on the screen by the width of the line. Corners that lie at one place are pushed in one common direction (`outward`), so the line stays closed around sharp edges. Zoomed out, the line gets thinner and then disappears.
- **Brush strokes.** Each colour is multiplied by a number near 1 that changes slowly along one direction and fast across it. That gives long streaks, like a flat brush. The number comes from "value noise": fixed random numbers on a grid, blended smoothly between the grid points. Streaks that would be thinner than a pixel are left out, because they would flicker.
- **The light of the day.** One function, `daylight`, sets the lamps for each moment: the direction, colour and power of the sun, the light of the sky, the colour of the paper. Sun and moon change places while their power is 0, so the light never jumps. A test checks that. A second function, `skyStep`, moves the time of day that the picture shows toward the time that is wanted, by the short way and never faster than one day in a second and a half. So the light also does not jump when you change the speed or switch day and night off. A third function, `dayPart` in `src/ui/pace.ts`, says which part of the day a tick is.
- **Moving the picture.** A drag moves the camera so that the ground under the pointer stays under the pointer (`pan`). A test checks that too, because the first version got it wrong.
- **Zooming.** The wheel and the zoom buttons change how many pixels one cell is wide, and move the camera so that the ground under the pointer stays where it is (`zoomAt`). On a phone two fingers do the same (`pinch`): the picture grows by as much as the fingers go apart, and it goes with the middle of the two fingers. With that, the ground under each finger stays under that finger. What one or two pointers mean (a drag, a pinch or a click) is decided in one small part that knows no browser, so it has tests (`Fingers`).
- **Smooth shapes.** The creatures are built from balls and capsules. Each point of such a shape carries the direction of the surface there, and the light is blended between the points. That is why they look round, while the trees and rocks (which give each flat face one direction) look cut from paper.

**In the code.** `src/ui/view/`: `terrain.ts` (ground and water), `props.ts` (plants, fields, huts), `critters.ts` (creatures and their motion), `models.ts` (the shapes), `paint.ts` (brush strokes and ink lines: `painted`, `inked`, `outward`), `sky.ts` (day and night, clouds: `daylight`, `skyStep`, `cloudCover`), `aim.ts` (the camera's arithmetic: `groundAt`, `pan`, `zoomAt`, `pinch`), `fingers.ts` (what one or two pointers mean: `Fingers`), `island.ts` (camera, light, pointer). The layout for phones: `src/ui/small.ts` (`togglePanel`, `fitPanels`, `roomForCreature`), and the two frames in `src/ui/App.svelte`.

**The page on a phone.** In a wide window each panel has its own place at the edge: the time top left, the counts top right, the bar at the bottom, the controls on the right, the charts over the bar, the panel of a creature on the left. A phone has no room for that, so a small window has a layout of its own (since 2026-12-25, you asked for it):

- **Upright** (a window up to 620 points wide): the time on the left and the counts in a column on the right. The bar lies across the bottom, and the zoom buttons are a row over it.
- **On its side** (a window up to 480 points high): the bar and the zoom buttons stand in one row at the bottom right, and the island keeps the left and the middle.
- **One panel at a time.** The controls, the charts and the panel of a creature share one place: a sheet over the bar, which scrolls when it is taller than its room. Opening one closes the other. A creature that you chose stays chosen while you look at the controls or the charts, and its panel comes back when you close them.
- **The creature stays in sight.** If the creature you tapped would stand under its own panel, the picture moves it into the free part of the screen.

How it is made: two frames around the panels, `#top` and `#bottom`. In a wide window they do nothing. In a small one they are a row and a pile, and things in a row or a pile cannot lie over each other. The rule "one panel at a time" is three small functions with a test.

**Measured.** In a headless browser, in windows of 9 sizes from 320 by 568 to 1280 by 800 and in every state of the panels, no panel lies over another, every button can be pressed by a tap, and a picked creature is in sight. In a window of 1280 by 800 every panel stands exactly where it stood before. This was measured by numbers and looked at in a picture drawn in software, not on a real phone. Two fingers zoom the island (added a little later on that day, you asked for it): with touches sent to the same browser, twice the distance between the fingers gave twice the zoom, the ground stayed under the fingers, and lifting the fingers picked no creature.

**Measured.** With 1,496 people and 193 grazers on the island, one picture takes 3 to 5 thousandths of a second on the RTX 2050 of the machine it was built on. The ink lines are about 1 of them. The clouds cost almost nothing.

## 20. Which topics of the course this program covers

`docs/learn/TOPICS.md` lists the topics of the older Python course. This program is written in TypeScript, so the Python and NumPy topics do not apply. The ideas are the same.

| Stage of the course | Covered here | Where | Not covered |
|---|---|---|---|
| 1. The world | Random number generators and seeds. Discrete-time simulation (the tick loop). Searching a grid from many starting points at once, with a pile that always gives the lowest cell first (the rivers). | sections 1, 2, 3 | Cellular automata, Game of Life. NumPy, Matplotlib. |
| 2. Organisms | Agent-based modelling. Distance on a grid (the larger of the two differences). Update order (a new random order each tick). Energy budget of an agent. Rule-based agents (`rules` mode). CSV files. | sections 5, 6, 10, 18 | Random walk as its own topic. |
| 3. Genetics and evolution | Mean and standard deviation ("spread"). Mutation. Natural selection. Carrying capacity (about 240 people on wild land). Trade-offs (work costs energy, a store slows you down). | sections 9, 4, 18 | Crossover: a child has one parent. An explicit fitness function and selection methods (tournament, roulette, elitism): here, selection is only "who lives long enough to split". Genetic drift is present but not measured. |
| 4. Neural networks | Vectors and weighted sums. Weights and bias. Activation function. Forward propagation. Weight initialisation (the three brain modes). Inference. | section 8 | **Backpropagation, gradient descent, loss functions, the chain rule, training, PyTorch.** No network is trained here. The weights change only by mutation. |
| 5. Neuroevolution | Neuroevolution. Network weights as a genome. Input normalisation (every sense is scaled to about -1 to 1). | sections 7, 8, 9 | Action selection with argmax (here the outputs are added as arrows). NEAT, evolution strategies. |
| 6. Reinforcement learning | Nothing. | | **Q-learning, DQN, rewards, policies.** No creature gets a reward, and no network changes during a life. |
| 7. Ecosystem | Logistic growth and carrying capacity (seen in the charts). Predator-prey cycles. Competition between species. Extinction. Population bottleneck (the people after a drought). Co-evolution (hunters and hunted both evolve). | sections 15 and 16, notes A, E and G | The Lotka-Volterra equations themselves, the Euler method: the program simulates single creatures, it solves no equations. |
| 8. Experiments | Controlled experiment (same seeds, one change). Independent and dependent variable (lever and measurement). Reproducibility. Ablation (switch one thing off: farming gain 0, copy chance 0). | sections 17, 18 | Confidence intervals, p-values, permutation tests: the compare command shows mean ± spread and leaves the judgement to you. |

## 21. Limits, said plainly

- A creature reacts to what it senses now. It has no memory and no plan.
- A network does not learn during a life. It changes only from parent to child.
- A creature can only choose among the actions the program gives it: go toward or away from four things, keep walking, work the land, hurry or rest. It cannot invent a new action.
- Villages, huts and "settled" are measurements and pictures. The only thing that people build in the rules is a bridge. The rules have no houses, no trade, no families of two parents, no fights between groups of people.
- Time comes in whole ticks, and a turn is rough. Everything of a turn happens in its first tick, and then the creature is busy: a meal is taken at once, and a bridge can be used while its builder is still busy with it. A busy creature cannot break off, also when a predator comes. Day and night are only in the picture.
- Several numbers were tuned by hand until the checks passed (notes B, D, E, F, J and K). Two rules were added on the way: the animals from outside, and the hunter that takes the easiest prey and leaves a strong group alone. Other numbers would give another world. The levers are there so that you can find out.
- The numbers in this document come from 5 seeds each, a few from 10 or 15. That is enough to see large effects and too few for small ones.
