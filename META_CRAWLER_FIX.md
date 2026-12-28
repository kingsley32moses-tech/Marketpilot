# Meta crawler access fix

This release adds an explicit public `robots.txt` policy allowing Meta's `facebookexternalhit` and `Facebot` crawlers, and canonical/Open Graph/Twitter metadata to the initial HTML. It also scopes CORS restrictions to `/api` requests only, so a browser-origin allowlist cannot reject the public homepage or crawler policy. The `/robots.txt` endpoint is served directly by Express from the deployed source tree.

## Deploy and verify

1. Deploy this release to the existing Render MarketPilot web service.
2. Confirm `https://marketpilot-vc9z.onrender.com/robots.txt` returns HTTP 200 and contains the `facebookexternalhit` and `Facebot` allow rules.
3. Confirm `https://marketpilot-vc9z.onrender.com/` returns HTTP 200 to normal browsers and Meta's crawler.
4. In Meta Sharing Debugger, enter the homepage URL and click **Scrape Again**.

If Meta still receives HTTP 403 after this release is deployed, the denial is likely upstream of the Express app (for example, hosting/platform protection or an edge security rule). `robots.txt` cannot override an HTTP-level block; inspect Render service events/logs and any proxy/security layer for requests from Meta's crawler. Do not disable authentication for private application/API routes to solve homepage preview crawling.
