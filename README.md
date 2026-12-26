# charantejakumbaji.github.io

[Charan Teja’s portfolio](https://charantejakumbaji.github.io/) · [Admin](https://charantejakumbaji.github.io/admin/) · [Deployment history](https://github.com/charantejakumbaji/charantejakumbaji.github.io/actions/workflows/pages.yml)

This is a static Vite site. Every push to `main` runs the [Pages workflow](.github/workflows/pages.yml) to validate the content, build both pages and deploy `dist`. The repository’s **Settings → Pages → Source** should be **GitHub Actions**.

## Publish a content update

1. As `charantejakumbaji`, create a [fine-grained GitHub token](https://github.com/settings/personal-access-tokens/new). Choose an expiration date, select **Only select repositories** and select **charantejakumbaji.github.io**. Grant **Contents → Read and write**. Leave the other permissions at their defaults.
2. Open the [admin page](https://charantejakumbaji.github.io/admin/), paste the token and choose **Connect**. Use **Profile**, **Projects** or **Links** to edit the latest version on GitHub. Clear optional fields to hide them. The project arrows change the display order.
3. Choose **Publish changes**. The editor commits `public/content.json` on `main`. Check the deployment history before refreshing the portfolio. **Sign out** or reload the page to clear the token.

The admin URL and the portfolio content are public. GitHub verifies the account and controls permission to write. The editor checks the owner’s numeric ID and login, sends the token only to the GitHub API and holds it in memory. No Actions secret is required. Keep write access to the repository restricted to trusted accounts. A Contents token grants access across the selected repository, so keep it private and use it only on the trusted site.

If another edit lands first, the editor keeps the draft open. Export a backup, reload and apply the edits to the latest content. Import replaces the draft, so review it before publishing.

## Work locally

Run `npm ci` and `npm run dev` with Node.js 24. Open the loopback URL printed by Vite. **Add project** and **Edit portfolio** on the local homepage save to the local file only. Export a JSON backup and import it on the live admin page to publish, or commit and push the changes. Pull the latest `main` before editing locally.

Run `npm test` with Google Chrome installed. The tests use a disposable project copy and simulated GitHub responses. Run `npm run build` and `npm run preview` to check the static build. The admin page targets the real repository even in a local preview.
