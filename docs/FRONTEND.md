# Frontend

The Vite/React application lives in `frontend/`. Shared shadcn/ui components are local source files in `frontend/src/components/ui/`; shadcn/ui is not a runtime component-library dependency. The project configuration is in `components.json`, and `frontend/src/lib/utils.js` provides the shared `cn` class helper.

Use the existing components and theme tokens when adding UI so controls stay consistent in light and dark themes. Run `npm run dev` for local development, `npm test` for tests, and `npm run build` before deployment.
