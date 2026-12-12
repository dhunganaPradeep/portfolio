# Pradip Dhungana — Personal Site

A personal engineering site built with **Astro 7** and TypeScript. It is statically generated and intentionally ships without a client-side application framework. Small interactions are progressive enhancements; the content remains readable without JavaScript.

## Stack

- Astro 7 + TypeScript
- Plain CSS with a small amount of browser JavaScript
- Static output for fast delivery and simple hosting
- No backend or database: contact uses an email link

A backend is deliberately not included yet. If a contact workflow or another server-side feature becomes necessary, implement that service in Go rather than adding a Node server.

## Development

Requires Node.js 22.23.4 or newer (Node 24 is pinned in `.nvmrc`).

```sh
npm install
npm run dev
npm run build
npm run preview
```

The production site is generated into `dist/`.

## Content and design notes

- The homepage presents engineering work, an interactive request-path explainer, current investigations, experience and teaching.
- NetDiag is described as in progress; it is not presented as a finished product.
- Nexus402 is linked as a separate venture.
- The 404 page uses a route-tracing illustration and always offers a clear path home.
- Contact details are limited to email, GitHub and LinkedIn. No phone field or phone number is part of this project.

## Deployment

GitHub Actions builds the static site and deploys the `dist/` artifact to GitHub Pages. Set the repository's Pages source to **GitHub Actions**. The custom domain is written to `public/CNAME` and copied into the build output.

## Quality checks

```sh
npm run check
npm run build
```
