# Part 3.2: Upload documents on the Knowledge page

I upload Word documents. The original is kept in Google Drive. Policies are split into sections and embedded, so the agent can search them by meaning in part 3.3. Needs part 3.1 to be finished. Ignore `docs/later`.

My first documents are eight Word policies: employment and workplace standards, compensation and benefits, time off, code of conduct, equal opportunity, IT security, performance, and separation. Joining letter templates come later, through the same page.

## Build

**1. Upload form on Knowledge**
- One Word file (.docx) at a time, up to 10 MB. Check the real file type, not only its name. Refuse anything else with a plain message.
- Title (filled in from the file name, and I can change it), Kind (Policy, Template), Country (India, United States, Both). Employment type appears only for templates, and is required there.
- The button is disabled while working, and the page shows what is happening.
- Next.js limits upload size by default; allow for 10 MB on this upload only.

**2. Keep the original in Drive**
- Save the Word file unchanged in a Drive folder named `HR knowledge`. Extend the existing Drive connect command to create that folder and share it with `MANAGER_EMAIL` as a viewer. Ask before sharing. Safe to run again.

**3. Split policies into sections**
- Read the document's structure: headings, paragraphs, lists and tables.
- Split at headings. `section_title` holds the full path, for example "Time Off > Parental leave".
- If a section is long, split it between paragraphs into pieces of about 500 tokens with a small overlap. Never split in the middle of a sentence.
- Keep tables readable: every row carries its column names, and a row is never split.
- Leave out the table of contents, page headers, footers and empty sections.
- If no text is found, mark the document as failed and say why.

**4. Embed them**
- Use the existing embedding code, with zero data retention. Embed the document title, section path and content together, so each piece makes sense alone. Store only the content in `content`.
- Send pieces in batches. Save all pieces of a document together or none of them.

**5. Status and versions**
- Policy: waiting, then ready or failed. Template: not needed, and never embedded.
- Uploading again with the same title, kind, country and employment type adds a new version. Ask me to confirm first.
- The old version stays active until the new one is ready, then becomes inactive. A failed upload never replaces a working one. To retry, I upload again.

**6. The list below the form**
- Read from the database: title, kind, country, employment type, version, status, number of sections, upload date, and a link that opens the original in Drive. Newest first. Show old versions as "Replaced". No editing or deleting.

**7. Settings**
- New name: `DRIVE_KNOWLEDGE_FOLDER_ID`. Update `.env.example` and the README. Add a `samples` folder to `.gitignore`, so my documents never go to GitHub.
- Never log document text.

## Then guide me, one instruction at a time, waiting after each

It is not done until the live test passes.

1. Create the Drive folder.
2. Upload one policy on my laptop. Show me the list of section titles it found, and let me say whether they look right before I upload the rest.
3. Add the new setting in Render, then deploy. Ask me before you push.
4. Do the live test with me.

## Do not add

A search box, the agent, PDF or other file types, deleting, or tests.

## I will verify, on the Render address

1. I upload the time off policy. It shows Ready, with a sensible number of sections.
2. The link opens the original in Drive.
3. I upload the same document again. Version 2 is Ready and version 1 shows Replaced.
4. A PDF is refused with a clear message.
