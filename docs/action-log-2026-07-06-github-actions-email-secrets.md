# GitHub Actions Email Secrets

## Changes

- Updated the scheduled digest workflow to read `EMAIL_FROM` and `EMAIL_TO` from repository secrets.

## Reason

The repository may become public, so personal sender and recipient email addresses should stay in GitHub Actions secrets instead of repository variables.
