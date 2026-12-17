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
