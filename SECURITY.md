# Security notes

- AI keys are entered at runtime and stored in **sessionStorage** only. Closing the tab clears them.
- Never put an API key in `.env` committed to Git, in `VITE_*` variables, screenshots, or issue reports.
- Use a dedicated, low-budget API key and revoke it if exposed.
- `.env*` is ignored except `.env.example`.
- Recommended checks before push:

```bash
git diff --cached
gitleaks protect --staged
```

- Enable GitHub Secret Scanning and Push Protection for this repository.
- If a key was committed, revoke it first, then rewrite history with `git filter-repo`.
