# Deployment Guide

## Supabase Setup

1. Open your Supabase project.
2. Go to **SQL Editor**.
3. Paste and run the full content of `database.sql`.
4. Go to **Authentication > Providers** and make sure Email login is enabled.
5. Go to **Authentication > URL Configuration**.
6. Set **Site URL** to your GitHub Pages URL after deployment.
7. Add the same GitHub Pages URL to **Redirect URLs**.

For local testing, you can also add the local page URL you use in the browser.

## GitHub Pages Setup

1. Push this repository to GitHub.
2. Open the repository on GitHub.
3. Go to **Settings > Pages**.
4. Set **Source** to **Deploy from a branch**.
5. Select the main branch and the repository root folder.
6. Save the settings and wait for GitHub to publish the site.

The app is a static site, so GitHub Pages can serve it directly from the repository root.

## Important Security Notes

- `config.js` contains only the Supabase publishable key. This is safe for browser use.
- Never put the database password or `service_role` key in this repository.
- Data security depends on the RLS policies in `database.sql`; run that SQL before using the app.
