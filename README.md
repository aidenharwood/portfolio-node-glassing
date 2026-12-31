# Glassing

A touch-first orbital idle game for [the games portal](https://games.aidenharwood.uk/glassing/). Tap or click to fire, drag to rotate and spend 15 energy on a plasma lance to automate damage. Open the flight manual with the question mark.

## Development

Serve the static files with `python3 -m http.server 8080 -d site` and open http://localhost:8080/. Run `npm test` with Node 24. No external assets or runtime dependencies.

The simulation in site/model.js integrates damage using elapsed time. The browser stores progress under glassing.v1 in localStorage, including up to 80 recent impacts. Offline time is capped at eight hours. WebGL 2 projects seeded terrain onto a sphere with a lower-resolution Canvas 2D fallback. A worker prepares the next terrain while the current world is in play. Firing effects are sampled independently of DPS.

## Release

Push to main to run tests and call portfolio-games' reusable deployment workflow. The non-root nginx image serves relative URLs behind Traefik. The workflow publishes game.yaml to portfolio-helm-website and Argo CD applies the chart. On first release, set the GHCR package to public and rerun the release job. The cover lives in portfolio-games at public/covers/glassing.webp.

## Testing without a JIT

Run the development server above. With Playwright and Chromium installed, run `node tools/benchmark.cjs` in another terminal. Set CHROMIUM_PATH to use a system browser. Each run loads 80 scars and ten active weapon classes in an isolated context. The script measures JavaScript callback time over 3.2 seconds, first with WebGL allowed, then disabled. These timings exclude GPU presentation and do not predict a particular phone's frame rate.

The default renderer draws cached crater stamps and uses a 512 × 256 terrain atlas. A worker builds detailed maps for the current and upcoming worlds. The opening preview stays interactive while it works. Production builds place the modules and worker in a content-versioned directory.

## Targeting and progression

Hold the planet to fire, or tap the gold reticle for quadruple damage. With a fleet, three reticle hits separated by at most eight seconds add a two-second volley. Normal taps preserve the chain. A fortress appears every five worlds, with 60% more integrity and triple matter, including during offline play.

The arsenal can buy one level or buy up to the next multiple of ten. Each ten of a weapon doubles its output. Research offers all-round damage, a fleet multiplier or a share of fleet damage on every tap. Research resets on collapse. Existing saves need no conversion.

## Sector map and automation

Tap the five markers above the planet to inspect your route, fortress rewards and current world ETA at base DPS. Ring arcs are cached separately in front of and behind the globe. Cyan comets offer optional energy for players in the foreground.

After five lifetime clears, enable Auto Overcharge in Research. It respects the current cooldown and integrates repeated 15-second boosts without simulating individual frames. The eight-hour offline cap still applies. Collapse keeps the setting and starts the next run with one free plasma lance.

## Interface and rendering

The shop displays the incremental damage from the affordable quantity, including the next doubling milestone. Tap anywhere on an affordable row to buy it. The confirmation for Collapse previews the permanent multiplier.

Planet break-up uses cached Voronoi cells and one snapshot of the outgoing globe. Reduced-motion mode skips the break-up and pulsing reticle. Onest and Tektur are hosted locally with their SIL Open Font Licences in site/.
