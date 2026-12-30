# AGENTS.md — Engineering & AI Assistant Rules

This file defines strict development rules for **SONORA AI**.

## Development Rules

1. **Strict Phase Gate:** Implement only the currently approved phase. Never skip phases or write code for future phases without explicit user approval.
2. **Inspect Before Modifying:** Always read existing files before editing them.
3. **Explain Decisions:** Explain major architectural choices in beginner-friendly language while maintaining senior engineering standards.
4. **Zero Paid or Cloud Dependencies:** Never introduce paid APIs, subscriptions, telemetry, or mandatory cloud services.
5. **No Fabricated Results:** Never simulate AI processing, fabricate benchmarks, or mark features as `Tested` without running actual tests on real audio.
6. **Hardware Discipline (6 GB VRAM):**
   - Run at most one heavy AI job at a time by default.
   - Use chunked/segmented inference and explicitly unload models after each job.
   - Always provide automatic CPU fallback.
7. **No Machine-Specific Hardcoding:** Use relative paths, environment variables, or configuration files—never hardcode personal absolute paths in application code.
8. **Documentation Sync:** Update `docs/PROJECT_STATUS.md` and `docs/CHANGELOG.md` at the end of every phase.
9. **Approval Before Heavy Actions:** Ask before large model downloads, system-wide installations, destructive commands, or git pushes.

## Phase Completion Protocol

At the end of every phase, report:
- Phase number and name
- Objectives completed
- Files created and modified
- Dependencies installed and commands executed
- Actual test results
- Known bugs and limitations
- Manual testing instructions
- Recommended Git commit message
- Next phase objectives
