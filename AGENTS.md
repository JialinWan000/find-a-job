# Repository Guidelines

## Project Structure & Module Organization

This repository is currently a clean project shell with no application source checked in yet. Keep new work organized with predictable top-level directories:

- `src/` for application code and reusable modules.
- `tests/` for automated tests that mirror `src/` structure.
- `assets/` for static files such as images, sample data, and fixtures.
- `docs/` for design notes, setup details, or longer contributor references.

Prefer small, focused modules. Keep generated output, dependency folders, local secrets, and build artifacts out of version control.

## Build, Test, and Development Commands

No build system is defined yet. When one is added, document the exact commands here and keep them runnable from the repository root. Recommended examples:

- `npm install` or `pip install -r requirements.txt` to install dependencies.
- `npm run dev` or equivalent to start a local development server.
- `npm test`, `pytest`, or equivalent to run the full test suite.
- `npm run build` or equivalent to create production-ready output.

If scripts are added to `package.json`, `pyproject.toml`, `Makefile`, or similar, keep this section in sync.

## Coding Style & Naming Conventions

Follow the conventions of the language and framework introduced by the first implementation. Use consistent indentation within each language, clear file names, and descriptive identifiers. Prefer:

- `camelCase` for JavaScript/TypeScript variables and functions.
- `PascalCase` for components, classes, and types.
- `snake_case` for Python modules, functions, and variables.

Add formatter and linter commands with the project tooling, and avoid mixing formatting-only changes with behavior changes.

## Testing Guidelines

Place tests in `tests/` or beside source files using the project framework's standard pattern. Name tests after the behavior under test, such as `user-service.test.ts` or `test_user_service.py`. New features should include tests for expected behavior and important edge cases. Bug fixes should include a regression test whenever practical.

## Commit & Pull Request Guidelines

This repository has no commit history yet, so no local convention exists. Use short, imperative commit messages, for example `Add job search scraper` or `Fix resume parser validation`. Keep commits focused.

Pull requests should include a concise description, testing performed, linked issues when applicable, and screenshots or recordings for user-facing UI changes.

## Security & Configuration Tips

Do not commit secrets, API keys, local environment files, or personal data. Add required environment variables to a documented example file such as `.env.example`, and keep real values in local-only configuration.

 ## 开发规范

> **强约束**: 所有开发任务必须遵循 [`docs/SDD-RIPER-ONE.md`](docs/SDD-RIPER-ONE.md) 协议。
> 注: 架构边界约束见 [架构约束](#架构约束)