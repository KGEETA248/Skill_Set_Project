# Private learning storage · Development

The approved local adapter stores files under the backend OS user's home directory in `.private-learning/skill-set-dev`. On Windows this is normally under %USERPROFILE%. The directory is outside the project and Vite web root. The first upload creates it. Keep it accessible only to the backend account, outside synced or web-served folders. No storage account, public tunnel or new credential is required.

## Configuration

Use the defaults below or set overrides in the backend process environment before startup. Restart the backend after changing them. The existing backend/.env is unchanged.

```dotenv
NODE_ENV=development
LEARNING_VIDEO_MB=500
LEARNING_DOCUMENT_MB=20
LEARNING_WATCH_PERCENT=90
```

Limits are MiB. Video accepts 1–2048 MiB configuration, documents 1–100 and viewing threshold 1–100 percent. Use a recorded H.264 MP4 with optional AAC audio, 1 second to 24 hours. Browser codec profiles still matter. No transcoding or adaptive playback. Document formats are PDF, UTF-8 TXT, PNG, JPG/JPEG, DOCX and PPTX. Modern Office formats require download permission for student use. Legacy binary and macro-enabled Office extensions are unsupported.

## File handling

1. Sign in as Faculty and create a draft under an assigned topic. Confirm rights for each upload. Keep names simple and under 151 characters.
2. The API verifies session, CSRF, item scope and revision before accepting a length-bounded binary upload. The stored name is a random UUID. There is no static file route.
3. A Windows backend invokes Microsoft Defender MpCmdRun.exe from Program Files using a [custom file scan](https://learn.microsoft.com/en-us/defender-endpoint/command-line-arguments-microsoft-defender-antivirus). The executable and running service were detected locally. Actual command authorization, signatures and scan behavior require manual verification. On other systems a working clamdscan command and daemon with read access are required. A threat, unavailable scanner, timeout or nonzero exit blocks acceptance. Do not disable scanning. If blocked, check the scanner, backend account permissions, available disk and local security policy. Do not run the web app as Administrator.
4. The backend checks signatures or UTF-8 text, inspects Office package entries with yauzl, and uses [Mediabunny](https://mediabunny.dev/guide/reading-media-files) to read MP4 codecs and duration. File checks reduce risk and do not guarantee a harmless document. Follow [OWASP upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).
5. The successful upload becomes accessible only after rechecking authorization and committing its metadata. Replacement returns the item to draft. Replaced objects remain private for history. Errors attempt cleanup, retaining files when commit outcome is uncertain. A crash can leave unreferenced files. Inventory the private folder against all learning_files IDs, including past versions, before any separately approved cleanup. Back up file storage together with its Development metadata.
6. Each new file request verifies access and supports HTTP ranges. No shared public links. Download flags control application attachments. A browser can still retain preview bytes or screen recordings. A previously opened transfer may finish after permissions change.

## Beyond Development

Local disk is specific to one backend host. Other machines sharing this Development database cannot serve the same objects without controlled file migration. For larger deployments consider a private object store with short-lived grants or a managed video service. Recommend private object storage with scan quarantine, lifecycle policies and authorized range delivery. Storage region, backups, retention, captions, quotas, provider, costs and credentials require approval. No production storage or deployment was configured.
