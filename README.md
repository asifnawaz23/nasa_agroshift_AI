<p align="center">
  <img src="docs/readme/hero.svg" width="100%" alt="AgroShift AI: an isometric 3D farm of crop plots with a selected field pin and a satellite beaming NASA data down. Crop-rotation planning from 20 years of NASA climate data." />
</p>

<p align="center">
  <img alt="NASA Space Apps 2026" src="https://img.shields.io/badge/NASA_Space_Apps-2026-0B3D91?style=flat-square&logo=nasa&logoColor=white" />
  <img alt="Python 3.12" src="https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white" />
  <img alt="Django 6" src="https://img.shields.io/badge/Django-6-092E20?style=flat-square&logo=django&logoColor=white" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white" />
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-Neon-4169E1?style=flat-square&logo=postgresql&logoColor=white" />
  <img alt="153 passing tests" src="https://img.shields.io/badge/tests-153_passing-A6E35A?style=flat-square&logo=pytest&logoColor=white" />
</p>

<p align="center">
  <a href="https://fieldshift-virid.vercel.app/"><img alt="Open the live demo" src="https://img.shields.io/badge/▶_Live_demo-fieldshift--virid.vercel.app-A6E35A?style=for-the-badge&logo=vercel&logoColor=black&labelColor=0C1A14" /></a>
</p>

<p align="center">
  <a href="https://fieldshift-virid.vercel.app/"><b>Live demo</b></a> ·
  <a href="#what-it-does"><b>What it does</b></a> ·
  <a href="#see-it-in-action"><b>Screenshots</b></a> ·
  <a href="#how-it-works"><b>How it works</b></a> ·
  <a href="#architecture"><b>Architecture</b></a> ·
  <a href="#run-it-locally"><b>Run it locally</b></a> ·
  <a href="#api"><b>API</b></a> ·
  <a href="#team"><b>Team</b></a>
</p>

---

## What it does

Climate change is shifting when rain falls, how hot summers get and how long soils stay dry. Farmers deciding next season's crops rarely get that picture for **their own field**.

**AgroShift AI** lets a farmer click any point on a map, enter their current rotation and priorities, and get back:

- **Three crop-rotation strategies** (*Current*, *Water-saver*, *Soil-builder*) compared side by side, each scored on six factors.
- **Early-warning alerts** for drought, water deficit, heat, frost, waterlogging and soil drying, with the month, the crop stage affected and a preventive action.
- **What-If simulation**: move the temperature (−2 to +5 °C) and rainfall (−50% to +30%) sliders and watch scores, charts and alerts update.
- **Plain-language explanations and a chat assistant** in **English and Urdu (اردو)**, with voice input and read-aloud.

Every number traces back to NASA data, and every result says how confident it is.

> Built for **NASA Space Apps Challenge 2026 · Challenge 06, "Field Shift: Adapting Farms with NASA Data"**.

## See it in action

<p align="center">
  <a href="https://fieldshift-virid.vercel.app/"><img src="docs/readme/screens/dashboard.png" width="100%" alt="AgroShift AI dashboard: a greeting card with a three-step progress bar (Location, Farm details, Results), summary tiles for farm location, best strategy, potential gain and data status, and a sidebar with Overview, Analysis, What-If, Weather and AI Assistant." /></a>
</p>

| 1 · Pick a field | 2 · Read the evidence |
|:-:|:-:|
| <img src="docs/readme/screens/pick-a-field.png" alt="Satellite map with the Punjab (Faisalabad) pin selected next to the farm details form: area, current crop cotton, limited irrigation and the Save water priority." /> | <img src="docs/readme/screens/ai-explanation.png" alt="Why this recommendation panel with an AI explanation in English, Urdu, Sindhi or Punjabi. Each point is tagged Observed and cites NASA POWER, followed by what you can do and what to check with a local expert." /> |
| **3 · See the risks** | **4 · Compare three rotations** |
| <img src="docs/readme/screens/risk-alerts.png" alt="Risk alert cards for the current rotation from 2006 to 2025 history: Critical heat in July and August for cotton at flowering, High heat and a 111 mm water deficit in March for wheat, each with what to do." /> | <img src="docs/readme/screens/compare-strategies.png" alt="Three strategy cards for Punjab: Current Rotation 59, Water Saver 61 marked best fit, Soil Builder 61, each with crop sequence in English and Urdu, climate suitability, water requirement and irrigation gap, soil improvement, nitrogen fixing and pest risk." /> |

<sub>Real output for the Punjab (Faisalabad) pin with cotton, limited irrigation and "Save water" selected.</sub>

## How it works

```mermaid
flowchart LR
    PIN["📍 Farmer picks a field<br/>rotation · priorities · constraints"] --> FETCH["Fetch & cache<br/>NASA POWER · SoilGrids<br/>(+ SMAP · NDVI on featured pins)"]
    FETCH --> PROFILE["Climate profile<br/>20 years · monthly<br/>ET₀ · heat · frost · dry spells"]
    PROFILE --> SCORE["Score 3 strategies<br/>6 sub-scores each"]
    PROFILE --> ALERT["Early-warning alerts<br/>Low → Critical"]
    SCORE --> EXPLAIN["Grounded explanation<br/>template text, or LLM<br/>bound to these numbers"]
    ALERT --> EXPLAIN
    EXPLAIN --> UI["Dashboard · charts · map<br/>What-If · chat · EN / اردو"]
    UI -. "What-If sliders<br/>(no refetch)" .-> PROFILE
```

1. **Data.** NASA POWER gives 20 years (2006–2025) of daily temperature, rainfall, humidity, sunlight and root-zone wetness for any point. ISRIC SoilGrids adds clay, sand, silt, organic carbon and pH. Results are cached in Postgres on a 0.5° grid, so a nearby click is instant.
2. **Climate profile.** A pure-Python engine (`backend/engine/`, no Django imports) turns daily series into monthly indicators: FAO-56 reference evapotranspiration, water balance, heat days, frost days, extreme-rain days and dry-spell probability.
3. **Strategies and scores.** Each rotation is scored 0–100 on six factors. The farmer's priority sliders set the weights, and the response shows how much each factor contributed.
4. **Alerts.** These are pattern-based risk alerts from 20 years of history, not live forecasts, and the UI says so.
5. **Explanations.** The engine writes template explanations itself. An LLM, when one is configured, only rewrites those numbers in plain English or Urdu. If the LLM is slow or down, the template text is still there.

## Architecture

<p align="center">
  <img src="docs/readme/architecture.svg" width="100%" alt="Isometric 3D architecture. A React 19 and Vite client on Vercel (Leaflet map, What-If sliders, chat and voice) calls a Django REST API on Render (datasources, engine and ai modules) over HTTPS. The API caches analyses, crops, pins and chat history in Neon PostgreSQL. NASA POWER, SMAP, MODIS NDVI, SoilGrids and Google Gemini feed the API." />
</p>

<details>
<summary><b>Why it is split this way</b></summary>

- **`engine/` has no Django imports**, so climate, scoring and alert logic can be tested with plain `pytest` and explained line by line.
- **The LLM lives in `ai/`, separate from `engine/`.** Every number comes from the engine. The model only turns numbers into sentences, and it cannot invent a score.
- **What-If never refetches data.** It re-runs the engine on the cached daily series, so sliders respond in well under a second.
- **Gemini fallback chain.** If a Gemini model returns 429, 503 or a timeout, the client tries the next model (Flash-Lite first, for speed).

</details>

## Three strategies per field

<p align="center">
  <img src="docs/readme/strategies.svg" width="100%" alt="Three isometric 3D platforms, one per strategy for central Iowa. Current: corn–soybean, a 2-year cycle with 2 crop families. Water-saver: sorghum, soybean, winter wheat and a rye cover, covered over winter. Soil-builder: corn with a rye cover, soybean, then oats with red clover, which fixes nitrogen." />
</p>

Pakistan pins (Sindh and Punjab) use subtropical templates built around cotton, rice, wheat, sorghum, chickpea, mungbean and berseem. The crop table has 14 crops, each with an Urdu name.

| Sub-score | What it measures |
|:--|:--|
| **Water fit** | Crop water need against growing-season rain, in a median year and a dry (10th-percentile) year |
| **Climate risk** | Share of years where heat, frost or a dry spell hits the crop's **sensitive growth stage** |
| **Soil health** | Nitrogen fixers, cover crops, deep roots, residue and crop diversity |
| **Erosion & infiltration** | Bare months weighted by extreme-rain days, adjusted for ground cover and soil texture |
| **Pest break** | Penalty for the same crop family in consecutive years, reward for three or more families |
| **Income** | Regional placeholder, with a bonus for forage if the farmer prefers it |

## Early-warning alerts

| Alert | Trigger (month with a crop in the field) | Moderate | High | Critical |
|:--|:--|:-:|:-:|:-:|
| 🌵 Drought | dry-spell probability | ≥ 0.30 | ≥ 0.50 | ≥ 0.70 |
| 💧 Water deficit | deficit (mm) | ≥ 30 | ≥ 60 | ≥ 100 |
| 🔥 Heat stress | days above 35 °C (double weight in sensitive stage) | ≥ 3 | ≥ 7 | ≥ 12 |
| ❄️ Frost | frost days with a frost-sensitive crop | ≥ 1 | ≥ 3 | ≥ 7 |
| 🌧️ Waterlogging | extreme-rain days on poorly drained soil | ≥ 1.0 | ≥ 1.5 | ≥ 2.5 |
| 🏜️ Soil drying | SMAP soil-moisture anomaly (σ) | ≤ −1.0 | ≤ −1.5 | ≤ −2.0 |

Each alert names the trigger value, the threshold, the crop stage and a preventive action, in English or Urdu. All thresholds live in [`backend/engine/constants.py`](backend/engine/constants.py).

## Data tiers

<p align="center">
  <img src="docs/readme/data-tiers.svg" width="100%" alt="Stacked isometric 3D layers. Standard tier for any clicked point: NASA POWER and SoilGrids, fetched live and cached. Featured tier for the Sindh, Punjab and Iowa pins: adds SMAP soil moisture and MODIS NDVI. US-enhanced tier for central Iowa: adds SSURGO soil, CDL crop history and a PRISM ground check." />
</p>

| Pin | Location | Default rotation |
|:--|:--|:--|
| `sindh-hyderabad` | Sindh, Hyderabad area (25.4, 68.4) | cotton–wheat |
| `punjab-faisalabad` | Punjab, rural Faisalabad (31.30, 73.00) | cotton–wheat / rice–wheat |
| `iowa-central` | Central Iowa, Ames (42.0, −93.6) | corn–soybean |

## Tech stack

| Layer | Tools |
|:--|:--|
| **Frontend** | React 19 · Vite · React Router · Redux Toolkit · React Leaflet · Tailwind CSS · React Hook Form + Yup · Web Speech API |
| **Backend** | Python 3.12 · Django 6 · Django REST Framework · pandas · NumPy · Gunicorn · WhiteNoise |
| **Data** | PostgreSQL (Neon) · NASA POWER API · ISRIC SoilGrids · SMAP + MODIS NDVI via AppEEARS |
| **AI** | Google Gemini (free tier), server-side only, model fallback chain, grounded prompts, response cache, rate limit |
| **Auth & media** | Argon2 password hashing · Cloudinary for profile photos |
| **Deploy** | Vercel (client) · Render Blueprint (`render.yaml`) · Neon Postgres |

## Run it locally

> Just want to try it? Open the **[live demo](https://fieldshift-virid.vercel.app/)**. No sign-up is needed.

**Requirements:** Python 3.12, Node 20+, PostgreSQL 15+.

```bash
git clone https://github.com/asifnawaz23/nasa_agroshift_AI.git
cd nasa_agroshift_AI
cp .env.example backend/.env        # fill in DB_* and, optionally, GEMINI_API_KEY
```

**Backend** (http://127.0.0.1:8000)

```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_crops          # crop table, calendars, rotation templates
python manage.py load_prepulled      # SMAP / NDVI / ground data for the 3 pins
python manage.py runserver
```

**Frontend** (http://localhost:5173)

```bash
cd Client
npm install
echo "VITE_API_URL=http://127.0.0.1:8000/api" > .env
npm run dev
```

> AI is optional. Without an LLM key the app uses the engine's template explanations. A free key from [Google AI Studio](https://aistudio.google.com/apikey) in `GEMINI_API_KEY` turns on AI explanations and chat. `GET /api/health/?ai=1` checks the setup without exposing the key.

## API

| Method | Endpoint | Purpose |
|:-:|:--|:--|
| `GET` | `/api/health/` | Service and database health (`?ai=1` also checks the AI setup) |
| `GET` | `/api/locations/` | Featured pins with tier and default rotation |
| `GET` | `/api/crops/` | Crop table with calendars and Urdu names |
| `POST` | `/api/analyze/` | Climate profile, 3 scored strategies, alerts and explanations for a point |
| `POST` | `/api/explain/` | Grounded explanation of one chart or strategy |
| `POST` | `/api/chat/` | Assistant chat (EN / UR) using the current analysis as context |
| `GET` | `/api/chat/conversations/` | Saved chat history |

The full request and response contract is in [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md).

## Tests

```bash
cd backend
pytest ai engine datasources      # 107 tests: engine, data sources, AI client
python manage.py test             # 46 tests: API, accounts, crops, locations
```

All **153 tests** pass. They cover the climate profile, scoring, strategies, alerts, explanations, data-source clients (POWER, SoilGrids, pre-pulled files, cache), the AI client and the API endpoints.

## Project structure

```text
nasa_agroshift_AI/
├── backend/
│   ├── engine/        # pure Python: climate profile, ET₀, scenario, scoring, strategies, alerts, explain
│   ├── datasources/   # NASA POWER + SoilGrids clients, Postgres cache, pre-pulled loaders
│   ├── ai/            # Gemini client with model fallback, grounded prompts, rate limit
│   ├── api/           # DRF views: analyze, explain, chat, locations, crops
│   ├── crops/         # crop models + seed_crops
│   ├── locations/     # pin models + load_prepulled
│   ├── accounts/      # sign-up, login, profiles
│   └── data/          # crops.csv, calendars, rotation templates, EN/UR text, pre-pulled NASA data
├── Client/            # React 19 + Vite app
├── docs/              # API contract, data methods, readme graphics
└── render.yaml        # one-click Render Blueprint
```

## Team

| | Member | Role |
|:-:|:--|:--|
| ⚙️ | **Shayan Khan** | Backend tech lead: API, scoring, AI endpoints |
| 🌡️ | **Muhammad Asif Nawaz** | Climate engine, What-If scenarios, alerts |
| 🛰️ | **Aman Ullah** | NASA data sources, caching, AI client |
| 🌾 | **Abdul Rehman** | Crop knowledge base, ground data, tests |
| 🗺️ | **Talha Ikram** | Frontend lead: app, map, chat |
| 📊 | **Ahmed Musab** | Charts, polish, story and slides |

## Data credits

- **NASA POWER**: NASA Langley Research Center, Prediction Of Worldwide Energy Resources
- **SMAP** soil moisture and **MODIS** NDVI: NASA, via the Earthdata AppEEARS service
- **SoilGrids**: ISRIC World Soil Information (CC BY 4.0)
- **SSURGO** and **CDL**: USDA NRCS and USDA NASS
- **PRISM**: PRISM Climate Group, Oregon State University
- Crop guidance: FAO-56, FAO *Climate-Smart Agriculture*, USDA NRCS *Conservation Crop Rotation* and *Cover Crops for Soil Health*

## Disclaimer

AgroShift AI supports farmer judgment. It does not replace local agronomists or extension officers. Alerts come from historical patterns, not forecasts. Income scores are regional placeholders. Subtropical rotation templates are approximate and should be reviewed with local experts. The app gives no fertilizer, pesticide or dosage advice.
