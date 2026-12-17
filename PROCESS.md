# Research — Project 3 process notes
Ziqi Zhou · DESN31927 · Option 4: Database (or API) + Backend Library

Project 2 used a MongoDB-backed API to track course projects and tasks. Research extends that idea with a workspace students can return to under their own accounts. It also adds project color tags, deadline reminders, research notes and collaboration.

| Step | Code | What happens |
|---|---|---|
| Connect | lib/storage.ts | The MongoDB driver connects using server environment variables. |
| Register | app/account/[action]/route.ts | bcryptjs hashes the password before the server saves the account. |
| Sign in | app/account/[action]/route.ts | The server verifies the password and issues a session cookie. |
| Check identity | lib/accounts.ts | The server checks the session and identifies the signed-in account. |
| Save coursework | app/api/records/route.ts | Queries scope records to the signed-in account. |
| Look up a source | app/api/citations/doi/route.ts | The server retrieves publication metadata from Crossref using a DOI. |

For the project demonstration, register two test accounts. Create a project under the first account, save a checked task, then sign in with the second account and check its project list. Return to the first account and confirm the project persists. In Atlas or Compass, inspect the project record and compare its owner with the first account's ID. Capture screenshots of the workspace, code and test records with secrets hidden.

The standalone version adapts the online prototype's React interface to a Next.js backend and MongoDB. ChatGPT assisted with the implementation, migration and local verification. Document your own setup and test results alongside these notes.

- [Project 2 source](https://github.com/UOHZIQIZ/System-Design-PORJECT2-API)
- [bcryptjs](https://github.com/dcodeIO/bcrypt.js)
- [MongoDB Node.js driver](https://www.mongodb.com/docs/drivers/node/current/)
- [Next.js route handlers](https://nextjs.org/docs/app/getting-started/route-handlers)
