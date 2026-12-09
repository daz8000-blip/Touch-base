# Touch Base Tool

Browser form for shift 1-1 records and return-to-work records. Builds a PDF and emails it to the logged-in manager. Stores nothing. See HANDOFF.md for the full background.

Modes: Informal chat, Formal review, Return to work (follows the company Return to Work Interview form).

The page itself is styled as the official form (letterhead, ruled tables, tick boxes) and has a Print button, so a blank or completed form can be printed straight from the browser. `index.src.html` is the page without the embedded letterhead pictures (placeholders `__HDR__` and `__FTR__`); edit it and regenerate `index.html`.

All PDFs use the WIOSS letterhead (header and footer pictures embedded in `worker.js`) and the form's layout: bold centred title, Section 1 label/value table, Section 2 question boxes.

## Editing
Edit `index.src.html` and `worker.src.js`, then run `python3 build.py` to regenerate `index.html` and `worker.js` (it embeds the letterhead pictures from `assets/`). Do not edit the generated files by hand.

## Deploy by paste (current method)
1. Pages: upload `index.html` to the `touch-base-tool` project (Create deployment, drag the file in).
2. Worker: Workers & Pages > silent-salad-b14b > Edit code. Select all, paste `worker.js`, Deploy.
   `worker.js` is plain var, string concatenation and ASCII only on purpose. Keep it that way if pasting.

## Allow list
Reports are only sent to the addresses in `ALLOWED_RECIPIENTS` at the top of `worker.js` (lower case).
When someone is added to the Cloudflare Access policy, add them there too.

## Privacy
No report content is written to Worker logs. Do not add logging of the payload.

## Worker size
`worker.js` is about 65 KB because the two letterhead pictures are embedded as base64 text. Moving to `wrangler deploy` would avoid pasting a large file into the dashboard.
