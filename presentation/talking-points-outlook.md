# Talking points: Technical outlook (chapters 08–10)

For `Presentation_v3.html` (click-through). Target length: 30–50 seconds,
about 105 words, roughly 40–45 seconds at a calm pace. Click at the start of
each block and speak while the animation builds.

## Script (~40–45 s)

### ▶ Click → 08 · Everyday (~15 s)

> "A crisis app is idle most of the year and critical on the worst day.
> In the cloud, it runs at a minimum in normal weeks and grows automatically in a crisis.
> We pay for use, not for the peak.
> And practices don't need new hardware: they use the smartphones they already have."

### ▶ Click → 09 · Region fails (~18 s)

> "But what if the disaster hits the data centre itself?
> We keep a cheap standby in a second EU region, with a live copy of the data.
> If Region A goes down, we switch to Region B.
> Practices keep the same app and the same address.
> Our planning target: back online in about fifteen minutes."

### ▶ Click → 10 · Outlook (~7 s)

> "So, Plan B is cheap every day and ready when it matters.
> Thank you."

## Short version (~30 s)

- **08:** "Idle most of the year, critical on the worst day. So it runs at a
  minimum, scales up in a crisis, and uses the phones practices already have."
- **09:** "If a whole cloud region fails, we switch to a standby in another EU
  region within minutes. Same app, same address for practices."
- **10:** "Cheap every day. Ready when it matters."

## Tips for delivery

- **Pause briefly** after "critical on the worst day" and after "data centre
  itself". These are your two hooks.
- **Point at the map** when you say "switch to Region B": the arrow and the
  phone connection jumping from A to B carry the message.
- **Say "planning target"**, not "we guarantee", for the 15 minutes.
- **Don't name a cloud provider** unless someone asks.

## Backup answers for jury questions

- **"What does it cost?"**
  "We haven't priced it yet. It depends on the number of practices and
  messages. The only always-on part is the database. The rest scales down to a
  minimum."
- **"Which cloud?"**
  "Our demo runs on Azure. But it's a standard container plus PostgreSQL, so
  every major provider can run it."
- **"Are the 15 minutes tested?"**
  "Not yet. It's a planning target, and we'd prove it with a failover drill in
  the pilot."
- **"Data protection?"**
  "Both regions are in the EU and there's no patient data. Practice contact
  data is still personal data, so we'd do a GDPR review with KV Bayern."
- **"What if mobile networks are down too?"**
  "The app needs a charged phone and some connection, mobile data or Wi‑Fi.
  That's a real limit, and it's why the standby and the low-cost setup matter:
  the service itself must never be the weak link."
