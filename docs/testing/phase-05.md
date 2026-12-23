# Phase 05 manual verification

No case has been executed. Record observations without credentials, cookies, CSRF values or private file contents. Leave blocked cases pending and record the missing precondition.

## Setup

1. From F:\Skill_Set_Project run `npm.cmd run dev`. Use http://localhost:5173. Do not rerun migrations. Check [private storage setup](../storage/phase-05.md) first.
2. Use separate browser profiles for Admin, assigned Faculty and an existing verified paid Student. Keep an unrelated Student and a second Faculty for negative checks. Use existing records only for financial scenarios.
3. As Admin review /admin/courses, /admin/subjects and /admin/batches. Identify a nonarchived topic and Faculty scope. Use disposable learning content and files you are allowed to share. Prepare at least two MP4 clips, preferably 1–2 minutes, and the listed documents.
4. As Faculty open /faculty/learning. Create multiple items so the visibility tests do not remove the only playable lecture. Restore test visibility by republishing drafts as needed. Archive only disposable content.
5. As Admin use /admin/learning. As Student use /student/courses and open the course through the available button. For direct URL checks copy only a local request URL from the browser Network panel. Use a fresh request, not already buffered media.

| ID | Feature | Preconditions | Steps | Expected | Actual | Pass/fail |
|---|---|---|---|---|---|---|
| P05-001 | Assigned-course visibility | Faculty with a narrow assignment | Open Teaching Studio, expand contributions, then New lecture. Compare topic and audience options with Admin assignments. | Only assigned topics and audiences selectable. |  |  |
| P05-002 | Create recorded lecture | Assigned active topic | Choose Recorded lecture, select a topic, enter title, description and order, then Create draft. | One owned draft appears with a creation event. |  |  |
| P05-003 | Upload valid video | Empty lecture draft | Drop an approved MP4, review name and size, confirm rights, upload and wait for scanning. Preview. | Verified draft plays and lists duration. |  |  |
| P05-004 | Reject unsupported video | Draft and WebM file | Drop the WebM, then try an unrelated file renamed .mp4. | Unsupported input rejected before acceptance. Current asset unchanged. |  |  |
| P05-005 | Reject oversized video | Video above configured cap | Choose the large file. Review the size limit. | Upload blocked with a limit message. |  |  |
| P05-006 | Save as draft | Verified draft | Refresh Studio. Open the course as Student. | Draft retained and invisible to Student. |  |  |
| P05-007 | Publish lecture | Verified draft | Preview and choose Publish. Confirm and reload both accounts. | Published status and timestamp appear. Eligible Student sees lecture. |  |  |
| P05-008 | Edit metadata | Owned lecture | Expand Edit metadata, change title, description and order. Save and reload. | Values persist and history advances. |  |  |
| P05-009 | Replace lecture video | Lecture with some viewing history | Choose another valid clip. Confirm replacement. Review visibility before and after republishing. | New file starts in draft. Old viewing records retained separately. New version starts fresh. |  |  |
| P05-010 | Unpublish lecture | Published test lecture | Choose Unpublish and confirm. Reload as Student and request its former URL. | Draft retained. Student cannot retrieve file. |  |  |
| P05-011 | Archive lecture | Disposable draft | Select Archive and confirm. Inspect history and former link. | Archived record remains with audit events and no active stream. |  |  |
| P05-012 | Upload PDF material | Published lecture | Create Study material for same topic and audience, attach to lecture, enable downloads, upload permitted PDF and publish. | Student sees attached material and searchable entry. |  |  |
| P05-013 | Unsafe file rejection | Material draft | Try a harmless HTML file including a copy renamed .pdf. Do not use malware. | Extension or signature check rejects it. |  |  |
| P05-014 | Faculty scope | Two Faculty with different assignments | Open another instructor’s content endpoint in the second session. Try selecting an unrelated topic. | No other author's item or edit access. Unrelated options absent. |  |  |
| P05-015 | Admin monitoring | Mix of drafts and published items | Open Learning Content. Compare counts to rows, inspect empty subjects, filter and preview. Unpublish and republish a test item. | Real totals, author and actor history match changes. |  |  |
| P05-016 | Start Learning | Active Student and fresh published lecture | Open My Courses then Start Learning. | Existing course opens with curriculum. Merely opening it grants no watch credit. |  |  |
| P05-017 | Playback | Active Student | Play first lecture. Inspect loading indicator and sound controls. | Video plays in the protected page. |  |  |
| P05-018 | Unenrolled account | Second Student without course | Open copied learning page in second account. | No private curriculum or media. |  |  |
| P05-019 | Expired access | Existing expired enrollment | Open My Courses and previously saved course URL. | Expiry retained. Protected access denied. |  |  |
| P05-020 | Direct video URL | Copy video URL from network panel | Open in signed-out private window then as unrelated Student. | Neither session obtains video bytes. |  |  |
| P05-021 | Play pause seek | Playable MP4 | Play, pause, use timeline to jump, resume. Check volume and mute. | Playback follows controls. Jump earns no viewed interval. |  |  |
| P05-022 | Playback speed | Playing video | Choose 0.75, 1.5 and 2 times. | Playback changes speed. Position remains in seconds. |  |  |
| P05-023 | Fullscreen | Desktop with fullscreen support | Enter fullscreen from native controls. Exit with Escape. | Video expands and returns to page. |  |  |
| P05-024 | Resume position | Long lecture | Play for 20 seconds, pause and wait for Position saved. Return via My Courses. | Continue Learning opens last lecture near saved second. |  |  |
| P05-025 | Progress save | Fresh lecture | Watch without seeking through two save intervals. Pause, wait and refresh. | Progress persists and increments by distinct time. |  |  |
| P05-026 | Lecture completion | Fresh lecture with default threshold | Watch less than 90 percent then pause. Resume past 90 percent and wait for save. | Only validated coverage earns completion. No certificate or manual bypass. |  |  |
| P05-027 | Subject calculation | Two current lectures in one subject | Complete one and expand the subject. | One of two completed, 50 percent. |  |  |
| P05-028 | Course calculation | Several published lectures across subjects | Compare completed indicators against total published accessible lectures and My Courses. | Totals and percentage agree. Materials excluded. |  |  |
| P05-029 | Navigation | Two ordered lectures | Use Next, then Previous and topic buttons. | Correct order and disabled boundaries. |  |  |
| P05-030 | PDF preview | Published PDF | Search file name, select subject and Preview in new tab. | Authorized browser opens PDF where supported. |  |  |
| P05-031 | Permitted download | Two materials with different download flags | Download allowed file. Try download=1 on restricted file URL. | Allowed attachment succeeds. Restricted attachment denied. |  |  |
| P05-032 | Unpublished material | Saved Student material URL | Unpublish the material and reload list and direct URL. | No entry or new file response for Student. |  |  |
| P05-033 | Cross-course document | Two different course orders | Use the other course’s material ID under the first enrollment URL. | Request denied without document bytes. |  |  |
| P05-034 | Responsive layout | Desktop, tablet and phone | Review Studio, My Courses, curriculum, player and materials at each width. | Controls accessible without overlap. Player fits available width. |  |  |
| P05-035 | My Courses regression | Existing active and expired orders | Compare title, access date, Test Mode badge, status and empty state. | Existing enrollment fields retained. Empty courses show guidance. |  |  |
| P05-036 | Batch allocation | One course-wide and one batch-only lecture | Compare a pending Student and an assigned Student. Inspect Admin seat counts before and after playback. | Only matching assignments see batch-only content. No seat changes. |  |  |
| P05-037 | Payment history | Existing paid account | Open Payment History, compare reference and downloads with prior records. Do not initiate payment. | Original transaction and documents remain. |  |  |
| P05-038 | Failure recovery | Draft and large valid file | Cancel during transfer before scanning. Refresh and retry with a valid file. | No partial published asset. Retry succeeds if scanner is available. |  |  |
| P05-039 | Duplicate progress | Two tabs for one lecture | Watch overlapping intervals and reload both pages. | One current progress record. Overlaps counted once. |  |  |
| P05-040 | Manipulation prevention | Fresh lecture | Jump near end and play last seconds. Replay only that segment. Review percentage. | No completion or duplicate time from seeks or repeated seconds. |  |  |
| P05-041 | Logout persistence | Saved partial progress | Log out, sign into same Student again and open Continue Learning. | Saved position and last activity remain. |  |  |
| P05-042 | Archive history | Completed disposable lecture | Record progress, archive as Faculty, inspect manager history and progress counts. | Hidden from Student. Archived metadata, viewing and audit records remain. |  |  |
| P05-043 | Office documents and images | DOCX, PPTX, JPG, PNG and UTF-8 text fixtures | Upload each as separate materials and publish. Enable download for Office files. | Supported images and text preview. Office files download without web rendering. |  |  |
| P05-044 | Scope revocation | Disposable Faculty assignment | Admin ends that assignment. Refresh Studio and try saved URLs. | Former Faculty access denied unless another assignment independently covers it. |  |  |
| P05-045 | Keyboard and access errors | Playing video | Focus player. Press Space and arrows. Disconnect network before seeking outside buffered data, then reconnect and reload. | Keyboard operates playback. Errors are visible and access is checked again. |  |  |
| P05-046 | Attached visibility | Published lecture and attached PDF | Unpublish parent and refresh Student. Republish parent. | Attached file follows parent visibility and retains its own status. |  |  |
