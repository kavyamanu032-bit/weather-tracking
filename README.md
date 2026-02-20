## Weather Application (React + Vite)

This project is a **weather dashboard** built with **React, TypeScript, and Vite**.  
It integrates with a **Weather API** and demonstrates:

- **Current weather** for any supported location
- **Weather history** for a chosen date
- **Additional API features** such as 3‑day forecast, astronomy data, and timezone details

### Getting started

1. **Install dependencies**

```bash
npm install
```

2. **Configure your Weather API key**

- Copy `.env.example` to `.env` in the project root:

```bash
cp .env.example .env   # On Windows PowerShell, use: copy .env.example .env
```

- Edit `.env` and set:
  - `VITE_WEATHER_API_KEY` to your real Weather API key
  - Optionally update `VITE_WEATHER_API_BASE_URL` if your provider uses a different base URL

3. **Run the development server**

```bash
npm run dev
```

Then open the printed `http://localhost:xxxx` URL in your browser.

### Features in the UI

- **Search panel**
  - Enter a **location** (city name, postcode, or coordinates)
  - Choose a **date** (used for history and astronomy views)
  - Click **“Fetch Weather”** to load all data using your API key

- **Current weather tab**
  - Shows location details, local time, current temperature, “feels like”, humidity, wind, and UV index
  - Displays a 3‑day forecast (max/min temperatures, conditions, and rain chance when available)

- **Weather history tab**
  - For the selected date, shows average, min, and max temperature, humidity, and rain chance
  - Includes an hourly breakdown (temperature, humidity, and conditions)

- **Forecast & extras tab**
  - **Astronomy**: sunrise, sunset, moonrise, moonset, and moon phase for the chosen date
  - **Location & timezone**: timezone ID and local time from the API

### Notes

- The app reads the API key from the **`VITE_WEATHER_API_KEY`** environment variable.
- If the key is missing or invalid, the UI will show a friendly error and the browser console will log a warning.
- You can adapt `src/weatherApi.ts` if you want to switch to a different weather provider with similar endpoints.
