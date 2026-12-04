# Eve Reader website

Next.js marketing site and interactive UI preview for Eve Reader. The preview
uses synthetic data and a canned chat response; it does not call an LLM or Eve.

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

The `even-ui` local package points to `../frontend`. Its package exports expose
the reusable components and design-system stylesheet. Add components to that
package boundary when the website needs them. Marketing styles live in
`app/demo.css`, and their decisions live in `../frontend/tokens/decisions`.

## Vercel

Create a Vercel project for this repository and set **Root Directory** to
`website`. Use the detected Next.js framework defaults:

- Install command: `npm ci --prefix ../frontend && npm ci`
- Build command: `npm run build`
- Output directory: leave blank for Next.js

The site uses the local `even-ui` package from `../frontend`, so the complete
Git repository must be available during install and build.
