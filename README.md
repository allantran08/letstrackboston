# Let's Track Boston!

Air, water, pollution, heat and flooding in Boston, neighborhood by neighborhood, with a source for every number. An independent project, not a government website.

It is a plain website with no build step. GitHub Pages serves the files as they are.

## Where things live

- **Numbers, sources and page text:** Wix CMS tables, read live by the pages. Edit them in the Wix dashboard; no change is needed here. The Wix site must stay in the account, or the pages have no data.
- **Pages:** `index.html`, `clean-ups.html` (Chinatown Beautification Project; its text is in the "Clean-ups page" table, photos in `photos/`), `about.html`, `sources.html`
- **Look:** `style.css`
- **Behavior:** `tracker.js` and `site.js`
- **Neighborhood maps:** `maps/`
- **Wix connection:** `js/wix/`. The client id in `config.js` is a public identifier, not a password.

After changing `style.css`, `tracker.js` or `site.js`, raise the `?v=` number wherever the file is linked so browsers load the new copy.

The pages ask search engines not to list them. To change that, remove the `robots` line from all four HTML files.

## Credits

Maps: OpenStreetMap contributors and Overture Maps Foundation. Weather alerts: National Weather Service. Air quality estimate: Open-Meteo and CAMS.
