# Session starters

Copy one of these into a new Claude Code session (claude.ai/code, the Claude app, or the desktop app).
The live website preview opens beside the chat and updates after every change.

---

## A. Continue the Indian Cottage Tandoori website

```
Continue building my Indian Cottage Tandoori website with me.

Project: https://github.com/ruleraureon-cyber/Restaurent-website-tandoori (work on main).
First read CLAUDE.md and docs/SESSION-STARTER.md in the repo and follow them.

Live view beside the chat: my private preview is
https://claude.ai/artifact/QBKE78pepu5x9T47VMid4t
Read it first, then after every change republish the site to that SAME link
(page: src/index.body.html, with the changed js/, css/, img/ and data/ files) and open it,
so I always see the latest version next to our chat.

Work the way we always have:
- After every change: build (python3 tools/build.py), commit, push to main, republish the preview.
- Never delete files, photos or history unless I ask. Save anything I send (photos, text) into photos/.
- Look at the result in a headless browser on desktop and phone before telling me it's done,
  and send me a picture of visual changes (before and after when it helps).
- Check every screen size still fits (nothing overlapping or scrolling sideways).
- Never invent facts: the phone number is 01273 453379, the plaque reads 1706; ask me for anything you don't know.
- Never publish to or replace the live website (indiancottagetandoori.com) without my clear go-ahead.
- Keep replies short and in plain language.

Today I'd like to: <write what you want changed>
```

---

## B. Start a new website the same way

```
Build a website with me, working like this for the whole session.

Project: <GitHub repo link, e.g. https://github.com/you/your-site> (create the structure if it's empty).
Make it a static site (HTML, CSS and JavaScript) in src/, with a small build script that writes _site/,
and a GitHub Actions workflow that can publish _site to GitHub Pages later.

Live view beside the chat: publish the site as a private Claude artifact preview, open it,
and give me the link once. After every change, republish to that SAME link so the preview
next to our chat always shows the latest version.

Rules for every change:
- Build, commit, push to main, and republish the preview.
- Never delete files, photos or history unless I ask. Save anything I send (photos, text) into photos/.
- Check the result in a headless browser on desktop and phone, and send me a picture of visual changes.
- Make it fit every screen size (no overlaps, no sideways scrolling), and keep it smooth on phones.
- Never invent facts (prices, phone numbers, opening hours, addresses): use my real ones or ask me.
- Never publish to my real domain without my clear go-ahead.
- Keep replies short and in plain language.
- Write these rules into CLAUDE.md in the repo so every future session follows them.

The website is for: <business name, what it does, where it is>
Its look and feel: <e.g. premium, cinematic, warm colours, smooth animations>
Real details to use: <phone, address, hours, prices or a link to the existing site>
```

---

### Tips

- **Same preview link every time:** in a new session, always give Claude the preview link (as in A), or it will make a new one.
- **Pictures:** attach them straight into the chat; Claude saves them into photos/ in the project.
- **Phone and laptop:** a cloud session opens from both (Claude app → Code, or claude.ai/code), so you can carry on wherever you left off.
