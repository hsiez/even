# Eve Lens website

Next.js marketing site and interactive UI preview for Eve Lens. The preview
uses synthetic data and a canned chat response; it does not call an LLM or Eve.

Follow the [shared tooltip guidelines](../frontend/README.md#when-to-use-tooltips) for marketing controls and the interactive preview. Use `eve-lens-ui` controls for icon-only actions and hints that reveal additional detail.

## Local development

From this directory:

```sh
npm ci --prefix ../frontend
npm ci
npm run dev
```

Open <http://localhost:3000>. To make a production build locally:

```sh
npm run build
npm run start
```

## Shared workbench UI

The `eve-lens-ui` local package points to `../frontend`. Its package exports expose
the reusable components and design-system stylesheet. Add components to that
package boundary when the website needs them. Marketing styles live in
`app/demo.css`, and their decisions live in `../frontend/tokens/decisions`.

The demo keeps the three sample tabs pinned. The plus button uses the shared
`TabHome` launcher and workspace reducer. Fresh chats let visitors choose an
agent and use canned replies. Only the recorded sample reply links to its trace.

With the website running, check both desktop and mobile navigation from the
repository root using `node frontend/scripts/check-marketing-demo.mjs`. The
script accepts an optional local URL when the site runs on a different port.

## Vercel

Create a Vercel project for this repository and set **Root Directory** to
`website`. Use the detected Next.js framework defaults:

- Install command: `npm ci --prefix ../frontend && npm ci`
- Build command: `npm run build`
- Output directory: leave blank for Next.js

The site uses the local `eve-lens-ui` package from `../frontend`, so the complete
Git repository must be available during install and build.
