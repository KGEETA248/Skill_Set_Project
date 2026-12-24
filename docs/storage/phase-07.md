# Assignment files · Development

Reuse the [Phase 05 private adapter](phase-05.md) and Phase 06 upload controls. No storage account, new credentials or binaries in PostgreSQL. No existing .env was changed.

```dotenv
LEARNING_DOCUMENT_MB=20
ASSIGNMENT_FILE_LIMIT=5
```

Document size uses the shared 1–100 MiB setting. The provisional count default is five files per assignment reference set or submission version, configurable from 1 to 25. Restart after an approved change. A replacement retires the old reference only when the new file is accepted.

1. Faculty saves the assignment draft first. Student saves a private version before uploading. Select or drop a file, check name and size, confirm usage rights and upload. Clear an unwanted selection, cancel during transfer or retry on failure. Uploaded draft documents can be inspected before finalization. Download Office files for review. No unscanned server preview.
2. Use PDF, DOCX, PPTX, UTF-8 TXT, JPEG or PNG. Student formats must also be enabled on that assignment. Typed text is distinct from a TXT file. Source execution, executable uploads, general archives, HTML and macro-enabled Office extensions are unsupported. Existing checks include name sanitization, extension and MIME, binary signature or text and Office package checks, length and mandatory malware scanning.
3. PUT uses application/octet-stream with Content-Length, X-File-Type, X-Usage-Rights set to confirmed and X-CSRF-Token. Query parameters are name and revision, work for Student versions, and replace for optional replacement. Server-selected UUID storage keys stay outside Git. No unauthenticated static file route.
4. On Windows use a functioning Defender service and authorized MpCmdRun installation. A scan failure, threat, timeout or unavailable scanner prevents acceptance. Never disable scanning. Check local permissions, current definitions and available disk. No live scanner behavior was manually verified.
5. Failed transfers attempt cleanup. If a database confirmation is uncertain, the API checks for a committed reference before cleanup. Refresh after interrupted uploads. Previously accepted files are preserved. Before any separately approved cleanup compare private objects with learning_files, library_files and assignment_files, including retired references. No automatic historical deletion.

New downloads require fresh role and scope checks. Private Student draft attachments are unavailable to Faculty and Admin. Staff can inspect final attachments only within their role scope. Already downloaded copies cannot be recalled. Keep exported reports and submissions private.
