# Bampo website releases

[Website](https://bampo.app/) · [Help](https://bampo.app/support/) · [Privacy](https://bampo.app/privacy/)

This public repository stores the checked static release in `public/` and the deployment workflow in `.github/`. Keep working files, design originals, credentials and local settings out of Git. Do not edit the generated files by hand.

- GitHub Pages serves the original Watch website from the root of `legacy-watch`. Keep that branch and its [support](https://meloforms.github.io/bampo-site/support.html) and [privacy](https://meloforms.github.io/bampo-site/privacy.html) URLs intact.
- Prepare the next release in the local source project. Review the exported diff, then push a development branch. GitHub checks the file manifest, the 56 localized pages, legacy links and static-only rules. Development branches do not deploy.
- Merging to `main` triggers the production job. It restores the legal notice fields in an isolated directory and verifies the entire output against the locally checked digest before uploading to Cloudflare Pages. The credential is available only in the upload step.
- To roll back, revert the release commit on a branch, check it, then merge into `main`. Cloudflare Pages also retains prior deployments for immediate rollback.

The workflow uses standard Ubuntu runners, no artifact uploads and no dependency cache. Only the verified static directory goes to Pages. There are no Pages Functions or Workers.
