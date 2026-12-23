# Phase 06 storage and reading

The library uses the [existing Development storage adapter](phase-05.md). No external account or credential is required. The backend user needs private disk access, a working local scanner and access to the same Development files as the running server. Files reside outside the public web root and repository in the backend user's home directory under `.private-learning/skill-set-dev`. A second computer using the same database cannot serve those objects without controlled file migration. No API returns this directory.

## Setup

1. Use the existing Development backend configuration. The optional setting `LEARNING_DOCUMENT_MB=20` applies to both library files and Phase 05 documents. Units are MiB. The allowed range is 1–100. Restart after approved overrides. No environment files were changed.
2. On Windows check the Microsoft Defender service and MpCmdRun availability to the backend OS user. Keep definitions current. Successful scanning is mandatory. On other hosts the existing adapter requires clamdscan. No scanner bypass is provided. A missing command, failure, threat or timeout aborts the upload. If uploads fail, inspect the local scanner logs, permissions and disk capacity. Do not disable antivirus or elevate the web application.
3. Use a permitted, unencrypted PDF. Choose a JPEG or PNG cover if desired. Only distribute material with explicit rights. Provide the source and permissions in the book form and confirm usage rights for each upload. The uploader remains responsible for licensing.
4. Open the book, select or drop a file, confirm rights and upload. Wait for validation, then preview. Admin must publish or republish. A cancelled network transfer should be checked by refreshing before retrying, particularly if the complete body had already reached the server.

## Lifecycle

The raw binary path validates the length, extension, declared MIME and signature. Private files get UUID names. Scanning precedes acceptance. The backend uses pdfjs-dist to open PDFs and validate page count and boundary pages. Image checks reuse the adapter's signature validation. A valid signature and clean scan cannot guarantee harmless content or error-free rendering of all pages.

After authorization and revision rechecks, a transaction retires the prior reference and registers the replacement as a draft. Earlier versions remain private. A failed transfer or parse triggers cleanup. Failed database commits trigger cleanup only if the object is confirmed unreferenced. Interrupted processes can leave orphans. Reconcile the folder against **both** learning_files and library_files, including retired versions, before any separately approved cleanup. Back up files and their Development metadata together.

Access requires a current session and resource policy check for every new request, including the cover. Downloads require an explicit permission flag. Browser reading fetches a private PDF into memory. It cannot prevent copying, screenshots, retaining already delivered bytes or browser saving. Usage events count successful Student PDF responses (including range responses), not unique readers or academic completion. A transfer or reader already open when access changes may retain existing bytes.

The reader loads PDF.js and its local worker on demand. No external viewer or public file link is used. Keyboard arrows, numbered navigation, zoom, fit width and supported fullscreen controls are available. Rendering is canvas based. No OCR, accessible text layer, advanced DRM or production storage is included. Test non-Latin fonts, complex images, mobile memory limits and encrypted or damaged inputs manually.
