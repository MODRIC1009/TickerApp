# Archived Streamlit application

This directory preserves the original Python ticker application and its static dataset. The active TickerApp website is the Next.js application in [apps/web](../../apps/web), with reusable TypeScript packages in [packages](../../packages).

The early `codex/ticker-flagship` and `codex/ticker-phase-01-foundation` branches contributed `portfolio_analytics.py`, its unit tests, and the retired Python workflow. These are preserved unchanged here so consolidating the branches does not discard their work. The nested `.github/workflows` file is historical and does not run as repository CI.

The Python source, workbook, PDF, and historical tree listings have been moved from the repository root. This archive is excluded from the current Node build and has not been certified as a supported application. Use the root npm scripts for current development; no Python installation is required for the website.
