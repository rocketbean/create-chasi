# Changelog

## [1.1.2] - 2027-01-01

### Fixed

- **`chasi init .` no longer lets the key for logins end up in git.** In a folder with its own
  `.gitignore`, git did not know that it has to leave out `.env` and `node_modules`. Now the missing
  lines are added below yours. If git would still keep `.env`, the tool warns you.

  Did you use `chasi init .` before? Run `git ls-files .env`. If it shows `.env`, add `.env` to your
  `.gitignore` and run `git rm --cached .env`. The old key stays in the history of git, so make a new
  one: empty the `oauthkey` line in `.env` and run `npm run key`. Everyone then has to sign in again.

### Changed

- **The README** shows `npx chasi create`, which works without installing the tool first, where a new
  controller gets its route, and which versions of Node.js work.

## [1.1.1] - 2026-12-30

### Changed

- **A new project no longer gets the files that are only about Chasi:** its own tests in
  `test/framework`, `CHANGELOG.md` and `.github`. The small example of a test stays. This needs
  Chasi 4.3.3, because older versions keep their own tests between the example.

## [1.1.0] - 2026-12-30

**Please update.** In 1.0.9 and older, `init` with the name of a folder that already existed
deleted the git history of that folder and changed its `package.json`.

### Fixed

- **`init` never touches a folder that has something in it.**
- **A name is no longer run as a command.** Names follow the rules of npm, and versions are checked.
- **A failed step is no longer reported as OK.** The tool shows the reason and ends with code 1.
  When only the packages could not be installed, the project stays and it says how to go on.
- **A new project on Windows no longer keeps the git history of Chasi.**
- **New models and providers compile.** Before, `npm run build` failed after making one.
- **Names:** `v1/Post` goes into a folder with the right imports, an ending is not doubled, and a
  file can't end up outside the project.
- **`create` says what it made,** and ends with code 1 when it made nothing.
- `--version` shows the real version.

### Added

- `init` takes the name and all answers as options, and `--yes` asks nothing.
- `init .` for a new and empty repository.
- `init` uses the newest release in place of the unreleased code, or `--chasi <version>`.
- `init` makes `.env` and the key for logins, starts a git repository, and says what comes next.
- `create` works in every folder of a project.
- Tests.

### Removed

- The command `create`. It had a very general name, and did the same as `create-chasi-ts`.
- Node.js 18, which Chasi itself does not support either.
