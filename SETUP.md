# Haruki animated GitHub profile

A lavender & silver/grey square-grid GitHub profile README generator for **Ashish Sunil (Haruki)** (`@haruki-4160`).

## Quick start

1. Your portrait lives at `profile/assets/haruki.jpg` (cropped into a circular square-mosaic by `sharp`).
2. Edit `profile/config.json` to change text, stack tiles, projects, links, or avatar grid settings.
3. Install dependencies with `npm install`.
4. Optionally set `GITHUB_TOKEN` and run `npm run fetch` to pull live GitHub stats into `profile/data/github.json`. Without a token, cards render with clearly marked `SAMPLE DATA`.
5. Run `npm run render` to regenerate all light/dark SVG cards, `README.md`, and `preview.html`.
6. Run `npm run preview` and open `http://localhost:4173` to inspect light and dark modes locally.

## Automation

`.github/workflows/profile-cards.yml` runs daily (`17 3 * * *`), on manual dispatch, and whenever `profile/` changes (excluding generated `profile/cards/`). It downloads JetBrains Mono, runs `npm run fetch` (using the built-in `GITHUB_TOKEN`), renders all SVGs with subsetted fonts, and commits changes automatically.

## Notes

- Update the Discord link URL in `profile/config.json` with your numeric Discord user ID (e.g. `https://discord.com/users/<ID>`) if you want the Discord card to jump directly to your profile.
- For an exact JetBrains Mono render locally, place `JetBrainsMono-Regular.ttf` inside `profile/assets/`. Without it, SVGs skip embedding bloated fallback fonts and use clean system monospace stacks.
