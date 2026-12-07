# Demo mode & debugging guide

## 1. Demo mode — run every feature with no LLM

Any resume whose text contains the sentinel **`careermaxxing_demo`** (case-insensitive)
puts the whole app into demo mode. Every AI feature returns canned data instead of
calling the model, and **no credits are spent**:

| Feature | Route | Demo behaviour |
| --- | --- | --- |
| Profile analysis | `/api/audit` | `mockAudit()` — full scores, issues, verdict, identity header |
| Job Scan | `/api/scan` | `mockMatch()` |
| Create resume | `/api/rewrite` | `mockRewrite()` |
| Interview Prep | `/api/teach` | `mockTeach()` (with diagrams) |
| LinkedIn & Job Portals | `/api/profile-optimize` | `mockProfileOptimize()` |
| Portfolio | `/api/portfolio` | `mockPortfolio()` |
| Roadmap | `/api/roadmap` | `mockRoadmap()` |

Real DB rows are still written, so History, titles, credit chips, diagrams and the
whole UI work end-to-end. Because demo short-circuits **before** the model call, it
also works when the real LLM is failing (quota exhausted, provider down, etc.).

**How to use it:** upload `mock_resume_demo.txt` (in the repo root) on the Profile
page and exercise everything. Remove the `Reference: careermaxxing_demo` line to turn
demo off for that resume.

Notes:
- Paid-only tabs (LinkedIn/Job Portals, Roadmap) still require a paid tier — demo
  skips the model and credits, not the tier gate. Test on a paid/Pro account.
- The first profile analysis is free for every user; demo makes all of them free.

## 2. How to identify why a request failed

Every request returns a JSON body and an HTTP status. Read them in the browser:
**DevTools → Network tab → click the failing request → Response / Status**.

Status codes used by the app:

| Status | Meaning | What to do |
| --- | --- | --- |
| 401 | Not signed in | Log in again; session/cookie expired |
| 402 | Out of credits (or `out_of_credits`) | Top up / upgrade on `/pricing` |
| 403 | Paid-only feature on a free tier | Upgrade the account |
| 404 | Underlying row not found | The resume/match/audit it referenced is missing |
| 429 | Rate limit (roadmap 30-day min, or provider quota) | Wait; see below |
| 500 | Server/DB error (e.g. credit RPC, missing migration) | Check server logs |
| 502 | The model call failed | See the `detail` field (below) and server logs |

The most common real failure is a **provider quota**: once the Gemini quota is
exhausted, match/teach/audit all 429. The app detects this and shows "The free AI
quota is used up for now…". Fix = wait for the quota to reset, or raise the quota
on the Google Cloud project behind `GEMINI_API_KEY`.

## 3. Turn on detailed error reasons (debug flag)

By default the browser only sees a friendly message. To also surface the **real
underlying error**, set an environment variable and redeploy:

```
DEBUG_ERRORS=1
```

(Vercel → Project → Settings → Environment Variables → add `DEBUG_ERRORS=1` → redeploy.)

Error responses then include a `detail` field, e.g.:

```json
{
  "error": "The audit failed. Run it again.",
  "detail": "Gemini API 429: ... RESOURCE_EXHAUSTED"
}
```

Read `detail` in the Network tab. **Turn it back off** (delete the var or set `0`)
when you're done — it exposes internal error text.

## 4. Server-side logs (always on)

Every route already logs the real error with `console.error(...)` before returning
the friendly message. These appear in **Vercel → your project → Deployment →
Functions / Logs** (or `vercel logs <deployment-url>`). Look for lines like
`audit failed:`, `scan failed:`, `rewrite failed:`, `portfolio content failed:`.
The log line carries the same underlying message as the `detail` field.

## 5. Quick triage checklist

1. Reproduce with `mock_resume_demo.txt`. If the demo works but a real run fails,
   the problem is the **model/provider**, not the app code.
2. Check the HTTP status in the Network tab (table above).
3. Turn on `DEBUG_ERRORS=1` and read the `detail` field, or read the Vercel function log.
4. `429 / quota / TPD` in the detail → provider quota; switch or add an API key.
5. `500` with a credits/RPC message → a Supabase migration may not be applied.
