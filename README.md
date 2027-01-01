# Ethos Studio website

A scroll-driven portfolio in English, 正體中文 and 简体中文. Plain HTML, CSS and JavaScript: no build step and no dependencies. Open `index.html` in a browser to see it.

| Folder | What it holds |
|---|---|
| `index.html`, `studio/` | The studio's home page and its pictures. `contact.js` is the last section of both the home page and the Design page |
| `design/` | The design works. `works.js` is shown on both the Design page and Debra Juan's page |
| `debra-juan/` | Debra Juan's page, portfolio PDF and digital card |
| `shared/` | Styles, animations and the Chinese texts |

- English text is in the HTML, `design/works.js` and `studio/contact.js`. Both Chinese versions are in `shared/text.js`, matched by the `data-t` key. The notice for browsers without JavaScript is in each HTML file, in all three languages.
- The language is the visitor's own choice, or else that of a browser in Chinese, or else that of the country: Traditional for Taiwan, Hong Kong and Macau, Simplified for mainland China, and English elsewhere. Only Cloudflare reports the country, so another host needs its own way.
- After changing a CSS or JS file, raise the number in `?v=` in all three HTML files so that browsers load the new version.
- The contact form shows Google Maps where Google opens. Elsewhere, such as in mainland China, it keeps showing `studio/hsinchu.webp`, drawn from OpenStreetMap data, whose credit must stay visible.
- To publish, serve the folder as it is. `index.html` is at the root. Only the contact form needs more: see below.

## Publishing

Cloudflare publishes `main` after every push (`wrangler.jsonc`). `.assetsignore` lists the files that stay off the website, and `_headers` lets browsers keep pictures, styles and scripts for a week, so give a changed picture a new name.

## Contact form

`worker.js` runs on Cloudflare and emails each message to the studio. Two things in the Cloudflare dashboard make it work, both under Compute > Email Service:

- Email Sending: `ethos-studio.net` is onboarded, because the letters come from `website@ethos-studio.net`.
- Email Routing > Destination Addresses: the studio's address is verified. Sending to a verified address is free. It is the same address as in `wrangler.jsonc`, `worker.js` and the pages.

The sum in the form and the limit of five messages a minute keep out ordinary spam programs, not someone who writes one for this form. When a message can't be sent, the form says why, keeps the text and offers the visitor's own email app. To try the form on your own computer, run `npx wrangler dev`, which shows the letter instead of sending it.
