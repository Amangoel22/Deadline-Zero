# Deadline Zero web client

See the [project setup and migration guide](../TECHNICAL.md). Run `npm run dev` here for the Vite frontend. The default API path is `/api`, proxied to port 4000 during development. Only public configuration belongs in client environment variables.

The landing tour mounts Dashboard, Tasks and Analytics with sample providers. Keep their preview paths independent of session state, database requests and user storage. Verify the tour at desktop and mobile widths after changing these pages.

The Tasks, Calendar, Dashboard and Mission Center pages share the schedule helpers in [workday.ts](src/utils/workday.ts). Calendar shows all open sessions on the selected day. Dashboard and Mission Center pass a local clock to exclude elapsed slots. Use the routine time zone for both the date and clock.

Set `VITE_RECOVERY_CONTACT` before building to show a public support contact on the reset page. This setting does not send email.
