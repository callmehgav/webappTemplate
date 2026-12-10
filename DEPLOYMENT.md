# Railway deployment

The root Dockerfile builds Angular and publishes its output with ASP.NET Core.
Deploy from the repository root, keeping the Dockerfile's start command.
Production API requests use `/api` on the current domain, so each demo can use
its own Railway or custom domain without rebuilding domain-specific URLs.

## Service setup

1. Create a Railway service from this repository, using the root Dockerfile.
2. Attach a persistent volume at `/data`. The Dockerfile sets
   `DATABASE_PATH=/data/data.db`. Uploaded media is stored in SQLite, and the
   email credential encryption key is stored beside the database.
3. Set `RAILWAY_RUN_UID=0` for write access to Railway's root-owned volume.
   The image otherwise runs as the ASP.NET non-root user.
4. Set `ADMIN_USERNAME` and a strong, unique `ADMIN_PASSWORD` before starting
   the service. These seed the administrator; changing them later does not
   reset an existing account's password.
5. Set `PORT=8080` and use target port `8080` for public networking.
6. Deploy. Database migrations and initial seeding run when the application starts.

## Administrator login recovery

Signed-in administrators can change their own password in **Account Settings**
in the admin control panel. The form requires the current password and a matching
new password of 8–128 characters. Guest accounts cannot change passwords.
The current browser stays signed in; other sessions are rejected on their next
request. Password change attempts are limited to five per account per minute
per application instance.

Deploying this feature requires existing sessions to sign in again once, because
older cookies do not contain the password version used to invalidate sessions.
No database migration is required. Keep `ADMIN_RESET_PASSWORD` unset during normal
operation, or startup recovery will overwrite a password changed in settings.

The Dockerfile starts `dotnet webappTemplate.dll`, which does not read
`Properties/launchSettings.json`. Leave Railway's custom Start Command blank
to use this entry point. If another deployment uses `dotnet run`, add
`--no-launch-profile` so launch profile variables do not override Railway's
environment variables.

Administrator passwords are stored as hashes in the persistent SQLite database.
The environment variables normally create missing accounts only. Credentials
that originally came from a launch profile can therefore remain valid even
after the deployed environment variables change.

To reset the password for the account matching `ADMIN_USERNAME`:

1. Deploy code containing the `ADMIN_RESET_PASSWORD` recovery option.
2. Set the intended `ADMIN_USERNAME` and `ADMIN_PASSWORD` on the correct Railway
   service/environment, set `ADMIN_RESET_PASSWORD=true`, and deploy the changes.
3. Confirm login works, then remove `ADMIN_RESET_PASSWORD` and deploy that change.

Recovery updates only the matching administrator's password hash and update
timestamp. It preserves the account ID, all other accounts, and site content.
If the username does not exist, normal seeding creates it. Never delete the
database or persistent volume to reset a password.

## Custom domain

Add `nexustemplate.gavs-nexus.com` in the Railway service's Settings → Public
Networking → Custom Domain, with target port `8080`. DNS names are case-insensitive.

In Squarespace's DNS settings for `gavs-nexus.com`, add the CNAME and verification
TXT records exactly as Railway displays them. Use the Railway-provided target
and verification value; these are specific to the service. The CNAME host will
be `nexustemplate`; use the exact TXT host Railway supplies. Railway issues the
HTTPS certificate after DNS verification. Squarespace supplies DNS for this
subdomain; Railway hosts the application.

## Future demos

The template includes 50 self-hosted font families and their licenses under
`webapp/src/assets/fonts`. They deploy with the static website; no font API keys,
external font calls, or font downloads during builds are required. The same
catalog is embedded into the backend for validation. Preserve the Dockerfile's
catalog copy step and the bundled font assets when creating new branches.

Give each demo a separate service, volume, admin credentials, and domain so its
content and accounts stay independent. Start with a fresh database for each demo.
Back up the persistent volume, including the database and email encryption key.

## References

- [Railway Dockerfiles](https://docs.railway.com/builds/dockerfiles)
- [Railway volumes and permissions](https://docs.railway.com/volumes)
- [Railway custom domains](https://docs.railway.com/networking/domains/working-with-domains)
