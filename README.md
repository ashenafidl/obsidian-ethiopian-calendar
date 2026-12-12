# Ethiopian Calendar for Obsidian

Brings the Ethiopian calendar (ቀን መቁጠሪያ) into Obsidian: insert Ethiopian dates and times, use Ethiopian date variables in templates, and browse a month calendar with Ethiopian and Gregorian dates side by side.

Date conversion and calendar grids come from the [Kenat](https://github.com/MelakuDemeke/kenat) library.

## Installation

Open **Settings → Community plugins → Browse**, search for **Ethiopian Calendar**, then select **Install** and **Enable**.

Requires Obsidian 1.13.0 or later. Works on desktop and mobile.

## Commands

Run these from the **Command palette** or the editor's `/` menu (needs the core **Slash commands** plugin).

| Command | What it does |
| --- | --- |
| **Insert current Ethiopian date** | Inserts today's date, for example `Meskerem 8, 2019` |
| **Insert selected calendar date** | Inserts the day selected in the open calendar tab |
| **Insert current time** | Inserts the time in Ethiopian 12-hour time, for example `08:35 ከሰዓት` |
| **Replace Ethiopian template variables in note or selection** | Fills in the [template variables](#template-variables) |
| **Open calendar** | Opens the calendar tab |

Inserted text replaces the selection, if any. Output follows the **Language**, **Use Ge'ez numerals** and **Date format** settings. With Ge'ez numerals on, time looks like `፰:፴፭ ከሰዓት` (zero is written `_`).

## Template variables

Put these in a note or template, then run **Replace Ethiopian template variables in note or selection**.

| Variable | Example | Meaning |
| --- | --- | --- |
| `{{ethiopianDate}}` | `Meskerem 8, 2019` | Today, in your date format |
| `{{ethiopianDate:YYYY-MM-DD}}` | `2019-01-08` | Today, in a custom [format](#format-tokens) |
| `{{ethiopianDate+1d}}` | `Meskerem 9, 2019` | Tomorrow. Offsets: `d` days, `w` weeks, `m` Ethiopian months, `y` Ethiopian years; `-` goes back |
| `{{ethiopianTime}}` | `08:35 ከሰዓት` | Current Ethiopian time |
| `{{ethiopianTime:HH:mm}}` | `14:35` | Current time, in a custom format |

Offsets combine with formats (`{{ethiopianDate-1m:MMMM YYYY}}`). A day that doesn't exist in the target month is clamped, for example into Pagume. Spaces inside the braces are ignored.

Other plugins' placeholders, such as core `{{date}}`, are left alone. A misspelled `{{ethiopian…}}` variable is also left unchanged, with a notice.

## Daily notes

Select a day in the calendar to open its daily note. Missing notes are created from your **Daily notes** (or **Periodic Notes**) folder, format and template, and Ethiopian variables in the template are filled in for that day. Ctrl/Cmd-select opens the note in a new tab. Days with a note show a dot.

Turn off **Open daily notes** to only browse the calendar.

## Calendar tab

Open it from the ribbon icon or the **Open calendar** command.

- Shows the Ethiopian month with the Gregorian date under each day, including Pagume (5 or 6 days).
- Today and the selected day are highlighted; days from neighbouring months appear faded.
- Buttons move by month or year, and **Today** jumps back.
- Keyboard: arrows move by day or week, **Page Up/Down** by month, **Shift+Page Up/Down** by year.
- Follows your theme and adapts to narrow panes.

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| **Language** | English | Month and weekday names in English or Amharic |
| **Use Ge'ez numerals** | Off | Numbers in Ge'ez numerals (፳፻፲፱), including inserted times |
| **Date format** | `MMMM D, YYYY` | A preset, or **Custom**; shows a live preview |
| **Custom date format** | `YYYY-MM-DD` | Used when **Date format** is **Custom** |
| **First day of the week** | Monday | First column of the calendar |
| **Show Gregorian dates** | On | Gregorian day under each Ethiopian day |
| **Open daily notes** | On | Selecting a day opens its daily note |

### Format tokens

| Date | Output | Time | Output |
| --- | --- | --- | --- |
| `YYYY` / `YY` | `2019` / `19` | `h` / `hh` | Ethiopian hour, `8` / `08` |
| `MMMM` | `Meskerem` | `A` | `ጠዋት` / `ከሰዓት` / `ማታ` |
| `MM` / `M` | `01` / `1` | `HH` / `H` | 24-hour clock hour |
| `DD` / `D` | `08` / `8` | `mm` / `m` | Minutes |
| `dddd` / `ddd` | `Friday` / `Fri` | `ss` / `s` | Seconds |

Wrap literal text in `[brackets]`. With Ge'ez numerals on, unpadded tokens (`YYYY`, `M`, `D`, `h`, `H`, `m`, `s`) use Ge'ez; padded ones stay Arabic.

Ethiopian time counts hours from 6:00, so 10:00 is `04:00 ጠዋት` and 16:00 is `10:00 ከሰዓት`.

## Development

Requires Node.js 18 or later.

```bash
npm install        # install dependencies
npm run dev        # rebuild main.js on change
npm run build      # typecheck + production bundle
npm run lint       # ESLint with eslint-plugin-obsidianmd
npm test           # unit tests (Vitest)
```

To try it in a vault, copy `main.js`, `manifest.json` and `styles.css` to `<vault>/.obsidian/plugins/ethiopian-calendar/` and reload Obsidian.

## Releasing

1. Merge everything for the release into `main`, and check that `npm run build`, `npm run lint` and `npm test` pass.
2. On an up-to-date `main`, bump the version:
   ```bash
   npm version minor   # or patch / major
   ```
   This updates `package.json`, `manifest.json` and `versions.json`, then commits and tags `x.y.z`. There is no `v` prefix, as Obsidian requires.
3. Push the commit and the tag:
   ```bash
   git push origin main --follow-tags
   ```
4. The **Release Obsidian plugin** GitHub Action builds the plugin and creates a draft release with `main.js`, `manifest.json` and `styles.css`.
5. On GitHub, open the draft release, paste the release notes, and publish it. Obsidian picks up the new version from the published release.

If `minAppVersion` changes, update it in `manifest.json` before step 2.

## Credits and license

[Kenat](https://github.com/MelakuDemeke/kenat) by Melaku Demeke (MIT) is bundled into `main.js` with its license notice.

Copyright (c) 2026 ashenafidl. Released under the [MIT License](LICENSE).
