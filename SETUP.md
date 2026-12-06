# Palm Beach, FL: setup

## Which files hold secrets?
- `.env.example`: a blank template. Safe to share and commit. It lists every setting.
- `.env`: your real values for testing on your own computer. Never commit it or upload it (`.gitignore` blocks this).
- Vercel > Project > Settings > Environment Variables: where the live site reads its secrets. This is the only place you must fill in.

## Variables (name: where to get it)
- BASE_URL: your site address, e.g. https://palm-beac3h.vercel.app (no trailing slash)
- SESSION_SECRET: run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and paste the output
- DISCORD_CLIENT_ID: Discord developer portal > your app > OAuth2 > Client ID
- DISCORD_CLIENT_SECRET: same OAuth2 page > Reset Secret (shown once)
- DISCORD_BOT_TOKEN: your app > Bot > Reset Token (shown once)
- GUILD_ID, TICKET_CHANNEL_ID, STAFF_ROLE_ID: Discord > Settings > Advanced > Developer Mode on, then right-click the server / channel / role (Server Settings > Roles) > Copy ID
- ADMIN_IDS: Discord user IDs allowed to edit site content (Alex is preset)
- KV_REST_API_URL, KV_REST_API_TOKEN: added automatically when you connect Upstash Redis in Vercel > Storage

## Discord app
1. OAuth2 > Redirects: add https://YOUR-SITE/auth/callback
2. Bot > turn on Message Content intent
3. Invite the bot (OAuth2 > URL Generator > bot) with: View Channel, Send Messages, Create Public Threads, Send Messages in Threads, Manage Threads, Embed Links
4. Make the ticket channel visible only to your staff role and the bot

## After changing any variable: Deployments > Redeploy.
Check https://YOUR-SITE/api/health to see what is still missing.

## Before launch
Fill every [bracket] in the legal text (search `[` in public/app.js) and have an attorney review it.

## Membership reminders
Add CRON_SECRET in Vercel (any long random string). Vercel then runs /api/cron/reminders once a day and the bot DMs Supporters 3 days before and on the day their manual CashApp payment is due. Staff confirm payments in Admin, then Supporters.
