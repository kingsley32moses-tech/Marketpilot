# Acedia Action Guide & Affiliate Payout Clarity — 16 December 2026

## Scope
Built on the latest Acedia Affiliate Mobile Typography Refinement source ZIP. No rebuild, deployment, production database migration, or production account changes were performed.

## Your Acedia Guide
- Added a searchable guide index so users can find a feature or task by name.
- Replaced the generic “first button” highlight with role-aware navigation targeting and a best-match search across visible controls, links, labels and headings for each guide topic.
- The walkthrough now explains the phone menu action, opening the named workspace, and looking for a matching task control. It no longer highlights an arbitrary button when a relevant action cannot be found.
- Clarified that completing a walkthrough marks the guide topic as explored; it does not submit forms or perform work for the user.
- Preserved role-specific guides, saved progress, restart/revisit controls and reduced-motion/mobile styles.

## Affiliate programme
- Public programme copy explicitly says the referred school or independent teacher pays Acedia directly for its subscription.
- Explicitly says the affiliate does not collect subscription money, visit the school to collect payment, or ask the customer to pay them personally.
- The page now identifies Acedia as the party responsible for paying the affiliate reward.
- The four public stages now read: share the link; customer registers; customer pays Acedia and Acedia verifies the first full subscription; Acedia pays the affiliate after the reward is eligible and payout is requested.
- Added a prominent “Who pays the affiliate?” callout.
- Dashboard quick guide now points to actual controls: Copy link / WhatsApp / Email, My referrals, Commissions & payouts, Request available payout, and saved payout details.
- Dashboard and referral-sharing copy reiterate that customer subscription payments go to Acedia and affiliate rewards are paid by Acedia.
- Existing reward amounts, eligibility rules, PayPal 30-day hold and manual payout workflow remain unchanged.

## Verification
- 17 existing test suites passed: 132 tests total.
- JSX/JS syntax transpilation passed for `client/src/main.jsx` and `client/src/YourAcediaGuide.jsx` using the globally available TypeScript transpiler.
- A Vite production build was not run because frontend dependencies are not installed in this workspace.
- No live Render deployment or production database changes were made.
