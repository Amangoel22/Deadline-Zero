# Deadline Zero web client

See the [project setup and migration guide](../README.md). Run `npm run dev` here for the Vite frontend. The default API path is `/api`, proxied to port 4000 during development. Only public configuration belongs in client environment variables.

The landing tour mounts Dashboard, Tasks and Analytics with sample providers. Keep their preview paths independent of session state, database requests and user storage. Verify the tour at desktop and mobile widths after changing these pages.
