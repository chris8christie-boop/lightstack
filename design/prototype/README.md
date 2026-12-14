# LightStack prototype

The current prototype, runnable on its own with demo posts. It is the visual and behaviour reference for the production build.

## Run it

```
cd design/prototype
npx serve .
```

Then open http://localhost:3000. It needs a local server rather than opening the file directly, because the photos are served by a small service worker.

## People

| Address | You are |
|---|---|
| http://localhost:3000 | Chris Christie, the founder |
| http://localhost:3000/?u=m | Sam Lee, a member |
| http://localhost:3000/?u=n | Alex Kim, invited but not joined yet (shows the join screen) |

Add `reset` to any address (for example `?u=m&reset`) to restore the demo data, or `empty` (for example `?u=n&empty`) to start with no posts. The demo posts already use both RAW files in `design/fixtures`, so RAW checks only show scores on an empty start.

## Notes

* `mock.js` stands in for the Claude runtime the prototype was built on (`window.claude.use('db' | 'assets' | 'user' | 'ui')`). It shows the shape of the data the prototype expects. The production build uses Supabase instead (see `SPEC.md`).
* Everything is stored in this browser only.
* The prototype script is one block. The functions worth porting are listed in `CLAUDE.md`.
