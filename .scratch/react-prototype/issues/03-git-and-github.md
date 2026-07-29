# Git init + GitHub repo

Type: task
Status: resolved
Labels: wayfinder:task

## Question

Turn this folder into a git repo and get it onto GitHub so Vercel can import it.

- `git init` at the repo root (`psgc-platform/`), sensible `.gitignore` (`node_modules`, `.next`, `.env*`, `.vercel`, `.scratch/` stays **tracked** — it's the issue tracker).
- Initial commit of the planning docs + prototypes.
- Create GitHub repo `psgc-platform` (private — squad data policy) and push. Needs `gh` auth; if unauthenticated, hand the user a checklist.

## Answer

Done locally: `git init -b main`, `.gitignore` (deps/builds/env/.vercel; `.scratch/` tracked), initial commit `c55b1b0` (35 files). `gh` CLI is not installed, so the GitHub half is a user checklist — recorded in the final handoff (create private repo `psgc-platform` on github.com, `git remote add origin …`, `git push -u origin main`).
