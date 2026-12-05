# SNLS Machine Monitoring System

A single-page web dashboard for monitoring a single-needle lock-stitch (SNLS) sewing machine (JUKI DDL-5530N) using sensor data stored in a [ThingSpeak](https://thingspeak.mathworks.com/) channel.

**Live dashboard:** https://nupurbhartibft.github.io/snls-machine-monitor/

No build step, no server, no dependencies: plain HTML, CSS and JavaScript.

## Features

- **Live reading**: latest vibration (RMS, g) and motor temperature (°C) with a Normal / Warning / Danger / Sensor fault status. Refreshes every 20 s.
- **Recent readings**: line charts of the past 20, 50 or 100 uploads, with warning and danger limits drawn in.
- **Find a reading**: pick a date and time (IST) to list every reading within ±10 minutes, nearest one highlighted.
- **Warnings and dangers by week**: daily counts of warning and danger uploads for any of the last 26 weeks.

## ThingSpeak channel layout

| Field  | Meaning                    | Unit |
|--------|----------------------------|------|
| field1 | Room temperature           | °C   |
| field3 | Motor temperature          | °C   |
| field4 | Vibration (RMS)            | g    |
| field6 | Alert state: 0 Normal, 1 Warning, 2 Danger, 3 Sensor fault | - |

The device is expected to upload once every 20 seconds. The status shows "No recent data" if the latest upload is older than 90 seconds.

### Thresholds

| Measurement       | Warning  | Danger   |
|-------------------|----------|----------|
| Vibration (RMS)   | 0.108 g  | 0.138 g  |
| Motor temperature | 46.0 °C  | 51.0 °C  |

These are set in `js/app.js` (`LIM`) and shown as text in `index.html`. Change both if you adjust them.

## Usage

1. Open `index.html` in a browser, or host the folder with GitHub Pages (Settings → Pages → deploy from branch `main`, root folder).
2. Open **Channel settings**, enter your ThingSpeak **Channel ID**, and the **Read API key** if the channel is private.
3. Click **Connect**.

The channel ID and read key are saved only in your browser's `localStorage`. They are **not** stored in this repository.

> **Note on keys:** only ever enter a ThingSpeak *Read* API key here, never a *Write* key. The read key is sent from the browser in request URLs, so anyone using the page on a shared computer could see it.

## Project structure

```
index.html      Page markup
css/style.css   Styles
js/app.js       Data loading, charts, search and weekly summary
```

## License

[MIT](LICENSE)
