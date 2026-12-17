# Research — System Design Project 3

A personal coursework workspace with deadlines, tasks, notes, DOI lookup and shared rooms. See [PROCESS.md](PROCESS.md) for the design and implementation notes.

## Run in VS Code

Clone this repository using **Git: Clone** in VS Code, open the folder and run these commands in the integrated terminal with Node.js 24.

```sh
npm ci
cp .env.example .env.local
```

In Atlas, create a database user with read/write access to `research_p3`, allow your IP and copy the Node.js connection string from **Connect → Drivers**. Set `MONGODB_URI` in `.env.local`. The example defaults also work with MongoDB running locally on port 27017. Keep the connection string in your environment.

```sh
npm run check:db
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) and register. Use the same origin in the browser and `APP_ORIGIN`.

## Publish online

Import this repository into a hosting service that runs Next.js. Configure `MONGODB_URI`, `MONGODB_DB` and `APP_ORIGIN` in the hosting environment. Set `APP_ORIGIN` to the deployed HTTPS origin and authorize the host's network in Atlas. Test sign-in and saving after deployment.

## Live site

- Public frontend: https://uohziqiz.github.io/System-Design-PORJECT3-WEB/
- Vercel application / API: https://system-design-porject-3-web.vercel.app/

The GitHub Pages entry reuses the React workspace and English interface from
`app/`. The static frontend (`index.html`, `pages-assets/`) calls the Vercel
API over HTTPS. Account sessions use a short-lived bearer token kept in the
browser tab's session storage; the Vercel-hosted application continues to use
HTTP-only cookies. The API checks authorization and record ownership on the
server. A project-scoped service worker forwards authenticated image and
attachment requests without caching private data.

To rebuild the static frontend after changing the UI, run
`node scripts/build-pages.cjs` after `npm ci`, and commit the generated
`pages-assets/` files. GitHub Pages should publish main / root.
MongoDB connection credentials are configured **only** on Vercel:
`MONGODB_URI` or the Atlas integration's `SD_P3_MONGODB_URI`.
The Project 3 database defaults to `research_p3` and is separate from
Project 2's `project_record`; do not delete the old records.
