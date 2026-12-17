# Cap de Formentor

[Ride the climb](https://gkapusta.github.io/advent-of-slop-17-sport-simulation/) · Day 17 of [Advent of AI Slop](https://advent-of-slop.quesma.com), Sport simulation.

You’re number 17 in yellow. Race 15 other riders up the first climb on Mallorca’s road to Cap de Formentor, from Port de Pollença to Coll de la Creueta. The group starts rolling at 31 km/h. The route gains about 195 m in 3.28 km.

## How to ride

The yellow **YOU #17** marker follows your helmet in the chase and aerial cameras. In handlebar view you see the race through the eyes of rider 17. Select **Controls** or press **?** for the keyboard and touch guide. The race pauses while the guide is open.

- Tap +/− or ↑/↓ for a 10 W change, hold to ramp power, or drag the slider. The arrows beside speed show acceleration or slowing. Hold Space or the sprint button for up to 680 W.
- Follow another wheel to reduce air resistance. Auto line looks for shelter and actively seeks a pass at 325 W or more. “Holding wheel” means the rider ahead limits your speed until there’s room. Tap ← or → for a small adjustment, or hold to steer across the road. A and D and the on-screen arrows work too. Nearby riders make room where possible. Release to hold your line, or press F to resume automatic positioning.
- Hold **B** or the **Look back** button for a glance over your left shoulder. The rear view shows how many riders are behind you and the gap along the road to the closest one. Release to return to your camera.
- C changes the camera. T cycles through 1× to 16× simulation speed. P pauses and resumes.
- Open ride settings to change your weight or the wind, see how much power goes into gravity, rolling resistance and air drag, or restart the climb.

## How it was made

GPT-6 in Codex built the TypeScript and Three.js app and used Chrome for desktop and touch testing. The session did not expose a reliable token count. All models and scenery are generated in code.

The simulation integrates each rider’s motion 60 times a second. Power at the cranks passes through a 97.5% efficient drivetrain. Gravity, rolling resistance (0.004), signed relative air speed, drag area (0.31 m²), air density (1.2 kg/m³) and wheel inertia determine acceleration. Automatic braking maintains space between wheels. The animation estimates cadence in rpm from power and speed, assuming automatic gear changes. The draft percentage measures the estimated reduction in aerodynamic drag. The wake model uses longitudinal gap and lateral offset, with a 72% cap. Efforts over 285 W spend an 18 kJ reserve that recovers gradually below that threshold.

The GPX elevation profile was smoothed and sampled every 20 horizontal metres. The bends, scenery, tactics and recovery model are approximations. The wind follows the road axis. The course ends at the pass, before the descent toward the lighthouse.

## Sources

- [Doctor Bicycles climb and GPX](https://www.doctorbicycles.com/p/port-de-pollenca-coll-de-la-creueta-bay-views/) by Martin Kimla. The track credits [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The [derived elevation data](./src/profile.ts) is available under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- Reference models for [road cycling power](https://pubmed.ncbi.nlm.nih.gov/28121252/), [aerodynamic drag in pelotons](https://www.sciencedirect.com/science/article/pii/S0167610518303751), and [work capacity above critical power](https://pubmed.ncbi.nlm.nih.gov/22382171/).
- [Three.js](https://threejs.org/), [Barlow Condensed](https://fontsource.org/fonts/barlow-condensed) and [Inter](https://fontsource.org/fonts/inter).

## Development

Use Node 26 and pnpm. Run `pnpm install`, then `pnpm dev`. Run `pnpm test` for physics and race checks and `pnpm build` for typechecking and a production build. Pushing to main publishes to GitHub Pages.
