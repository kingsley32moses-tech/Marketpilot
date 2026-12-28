# Acedia School Popularity Ranking — 16 December 2026

## What changed

- Public school popularity is now based on the number of unique, authenticated Acedia accounts that actively support a school.
- A school can receive one active support vote per Acedia account. A supporter can withdraw that vote, and the count updates accordingly.
- Votes are stored in the additive `school_support_votes` table with a database uniqueness constraint on `(school_id, user_id)`.
- School discovery results sort by support count (highest first), then school name. A global rank is calculated across all public schools before search filters are applied, so a filtered search does not silently renumber a school's actual platform position.
- The public school directory and public school profiles display the popularity rank and supporter count, giving prospective families a visible reputation signal.
- Independent teacher workspaces are excluded from school popularity ranking.
- Existing student academic rankings remain separate and continue to use the school's verified assessment evidence. A school's popularity does not affect a student's academic rank.

## Integrity and limitations

- Only signed-in Acedia accounts with a permitted school-member role can add or withdraw support.
- The database prevents one account from holding multiple active votes for the same school.
- This is a popularity indicator, not an accreditation, quality inspection, academic performance score, or proof that a school is suitable for every family.
- Current implementation counts all valid active votes equally. It does not yet implement account-age weighting, moderation review, school response rights, or automated fraud scoring. These are possible future safeguards if real usage indicates abuse.
- The implementation does not add a star-rating or review system; the signal is intentionally simple: “I like this school”.

## Deployment

The schema migration is additive and runs through the existing database initialization routine. Existing school profiles and user records are preserved. Deploy the updated source to the existing hosting environment and verify the school-support migration and endpoints against a staging database before enabling public promotion. No production deployment or live database modification was performed as part of this source update.
