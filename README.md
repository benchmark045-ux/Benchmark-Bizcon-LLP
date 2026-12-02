# Benchmark Bizcon LLP website

## Run locally

1. Install Node.js 20 or later from the [official Node.js download page](https://nodejs.org/en/download). npm is included with Node.js.
2. Restart VS Code, open a terminal in the project folder, and verify `node --version` and `npm --version` both work. If either command is not recognized, install Node.js again and ensure it is added to `PATH`.
3. Run `npm install` in the project folder.
4. In Google Sheets, create or open the spreadsheet that should receive form submissions. Copy its ID from the URL.
5. Open [Google Apps Script](https://script.google.com), create a project, and copy the contents of `apps-script/Code.gs` into the project editor.
6. In the Apps Script project, open **Project Settings** and add script properties:
   - `SPREADSHEET_ID`: the spreadsheet ID from step 4.
   - `SHARED_TOKEN`: a private random secret of at least 32 characters.
7. In Apps Script, choose **Deploy → New deployment → Web app**. Set **Execute as** to your account and **Who has access** to **Anyone**, then deploy and authorize access to the spreadsheet.
8. Copy the deployed web app URL ending in `/exec`. Do not put the shared token in this URL.
9. Copy `.env.example` to `.env`. Set `GOOGLE_APPS_SCRIPT_URL` to the URL from step 8 and `GOOGLE_APPS_SCRIPT_TOKEN` to the same secret used for `SHARED_TOKEN`. Configure the SMTP settings too; never commit `.env`.
10. For Gmail SMTP, use a Google App Password for the account in `SMTP_USER`; do not use the account's regular password.
11. Run `npm run dev` and open `http://localhost:3000`.
12. Check `http://localhost:3000/api/health`; `emailConfigured` and `spreadsheetConfigured` should both be `true`.

The contact forms submit to the same-origin `POST /api/contact` endpoint. The Node server validates and rate-limits submissions, emails them to `MAIL_TO`, and forwards them to Google Apps Script for storage in the `Enquiries` or `Feedback` sheet. Both deliveries must succeed before the form reports success. If one destination fails, check the server log and verify both destinations before retrying, to avoid duplicate submissions.

## Deploy and connect a domain

Deploy this Node.js app to a host that supports Node.js 20 or later. Set the SMTP and Google Apps Script variables in the host's environment-variable settings rather than uploading `.env`. Add the custom domain in the host dashboard, then configure the DNS records that host provides at the domain registrar and enable HTTPS. Keep the website and `/api/contact` on the same origin.
