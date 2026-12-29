This is a [Next.js](https://nextjs.org) trading journal project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Data Setup

Personal trading records and uploaded screenshots are gitignored. Copy the example templates in `data/` before running locally on a fresh clone:

```bash
cp data/accounts.example.json data/accounts.json
cp data/notes.example.json data/notes.json
cp data/trades.example.json data/trades.json
```

`data/challenge.json` holds default challenge rules and is tracked directly.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploying on Vercel

Because Vercel's serverless filesystem is read-only, this app supports three storage modes automatically:

1. **Upstash Redis + Vercel Blob (recommended for cross-device sync)** — add the **Upstash Redis** integration (sets `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`) and optionally **Vercel Blob** (sets `BLOB_READ_WRITE_TOKEN`) for screenshot uploads.
2. **Local JSON files** — used automatically during local development (`data/*.json` and `public/uploads/`).
3. **Browser `localStorage` fallback** — used automatically on Vercel when Redis env vars are not set, so logging/saving trades works immediately per browser without errors.

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
