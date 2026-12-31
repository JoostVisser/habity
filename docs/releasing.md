# Making a release

For Joost, or an agent he asks. Only Joost publishes, on GitHub and in the store.

1. A pull request raises the version: `npm version <version> --no-git-tag-version` changes `package.json` and
   `package-lock.json`. It gets the label `internal`.
2. After its merge, check out that commit of `main` with no local changes, run `just build`, and try the app.
3. Draft 2 to 6 highlights from the pull requests merged since the last tag, in users' words. Joost edits them.
4. Make a draft of the GitHub release with tag `v<version>`: the highlights above GitHub's generated list, and
   `habity.pbw` attached. The build names the file in `build/` after the checkout's folder: if it has another
   name, copy it to `habity.pbw` first.

   ```sh
   gh release create v<version> build/habity.pbw --draft --target <full commit SHA> \
     --title v<version> --notes-file <highlights file> --generate-notes
   ```

5. Joost publishes the release and uploads the same file to the store.

The first release has no earlier tag: its notes say in a few lines what Habity does. Leave out
`--generate-notes`. If `package.json` already has its version, skip step 1.
