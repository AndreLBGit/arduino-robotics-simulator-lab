# Maintain the project

This page is for the maintainer. It shows how an idea becomes a new version.

## A new issue

1. Answer with a short text. Say thank you.
2. Add a label: `bug`, `enhancement`, `documentation` or `question`.
3. For a small task, add `good first issue` and `help wanted`. Write what to do, where to start and when it is complete.
4. If a person wants to do the task, assign the issue to them.
5. If an assigned person is silent for 14 days, ask them. After 7 more days, make the task free again.

## A new pull request

1. Make sure that it goes to `staging` and has one change.
2. Read the full change before you approve the checks of a new contributor. The checks run their code.
3. Run the change and look at it.
4. Write a review. Say what is good. For each fault, say where it is and how to correct it.
5. Merge it when the checks are green. Use a merge commit, so the contributor keeps the credit.

## A new version

The version has three numbers. A correction changes the last number, a new function the second, and a change that breaks saved projects the first.

1. Make sure that the checks of `staging` are green.
2. Write the changes in `CHANGELOG.md`. Thank each contributor by name.
3. Change the version in `package.json` and `package-lock.json`.
4. Merge `staging` into `main` and add a tag, for example `v2.1.0`.
5. Send `main`, `staging` and the tag to GitHub. The tag makes the release, and `main` updates the website.
6. Close the issues of this version and write the version in each one. GitHub does not close them, because the pull requests go to `staging`.

## Rules of the branch `main`

Only an admin can change `main`. Nobody can delete it or replace its history.
