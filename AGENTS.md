# Repository Guidelines

## Project and scope

Interactive Atlas is a Russian-language static web app for exploring and comparing regional statistics. The target stack is React, TypeScript, Vite, and Leaflet. Work within the phase requested by the user. Check the workspace, available scripts, and Git state before treating planned work as implemented.

## Project documents

Read the relevant documents before changing the project.

- [PRODUCT.md](docs/PRODUCT.md) defines user flows, release scope, acceptance checks, and open product decisions.
- [ARCHITECTURE.md](docs/ARCHITECTURE.md) defines project structure, data import and loading, and the Git-to-Cloudflare workflow.
- [DESIGN.md](docs/DESIGN.md) defines interaction states, typography, palette, and shared style settings.
- [RESOURCES.md](docs/RESOURCES.md) is the owner's curated list of online sources.
- [DEVLOG.md](docs/DEVLOG.md) records completed changes at commit scale.

For details from the assignment, consult the local PDFs in `docs_description/`. `TSU_TZ.pdf` defines the assignment and browser data contract. `TSU_TASKS.pdf` defines the team's data handoff and checks. `chat_with_gemini_from_my_friend.pdf` provides background on the assignment.

Update documentation when a change affects a recorded requirement, decision, contract, design rule, command, or release procedure. Edit the document responsible for that subject. Keep unresolved decisions open until confirmed. Add one DEVLOG entry per completed, cohesive change worth a commit.

## Research

Before web research, read [RESOURCES.md](docs/RESOURCES.md) and open relevant listed sources directly. Use general web search when those sources do not answer the question. Add or revise links at the owner's request or with their approval. Use `[Resource name](URL) — short description` for entries.

## Implementation and data

- Keep selection state consistent across the map, controls, and comparison. Store font assets in `content/fonts/` and use the shared style settings in DESIGN.md.
- Keep prepared datasets in `data/` and the team's intake files in ignored `data_draft/`. Vite serves the prepared datasets at `/data/` in development and copies them to `dist/data/` for production. Use UTF-8 and two-space indentation for hand-edited JSON. Preserve contract keys such as `region_code`, `indicator_id`, and `higherIsBetter`.
- Join geometry and statistics by the exact string `region_code`, preserving leading zeros. Validate schemas, references, units, and uniqueness by the keys in ARCHITECTURE.md. Preserve zero as a value and missing values as `null` or absent records.
- Never invent or guess data, metadata, or validation results. Mark unverified claims explicitly in code, documentation, and reports. Follow the [data verification rules](docs/ARCHITECTURE.md#импорт-и-проверка).
- Publish values from verified inputs. For derived metrics, confirm the source fields and calculation method. Preserve source and map attribution. Use «Данные готовятся» for datasets awaiting delivery and «Нет данных» for missing observations in loaded datasets.

## Git, verification, and release

- Before the first commit, ignore `/docs_description/`, `/dist/`, `/node_modules/`, and `.DS_Store`. Track `docs/`. Check the staged files before the first push to the public repository and inspect the contents of `dist/` before release.
- After bootstrap, make changes on `develop`. Verify the Cloudflare preview for `develop`, then use a pull request from `develop` to `main`. Cloudflare Pages builds `main` for production. Verify the production commit and public URL separately from the preview.
- Use the scripts actually defined by the project. The planned Vite production build uses `npm run build` and outputs `dist/`. For interface changes, follow the relevant PRODUCT.md checks, including the 16:9 scenario in Chrome, Safari, and Firefox. For data changes, verify the import and compare sample values with the delivered files.
- Use short, imperative commit subjects. In a pull request, summarize the change and checks, link related issues when available, attach screenshots for visible changes, and identify sources and affected years for data updates.
