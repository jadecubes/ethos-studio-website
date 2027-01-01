# Ethos Studio website

A scroll-driven portfolio in English, 正體中文 and 简体中文. Plain HTML, CSS and JavaScript: no build step and no dependencies. Open `index.html` in a browser to see it.

| Folder | What it holds |
|---|---|
| `index.html`, `studio/` | The studio's home page and its pictures |
| `design/` | The design works. `works.js` is shown on both the Design page and Debra Juan's page |
| `debra-juan/` | Debra Juan's page, portfolio PDF and digital card |
| `shared/` | Styles, animations and the Chinese texts |

- English text is in the HTML and in `design/works.js`. Both Chinese versions are in `shared/text.js`, matched by the `data-t` key.
- After changing a CSS or JS file, raise the number in `?v=` in all three HTML files so that browsers load the new version.
- To publish, serve the folder as it is. `index.html` is at the root.
