# Touch Base Tool - handoff

> Update (Dec 2026): the tool now has three modes (Informal chat, Formal review, Return to work). The page and PDFs follow the official WIOSS Return to Work form layout with the letterhead, and the page has a Print button. The Worker now only emails the allow-listed addresses (open issue 1 interim fix done) and no longer logs report content. The code is in this repo; see README.md for build and deploy. Sections below describe the original build.

## What it is

A browser-based 1-1 capture tool for shift managers at a warehouse maintenance site. A manager logs in on a laptop, runs a 1-1 with a technician in either Informal or Formal mode, fills in the form, and hits Send report. The tool builds a styled PDF of the record and emails it to the logged-in manager, who files it themselves and uses it as reference before the next 1-1. The tool deliberately stores nothing: no database, no history, the page resets after each use. Please do not add persistence. The manager's own inbox is the archive, so "Previous 1-1 summary" is a manual field by design.

Live at https://touch-base-tool.pages.dev

## How it fits together

There are three pieces, all on Cloudflare plus Resend, and all deployed by hand through dashboards (no repo, no wrangler yet).

The front end is a single static file, index.html, hosted as a Cloudflare Pages project called touch-base-tool (direct upload, deployed by dragging the file in). It has a docket-style design, an Informal/Formal toggle (Formal swaps the freeform action points for five SMART rows), and header fields for manager, technician, shift and position. On Send, it first calls /cdn-cgi/access/get-identity on its own origin to read the logged-in user's email, then POSTs the form values plus that email as JSON to the Worker.

Login is Cloudflare Access (Zero Trust) in front of the Pages production domain, using one-time email codes. The Access application is "touch-base-tool - Cloudflare Pages", with the wildcard subdomain removed so it covers production only. The allow policy lists four emails: BMiddlemore@witron.co.uk, lbond@witron.co.uk, NDavis@witron.co.uk and daz8000@gmail.com (the builder, Dan).

The Worker is called silent-salad-b14b, at https://silent-salad-b14b.daz8000.workers.dev. It answers CORS for https://touch-base-tool.pages.dev, builds an HTML version of the report, renders it to PDF through the Browser Run binding (named BROWSER, using env.BROWSER.quickAction("pdf", { html })), then sends it via the Resend API with the PDF attached. The Resend key is stored as a Worker secret named RESEND_API_KEY (sending-access scope only). Mail goes out from noreply@rinceworks.com; the rinceworks.com domain is verified in Resend, with DNS auto-configured in Cloudflare. In Formal mode the Worker adds "Next 1-1 due by" (send date plus six months) to both the PDF and the email body. The recipient is payload.managerEmail, with daz8000@gmail.com as a fallback if the identity lookup fails.

## Things to know before editing

The Cloudflare dashboard code editor mangled pasted code repeatedly: template literals (backticks with ${}), arrow-function destructuring and non-ASCII characters such as em dashes all caused syntax errors. worker.js is therefore written deliberately in plain var, string concatenation and ASCII only, and there are no backticks anywhere. If you keep deploying by paste, keep it that way. Moving to wrangler deploy from a repo would remove the problem and is probably the right next step.

Dan is a maintenance technician and a beginner at full-stack web work. He works best in small testable steps with a screenshot to confirm each one, and prefers to understand the concept and attempt the next step himself where practical, though he wants a direct answer when he asks for one or is stuck.

## Open issues, most important first

1. The Worker trusts a client-supplied email. Anyone who finds the workers.dev URL can POST directly (CORS only constrains browsers) and make the Worker send an email from noreply@rinceworks.com to any address with any content. The Worker sits on a different host from the Pages site, so it is not behind Access and cannot see the Access JWT. Quick interim fix: have the Worker reject any managerEmail not in the four-address allowlist. Proper fix: put the submit endpoint behind the same Access application (for example as a Pages Function in the same project, if the Browser binding is supported there, or on a rinceworks.com subdomain covered by Access) and validate the Cf-Access-Jwt-Assertion token server-side against the team's certs, deriving the recipient from the verified identity instead of the request body.

2. Not yet proven with a real second user. Everything was tested as the builder only. Someone else on the allowlist should log in, send a real report, and confirm it lands in their inbox. I am also not certain the final index.html (which adds the get-identity call) and the final worker.js (dynamic recipient, rinceworks.com sender) were both deployed after they were last edited, so check the live Worker code and Pages deployment match the files in this bundle.

3. Hard-coded text in the page header: "Ref. No. 000124" and "Omega site" are static placeholders.

## Out of scope

Scheduling is handled separately by the 1-1 lead, Lewis Bond: an informal weekly two-hour open window in Microsoft Bookings, and a manual or Power Automate process to reach every Shift 1-4 technician with a formal 1-1 every six months. Nothing in this tool needs to know about it.
