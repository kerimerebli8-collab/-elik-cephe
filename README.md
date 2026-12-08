# Iron Rift: Onslaught

A browser-based, single-player first-person shooter. Defend the container yard against escalating enemy waves. The game runs locally in the browser; it does not need an account, game server, or external runtime service.

> The supplied ZIP did not contain the original app entry point and referenced source folders, so its original build scripts could not run as provided. This repository includes a self-contained, playable Three.js version and a GitHub Pages deployment workflow.

## Run locally

Requirements: Node.js 20.19 or newer and npm.

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite. To create and preview a production build:

```bash
npm test
npm run build
npm run preview
```

## Controls

- **W A S D** or **arrow keys** — move
- **Mouse** — look around
- **Left mouse button** — fire
- **R** — reload
- **Shift** — sprint
- **Esc** — pause or resume

Click **Oyuna başla** to capture the mouse. Aim for the head to deal more damage. Clear each wave to restore some health and ammunition.

## Publish on GitHub Pages

1. Push the project to a GitHub repository on the `main` branch.
2. In the repository, open **Settings → Pages** and choose **GitHub Actions** as the deployment source.
3. The included workflow runs the tests and production build, then publishes the game. The deployed link appears under the workflow run or in **Settings → Pages**.

The workflow also builds pull requests to check that changes still pass tests and compile. No API keys or secrets are required.
