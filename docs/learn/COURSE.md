# Emergent World: learn, then build

A course in 8 stages. At the end you have a working artificial-life simulator and you know the ML behind each part of it.

You write all the project code. This file gives you the concepts, the practice tasks, the build tasks, and the results you must get.

## How each stage works

Each stage has the same six parts. Do them in order.

| Part | What you do |
|---|---|
| Learn | Read the concept notes. Study the linked material. |
| Practice | Solve small tasks outside the project. They isolate one idea each. |
| Build | Add one module to the simulator. |
| Result | Run the checks. Compare your numbers with the reference numbers. |
| Experiment | Change one parameter. Predict the result first. Then run. |
| Done when | A checklist. Do not start the next stage before all boxes are ticked. |

Rules for yourself:

- Write a prediction before each experiment. A wrong prediction teaches more than a correct one.
- Save each plot in `results/`. You use them again in Stage 8.
- Commit after each stage. You will break things later and you will want the old version.

## About the reference numbers

Some results below are marked **Reference run**. I ran a small implementation on your machine (Python 3.10, NumPy 1.26) and recorded the output. Your numbers will not be identical, because your random draws occur in a different order. The shape must be the same: the same trend, the same order of magnitude.

Results marked **Not run** are what the theory predicts. I did not check them with code. Treat them as a hypothesis.

## Choices I made for you

Tell me if you want a different choice.

- **Mathematics:** taught together with the code, at the point where you need it.
- **Coding:** I explain with examples, then you do the exercises. I review your code.
- **Depth:** you implement each algorithm in NumPy first. PyTorch comes in Stage 6 only.
- **Scope cut:** no desktop app, no world editor, no SQLite, no Numba. You use Matplotlib and CSV files. Add the others after Stage 8 if you still want them.

## Setup

```powershell
cd C:\personal\learn\emergent-world
python -m venv .venv --system-site-packages
.venv\Scripts\Activate.ps1
python -m pip install pytest
```

`--system-site-packages` lets the environment use the NumPy, Matplotlib and PyTorch that you already have.

Create this layout as you go. Do not create empty files in advance.

```
emergent-world/
  COURSE.md
  emergent/          the simulator package
    world.py         Stage 1
    organism.py      Stage 2
    sim.py           Stage 2
    genetics.py      Stage 3
    brain.py         Stage 4
    evolution.py     Stage 5
    rl.py            Stage 6
    species.py       Stage 7
    stats.py         Stage 8
  practice/          small tasks, one file per task
  experiments/       one script per experiment
  tests/             pytest files
  results/           plots, CSV files, your notes
```

## Time plan

These are my estimates for part-time work. They are not measured.

| Stage | Topic | Hours |
|---|---|---|
| 1 | World and simulation loop | 6 to 8 |
| 2 | Organisms and survival | 8 to 10 |
| 3 | Genetics and evolution | 10 to 12 |
| 4 | Neural networks from zero | 15 to 20 |
| 5 | Neuroevolution | 12 to 15 |
| 6 | Reinforcement learning | 20 to 25 |
| 7 | Predators, prey, ecosystem | 10 to 12 |
| 8 | Experiments and report | 10 to 12 |

Total: 90 to 115 hours. At 8 hours each week that is 12 to 14 weeks.

# Stage 1: The world

**Goal:** a 100 × 100 grid that changes with time, and that gives the same result for the same seed.

## Learn

**The grid.** The world is a 2D NumPy array. Each cell holds one integer code: 0 empty, 1 food, 2 water, 3 obstacle. `grid[y, x]` is row first, column second. This order causes most beginner bugs. Decide it once and write it at the top of `world.py`.

**The tick.** A simulation moves in discrete steps. One step is one tick. In each tick you read the old state and write the new state. If you write into the array that you also read from, cells that update early affect cells that update late. Compute the new values from a copy, or compute a mask first and apply it after.

**Randomness.** Create one generator: `rng = np.random.default_rng(seed)`. Pass it to each function that needs random numbers. Never call `np.random.rand()` directly. With one generator and one seed, a run is reproducible. Reproducible runs are what make Stage 8 possible.

**Vector operations.** `rng.random((100, 100)) < 0.01` gives a boolean array where about 1% of the cells are true. This replaces a double loop. Learn boolean masks, `np.where`, slices and `np.roll`.

**Food that spreads.** An empty cell becomes food with probability `p_spread` if one of its 4 neighbours has food. To count neighbours without a loop, shift the food mask by one cell in each direction and add the four shifted masks.

Study:

- [NumPy: the absolute basics for beginners](https://numpy.org/doc/stable/user/absolute_beginners.html), all of it.
- [The Nature of Code](https://natureofcode.com/), chapter 7 "Cellular Automata".

## Practice

1. `practice/p1_masks.py`: make a 10 × 10 array of zeros. Set the border to 3. Set 15 random inner cells to 1. Print the count of each code with `np.unique(..., return_counts=True)`.
2. `practice/p1_life.py`: write Conway's Game of Life with `np.roll`. No Python loop over cells. Check: a "blinker" (three cells in a row) returns to its start state after 2 ticks.
3. `practice/p1_seed.py`: show that two generators with seed 7 give equal arrays, and that seed 7 and seed 8 do not.

## Build

`emergent/world.py` with a `World` class:

- `World(size, seed, food_density, water_density, obstacle_density)` creates the grid.
- `step()` moves the world one tick: random new food at rate `grow`, plus spread at rate `p_spread`.
- Food never appears on water or on an obstacle.
- `render()` shows the grid with `plt.imshow`.

`experiments/e1_spread.py`: start with one food cell in the centre and `grow = 0`. Run 300 ticks. Record the food count at each tick. Plot count against tick. Save the plot.

## Result

Write these as tests in `tests/test_world.py`. All must pass.

```python
def test_same_seed_same_world():
    a, b = World(100, seed=1), World(100, seed=1)
    for _ in range(50):
        a.step(); b.step()
    assert np.array_equal(a.grid, b.grid)

def test_different_seed_different_world():
    assert not np.array_equal(World(100, seed=1).grid, World(100, seed=2).grid)

def test_food_never_on_obstacle():
    w = World(100, seed=1)
    blocked = w.grid == OBSTACLE
    for _ in range(200):
        w.step()
    assert np.array_equal(w.grid == OBSTACLE, blocked)
```

**Not run.** The spread plot must be an S-curve: slow start, fast middle, flat end when the free cells are full. If the curve is a straight line, your spread does not depend on neighbours.

## Experiment

Double `p_spread`. Predict first: does the time to fill half the world become half? Then run and compare.

## Done when

- [ ] The three tests pass.
- [ ] The spread plot is in `results/` and you can explain its shape.
- [ ] You can explain why you must not update the grid in place.

# Stage 2: Organisms

**Goal:** 100 organisms that move, eat, lose energy and die.

## Learn

**State.** An organism is a set of numbers: position, energy, age, vision. Each number must have an effect. If you remove a property and nothing changes, the property must not exist.

**The energy budget.** This is the central idea of the full project. Each tick costs energy. Food gives energy. An organism lives only while income is more than cost. Each later stage adds a new way to earn or spend energy.

**Perception.** An organism sees a square window of cells around itself. With vision `v` the window is `grid[y-v : y+v+1, x-v : x+v+1]`. At the border of the world the window is smaller. Clip the indices.

**Distance.** If diagonal moves are allowed, the number of moves to a cell is `max(|dx|, |dy|)`. This is the Chebyshev distance. If only 4 directions are allowed, it is `|dx| + |dy|`, the Manhattan distance. Use the one that agrees with your movement rule.

**Rule-based behaviour.** The first brain is one rule: if food is visible, step toward the nearest food. If not, take a random step. This is your baseline. Each learned brain in Stages 5 and 6 must be compared with it.

**Update order.** If organism 0 always moves first, it always gets the food first. Shuffle the order each tick with `rng.permutation`.

**The simulation loop.**

```
for each tick:
    world.step()                    # food grows
    for each organism, random order:
        look -> decide -> move
        eat if on food
        pay energy cost
    remove dead organisms
    record statistics
```

Study:

- [The Nature of Code](https://natureofcode.com/), chapter 5 "Autonomous Agents". Read the idea of desired direction. Ignore the steering forces.

## Practice

1. `practice/p2_window.py`: write `window(grid, x, y, v)` that returns the visible cells. Test the 4 corners and the centre of a 10 × 10 grid.
2. `practice/p2_nearest.py`: write `nearest_food(grid, x, y, v)` that returns `(dx, dy)` of the nearest food, or `None`. Test with a hand-made grid where you know the answer.
3. `practice/p2_walk.py`: one organism does a random walk for 1000 ticks. Plot the path. Then plot distance from start against tick for 200 walkers. The mean distance grows like the square root of the tick count.

## Build

- `emergent/organism.py`: the `Organism` class.
- `emergent/sim.py`: the `Simulation` class that owns the world, the organisms and the loop above. It records `(tick, alive, food_count)` in a list each tick and can write the list to CSV.

Use these rules, so that you can compare with the reference run:

| Rule | Value |
|---|---|
| World | 100 × 100, food on 10% of cells at start, no water, no obstacles |
| New food | each cell without food gets food with probability `grow` each tick |
| Organisms | 100 at random positions, energy 100, vision 3 |
| Move | 1 cell, diagonals allowed, toward nearest food, random step if none |
| Eat | +20 energy, the food cell becomes empty |
| Cost each tick | `1 + 0.1 × vision` |
| Death | energy ≤ 0 |

## Result

**Reference run.** Organisms alive, 3 seeds each:

| `grow` | Tick 100 | Tick 300 | Tick 500 |
|---|---|---|---|
| 0.0002 | 99 to 100 | 45 to 52 | 22 to 24 |
| 0.0005 | 98 to 100 | 84 to 87 | 68 to 78 |
| 0.002 | 100 | 100 | 100 |

Checks on your version:

- With `grow = 0.002` all 100 organisms are alive at tick 500.
- With `grow = 0.0002` fewer than half are alive at tick 500.
- Nobody dies before about tick 75. Explain why, with the numbers in the rules table.
- The same seed gives the same survivor count.

If almost all organisms die near tick 77, they do not find food. Check the `[y, x]` order in your window code.

## Experiment

Keep `grow = 0.0005`. Compare vision 1, 3 and 6. A larger vision finds more food but costs more each tick. Predict which value keeps the most organisms alive. Then run 5 seeds for each value.

## Done when

- [ ] Your survivor table has the same shape as the reference table.
- [ ] Plot of alive count against tick for the three `grow` values is in `results/`.
- [ ] You can calculate by hand how many organisms a given `grow` can feed. (Food each tick × 20 energy ÷ cost each tick.)

# Stage 3: Genetics and evolution

**Goal:** organisms reproduce, children inherit genes with mutation, and the population changes with no rule that tells it how.

## Learn

**Genotype and phenotype.** The genotype is the stored data: an array of numbers, the genes. The phenotype is what the organism does with them: its vision, its speed. Keep them apart in the code. `genes = np.array([...])` is the genotype. `vision = genes[0]` is the phenotype.

**Mutation.** A child's gene is the parent's gene plus a small random number: `child = parent + rng.normal(0, sigma)`. `sigma` sets the step size. Too small: evolution is slow. Too large: children are random and good genes are lost.

**Crossover.** With two parents, each gene of the child comes from one parent or the other. Uniform crossover: `mask = rng.random(n) < 0.5`, then `child = np.where(mask, a, b)`.

**Selection.** Evolution needs three things: variation, inheritance, and different reproduction rates. In a classic genetic algorithm you calculate a fitness number and select parents by it. In this world there is no fitness function. An organism that collects 150 energy reproduces. One that does not, dies. Fitness is a result, not an input. This is the difference between a genetic algorithm and artificial life.

**Trade-offs.** If a gene has no cost, it grows without limit and you learn nothing. Vision costs energy. Thus there is an optimum, and the optimum depends on how much food there is.

**Genetic drift.** In a small population, gene values change by chance alone. One run proves nothing. Always run more than one seed.

Study:

- [The Nature of Code](https://natureofcode.com/), chapter 9 "Evolutionary Computing".

## Practice

1. `practice/p3_onemax.py`: a classic genetic algorithm. A genome is 50 bits. Fitness is the number of ones. Population 100. Each generation: select parents by tournament (take 3 at random, keep the best), uniform crossover, flip each bit with probability 0.01. Plot best and mean fitness for each generation. **Not run.** The best fitness must rise and reach 50. Record the generation where it does.
2. Remove crossover from task 1. Then remove mutation and keep crossover. Record what changes. Explain why the version without mutation can stop below 50.
3. `practice/p3_sigma.py`: one real-valued gene, target value 7. Fitness is `-(gene - 7)²`. Compare `sigma` 0.01, 0.3 and 3.

## Build

`emergent/genetics.py`: `mutate(genes, rng, sigma)` and `crossover(a, b, rng)`.

Add to the simulation:

| Rule | Value |
|---|---|
| Start vision | uniform random from 1 to 6, one value for each organism |
| Reproduction | when energy ≥ 150 the organism splits |
| Energy | parent keeps half, child gets half |
| Child vision | parent vision + normal(0, 0.3), clipped to the range 0 to 10 |
| Maximum age | 300 ticks |
| `grow` | 0.002 |

Record for each tick: alive count, mean vision, standard deviation of vision, food count.

## Result

**Reference run.** 3 seeds, 3000 ticks:

| Tick | Population | Mean vision | Food cells |
|---|---|---|---|
| 1 | 100 | 3.3 to 3.6 | 960 to 980 |
| 500 | 270 to 290 | 4.2 to 4.5 | 47 to 57 |
| 1000 | 240 to 250 | 4.4 to 4.7 | 57 to 73 |
| 3000 | 230 to 250 | 4.4 to 4.7 | 54 to 60 |

What to see in your run:

- The population rises above its start value, goes past the level the food can feed, then settles lower. This level is the carrying capacity.
- The food count falls from about 1000 to below 100. The organisms eat food as fast as it grows.
- Mean vision rises by about 1 and then stays near one value. Nobody wrote a rule for this. The energy budget selected it.

## Experiment

1. Set the vision cost to 0.3 for each unit. Predict the new mean vision. Run 5 seeds.
2. Set the vision cost to 0. Predict. Run. Explain why the result is not interesting.
3. Add sexual reproduction: two adjacent organisms with energy ≥ 150 make one child with `crossover`. Add a second gene, for example metabolism: a lower base cost but a lower maximum energy. Do the two genes settle together?

## Done when

- [ ] Plot of population and mean vision against tick, 3 seeds on one figure.
- [ ] You can explain carrying capacity from the energy budget.
- [ ] You can name the three things evolution needs and point to the line of code for each.

# Stage 4: Neural networks from zero

**Goal:** write a neural network in NumPy, train it with backpropagation, and understand each line.

This stage is outside the simulator. It is the longest stage. Do not skip parts of it.

## Learn

**Vectors and matrices.** A layer with 3 inputs and 4 neurons has a weight matrix of shape `(3, 4)` and a bias vector of shape `(4,)`. For a batch `X` of shape `(N, 3)`, the layer output is `X @ W + b`, shape `(N, 4)`. Write the shape of each array as a comment. Most bugs are shape bugs.

**A neuron.** It multiplies each input by a weight, adds the results, adds a bias, and applies an activation function. Without the activation function, a stack of layers is equal to one linear layer.

**Activation functions.**

| Name | Formula | Derivative | Output range |
|---|---|---|---|
| sigmoid | `1 / (1 + e^-z)` | `s × (1 - s)` | 0 to 1 |
| tanh | `tanh(z)` | `1 - t²` | -1 to 1 |
| ReLU | `max(0, z)` | 1 if z > 0, else 0 | 0 and above |

**Forward propagation.** For a network with one hidden layer:

```
z1  = X @ W1 + b1
h   = tanh(z1)
z2  = h @ W2 + b2
out = sigmoid(z2)
```

**Loss.** One number that says how wrong the output is. Mean squared error: `L = mean((out - y)²)`.

**Gradient descent.** The gradient `dL/dW` says how the loss changes when a weight changes. To make the loss smaller, move each weight a small step against its gradient: `W = W - lr × dL/dW`. `lr` is the learning rate.

**Backpropagation.** This is the chain rule, applied from the output back to the input. For the network above, with `N` rows:

```
d_z2 = 2 × (out - y) / N × out × (1 - out)     # loss -> output layer
dW2  = h.T @ d_z2
db2  = d_z2.sum(axis=0)
d_h  = d_z2 @ W2.T                             # error sent back to the hidden layer
d_z1 = d_h × (1 - h²)
dW1  = X.T @ d_z1
db1  = d_z1.sum(axis=0)
```

Derive each line on paper one time. Then the code is no longer magic.

**Gradient check.** You can test backpropagation with no theory. Change one weight by `+eps`, then by `-eps`, and measure the loss each time. `(L_plus - L_minus) / (2 × eps)` must agree with your `dW` for that weight.

**Training and inference.** Training changes the weights. Inference uses the weights and does not change them. Organisms in Stage 5 do inference only.

Study, in this order:

- [3Blue1Brown: Neural networks](https://www.3blue1brown.com/topics/neural-networks), chapters 1 to 4.
- [Neural Networks and Deep Learning](http://neuralnetworksanddeeplearning.com/), chapters 1 and 2.
- [Karpathy: Neural Networks, Zero to Hero](https://karpathy.ai/zero-to-hero.html), the first video (micrograd).

## Practice

1. `practice/p4_neuron.py`: set the weights of one neuron by hand so that it calculates AND. Do the same for OR. Try XOR. Explain why one neuron cannot do it.
2. `practice/p4_forward.py`: write the forward pass above. Print the shape after each line for `X` of shape `(4, 2)` and a hidden layer of 4.
3. `practice/p4_xor.py`: train the network on XOR with the backpropagation lines above. Hidden size 4, `lr = 0.5`, 5000 epochs, weights from `rng.normal(0, 1)`, biases zero. Plot the loss.
4. `practice/p4_gradcheck.py`: do the gradient check for each weight in `W1` and `W2`. Use `eps = 1e-5`.
5. Train the same XOR network in PyTorch with `torch.nn` and `loss.backward()`. Compare the gradients of the first step with your NumPy gradients.

## Build

`emergent/brain.py` with a `Brain` class:

- `Brain(n_in, n_hidden, n_out, rng)` creates the weights.
- `forward(x)` returns the outputs.
- `get_genome()` returns all weights and biases as one flat 1D array.
- `set_genome(flat)` puts a flat array back into the weight shapes.

Stage 5 needs the last two methods. A genome that is a flat array can use `mutate` and `crossover` from Stage 3 with no change.

## Result

**Reference run.** XOR with the settings of practice task 3, 5 seeds:

| Seeds | Final loss | Outputs for inputs 00, 01, 10, 11 |
|---|---|---|
| 4 of 5 | 0.0002 to 0.0003 | 0.01, 0.98, 0.98, 0.02 |
| 1 of 5 | 0.126 | 0.02, 0.50, 0.98, 0.50 |

One seed did not learn XOR. It stopped at a point where two of the four answers are 0.5. This is a real result. Find a seed of yours that does it, and find out which change repairs it: more hidden neurons, a different learning rate, or more epochs.

Checks:

- Gradient check: the largest difference between the numeric and the backpropagation gradient is below `1e-6`.
- `set_genome(get_genome())` leaves the output of `forward` unchanged. Write this as a test.
- The first-step gradients of PyTorch and NumPy agree to 5 decimal places.

## Experiment

Train XOR with `lr` 0.01, 0.5 and 10. Plot the three loss curves on one figure. Explain each curve.

## Done when

- [ ] You derived the backpropagation lines on paper.
- [ ] The gradient check passes.
- [ ] `Brain` round-trips its genome in a test.
- [ ] You can explain why a network with no activation function cannot learn XOR.

# Stage 5: Neuroevolution

**Goal:** organisms decide with a neural network, and the networks improve by evolution with no backpropagation.

## Learn

**The idea.** Stage 3 evolved one number, the vision. Now the genome is the full weight array of a `Brain`. Reproduction copies the array and mutates it. An organism never trains. The population trains.

**Why no backpropagation.** Backpropagation needs a correct answer for each input. An organism has no teacher that says "the correct move was left". It gets only a late, weak signal: it lived or it died. Evolution needs only that signal.

**Inputs.** The network needs numbers in a small range, about -1 to 1. Divide energy by 150. Give the direction to the nearest food as `dx / vision` and `dy / vision`, and `0, 0` if no food is visible. Add a flag: 1 if food is visible, else 0. Inputs with large values saturate tanh and the network cannot react.

**Outputs.** One output for each action: 8 directions and "stay". The organism does the action with the largest output: `np.argmax(out)`.

**Crossover of networks.** Two networks can calculate the same function with their hidden neurons in a different order. A child of the two can then be worse than each parent. This is the competing conventions problem. Start with mutation only. Test crossover as an experiment.

**Exploration and exploitation.** A large `sigma` finds new behaviour but destroys good networks. A small `sigma` keeps good networks but finds nothing new. This same trade-off returns in Stage 6 as epsilon.

**NEAT.** An algorithm that evolves the structure of the network and not only the weights. It is optional. Read about it after this stage.

Study:

- [The Nature of Code](https://natureofcode.com/), chapter 11 "Neuroevolution".
- Optional: [NEAT-Python documentation](https://neat-python.readthedocs.io/), the overview page.

## Practice

1. `practice/p5_xor_evolved.py`: solve XOR with no backpropagation. Population 50 genomes from `rng.normal(0, 1)`. Each generation: calculate the loss of each genome, keep the best 10, fill the other 40 places with copies of random survivors plus `rng.normal(0, 0.3)`. Run 300 generations.
2. Add uniform crossover between two survivors before the mutation. Compare the generation count with task 1 for 10 seeds.

## Build

`emergent/evolution.py` and changes to `organism.py`:

- Each organism has a `Brain`. Network size: 4 inputs, 6 hidden, 9 outputs.
- `decide()` builds the input vector, calls `forward`, and returns the action.
- A child gets `mutate(parent.brain.get_genome(), rng, sigma=0.1)`.
- A flag selects the brain type: `rule`, `random` (a new random network, never evolved, with reproduction off) or `evolved`.

Record for each tick the mean food eaten for each organism lifetime.

## Result

**Reference run.** XOR by evolution, practice task 1, 5 seeds: the best loss fell below 0.01 after 16 to 26 generations. With 50 genomes that is 800 to 1300 loss calculations. Compare this with the 5000 epochs of backpropagation. Then ask yourself why the comparison is not fair.

**Not run.** In the world, with `grow = 0.002`:

- Organisms with random brains eat by accident only. A network that is not trained usually selects the same action for most inputs. Thus many organisms walk in one direction to the border and starve there.
- If the full first generation dies, there is nobody to evolve. Start with 500 organisms, or give each organism 300 start energy. Record which change you needed.
- With evolved brains, the mean food for each lifetime rises during the first 2000 ticks.
- The evolved population gets near the rule-based population of Stage 3, but can stay below it. The rule is already close to the best behaviour for this simple world.

The last point is important. A learned brain is not automatically better than a good rule. You measure it.

## Experiment

1. Remove the "food visible" input. Does the population still learn to find food?
2. Compare `sigma` 0.02, 0.1 and 0.5 on 5 seeds each.
3. Take the best genome at tick 3000. Save it with `np.save`. Load it into one organism in an empty test world and watch its path.

## Done when

- [ ] One figure compares `rule`, `random` and `evolved` on the same seeds.
- [ ] You saved one evolved genome and inspected its behaviour.
- [ ] You can explain why backpropagation cannot train these organisms directly.

# Stage 6: Reinforcement learning

**Goal:** one agent learns from its own rewards during its life. Then you compare rules, evolution and reinforcement learning.

## Learn

**Agent and environment.** At each step the agent sees a state `s`, selects an action `a`, gets a reward `r`, and sees the next state `s'`. That loop is the full interface.

**Markov decision process.** The next state and the reward depend only on the current state and action, not on the history. Your grid world obeys this if the state contains all that the agent needs.

**Return and discount.** The agent wants the largest total reward. Rewards far in the future count less: `G = r0 + γ r1 + γ² r2 + ...`. `γ` (gamma) is between 0 and 1.

**Policy.** The rule that maps a state to an action.

**Value function.** `Q(s, a)` is the return the agent expects if it does action `a` in state `s` and acts well after that. If you know `Q`, the best policy is: select the action with the largest `Q`.

**The Bellman equation.** `Q(s, a) = r + γ × max over a' of Q(s', a')`. The value now is the reward now plus the discounted value of the best next action.

**Q-learning.** Start with a table of zeros. After each step, move the table entry toward the Bellman target:

```
target  = r                           if s' is the end
target  = r + γ × max(Q[s'])          if not
Q[s, a] = Q[s, a] + α × (target - Q[s, a])
```

`α` (alpha) is the learning rate.

**Epsilon-greedy.** With probability `ε` the agent selects a random action. If not, it selects the best known action. Without the random actions the agent never finds a better path.

**Deep Q-Network.** A table needs one row for each state. The organism's view has too many states for a table. A DQN replaces the table with a neural network that maps a state vector to one Q value for each action. It needs two additions to be stable: a replay buffer (store past steps, train on random batches of them) and a target network (a copy of the network that changes slowly and supplies the targets).

**Policy gradients.** A different family. The network gives action probabilities directly, and training increases the probability of actions that led to high return. Optional in this course.

**Evolution compared with reinforcement learning.** Evolution uses one signal for each life. Reinforcement learning uses one signal for each step. Evolution needs many lives. Reinforcement learning needs a reward that you design, and a badly designed reward teaches the wrong behaviour.

Study:

- [David Silver: Reinforcement Learning course](https://www.davidsilver.uk/teaching/), lectures 1, 2, 4 and 5.
- [Sutton and Barto: Reinforcement Learning, an Introduction](http://incompleteideas.net/book/the-book-2nd.html), chapters 3 and 6. The book is free.
- [PyTorch tutorials](https://pytorch.org/tutorials/): "Learn the Basics", then "Reinforcement Learning (DQN) Tutorial".

## Practice

1. `practice/p6_gridworld.py`: a 5 × 5 grid. Start at the top left. Goal at the bottom right. 4 actions. A move into a wall keeps the agent in its cell. Reward +1 at the goal, -0.01 for each other step. An episode stops at the goal or after 200 steps.
2. `practice/p6_qlearning.py`: tabular Q-learning on that grid. `α = 0.1`, `γ = 0.95`, `ε = 0.1`, 500 episodes. Plot steps for each episode. Print the greedy policy as arrows.
3. Set `ε = 0`. Run. Explain the result.
4. `practice/p6_dqn.py`: do the PyTorch DQN tutorial. Then replace its environment with your grid world.

## Build

`emergent/rl.py`:

- `ForageEnv`: one organism alone in the world. `reset()` returns the first state. `step(action)` returns `(state, reward, done)`. The state is the same 4-number input vector as in Stage 5. Reward: +1 for food, -0.01 for each step. `done` when energy is 0.
- A DQN agent in PyTorch: network 4 → 32 → 9, replay buffer, target network, epsilon that falls from 1.0 to 0.05.
- A script that trains the agent, saves the weights, and loads them into the organisms of the main simulation with reproduction off.

Use the CPU. This network is too small to gain from the GPU.

## Result

**Reference run.** Tabular Q-learning, practice task 2, 5 seeds:

| Measure | Value |
|---|---|
| Mean steps, first 20 episodes | 28 to 30 |
| Mean steps, last 20 episodes | 8.5 to 9.3 |
| Steps of the greedy policy after training | 8 |

8 steps is the shortest possible path. The last 20 episodes are a little above 8 because epsilon still makes 1 action in 10 random.

**Not run.** DQN in `ForageEnv`:

- The mean reward for each episode rises, with noise. Plot a moving mean over 50 episodes.
- The trained agent collects more food in each life than a random agent, on 10 test episodes with `ε = 0`.
- DQN training can fail with no error message. If the reward does not rise after 500 episodes, check these in order: input scale, the `done` flag in the target, the update of the target network, the learning rate.

## Experiment

The three-way comparison. Same world, same seeds, no reproduction, 100 organisms, 500 ticks:

| Brain | Mean food for each organism | Alive at tick 500 |
|---|---|---|
| Rule from Stage 2 | your number | your number |
| Best evolved genome from Stage 5 | your number | your number |
| DQN from Stage 6 | your number | your number |

Run 5 seeds. Fill in the table. Write three sentences on what you found.

## Done when

- [ ] Your Q-learning numbers agree with the reference table.
- [ ] You can write the Q-learning update from memory and explain each symbol.
- [ ] The three-way table is complete and saved in `results/`.

# Stage 7: Ecosystem

**Goal:** two species that depend on each other, and a world that changes.

## Learn

**Predator and prey.** Prey eat plants. Predators eat prey. More prey feeds more predators. More predators eat more prey. Then the predators starve. The two populations go up and down in cycles, and the predator peak comes after the prey peak.

**The Lotka-Volterra model.** Two equations describe the cycle. `x` is prey, `y` is predators:

```
dx/dt = a·x − b·x·y        prey are born, prey are eaten
dy/dt = c·x·y − d·y        predators are born from food, predators die
```

The model has no space and no individuals. Your simulation has both. Compare the two.

**Carrying capacity.** You saw it in Stage 3. With two species it moves, because each species changes the food of the other.

**Extinction.** In a small world, random changes can bring a population to zero. Zero is permanent. Agent-based predator and prey models frequently end with one extinct species. Finding parameters that keep both alive is the real task of this stage.

**Bottleneck.** If a population falls to a few individuals and then recovers, most of its gene variety is gone. You can measure this with the standard deviation of a gene.

**Co-evolution.** If the two species evolve, each one changes the selection pressure on the other. Prey vision helps to escape. Predator vision helps to hunt.

Study:

- [The Nature of Code](https://natureofcode.com/), chapter 9, the section on ecosystem simulation.

## Practice

1. `practice/p7_lotka.py`: solve the two equations with Euler steps: `x += dt × dx`. Use `a = 1.0`, `b = 0.1`, `c = 0.02`, `d = 0.5`, start `x = 40`, `y = 9`, `dt = 0.001`, 50 time units. Plot both populations against time. Then plot `y` against `x`.
2. Set `dt = 0.1`. The cycles become larger on each turn. This is an error of the Euler method and not biology. Explain it.

## Build

`emergent/species.py`:

- A species has a name, a diet and start genes. Prey eat food cells. Predators eat prey that are on the same cell.
- Predator rule brain: step toward the nearest visible prey. Prey rule brain: step away from the nearest visible predator, and toward food if no predator is visible.
- A predator gets a fraction of the energy of the prey it eats. Start with 0.5.
- Seasons: `grow` changes with the tick, for example `grow × (1 + 0.5 × sin(2π × tick / 500))`.
- A drought event: `grow` is 0 from tick 2000 to tick 2300.
- Optional: an animation with Pygame.

Record both populations for each tick.

## Result

**Reference run.** Lotka-Volterra, practice tasks 1 and 2:

| `dt` | Prey peak, first 10 time units | Prey peak, last 10 time units |
|---|---|---|
| 0.001 | 40.7 | 40.9 |
| 0.1 | 45.7 | 93.8 |

With `dt = 0.001` the plot of `y` against `x` is almost a closed loop. The first prey peak is at time 0.34. The first predator peak is at time 2.19. With `dt = 0.1` the peaks become larger on each turn.

**Not run.** The checks on your simulation:

- Your simulation: there is a parameter set where both species are alive after 5000 ticks on at least 3 of 5 seeds. Record the set.
- Your simulation: the populations go up and down, and the predator curve follows the prey curve with a delay.
- If the predators always die out, make the world larger or the predators more efficient. If the prey always die out, give the prey places where predators cannot go. The obstacles and water of Stage 1 can do this.

## Experiment

1. Run the drought. Which species goes extinct first? Predict first.
2. Let both species evolve vision. Plot the two mean vision curves. Do they rise together?
3. Measure the standard deviation of prey vision before and after the drought.

## Done when

- [ ] A plot of both populations against tick shows cycles.
- [ ] You have one parameter set where both species survive, and one where they do not, and you can explain the difference.
- [ ] You compared your cycles with the Lotka-Volterra plot.

# Stage 8: Scientific experiments

**Goal:** make claims about your simulator that another person can check.

## Learn

**One run is not a result.** You saw this in Stage 4: 1 seed in 5 did not learn XOR. A claim needs many seeds.

**Hypothesis.** A statement that an experiment can show to be false. "Larger vision is better" is not one. "With `grow = 0.0005`, vision 6 keeps more organisms alive at tick 500 than vision 3" is one.

**Controlled experiment.** Change one thing. Keep all other parameters and the list of seeds the same in the two groups.

**Mean and spread.** Report the mean and the standard deviation across seeds. A plot shows the mean as a line and the spread as a band.

**Confidence interval.** A range that probably contains the true mean. For `n` seeds, an approximate 95% interval is `mean ± 1.96 × std / √n`.

**Permutation test.** A test with no formula to memorise. You have group A and group B, 10 numbers each. Calculate the difference of the two means. Then mix all 20 numbers, split them at random into two groups of 10, and calculate the difference again. Do this 10 000 times. The p-value is the fraction of random splits with a difference at least as large as the real one. A small p-value says that chance alone rarely gives your result.

**Ablation.** Remove one part of the system and measure what you lose. You did one in Stage 5 when you removed an input.

**Reproducibility.** One command must produce each figure again from zero. Save the parameters and the seeds with each result.

Study:

- [Sutton and Barto](http://incompleteideas.net/book/the-book-2nd.html), section 2.3, for an example of how to report a result averaged across runs.

## Practice

1. `practice/p8_perm.py`: write `permutation_test(a, b, rng, n=10_000)` in NumPy. Test it on two samples from the same distribution. The p-value must be large most of the time. Test it on two samples with clearly different means. The p-value must be near 0.
2. Take the survivor counts of your Stage 2 vision experiment. Calculate the mean, the standard deviation and the 95% interval for each vision value.

## Build

`emergent/stats.py` and `experiments/run.py`:

- `run_experiment(config, seeds)` runs one configuration for each seed and writes one CSV file.
- `compare(csv_a, csv_b, metric)` prints the two means, the two intervals and the permutation p-value.
- A plot function draws the mean line with the spread band.
- Each CSV file starts with the full configuration.

Then do three experiments and write `results/REPORT.md`:

1. **Vision.** Hypothesis: with `grow = 0.0005` and no reproduction, vision 6 keeps more organisms alive at tick 500 than vision 3. 10 seeds each.
2. **Brains.** Repeat the three-way comparison of Stage 6 with 10 seeds and a test for each pair.
3. **Your own.** A hypothesis that you write, about the ecosystem of Stage 7.

For each experiment the report has: the hypothesis, the prediction you made before the run, the setup, one figure, the numbers, and a conclusion of at most three sentences.

## Result

There are no reference numbers for this stage. The result is the report. Check it against this list:

- [ ] Each claim has at least 10 seeds.
- [ ] Each figure shows the spread, not only the mean.
- [ ] Each comparison has a p-value and you say what it means.
- [ ] At least one hypothesis was wrong, and the report says so.
- [ ] `python experiments/run.py` produces each figure again.

If none of your hypotheses was wrong, they were too safe. Write a harder one.

# After the course

You now have the engine. These are the parts from the original plan that this course cut. Add them in this order if you want the full desktop laboratory:

1. Save and replay: write the full state to a file every N ticks.
2. Live view with Pygame, with pause and speed controls.
3. A brain inspector: click an organism, see its inputs, outputs and weights.
4. Speed: profile first with `cProfile`. Then move the organism loop to NumPy arrays or Numba.
5. NEAT, to evolve network structure.

# Progress

- [ ] Stage 1: World
- [ ] Stage 2: Organisms
- [ ] Stage 3: Genetics and evolution
- [ ] Stage 4: Neural networks
- [ ] Stage 5: Neuroevolution
- [ ] Stage 6: Reinforcement learning
- [ ] Stage 7: Ecosystem
- [ ] Stage 8: Experiments and report
