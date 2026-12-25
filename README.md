# Emergent World

A small world in the browser. People, grazers and predators each decide with their own small neural network. A child gets its parent's network with small random changes, so behaviour evolves while the world runs. The network also chooses the pace of its creature: it can hurry, or rest. You change the world (rain, seasons, soil, rivers, disease, how long a life is, how ideas spread) and watch what happens to the people: how many live, whether they settle, farm, form villages, build bridges, gain skill, or collapse.

Nothing is scripted. No rule says "found a village". Villages are something the program counts, not something it makes.

It is online at https://eworld.sanjeevnode.in.

## Run it

```
npm install
npm run dev
```

Then open the address that the command prints.

It needs Node 24 or newer, because the commands below run TypeScript files directly with Node. It was built and tested with Node 26.

- Drag the island to move it, scroll to zoom. On a phone: one finger moves it, two fingers zoom.
- Press play. The slider next to it sets the speed: "Slow", "Normal", "Fast" or "Max". The title card says what the speed means, for example "1 second = 7 ticks". A tick is one step of the world. A creature decides, and what it decided takes some ticks: a person walks one cell in 2 ticks, a grazer in 1. "Max" runs as fast as the computer can.
- Click a creature to see what it senses and what it wants.
- "Controls" opens the sliders, the events and "New world". "Charts" opens the charts.

## Put it online

The built page is only static files, so it can be put online for free. No program runs on the host: the world still runs in the visitor's browser. The repository is set up for Cloudflare, with the file `wrangler.jsonc`.

Do this once, in your own Cloudflare account:

1. Log in at dash.cloudflare.com. A free account is enough.
2. Open "Workers & Pages", select "Create application", choose GitHub, and pick this repository.
3. Keep the project name `emergent-world`. It must be the same as the name in `wrangler.jsonc`, or the deploy fails.
4. If the form has a field for a build command, write `npm run build`. Leave the deploy command as it is (`npx wrangler deploy`). Then select "Save and Deploy".

After that, Cloudflare puts the new version online after every push to `main`. The address ends in `.workers.dev`, and anyone who has it can open the page. A domain of your own can be added in the Cloudflare dashboard. That is how the page got the address eworld.sanjeevnode.in.

The names of the buttons are from Cloudflare's documentation of December 2026. They may read a little differently on your screen.

To see on your own computer what Cloudflare will serve: `npx wrangler dev`, then open the address that it prints.

## Read about it

| File | What it is |
|---|---|
| [docs/UNDERSTANDING.md](docs/UNDERSTANDING.md) | How the program works, one idea at a time, in plain English. Start here. |
| [results/CHECKS.md](results/CHECKS.md) | What was measured: the checks of the design, and notes on what the tuning found. |
| [docs/superpowers/specs/2026-12-24-emergent-world-design.md](docs/superpowers/specs/2026-12-24-emergent-world-design.md) | The design. |
| [docs/learn/](docs/learn/) | An older Python course on the same ideas. Optional reading. |

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the page. |
| `npm test` | Runs the tests: the engine, the compare command, the arithmetic of the picture and of the speed. |
| `npm run check` | Checks the types. |
| `npm run compare rain=0.5 seeds=8 ticks=10000` | Runs the default world and a changed world with the same seeds and prints both, as mean ± spread. |
| `npm run checks` | Runs the "done when" checks of the design and writes `results/CHECKS.md`. Takes about half an hour. `npm run checks 5 6` runs only checks 5 and 6. |
| `npm run bench` | Measures the speed of the engine. |
| `npx wrangler dev` | Builds the page and serves it the way Cloudflare does (see "Put it online"). |
| `node tools/probe.ts 6000 seeds=3 F.yearLength=300` | For tuning: runs worlds with changed numbers, also numbers that are not levers, and prints a few lines for each seed. The top of the file explains the arguments. |
| `node tools/predators.ts 10000 seeds=5` | For tuning: how the predators live and die, and on how many seeds all three kinds are alive at the end. |
| `node tools/scan.ts mutation seeds=101-120 ticks=4000` | For tuning: runs many worlds at both ends of one lever and says which measurement shows the lever most surely. Use it before a row of check 10 is named. |
| `node tools/pace.ts 10000 seeds=1-5` | How often each kind hurries and rests, early and late in a run, and by what the creature senses. |
| `node tools/levers.ts soilRecover:tilledCells:6000 seeds=101-105` | For tuning: check 10 for single levers, on seeds of your choice, with the number of every seed. The top of the file explains the arguments. |

More ways to write a comparison:

```
npm run compare rain=0.5@2000                  the change comes at tick 2000
npm run compare drought@5000                   the Drought button is pressed at tick 5000
npm run compare copyChance=0 base=startGrazers=0,startPredators=0,strays=0
                                               base= changes both worlds
npm run compare rain=0.5 last=2000 name=dry    last= is the window of the table, name= names the files
```

Write the options without dashes, as above. The usual form also works in most shells if you put `--` first: `npm run compare -- rain=0.5 --seeds 8`. Without that `--`, npm keeps `--seeds` for itself. PowerShell takes the `--` away, so use the form without dashes there.

## Where things are

| Folder | What is in it |
|---|---|
| `src/engine/` | The world and its rules. No page code and no library, so it also runs in Node. Every number of the rules is in `config.ts`. |
| `src/ui/` | The page: the 3D island (`view/`), the panels (`panels/`), the charts. `small.ts` has the rule for phones: one panel at a time. |
| `src/cli/` | The compare command and the checks. |
| `tests/` | The tests. |
| `tools/` | Five small programs for tuning the numbers and for measuring. |
| `results/` | `CHECKS.md` and the notes. The compare command also writes its CSV files here. |
