# Indian Cottage Tandoori website

The website for Indian Cottage Tandoori, 74–76 High Street, Shoreham-by-Sea BN43 5DB.

It has a live 3D copper-pot opening, the full menu with basket and set-meal builder, checkout, table-booking requests, a seasonal Christmas block, and search-friendly pages for every menu section.

## Everyday changes (no coding)

Edit these files on GitHub: open the file, click the pencil icon, change it, then click **Commit changes**. The website updates by itself within about two minutes.

| To change | Edit this file |
| --- | --- |
| Opening hours | `src/data/settings.json` → `hours` |
| Payment options shown at checkout | `src/data/settings.json` → `payments` |
| Collection discount, minimum orders, delivery fee and radius | `src/data/settings.json` → `collection` / `delivery` |
| Set meal price and the lamb, fish and king prawn extra | `src/data/settings.json` → `setMeal` |
| Where orders and bookings are emailed | `src/data/settings.json` → `orderEmail` |
| Dishes, prices and descriptions | `src/data/menu.json` |

### Opening hours

These come from the current website: eating in 12:00–14:30 and 17:00–23:30, and takeaway and delivery 12:00–14:00 and 17:00–23:00. Use 24-hour times:

```json
"hours": {
  "eatIn":    [["12:00", "14:30"], ["17:00", "23:30"]],
  "takeaway": [["12:00", "14:00"], ["17:00", "23:00"]]
}
```

The live "Open now / Closed" badge, the booking times, the collection times and the hours shown on the page all follow these values.

### Payment options

Each option has:

- `on`: `true` to offer it, `false` to hide it.
- `label` and `note`: the text customers see.
- `collect` and `delivery`: which order types it appears for.

To take card payments online, create a **Stripe Payment Link** in your Stripe dashboard. Paste it into the `online` option's `link`, starting `https://buy.stripe.com/`, and set `on` to `true`.

## How orders and bookings work today

The site doesn't send orders by itself. At checkout, the customer gets an order ticket they can email to `orderEmail`, copy, or read out over the phone. Table requests work the same way. The page tells customers their order or table is confirmed only when the restaurant replies.

Automatic order delivery (for example, an email or text to the kitchen, or a tablet ordering system) can be added later.

## Photos

Food photos are freely licensed images from Wikimedia Commons. They've been cropped and colour graded, and they're credited at the bottom of the page and in `src/data/credits.json`. They show typical examples of each dish. To use your own photos, replace the files in `src/img/food/` and keep the same file names. Each photo has an `-800` and a `-1600` pixel-wide version.

## Technical notes

- Static site: HTML, CSS and JavaScript, with three.js for the 3D scene and GSAP for scroll motion. No server is needed.
- `tools/build.py` builds `_site/`. It creates the home page, `/menu/` and one page per section, redirects from the old WordPress addresses (such as `/starters/`), `sitemap.xml`, `robots.txt` and `404.html`.
- `.github/workflows/deploy.yml` runs the build and publishes to GitHub Pages on every push to `main`.
- To test locally, run these two commands, then open http://localhost:8000:

  ```bash
  python3 tools/build.py
  ```

  ```bash
  python3 -m http.server 8000 -d _site
  ```

## Using the real domain

1. In the repository, go to **Settings → Pages**. Under **Custom domain**, enter `indiancottagetandoori.com`.
2. In **Settings → Secrets and variables → Actions → Variables**, add a variable named `CUSTOM_DOMAIN` with the value `indiancottagetandoori.com`.
3. At your domain registrar, point the domain to GitHub Pages:
   - Four `A` records for `@`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153` and `185.199.111.153`.
   - A `CNAME` record for `www` pointing to `<your-github-username>.github.io`.
4. Once the domain works, tick **Enforce HTTPS**.

This switch replaces the current WordPress site. Do it only when you're ready.
