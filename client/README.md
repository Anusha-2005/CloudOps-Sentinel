# CloudOps Sentinel dashboard

The client reads the server inventory, latest samples, metric history and incidents from the Express API. For local development the default endpoint is `http://localhost:5000/api`. To override it, set `VITE_API_BASE_URL` in the client environment using the public URL shown in `.env.example`. Restart Vite after changing it. Production builds default to the same origin at `/api`; rebuild to apply a different endpoint. Vite variables are public. Keep credentials out of them.

For cross-origin development, configure the backend's existing `CLIENT_URL` to match the browser's frontend origin, including scheme and port. Start the client with `npm.cmd run dev` on Windows.

Run the HTTP integration and request lifecycle tests from this directory with `node --test test/dashboardApi.test.js test/resourceStore.test.js`. Run `npm.cmd run lint` and `npm.cmd run build` for static and production checks.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
