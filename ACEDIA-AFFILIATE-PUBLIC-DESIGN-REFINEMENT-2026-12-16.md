# Acedia Affiliate Public Design Refinement — 16 December 2026

## Design changes
- Reworked the public affiliate landing hero into a high-contrast navy editorial campaign panel with restrained gold reward accents.
- Increased hierarchy around the Malawi MWK 75,000 and international USD 75 one-time rewards.
- Made the no-payment outcome visually explicit: registration alone earns MWK 0 / USD 0.
- Rebuilt the four-step earning journey as animated, responsive cards with reduced-motion support.
- Added a clear three-referral example distinguishing unpaid registrations from verified full-payment conversions.
- Refined the application/sign-in card with a clearer call to action and responsive spacing.

## Qualification rule
A referral earns a one-time commission only after the referred school or independent teacher makes its first full subscription payment and Acedia verifies it. A registration or partial payment alone does not qualify. Existing commission, payment, and payout logic was retained.

## Verification
- Affiliate programme tests: 9 passed.
- Full regression suite: 128 passed.
- Source audit: 238 checks passed.
- Role workflow audit: 67 checks passed.
- `node --check server/src/index.js` passed.
- Production frontend build not run: dependencies are not installed in this workspace.
- No live deployment or production database changes performed.
