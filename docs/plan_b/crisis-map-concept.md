# InstHealthCom — Crisis Map Bavaria

**Healthcare Hackathon Bayern · Challenge #2 · Kassenärztliche Vereinigung Bayerns (KVB)**
Prototype documentation · 27 November 2026

> Historical standalone prototype description. The referenced HTML file is not
> present in this repository. For the current Spring Boot dashboard and startup
> instructions, see the [root README](../../README.md).

---

## 1. The idea in one sentence

When a crisis hits — a flood, a power cut, a phone-network outage, a storm, a chemical accident, a fire — **one practice reports it, and the KVB immediately sees where it started, when it was reported, and how many practices around it are affected.**

Flood is only one example. The map works the same way for every crisis type, because it does not model the hazard itself: it models **an affected area around a reported starting point**.

---

## 2. What the map shows

| Element | Meaning |
|---|---|
| 📍 **Purple pin** | The **starting point**: the practice that reported the crisis to the KVB |
| **Reporter card** (left panel) | Name, full address, district and specialty of the reporting practice |
| **Date and time of report** | When the practice informed the KVB (filled in automatically, editable) |
| **Crisis type** | Flood, power cut, internet / phone outage, storm, chemical accident, fire, other |
| **Dashed purple circle** | The affected area, sized by the radius slider |
| 🔴 **Red dots** | Practices **inside** the affected area: at risk |
| 🟡 **Yellow dots** | Practices **within 1 km** of the edge: watch |
| 🟢 **Green dots** | Practices **outside**: safe |
| **Counts** | How many practices are red, yellow and green |

Deliberately **not** shown: a list of doctor names. The panel only shows the starting point and the counts, which keeps the view clean for a first situation picture.

---

## 3. How to use it

1. **Open** `insthealthcom_crisis_map.html` in any web browser (Chrome, Edge, Firefox, Safari). No installation, no internet connection and no server are needed.
2. A **demo crisis** loads automatically: a practice in Regensburg (Weintingergasse 6, 93047 Regensburg) is set as the reporter, with today's date and time and a 3 km radius.
3. **Choose the crisis type** from the dropdown.
4. **Click any practice** on the map → it becomes the reporter. The pin moves there, the reporter card shows its address, and all colours are recalculated. The report time is set to the moment of the click.
5. **Adjust the date and time** of the report if it was reported earlier.
6. **Drag the radius slider** (0.5 – 30 km) to set how large the affected area is.
7. **Read the counts** in the left panel.

**Navigation**

| Action | How |
|---|---|
| Zoom in / out | Mouse wheel, or the **+** / **−** buttons |
| Move the map | Click and drag |
| Back to all of Bavaria | The **↺** button |
| See a practice's name and address | Hover over its dot |

---

## 4. The data

### Source
- **OpenStreetMap (OSM)** snapshot downloaded on **27 November 2026**, licence ODbL.
- The dataset was assembled in the earlier ChatGPT step (`step1_bavaria_locations_1.html`) and reused unchanged here.
- **District borders:** Bayerische Vermessungsverwaltung / BKG — all **96** Bavarian districts (71 Landkreise + 25 kreisfreie Städte).

### What is in it

| Figure | Value |
|---|---|
| Mapped locations | **7,629** |
| — Physicians | 6,042 |
| — Psychotherapy | 609 |
| — Doctor's office (generic OSM tag) | 553 |
| — Clinics | 425 |
| Locations with an address | 5,345 (70 %) |
| Locations **without** an address | 2,284 (30 %) |
| Locations with a phone number | 3,984 (52 %) |
| Locations without a name in OSM | 158 |
| Locations matched to a district | 7,622 of 7,629 |
| Districts covered | 96 of 96 |

### Fields used per location
`name` · `latitude` · `longitude` · `map x / y` · `address` (street, house number, postcode, city) · `district` · `specialty`

### Important: OSM is not the KVB register
- One dot = **one mapped OSM object**, not one doctor. A group practice with five doctors is one dot.
- OSM is **incomplete**. For comparison, the KVB reports **about 31,000 members** (doctors and psychotherapists) and **more than 17,000 practices**. The 7,629 OSM locations cover only part of that.
- Some entries are not KVB contract practices (private practices, clinics).
- **No location was invented.** Everything on the map exists in OSM.

---

## 5. How it works

### 5.1 Drawing the map without a map server
Earlier versions loaded street-map tiles from the internet (OpenStreetMap, CARTO, Esri). That failed: OpenStreetMap blocks pages opened as a local file, and CARTO now requires an API key.

This version draws Bavaria itself: the **96 district outlines** are stored inside the file as vector shapes (SVG), and every practice is a dot at its pre-computed map position. That is why the file works **offline, everywhere, without any key**.

### 5.2 The map projection
Practice positions are stored in map units of a metric, equal-area projection. The scale was verified by comparing 300 random pairs of practices:

| Check | Result |
|---|---|
| Map units per km (measured) | 1.6999 |
| Map units per km (projection scale) | 1.6985 |

The two agree to within 0.1 %, so the **crisis circle is drawn at its true size**.

### 5.3 The crisis logic
For every practice, the map calculates its **real distance** to the reporting practice using the haversine formula (great-circle distance from latitude and longitude, Earth radius 6,371 km), then classifies it:

```
distance ≤ radius                → 🔴 inside   (at risk)
distance ≤ radius + 1 km         → 🟡 near     (watch)
otherwise                        → 🟢 outside  (safe)
```

That is the whole model. **No weights, no formulas, no invented probabilities.** It answers one honest question: *which practices are inside or close to the reported crisis area?*

### 5.4 Why so simple
An earlier version used a complex risk score (building floor, generator, mobile signal, ten hazard types). An independent review showed that its weights were guesses and its numbers looked more precise than they were. The simple version was chosen because it is:
- **honest:** it shows only what the data supports;
- **explainable:** anyone understands it in ten seconds;
- **universal:** it works for every crisis type.

---

## 6. Technical details

| Item | Value |
|---|---|
| File | `insthealthcom_crisis_map.html` |
| Size | about 1.0 MB |
| Format | One self-contained HTML file (HTML + CSS + JavaScript + embedded data) |
| External dependencies | **None:** no libraries, no map tiles, no internet |
| Rendering | SVG (district shapes, practice dots, pin, crisis circle) |
| Zoom | SVG viewBox, from all of Bavaria down to about 400× magnification |
| Dot and pin size | Constant on screen at every zoom level |
| Distance | Haversine on latitude / longitude |
| Near zone | 1 km beyond the radius (constant `NEAR_KM` in the code) |
| Radius range | 0.5 – 30 km, step 0.5 km |

### Embedded data structure
```json
{
  "recs":   [[name, lat, lon, map_x, map_y, address, district, specialty], ...],
  "paths":  [[svg_path, district_name], ...],
  "pxPerKm": 1.6985,
  "w": 1000, "h": 670,
  "snapshot": "2026-11-27"
}
```

### Changing the defaults
In the `<script>` section of the HTML file:
- `NEAR_KM = 1`: width of the yellow "near" zone in km
- `value="3"` on the radius slider: default radius
- the demo reporter is the first location with an address in **93047 Regensburg**

---

## 7. What was verified

| Check | Result |
|---|---|
| Opens in a browser without JavaScript errors | ✅ (headless Chrome) |
| All 7,629 locations drawn | ✅ |
| Counts add up | ✅ 112 red + 10 yellow + 7,507 green = 7,629 (demo, 3 km) |
| Crisis circle has the correct size | ✅ projection scale verified (§ 5.2) |
| Clicking a practice moves the pin and updates address, time and counts | ✅ |
| Works offline | ✅ no external requests |

---

## 8. Limitations

1. **Incomplete coverage.** OSM contains about 7,600 locations; the KVB has more than 17,000 practices. Practices missing from OSM are missing from the map.
2. **30 % without address.** 2,284 locations have no address in OSM. The reporter card then shows "Address not mapped in OpenStreetMap".
3. **A circle is a simplification.** Real floods follow rivers, power cuts follow grid areas, and storms follow their track. The circle is a first approximation of the affected area.
4. **"Inside" does not mean "closed".** A red practice is *in the affected area*, not proven to be out of service. Confirming that is the job of the KVB app's check-in.
5. **The report is simulated.** In the prototype, you choose the reporting practice by clicking. In the real app, the report would come from the practice itself.
6. **Not the official KVB register.** One dot is one OSM object, not one doctor.

---

## 9. Next steps

| Step | What it adds |
|---|---|
| **Real KVB register** | Replace OSM with the KVB's own practice list; the map logic stays the same |
| **Report from the app** | The practice presses "report crisis" in the KVB app; the pin, address and time are filled in automatically |
| **Real crisis shapes** | Use official areas instead of a circle: LfU flood zones (HQ100 / HQextrem), grid-operator outage areas, DWD weather warnings |
| **Several reports** | Show multiple pins when several practices report; the affected area grows from all of them |
| **Check-in** | Red and yellow practices receive "Are you OK? Can you work?" in the app; the answers turn the map into a live situation picture |

---

## 10. Credits and licences

- **Practice data:** © OpenStreetMap contributors, licensed under the Open Database License (ODbL), snapshot 27 November 2026.
- **District borders:** Bayerische Vermessungsverwaltung / BKG.
- **KVB comparison figures:** Bavarian State Ministry of Health (StMGP) press release (about 31,000 members) and the KVB's 75th-anniversary brochure (more than 17,000 practices).
