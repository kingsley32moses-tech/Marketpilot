# Acedia — Affiliate visual alignment and 7-day subscription trial

## Affiliate experience
- Replaced the standalone dark campaign panel with Acedia's light workspace palette, blue accents, restrained borders and existing typography.
- Kept the affiliate reward amounts and eligibility rules unchanged.
- Refined the referral journey language to focus on verification and reward crediting rather than who pays whom.

## 7-day trial
- New school workspaces receive a seven-day trial beginning at registration.
- New independent-teacher workspaces receive a seven-day trial; parent personal workspaces do not receive a paid teaching trial.
- Trial timestamps are stored on the existing school_subscriptions record as additive TIMESTAMPTZ fields.
- Existing workspaces are not granted a retroactive trial.
- Backend subscription middleware recognises an unexpired trial for school access and independent-teacher Course Studio access.
- Trial expiry does not convert to a paid subscription or charge the customer. A valid payment is still required to continue after the trial.
- Subscription page shows trial status, expiry and remaining days.

## Deployment
Database initialization adds the two trial columns safely. Deploying the updated application runs the additive migration through the existing database initialization flow. No existing subscription records are reset.
