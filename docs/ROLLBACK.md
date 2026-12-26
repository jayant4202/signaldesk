# Rollback

**When:** `/api/health` is `down`, a blank page, a broken journey, wrong prices or claims, or saved work that won't open. For event trouble only, set `COLLECT_EVENTS` to `false` instead.

**How:** Cloudflare → Workers & Pages → signaldesk → Deployments → last good version → Rollback. Then revert the commit in GitHub Desktop, or the next push brings the fault back.

**First release:** 0.2.0 has no earlier live version. To withdraw it, remove the custom domain, and the portfolio card if it has been added.

**Not undone:** work and settings in visitors' browsers, files they downloaded, logs already written, domain settings, repository variables, and the portfolio link. If a release raises the IndexedDB version, older code can't open that data, so roll forward instead.

**Check after:** `/api/health` shows the older version, then:
```bash
npm run smoke
```
Run it from the restored commit, then go from sample to decision by hand.

**Record:** date, reason and versions in VERSION-HISTORY.md. SignalDesk and the portfolio roll back independently.
