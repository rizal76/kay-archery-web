# kay-archery-web

Public static site for KayArchery (www.kay-archery.pro), served by GitHub Pages: home, privacy policy, terms, account deletion steps.

**Public by design.** Only files that are meant to be read by anyone live here. No keys, tokens, server addresses, environment files, analytics ids or internal notes: those stay in the private repos. There is no build step and nothing is loaded from other sites.

| File | What it does |
|---|---|
| `index.html`, `assets/home.css` | home page |
| `assets/stage.js`, `assets/archer.js` | the archer drawn on a canvas while you scroll (camera and drawing; the pose over time) |
| `assets/screens.js` | the app screens: replays the shot over `app-shot.webp`, starts the marks and the arrows (both are SVG in `index.html`) |
| `assets/home.js` | fills the email button and the copy button from the letter on the page, so the text is edited in one place |
| `assets/brand.css` | brand colours and the font (Plus Jakarta Sans, licence in `assets/fonts/OFL.txt`) for every page |
| `archery-form-check/` | guide: how to film a shot and what to look at; every study it names is linked |
| `style.css` | the text pages: the guide, privacy, terms, account deletion, 404 |
| `robots.txt`, `sitemap.xml` | for search engines; add a page to the sitemap when you add one to the site |
| `llms.txt` | a plain-text summary for AI assistants |

The home page works without JavaScript: the text and the email link stay, the drawing does not. With "reduce motion" on, the figure changes per step without moving. App screenshots come from the current MVP build with a computer-made archer; take new ones when the screens change, and then update the positions in `screens.js` and the SVG too. The measurement marks are not in `app-numbers.webp`; the page draws them. Do not write a release date until there is one.

The facts about the app (platform, bows, plans) are on the home page, in its JSON-LD block and in `llms.txt`. Change all three together, and update `lastmod` in the sitemap. The release status is only in the `status` line under the home page heading, so the launch changes one line; keep it out of titles, descriptions, JSON-LD and `llms.txt`.

To see it locally: `python3 -m http.server`, then open the printed address.

Edit the HTML, push to `main`; Pages publishes it. The `CNAME` file holds the custom domain. The legal pages are beta drafts until a lawyer has reviewed them.
