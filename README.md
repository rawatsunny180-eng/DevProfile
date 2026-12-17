**Live demo:** https://devprofile-rm1o.onrender.com
Copyright (c) 2026 Sunny Rawat. All rights reserved.
# DevProfile

A web app that gathers your coding activity from GitHub, LeetCode and Codeforces, adds your LinkedIn
profile export, shows stats and streaks, and generates a resume you can download as a PDF.

## Features

- **Platform stats**: GitHub projects, languages and contributions; LeetCode and Codeforces solved
  problems, ratings and ranks.
- **Streaks**: current and longest activity streaks for each platform.
- **LinkedIn import**: upload the PDF from LinkedIn's "More > Save to PDF" and review the experience,
  education, certifications and skills it finds.
- **Resume**: auto-written bullets from your stats, several templates, section toggles, a profile
  photo and PDF download.
- **Google sign-in** (optional): signed-in users get a profile editor and their saved resumes.
  Guests can still generate a resume without signing in.

## Tech stack

Java 21, Spring Boot 3 (Spring Security + JWT, Spring Data JPA), PostgreSQL, React + Vite + Tailwind CSS,
Docker Compose.

## Architecture

```mermaid
flowchart LR
    Browser["Browser<br/>(React app)"] -->|"http://localhost:8081"| Nginx["nginx<br/>(frontend container)"]
    Nginx -->|"static files"| Browser
    Nginx -->|"/api/*"| Backend["Spring Boot backend<br/>(port 8080, internal)"]
    Backend --> DB[("PostgreSQL")]
    Backend --> GitHub["GitHub API"]
    Backend --> LeetCode["LeetCode GraphQL<br/>(unofficial)"]
    Backend --> Codeforces["Codeforces API"]
    Backend --> Google["Google<br/>(sign-in token check, photos)"]
```

## Setup (Docker)

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/) and Git.

1. Clone the repository and open the folder:
   ```bash
   git clone <this-repo-url>
   cd devprofile
   ```
2. Create your `.env` file from the example and fill in the values (see
   [Environment variables](#environment-variables)):
   ```bash
   cp .env.example .env
   ```
3. Set up Google sign-in:
   1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), create an OAuth
      client ID of type **Web application**.
   2. Under **Authorized JavaScript origins**, add `http://localhost:8081`. Also add
      `http://localhost:5173` if you use the local dev setup below.
   3. Put the client ID in `GOOGLE_CLIENT_ID` in `.env`.
   4. On the OAuth consent screen, add your Google account as a **test user**.
4. Build and start everything:
   ```bash
   docker compose up --build
   ```
5. Open **http://localhost:8081**.

To stop, press `Ctrl+C`, or run `docker compose down`. The database is kept in a Docker volume.

### Local development (optional)

```bash
docker compose up db                     # database only
cd backend && mvn spring-boot:run        # backend on http://localhost:8080
cd frontend && npm install && npm run dev  # frontend on http://localhost:5173
```

The Vite dev server forwards `/api` calls to the backend on port 8080.

## Environment variables

All of these go in the `.env` file in the project root. `.env` is git-ignored, so never commit real
values. The values below are placeholders only.

| Variable | Required | What it is | Example |
|---|---|---|---|
| `GOOGLE_CLIENT_ID` | Yes | OAuth "Web application" client ID from Google Cloud Console | `your-client-id.apps.googleusercontent.com` |
| `JWT_SECRET` | Yes | Secret used to sign login tokens; at least 32 random characters | `change-me-to-a-long-random-string-of-32-plus-chars` |
| `JWT_EXPIRY_HOURS` | Yes | How long a login lasts, in hours | `168` |
| `DB_NAME` | Yes | PostgreSQL database name | `devprofile` |
| `DB_USER` | Yes | PostgreSQL user | `devprofile` |
| `DB_PASSWORD` | Yes | PostgreSQL password | `change-me` |
| `DB_URL` | Local dev only | JDBC URL for a backend running on your machine. Docker Compose sets its own. | `jdbc:postgresql://localhost:5432/devprofile` |
| `GITHUB_TOKEN` | Optional | GitHub personal access token (no scopes needed). Raises the rate limit and gives exact contribution counts and streaks. Leave empty to use public events, which are approximate and only cover recent activity. | *(empty)* |

## Running tests

```bash
cd backend
mvn test
```

The tests cover the streak calculation, the LinkedIn PDF parser, resume assembly when platforms are
missing or fail, and the `POST /api/resume` controller.

## Screenshots

_Screenshots coming soon. Add images to `docs/screenshots/` and link them here._

<!--
![Input page](docs/screenshots/input.png)
![Resume page](docs/screenshots/resume.png)
![Profile editor](docs/screenshots/profile.png)
-->

## Known limitations

- **LeetCode's endpoint is unofficial.** The app uses LeetCode's public GraphQL endpoint, which isn't
  a documented API and may change or break without notice.
- **LinkedIn import depends on the PDF layout.** The parser reads the text layout of LinkedIn's
  "Save to PDF" export. If LinkedIn changes that layout, some items may be missed or split wrongly,
  so always review the results before saving.
- **The photo proxy only downloads Google photos.** Profile photos from other sites aren't fetched.
- **Google sign-in is in test mode.** Only Google accounts added as test users on the OAuth consent
  screen can sign in.
- **The profile headline and summary don't show on the resume yet.** You can edit them in the profile
  editor, but generated resumes don't include them.
## License

Copyright (c) 2026 Sunny Rawat. All rights reserved.

This code is shared for viewing only. You may not copy, modify, deploy or use it
commercially without my written permission.
