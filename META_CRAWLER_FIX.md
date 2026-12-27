# Meta crawler access fix

This release adds an explicit public `robots.txt` policy allowing Meta's `facebookexternalhit` and `Facebot` crawlers, while allowing general crawling of the public website. It also adds canonical and Open Graph/Twitter metadata to the initial HTML document so link-preview crawlers can identify MarketPilot without executing the React application.

## Deploy and verify

1. Deploy this release to the existing Render MarketPilot web service.
2. Confirm `https://marketpilot-vc9z.onrender.com/robots.txt` returns HTTP 200 and contains the `facebookexternalhit` and `Facebot` allow rules.
3. Confirm `https://marketpilot-vc9z.onrender.com/` returns HTTP 200 to normal browsers and Meta's crawler.
4. In Meta Sharing Debugger, enter the homepage URL and click **Scrape Again**.

If Meta still receives HTTP 403 after deployment, the remaining denial is upstream of the app (for example, hosting/platform protection or an edge security rule). `robots.txt` cannot override an HTTP-level block; inspect Render service events/logs and any proxy/security layer for requests from Meta's crawler. Do not disable authentication for private application/API routes to solve homepage preview crawling.
