# Studilo Sims

All Studilo simulations live in this repo, one folder per sim. They are built into **one** static site and deployed as **one** Cloud Run service:

| URL | Contents |
|---|---|
| `/` | Portal: list of all simulations, with an IPA/Matematika filter and search |
| `/<sim-id>/` | One simulation, for example `/reaksilab-2d/` or `/optikalab-3d/` |

The list of sims (name, subject, 2D/3D, grade) is in [`sims.config.json`](sims.config.json). To deploy a new sim, add it there and add a thumbnail at `portal/thumbs/<sim-id>.webp` (optional).

## Build locally

```bash
node scripts/build-all.mjs --install
```

`--install` runs `npm ci` in every sim, so it is only needed the first time. After that:

```bash
npm run build
```

Build only some sims; the rest of `dist/` is kept:

```bash
node scripts/build-all.mjs --only reaksilab-2d,peluanglab-2d
```

Preview the result with the same rules as the server:

```bash
npm run serve
```

It runs at `http://localhost:4300/`.

Development of each sim is unchanged (`npm run dev` inside its own folder). Paths to `public/` files must use `import.meta.env.BASE_URL` rather than a leading `/`, so that the sim also works under `/<sim-id>/`.

## Deploy to Cloud Run (a single service)

```bash
gcloud run deploy studilo-sims --source . --region asia-southeast2 --allow-unauthenticated
```

Cloud Build uses the [`Dockerfile`](Dockerfile):

1. It builds every sim with `scripts/build-all.mjs --install`.
2. It serves `dist/` with nginx on `$PORT` (config in [`deploy/nginx.conf.template`](deploy/nginx.conf.template)).

`.env` and `node_modules` are not included in the image (see `.dockerignore`).

What the nginx config does:

- **Hashed bundles** are cached for a year.
- **Images and textures** are cached for a week.
- **`sw.js` and manifests** are always revalidated.
- **`/<sim-id>`** redirects to `/<sim-id>/`.
- **Unknown paths without an extension** fall back to that sim's `index.html`.
