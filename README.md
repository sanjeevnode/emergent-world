# Emergent World

A small world in the browser. People, grazers and predators each decide with their own small neural network. A child gets its parent's network with small random changes, so behaviour evolves while the world runs. You change the world (rain, seasons, soil, disease) and watch what happens to the people.

## Run it

```
npm install
npm run dev
```

Then open the address that the command prints.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the page. |
| `npm test` | Runs the tests of the engine. |
| `npm run check` | Checks the types. |
| `npm run compare -- rain=0.5 --seeds 8 --ticks 10000` | Runs the default world and a changed world with the same seeds and prints both. |
| `npm run checks` | Runs the "done when" checks of the design and writes `results/CHECKS.md`. |
| `npm run bench` | Measures the speed of the engine. |

## Where things are

| Folder | What is in it |
|---|---|
| `src/engine/` | The world and its rules. No page code, so it also runs in Node. |
| `src/ui/` | The page: the 3D island, the levers, the charts. |
| `src/cli/` | The compare command and the checks. |
| `tests/` | The tests. |
| `docs/superpowers/specs/` | The design. |
| `docs/learn/` | An older Python course on the same ideas. Optional reading. |
