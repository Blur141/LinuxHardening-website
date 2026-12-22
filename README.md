# Linux Hardening Guide

A website of security checks for Linux servers. Pick your system and the commands change to match it. Each check says what it protects, what it can break, how to see that it worked and how to undo it.

The site only shows instructions. It never connects to a server.

## Systems

| Distribution | Versions |
|---|---|
| Ubuntu | 26.04, 24.04, 22.04 |
| Debian | 13, 12 |
| RHEL, Rocky Linux, AlmaLinux, Oracle Linux | 10, 9, 8 |
| Fedora | 45, 44 |
| Arch Linux | rolling |

Support dates were last checked in December 2026.

## Run it

Needs Node.js 22.18 or later.

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # checks every command for shell errors and known mistakes
npm run lint
npm run build
```

Every page is static, so it runs on Vercel with no settings.

## Where things are

```
src/data/systems.ts      systems, versions, support dates, notes
src/data/areas/*.ts      the checks, one file per topic
src/data/shell.ts        helpers for package installs, config files and SSH settings
src/app/globals.css      all colours and layout
src/components/          the interface
scripts/check-content.mts  the content test
```

## Add or change a check

Each topic file exports a function that receives the chosen system and returns its checks. Use `deb(s)`, `el(s)`, `arch(s)` or `s.major` where commands differ. The shape is `Check` in `src/data/types.ts`. Fill in `risk` whenever a step can lock someone out or stop a service. Run `npm test` afterwards.

To add a version, add one entry in `src/data/systems.ts`.

## License

MIT
