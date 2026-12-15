# Setup

1. Put this project in the root of the `tejastro123/tejastro123` profile repository.
2. Add a square portrait at `profile/photo.jpg` (the renderer crops it to a 40×40 tile grid). Without it, the cards use a geometric pixel-art portrait and show a small `PHOTO NOT SET` note.
3. For embedded JetBrains Mono subsets, put `JetBrainsMono-Regular.ttf` at `profile/fonts/JetBrainsMono-Regular.ttf`. The font is not bundled. Without it, SVG cards use a monospace fallback.
4. Run `npm install` once, then `npm run build`. The generated README and light/dark SVGs are written in place.
5. Commit `package.json`, the hydrated `package-lock.json`, `profile/config.json`, the workflow, `README.md`, and `profile/cards/`.

`profile/config.json` is the only profile-content file you should normally edit. The generated `profile/data/github.json` is ignored by Git and is refreshed by the workflow.

The workflow uses the repository's built-in `GITHUB_TOKEN`; it does not require a personal access token. Its `contents: write` permission allows it to commit only the generated README, package lock (if npm hydrates it), and SVG cards.

The package versions are pinned exactly in `package.json`. This build environment could not reach the npm registry, so the included lockfile records the exact direct package versions but does not yet contain the full transitive dependency graph. Run `npm install` once in an environment with npm registry access; npm will hydrate `package-lock.json`. Commit that hydrated file before relying on reproducible installs.

The live-data query requests public profile contributions and public repositories visible to the workflow token. GitHub may not expose private contribution details to the built-in repository token. When no token is available locally, `fetch.mjs` exits successfully and the renderer labels illustrative metrics as `SAMPLE DATA` rather than presenting them as real account numbers.

The README itself contains only images and links. The animations are CSS keyframes embedded inside each SVG; there is no JavaScript, hover behavior, or external image dependency in the cards.
