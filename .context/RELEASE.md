# Releasing Doop

## Web app

Release Please uses Conventional Commits on `main` to open a version bump and update `CHANGELOG.md`. Merging the release PR tags the repository (`vX.Y.Z`) and creates a GitHub Release. The workflow does not build or deploy an app from that tag.

`.github/workflows/ci.yml` verifies the web app and server. For self-hosting, `docker compose up --build` builds and runs the web app, server and Postgres. See [deployment](../README.md#deploy) for configuration.

Existing deployments keep their database and migration history. A saved default pointing to the retired desktop runner falls back to the first enabled model account, if any.

## CLI

`bun run build:cli` bundles the CLI at `public/cli/doop.mjs`, served as `/cli/doop.mjs` by the web app. `bun run pack:cli` prepares an npm-compatible package in `cli/dist/` for local use. The CLI has its own version in `cli/package.json`. This fork does not publish to npm.

`bun run build:storybook-cli` bundles the helper used to import a Storybook the server cannot reach. Both bundles are built with `bun run build`.
