# Skill Set · Phase 01 review

## 1. Objective

Build a responsive public React website with reusable UI and examples that can later be replaced by authorized API data.

## 2. Project audit

The user accepted Phase 00 and confirmed Neon connectivity. Reviewed the full architecture, ReadMe.md, Phase 00 report, application sources, manifests, lockfile registry origins, installed packages and Git status. Phase 00 supplied a React Query provider, router, connection page, CSS brand mark, shared HTTP client, Vite proxy and Express health endpoints. No public page library existed. The FRD copy, final PRD and detailed traceability matrix are absent. IDs below come from the Phase 01 brief.

## 3. Summary

The new home page occupies /. The original Phase 00 App and health client remain available at /foundation. Public data and video examples are local. No forms call the backend. The code is ready for manual review only.

## 4. Implemented scope and 10. Routes

| Reference | Route | Implementation |
| --- | --- | --- |
| PUB-01 | / | Hero, categories, featured and popular samples, benefits, learning steps, faculty, reviews, FAQ and call to action |
| PUB-02 | /about | Mission, approach, objectives and learning journey |
| PUB-03 | /courses | Search and combined category, week and price filters, count, four sorts, empty state and URL-based navigation |
| PUB-04 | /courses/:slug | Course overview, objectives, prerequisites, syllabus, assessment, sample price, faculty and related links |
| PUB-05 | /faculty and /faculty/:id | Search, specialization and sample profiles with assigned courses |
| PUB-08 | /enquiry | Course selection, local validation and reset |
| PUB-09 | / | Fictional testimonials with ratings and initial avatars |
| PUB-10 | /faq | Twelve searchable native disclosures |
| PUB-11 | /contact | Support placeholders and local validation |
| PUB-12 | /privacy, /terms, /refund-policy | Drafts awaiting review |
| PUB-13 | /courses/:slug/demo | Silent video, native controls, transcript and navigation |
| Shared | /login, /register, unmatched paths | Phase 02 placeholders and custom 404 recovery |

## 5. Deferred scope

No PUB-06 or PUB-07 implementation is inferred from gaps in the brief. Authentication remains in Phase 02. Payments and enrollment remain in Phase 04. Forms, real catalogues, support contacts, protected materials, dashboards and all academic workflows require future work. Six records fit on one page. No pagination is necessary yet.

## 6. Updated tree and 7–8. Change inventory

Paths with + are new and ~ are modified. Brace lists expand to sibling files or folders. Dependency directories, private environment files, Git internals and generated builds are excluded.

```text
Skill_Set_Project/
  .gitignore  .nvmrc  architecture.md  eslint.config.js  package.json
  ~ ReadMe.md
  ~ package-lock.json
  backend/
    .env.example  package.json
    src/
      app.js  server.js
      common/logger.js
      config/{database.js,env.js}
      middleware/errorHandler.js
      routes/index.js
      {constants,db,integrations,jobs,modules,policies}/.gitkeep
  docs/
    {adr,api,database,deployment,design,requirements,testing}/.gitkeep
    phase-reports/
      phase-00-report.md
      + phase-01-report.md
  frontend/
    .env.example  index.html  vite.config.js
    ~ package.json
    public/media/
      + {frontend,java,mern,python,sql,testing}.svg
      + {frontend,java,mern,python,sql,testing}.mp4
      + {tutor0,tutor1,tutor2}.jpg
    src/
      main.jsx
      api/httpClient.js
      app/App.jsx
      ~ app/router.jsx
      ~ styles/index.css
      {assets,components,constants,context,features,hooks,layouts,routes,utils}/.gitkeep
      + assets/learner.svg
      + components/ui.jsx
      + layouts/PublicLayout.jsx
      + features/public/{Home.jsx,Support.jsx,data.js}
      + features/courses/Courses.jsx
      + features/faculty/Faculty.jsx
```

## 9. Dependencies and media

Added lucide-react 1.95.0 for consistent icons and @fontsource-variable/manrope 5.3.2 for locally served typography. Updated the root lockfile. npm reported no known vulnerabilities and retained an esbuild install-script warning. A temporary Windows FFmpeg encoder outside the repository created six original MP4 slideshows. It is unnecessary to run the site. The hero and course covers are original SVGs. Portraits are illustrative and do not identify instructors. Sources under the [Unsplash license](https://unsplash.com/license) are [tutor0](https://images.unsplash.com/photo-1494790108377-be9c29b29330), [tutor1](https://images.unsplash.com/photo-1500648767791-00dcc994a43e), [tutor2](https://images.unsplash.com/photo-1534528741775-53994a69daeb).

## 11. Reusable UI

PublicLayout handles the Header, Footer, brand, keyboard skip link and scroll restoration. Shared UI includes Page, Heading, SearchBar, Select, Accordion, CourseCard, CourseGrid, FacultyCard, FacultyGrid, Missing and Empty. Support pages reuse one form with field-specific validation. Buttons and panels use shared styles. The existing stepped teal mark remains in the brand.

## 12. Development fixtures

features/public/data.js owns categories, six unique courses, three fictional faculty, testimonials and FAQs. Each course references one instructor and one example clip. Catalogue parameters are q, category, duration, fee and sort. INR and durations in weeks are display examples only. Replace these fixtures with API adapters after contracts are approved. No sample records went into Neon.

## 13. Issues and limitations

No confirmed open runtime defects have been identified. Browser behavior remains unverified. Review notes P01-001 (Tailwind class collisions) and P01-002 (search focus on navigation) were addressed in source and require manual confirmation. Production routing would require an SPA fallback outside /api/v1. Portraits, pricing, support channels and legal drafts require approval or replacement.

## 14. Manual testing worksheet

Use PowerShell at the repository root. Preserve existing .env files. Use synthetic entries only. Perform the steps in a browser with the Network and Console panels available. All rows are unexecuted. Enter the observed outcome and pass/fail after each check.

| ID | Requirement | Steps | Expected result | Actual result | Pass/fail |
| --- | --- | --- | --- | --- | --- |
| M01 | Setup | Run npm.cmd ci from the root with apps stopped, then npm.cmd run dev. Open http://localhost:5173. | Vite and Express start on 5173 and 5000. Home loads. |   |   |
| M02 | PUB-01 | Tab through the header. Open each navigation link, use Back and select the logo. | Visible focus, active section highlighted, correct page and Home return. |   |   |
| M03 | PUB-01 | Follow each footer link including all six sample courses and policies. | Matching pages load. No empty social links. |   |   |
| M04 | PUB-01 | Inspect the hero, categories, featured and popular courses, benefits, steps, faculty, FAQ and final action. Select Full stack. | All sections appear. Full stack opens two matching courses. |   |   |
| M05 | PUB-02 | Open About Us. Read the mission, approach and journey. | Recorded learning and verified payment sequence are described without achievement claims. |   |   |
| M06 | PUB-03 | Select header search. Type PYTHON and then zzzzz. Clear filters. | One Python match, then empty state, then six courses. |   |   |
| M07 | PUB-03 | Select Full stack and Over 12 weeks. Add Under ₹8,000. Clear filters. | Two long courses, then zero, then six. |   |   |
| M08 | PUB-03 | Choose Up to 12 weeks, then ₹8,000 and above. | Four results reduce to Frontend Web Development. |   |   |
| M09 | PUB-03 | Clear filters and try each sort option. | Lowest fee and shortest start with Testing, highest with Java and A–Z with Frontend. |   |   |
| M10 | PUB-04 | Open each course, refresh the URL and expand each syllabus section. Visit its faculty and a related course. | Titles, prices, objectives, prerequisites, assessment notes and links match the selected record. |   |   |
| M11 | PUB-03/04 | Filter for Programming. Open Python and use browser Back. | Filter and one matching course remain. |   |   |
| M12 | PUB-04 | Press Enroll Now. Inspect Network for payment or enrollment requests. | Phase 04 notice only. No transaction or account change. |   |   |
| M13 | PUB-05 | Search Maya, select Programming, then clear filters. Open each faculty profile. | One result, then none, then three fictional profiles with matching courses. |   |   |
| M14 | PUB-08 | From Java follow Ask about this course. Check an empty form, malformed email and short phone. | Java selected initially. Required fields and invalid values have accessible messages. |   |   |
| M15 | PUB-08 | Use Test Learner, test@example.com, 0000000000, a sample course and a question. Check enquiry and clear. | Local validation notice, no submission request, all fields clear. |   |   |
| M16 | PUB-09 | Read Student perspectives on Home. | Each sample has an avatar, course, rating and fictional feedback label. |   |   |
| M17 | PUB-10 | Search FAQ for certificate. Toggle with Enter and Space. Search zzzzz and clear. | Matching answer expands and collapses, empty state then twelve entries. |   |   |
| M18 | PUB-11 | Open Contact Us. Try blank fields, spaces and a malformed email. Fill valid sample details, check and clear. | Unconfigured contacts, helpful errors, local-only feedback and reset. No request sends the data. |   |   |
| M19 | PUB-12 | Refresh /privacy, /terms and /refund-policy individually. | Three distinct drafts without fixed refund promises. |   |   |
| M20 | PUB-13 | Open Demo lesson on each course. Play, pause, seek and resume, then return to details. | Matching silent sample clip, readable three-step transcript, faculty and course link. |   |   |
| M21 | Auth placeholders (IDs unconfirmed) | Select Login and Register in turn and reload each page. | Phase 02 placeholders only. No authentication controls or requests. |   |   |
| M22 | Routing | Visit /unknown, /courses/unknown, /courses/unknown/demo and /faculty/unknown. | Custom 404 with recovery links. |   |   |
| M23 | Responsive | At 320 and 390 px open the menu by keyboard, press Escape, reopen and select Courses. Complete both forms. | Menu closes and returns focus on Escape. Controls fit with no sideways scrolling. |   |   |
| M24 | Responsive | Check 768, 1024, 1440 and 1920 px, then zoom to 200%. | Readable cards and navigation, no clipping or page overflow. |   |   |
| M25 | Shared UI | Use keyboard only, skip to content and navigate links, forms and accordions. Inspect the console and Network during route changes. | Visible focus, no uncaught errors or missing assets. No personal details in URLs. |   |   |
| M26 | Phase 00 | Visit /foundation, click Check connection, then open http://localhost:5000/api/v1/health/live and /api/v1/health/ready. | Live returns 200. With working Neon readiness returns 200 after a query. Otherwise 503. UI reflects actual status. |   |   |
| M27 | Phase 00 | Start frontend and backend separately using npm.cmd run dev:frontend and npm.cmd run dev:backend after stopping combined mode. Stop only Express. Recheck /foundation and browse the catalogue. | API check fails, sample catalogue still works. Restart backend and recheck. |   |   |
| M28 | Git | Run git status -sb -uall and git check-ignore frontend/.env backend/.env. | Phase 01 branch, frontend and docs changes, ignored secrets and no backend edits. |   |   |

## 15. Acceptance checklist

- [x] Source implemented for the requested public routes, shared navigation and 404.
- [x] Centralized labeled samples, filters, dynamic details, faculty, video controls and prototype validation.
- [x] Responsive styles, visible focus states and local media supplied.
- [x] Phase 00 source preserved with the checker moved to /foundation. No backend or database changes.
- [x] Change inventory, limitations and manual worksheet supplied.
- [ ] User verifies all pages, responsive states, console and health endpoints.
- [ ] User reviews issues and accepts the phase.

## 16. Phase 00 regression risks

Previous bookmarks to / now load the website. Use /foundation for diagnostics. Shared typography and CSS can affect that page. Check the Vite proxy with Express running and stopped. Never include secrets in diagnostic reports.

## 17. Git and build status

The approved local Phase 00 checkpoint is ad6d124 on phase/00-foundation. The checkpoint scan found no credential matches and only the safe environment templates were included. Phase 01 changes remain unstaged on phase/01-public-website. Nothing was pushed.

ESLint completed with exit code 0 and Vite 7.3.8 built 2,314 modules successfully after the source corrections. No automated tests or browser testing were performed. These checks establish static and build status only.

## 18. Pending decisions

Obtain the FRD, final PRD and detailed traceability matrix. Confirm production content, imagery permissions for final faculty, access periods, support channels, policy wording, catalogue contracts and future form handling.

## 19. Recommendation

Complete M01–M28 and report failures with the route, viewport and sanitized console details. Resolve issues before publication. Wait for explicit acceptance before Phase 02.
