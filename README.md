# Job Tracker Analytics

<p align="center">
  <img alt="React 19" src="https://img.shields.io/badge/React-19.3.1-61DAFB?logo=react&logoColor=0b1220" />
  <img alt="Vite 8" src="https://img.shields.io/badge/Vite-8.4.6-646CFF?logo=vite&logoColor=white" />
  <img alt="GitHub Pages" src="https://img.shields.io/badge/GitHub_Pages-Ready-0F172A?logo=github&logoColor=white" />
  <a href="https://aosman101.github.io/job-search-analytics-tracker/"><img alt="Live Site" src="https://img.shields.io/badge/Live_Site-Open-10B981?logo=googlechrome&logoColor=white" /></a>
  <img alt="Local Storage" src="https://img.shields.io/badge/Storage-IndexedDB_%2B_localStorage-1F4E79" />
  <img alt="Seed Data" src="https://img.shields.io/badge/Seed-Encrypted-10B981" />
</p>

Job search tracker designed for my workflow. It operates locally in the browser, supports encrypted initial data, and deploys seamlessly to GitHub Pages.

Live website:
https://aosman101.github.io/job-search-analytics-tracker/

## Architecture

```mermaid
flowchart LR
  A[Login] --> B[Decrypt Seed]
  B --> C[Tracker UI]
  C --> D[(IndexedDB)]
  C --> E[(localStorage Backup)]
  C --> F[Import / Export]
```

## What It Does

- Let visitors try a live demo from the front page. It uses placeholders like "Company A", never real companies, roles, or places. It runs in memory only and never reads or writes your data.
- Practise interview answers as cards matched to your upcoming interviews, with short speaking points, full answers, and a one-page cheat sheet.
- Monitor applications, their statuses, interview stages, follow-ups, and notes.
- Provide quick analytics on progress, response rates, and outcomes.
- Automatically mark applications as "ghosted" after 21 days of inactivity.
- Record interview dates, snooze or schedule follow-up reminders, and see a timeline for each application.
- Get warned about duplicate applications and export the current list to CSV.
- Dismiss Pipeline reminders and the follow-ups-due banner. A dismissed reminder comes back when its date, stage, or follow-ups change, and can be undone or restored.
- Stay in step across open tabs, so two tabs never overwrite each other, and roll over to the new day at midnight.
- Allow importing and exporting of JSON backups.
- Sync with Gmail: add applications from confirmation emails (LinkedIn, Indeed, Greenhouse, Lever, Workday, company sites), and mark them Rejected or Interview when those emails arrive.
- Initialise the app using an encrypted starter dataset upon first unlock.

## Run Locally

```bash
npm install
npm run dev
```

Run the tests:

```bash
npm run test:run
```

Build for production:

```bash
npm run build
```

## Gmail Sync

Click the mail icon in the header, or press `G`. There are two ways to connect:

### Always-on (recommended): Apps Script

A small script ([`src/gmail/appsScriptBridge.gs`](src/gmail/appsScriptBridge.gs)) runs in your own Google account. The tracker calls it whenever it's open, so there is no hourly sign-in.

1. In the Gmail Sync dialog, choose **Always-on** and click **Copy script**. The copied script already includes your private key.
2. At [script.google.com](https://script.google.com), create a new project and paste the script over the sample code.
3. Go to **Deploy → New deployment → Web app**, with *Execute as: Me* and *Who has access: Anyone*. Google asks for broad Gmail permission because Apps Script can't request read-only access, but the script only searches and reads job emails.
4. Paste the Web app URL (ending in `/exec`) into the dialog and click **Save and sync**.

Only someone with both the URL and the key can read the emails, and both are stored only in your browser. If either leaks, click **New key** and redeploy the script.

### Google sign-in (OAuth)

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project and enable the **Gmail API**.
2. Under **Google Auth Platform → Audience**, leave the app in *Testing* and add your Gmail address as a test user.
3. Under **Clients**, create an OAuth client of type **Web application**. Add `http://localhost:5173` and `https://aosman101.github.io` as *Authorized JavaScript origins*.
4. Paste the client ID into the Gmail Sync dialog, or set it at build time as `VITE_GOOGLE_CLIENT_ID` (see `.env.example`).

How it works:

- Access is read-only (`gmail.readonly`). Emails are fetched and classified inside your browser, and nothing goes to any other server.
- The first sync looks back 30 days to 1 year (you choose). Later syncs only read new mail, and emails already processed are never applied twice.
- Rejection emails move the matching application to **Rejected**, interview invites move it to **Interview**, and confirmations for untracked roles are added as **Applied**. Matching uses the company name, with the role as a tie-breaker.
- Applications from email that don't name the role are tagged "add role", kept out of role analytics, and listed in the Priority Queue for review.
- Records added from email get a "from Gmail" flag. The details view links each email back to Gmail. Every sync can be undone from the toast, and undoing keeps any edits you made since.
- With Google sign-in, the browser token lasts one hour. While a token is valid, the tracker syncs when opened and every 15 minutes. After that, click **Sync now** (Google won't ask again once you've approved it). A static site cannot sync while the tab is closed.

## Interview Prep Content

Your answers live in `private/interview-prep.json`, which Git ignores. Only an encrypted copy, `src/securePrep.json`, is published, and signing in unlocks it.

1. Edit `private/interview-prep.json`.
2. Run `npm run encrypt` in a terminal and type your tracker password. It is checked against your existing data first, so a typo can't lock you out.
3. Commit `src/securePrep.json` and push. Sign in again to see the new version.

To change the password, run `npm run encrypt -- --new-password`. It re-encrypts your starter applications too.

Keep a backup of the `private` folder: it is the only readable copy.

## Deploy

The GitHub Actions workflow in [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) publishes the app to GitHub Pages from `main`. The tests run on every push, and a failing one stops the release.

## Notes

- Raw backup files are ignored by [`.gitignore`](.gitignore).
- The repo can stay private, but a GitHub Pages site is still public-facing.
- The login is a client-side gate for a static site, not full server-side authentication.
