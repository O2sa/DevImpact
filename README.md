![DevImpact](public/screenshots/screenshot.png)

# 🚀 DevImpact

<p align="center">
  <a href="https://github.com/O2sa/DevImpact/blob/main/LICENSE">
    <img src="https://www.shieldcn.dev/github/license/O2sa/DevImpact.svg?variant=branded&size=sm" alt="License">
  </a>
  <a href="https://github.com/O2sa/DevImpact/stargazers">
    <img src="https://www.shieldcn.dev/github/stars/O2sa/DevImpact.svg?variant=branded&size=sm" alt="GitHub Stars">
  </a>
  <a href="https://github.com/O2sa/DevImpact/network/members">
    <img src="https://www.shieldcn.dev/github/forks/O2sa/DevImpact.svg?variant=branded&size=sm" alt="GitHub Forks">
  </a>
  <a href="https://github.com/O2sa/DevImpact/graphs/contributors">
    <img src="https://www.shieldcn.dev/github/contributors/O2sa/DevImpact.svg?variant=branded&size=sm&mode=dark" alt="Contributors">
  </a>
  <a href="https://github.com/O2sa/DevImpact/commits/main">
    <img src="https://www.shieldcn.dev/github/last-commit/O2sa/DevImpact.svg?variant=branded&size=sm" alt="Last commit">
  </a>
  <a href="https://github.com/O2sa/DevImpact/commits/main">
    <img src="https://www.shieldcn.dev/github/commits/O2sa/DevImpact.svg?variant=branded&size=sm" alt="Commits">
  </a>
  <a href="https://github.com/O2sa/DevImpact/issues">
    <img src="https://www.shieldcn.dev/github/open-issues/O2sa/DevImpact.svg?variant=branded&size=sm" alt="Open issues">
  </a>
  <a href="https://github.com/O2sa/DevImpact/pulls?q=is%3Apr+is%3Amerged">
    <img src="https://www.shieldcn.dev/github/merged-prs/O2sa/DevImpact.svg?variant=branded&size=sm" alt="Merged PRs">
  </a>
  <br />
  <br />

  <img src="https://www.shieldcn.dev/badge/Language-TypeScript-3178C6.svg?logo=typescript&variant=branded&size=sm&mode=dark" alt="Language · TypeScript">
  <img src="https://www.shieldcn.dev/badge/Framework-Next.js-000000.svg?logo=nextdotjs&variant=branded&size=sm&mode=dark" alt="Framework · Next.js">
  <img src="https://www.shieldcn.dev/badge/CSS-Tailwind-06B6D4.svg?logo=tailwindcss&variant=branded&size=sm&theme=blue" alt="CSS · Tailwind">
</p>

**DevImpact** is an open-source platform that compares software developers based on their real impact in the open-source ecosystem — not just raw numbers.

It evaluates developers using a smart scoring system that considers:

- Repository quality 📦
- Pull request impact 🔀
- Community contributions 💬

---

## 🌟 Why DevImpact?

Traditional metrics (followers, stars, commit counts) are often misleading.

DevImpact focuses on:

- ✅ Quality over quantity
- ✅ Real contributions to valuable projects
- ✅ Fair comparison between developers

> [!NOTE]
> **Platform Goals & Values:** Read more on the live website at `/about` (`#why-devimpact`, `#goals`, `#values`, `#open-source`, `#contributors`).

---

## 🧠 Scoring System Overview

> [!NOTE]
> **Live Scoring & Data Updates Reference:** The live website automatically reflects the deployment's active configuration values (implementation in [`src/app/[locale]/scoring-methodology/page.tsx`](src/app/[locale]/scoring-methodology/page.tsx)):
>
> - `/scoring-methodology` — Full Scoring & Data Methodology
> - `/scoring-methodology#scoring-flow` — End-to-end scoring pipeline overview
> - `/scoring-methodology#score-calculation` — Formulas, weights & normalization
> - `/scoring-methodology#penalties-caps` — Anti-gaming adjustments & caps
> - `/scoring-methodology#data-updates` — Refresh windows, caching & leaderboard schedule
> - `/scoring-methodology#freshness-limits` — Active GitHub fetch & display limits

Each developer is evaluated using three main scores:

### 📦 Repo Score (Builder Impact)

Measures the quality and impact of repositories owned by the user.

Factors include:

- Stars ⭐
- Forks 🍴
- Watchers

---

### 🔀 PR Score (Contribution Impact)

Measures contributions to **other developers' repositories**.

✔ Only merged PRs are counted
✔ PRs to the user's own repositories are excluded

Factors include:

- Target repository quality
- PR size (additions/deletions)
- Repository popularity
- Contribution diversity

---

### 💬 Contribution Score (Community Impact)

Measures community engagement.

Includes:

- Issues opened in external repositories
- Discussions participation

⚠️ Does NOT include commits or PRs (to avoid duplication)

---

### 🏆 Final Score

The final score is a weighted combination:

```
Final Score =
0.45 × Repo Score +
0.45 × PR Score +
0.10 × Contribution Score
```

👉 The ContributionScore is capped to prevent abuse.

---

## ⚖️ Key Design Principles

- ❌ No self-inflation (own PRs excluded)
- 📉 Diminishing returns to prevent spam
- 🎯 External impact is prioritized
- ⚖️ Balanced scoring between builders and contributors

---

## 🖥️ Features

- 🔍 Compare two GitHub users side-by-side
- 📊 Visual score breakdown (charts & insights)
- 🧠 Smart ranking system
- 🌍 Localization support (EN / AR)
- ⚡ Fast API powered by GitHub GraphQL
- 🧩 Extensible scoring system

---

## 🛠️ Tech Stack

- **Framework**: [Next.js](https://nextjs.org/) (App Router, Server & Client Components)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Data & APIs**: GitHub GraphQL API via Octokit
- **Database & Cache**: PostgreSQL & Redis (read-through cache)
- **Visualizations**: [Recharts](https://recharts.org/)
- **Testing**: [Vitest](https://vitest.dev/)

---

## 🏛️ Architecture & System Design

DevImpact is structured around a **Feature-Driven Scalable Architecture** (`src/features/*`, `src/lib/*`, `src/components/*`, `src/app/*`).

For full details on the system design, directory structure, module boundaries, and step-by-step contributor guides, see the **[Architecture Guide (ARCHITECTURE.md)](ARCHITECTURE.md)**.

---

## 🚀 Getting Started

### ⚡ Option A: Run Full Platform via Docker (Fastest)

Run the entire platform (Web App UI + PostgreSQL + Redis) in 2 simple steps:

```bash
# 1. Copy environment template and set GITHUB_TOKEN
cp .env.example .env

# 2. Start full platform
docker compose -f ops/docker/docker-compose.yml up -d --build
```

Then open `http://localhost:3000` in your browser!

---

### 📦 Option B: Run Locally with Node.js & pnpm

1. **Install dependencies**:

   ```bash
   pnpm install
   ```

2. **Configure environment**:

   ```bash
   cp .env.example .env
   ```

3. **Start local database & Redis**:

   ```bash
   pnpm db:up && pnpm redis:up
   ```

4. **Run development server**:

   ```bash
   pnpm run dev
   ```

5. **Calculate leaderboard scores manually**:
   ```bash
   pnpm leaderboard:calculate
   ```

### Worldwide Leaderboard

`/leaderboard/worldwide` ranks users from every country together. The number of users shown is controlled at runtime by `WORLDWIDE_LEADERBOARD_DISPLAY_LIMIT` (default `100`; missing, non-numeric, zero or negative values fall back to the default). Country leaderboards keep using `LEADERBOARD_DISPLAY_LIMIT` (default `500`).

### Leaderboard Worker & Infrastructure

The leaderboard score updates run via a dedicated background worker container using Docker & Supercronic.

For complete local setup, Docker Compose instructions, GHCR publishing, and VPS deployment documentation, see **[ops/README.md](ops/README.md)**.

```bash
# Quick worker setup (pulls & runs published image)
cp .env.example .env
docker compose -f ops/docker/leaderboard-compose.yml pull
docker compose -f ops/docker/leaderboard-compose.yml up -d
```

---

## 🌍 Localization

- Supported languages: English 🇺🇸 (LTR), Arabic 🇸🇦 (RTL)
- Automatically detects user language via browser & cookies
- Allows manual switching with instant direction toggling
- Easy to add new languages via `src/locales/` (validated with `pnpm validate-locales`)

---

## 🤝 Contributing

Contributions are welcome! Check out our **[Contributing Guide (CONTRIBUTING.md)](CONTRIBUTING.md)** and **[Architecture Guide (ARCHITECTURE.md)](ARCHITECTURE.md)** to get started.

### How to contribute:

1. Fork the repository
2. Create a feature branch
3. Run tests and type checks (`pnpm test && npx tsc --noEmit`)
4. Commit your changes
5. Open a pull request

---

### Contribution ideas:

- Improve scoring algorithm
- Add new metrics
- Enhance UI/UX
- Add new languages 🌍

---

## ⚠️ Limitations

- GitHub API rate limits
- Some private contributions are not accessible
- Scoring system is heuristic (not perfect)

---

## 💡 Inspiration

DevImpact was created to answer a simple question:

> “Who really has more impact in open-source?”

---

## ⭐ Support

If you like this project:

- If you find this project useful, give it a star ⭐ — it helps more developers discover DevImpact and supports the project’s growth.
- 🐛 Report issues
- 💡 Suggest features
