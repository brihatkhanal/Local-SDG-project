# Data Sources & Attribution — WaterWatch (SDG 6)

This file documents the dataset, fields, and limitations of the **WaterWatch — SDG 6 Local Water Supply** website (`index.html`, `script.js`, `style.css`, `data.json`).

> **Important:** the bundled `data.json` is **generated sample data** for demonstration. It is not measured from real households. Before submission, replace it with your own recorded observations for your own tole and update this file to say how and when you collected them.

## 1. Primary Dataset (`data.json`)

- **Type:** Generated sample data (placeholder)
- **Date range:** `2026-12-03` to `2026-12-25` (23 days per tole)
- **Total records:** 69 entries (3 toles × 23 days)

### Locations Covered (placeholders — replace with your own area)

| Tole | Latitude (approx.) | Longitude (approx.) | Record Count |
|---|---|---|---|
| Baneshwor | `27.6915` | `85.3420` | 23 |
| Koteshwor | `27.6780` | `85.3490` | 23 |
| Chabahil | `27.7178` | `85.3489` | 23 |

Coordinates are approximate and only used by the "Use My Location" button. Check them against a map for your own area.

### Fields Stored per Record

| Field | Description / Unit |
|---|---|
| `id` | Unique record identifier (e.g., `baneshwor-2026-12-03`) |
| `tole` | Tole / area name |
| `lat` / `lon` | Approximate coordinates (decimal degrees), or `null` for a new tole |
| `date` | Observation date (`YYYY-MM-DD`) |
| `supplied` | `true` if piped water arrived that day |
| `startTime` | Time supply started (`HH:MM`, 24-hour), `null` if no supply |
| `hours` | Duration of supply in hours (`0` if no supply) |
| `pressure` | `Good`, `Medium`, `Low`, or `N/A` |
| `quality` | `Clear`, `Slightly cloudy`, `Muddy`, or `N/A` |
| `tankerPrice` | Price paid in Rs for a 6,000 L tanker, or `null` if none bought |

## 2. User-Submitted Data (`localStorage`)

Any observation entered through the **Report Data** form (`#record-form`) is stored in the user's browser under the `ww_user_records` key. It is not sent to a server and does not modify `data.json`.

Other browser storage keys used by the app:
- `ww_theme` — saved light/dark theme preference
- `ww_recent` — up to 5 recent tole searches
- `ww_favourites` — bookmarked record IDs from the Explorer section

## 3. Limitations & Disclosure

- **Sample data:** the bundled records are not real measurements.
- **No backend database:** user-submitted observations exist only in the browser where they were entered.
- **Scope:** a few weeks of records for a few toles show local supply patterns only and cannot be generalised to the whole city or to long-term trends.
