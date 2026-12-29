# Part 1.7: Save a letter to Google Drive

Connect the HR account's Google Drive through Composio, and save one test letter there. Ignore `docs/later`; it is not part of the plan for now.

Read Composio's current Google Drive docs first: https://docs.composio.dev/toolkits/googledrive.

## Build

**1. Connect Drive: `npm run composio:connect-drive`**
- Works like the Gmail connect command, and shares its code where that keeps things simple. Same Composio user ID, `hr-agent`.
- Ask for the narrowest Google permission that works. Try `https://www.googleapis.com/auth/drive.file` first: it covers only files this app creates. If Composio's own Google app doesn't allow it, tell me before using full Drive access and let me decide.
- Check that the connected account is `HR_MAILBOX_EMAIL`. If it isn't, turn that connection off and tell me.
- Create two folders in that Drive: `Offer letters - drafts` and `Offer letters - final`. The app creates them itself, so the narrow permission is enough.
- Share both folders with `MANAGER_EMAIL` as a viewer, because I open drafts with my own Google account. Share with nobody else, and never by public link. Show me the address and ask before sharing.
- Safe to run again: no second connection, folders or sharing.
- Save the account ID and both folder IDs into `.env.local`.

**2. Drive code, in `lib/composio`**
- One small function that creates a Google Doc from a title and text in a given folder, and returns its file ID and link. Server only, with a time limit. It never retries by itself, so there are no duplicate files.

**3. On `/checks`**
- A "Create test letter" button, disabled while working. It creates a short letter in the drafts folder for a made-up person, clearly titled "TEST". The text is fixed in the code and can't be changed from the page.
- Then show the time and an "Open letter" link. If it fails, show a plain reason.

**4. Settings**
- New names: `COMPOSIO_DRIVE_ACCOUNT_ID`, `DRIVE_DRAFTS_FOLDER_ID`, `DRIVE_FINAL_FOLDER_ID`, `MANAGER_EMAIL`. Update `.env.example` and the README.

## Then guide me, one instruction at a time, waiting after each

Building the code is only half of this part. It is not done until the live test passes.

1. Add `MANAGER_EMAIL` to `.env.local`.
2. Run the connect command and approve access as the HR account.
3. Test on my laptop.
4. Add the new settings in Render, then deploy. Ask me before you push.
5. Do the live test with me.

## Do not add

Inngest, letter templates, approvals, AI, database tables or tests.

## I will verify, on the Render address

1. I press the button and open the link with my own Google account. The letter opens, and I can read it but not edit it.
2. In the HR account's Drive, the letter is in `Offer letters - drafts`.
