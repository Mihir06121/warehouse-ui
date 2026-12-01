# AI usage

OpenAI Codex assisted with interpreting the brief, scaffolding both projects, implementing the UI and API, writing the Playwright suite, diagnosing test failures, and preparing documentation. The projects started with empty repositories and use standard Django, React and Vite scaffolds and published dependencies.

Codex ran Django checks and fresh SQLite migrations, checked that reseeding preserves warehouse changes, and used Chromium to verify application workflows and role restrictions. The first full suite run started before Chromium was installed. A later run exposed a Vite syntax error on two page loads. Explicit dependency prebundling was followed by two complete passing runs. The README records those results.

The candidate reported successfully starting the local setup after resolving fish shell activation and missing demo variables. The candidate also reported a working hosted login after configuring PythonAnywhere and Cloudflare. Codex checked the public UI and direct login route, the API health response, and the browser CORS preflight without credentials.
