# Acedia mobile guide and student settings fix

## Changes
- Reworked guided-tour target selection so mobile tours prefer the actual matching navigation item when it is present, falling back to the mobile menu control only when necessary.
- Guided page-heading steps now target the heading itself where possible instead of a broad heading container.
- Replaced the oversized spotlight box-shadow dimming effect with a separate fixed backdrop layer. The target keeps a compact gold outline, avoiding the appearance of text being covered by the highlight.
- Improved mobile coachmark sizing, scrolling, text wrapping and sticky action controls so the guide card stays readable on small screens.
- Restyled the student school-registration linking panel to use Acedia's light settings surface, clearer typography, compact responsive input/button layout and readable contrast.
- Preserved the existing school-linking API, activation-code validation, role permissions and guide progress behaviour.

## Validation
- `node --check scripts/onboarding-guide.test.mjs` passed.
- `node --test scripts/onboarding-guide.test.mjs`: 6 tests passed.
- A frontend production build was not run because dependencies are not installed in this environment.
