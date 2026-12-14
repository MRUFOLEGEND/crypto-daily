// Refreshes ff-calendar.json (ForexFactory "red folder" week calendar) for the banner on index.html.
// Runs on Marc's PC, not on GitHub: called by OKX Backtest Engine/paper_top25.js (daily) and hl_traders.js (every 4h),
// which then commit + push the file together with their own pages. Replaces the old ff-calendar GitHub workflow.
// Usage: node ff_calendar_update.js   (writes ff-calendar.json next to this script; keeps the old file if the feed fails)
const fs = require('fs'), path = require('path');
const FEED = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';
const OUT = path.join(__dirname, 'ff-calendar.json');

(async () => {
  try {
    const r = await fetch(FEED, { headers: { 'User-Agent': 'crypto-daily-local' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const events = await r.json();
    if (!Array.isArray(events) || !events.length || !('impact' in events[0])) throw new Error('unexpected feed format');
    fs.writeFileSync(OUT, JSON.stringify({ fetched: new Date().toISOString(), source: 'ForexFactory (nfs.faireconomy.media)', events }));
    console.log(`ff-calendar.json updated: ${events.length} events, ${events.filter(e => e.country === 'USD' && e.impact === 'High').length} USD red folders`);
  } catch (e) {
    console.log('ff-calendar update failed (old file kept):', e.message);
  }
})();
