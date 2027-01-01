# Made by Mat

A portfolio of nine small apps. One line starts as a signature, runs down the page and draws something for each app.

**[Open the site](https://matturner-personal.github.io)**

## The apps

| App | What it is | | |
|---|---|---|---|
| Quick Shop | A shopping list in the order you walk the shop | [Demo](https://matturner-personal.github.io/demo/quick-shop/) | [Code](https://github.com/matturner-personal/quick-shop-demo) |
| Family Tree | Eleven generations you can climb | [Demo](https://matturner-personal.github.io/demo/family-tree/) | [Code](https://github.com/matturner-personal/family-tree) |
| Twig | Twenty trees, learned one twig at a time | [Demo](https://matturner-personal.github.io/demo/twig/) | [Code](https://github.com/matturner-personal/twig) |
| Small Steps | A toddler's year in 52 small steps | [Demo](https://matturner-personal.github.io/demo/small-steps/) | [Code](https://github.com/matturner-personal/small-steps) |
| Pocket Trip | A whole trip on your phone. The example is Paris | [Demo](https://matturner-personal.github.io/demo/pocket-trip/) | [Code](https://github.com/matturner-personal/pocket-trip) |
| Home Plan | One week, one screen, two colours | [Demo](https://matturner-personal.github.io/demo/home-plan/) | [Code](https://github.com/matturner-personal/home-plan-demo) |
| Heirloom | A family tree bound like an old book | [Demo](https://matturner-personal.github.io/demo/heirloom/) | [Code](https://github.com/matturner-personal/heirloom) |
| Baby, Today | How old they are right now, and one small thing to do | [Demo](https://matturner-personal.github.io/demo/baby-today/) | [Code](https://github.com/matturner-personal/baby-today) |
| House Hub | One shared inbox for the house | [Demo](https://matturner-personal.github.io/demo/house-hub/) | [Code](https://github.com/matturner-personal/house-hub) |
The people, prices and plans in the demos are made up.

## Run it

There is nothing to install. Serve the folder and open it in a browser:

```bash
python3 -m http.server
```

To change the words or drawings, edit a file in `source/content/` and run `node source/build.mjs`.

## How it's built

Plain HTML, CSS and JavaScript, with the line drawn as SVG. No libraries.

| Where | What |
|---|---|
| `source/content/apps.mjs` | Everything the site says about each app |
| `source/content/art.mjs` | The drawings the line makes |
| `source/build.mjs` | The home page and the page layout. Joins everything into `index.html` and writes the offline list |
| `line.js` | Works out the line's path and draws it as you scroll |
| `site.css`, `site.js` | The look, and everything you can tap |
| `stats.js` | Counts visits with [Umami](https://umami.is), without cookies. Nothing typed into an app is ever sent |
| `demo/` | A built copy of each app, so they all open from one address |

## Good to know

Typefaces: Outfit, Inter, Newsreader, Grandstander, Crimson Text, Jost and Instrument Serif, all under the SIL Open Font License. The GitHub icon is from [Octicons](https://github.com/primer/octicons), MIT.
