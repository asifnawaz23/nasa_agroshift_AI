# AgroShift AI — Project Documentation

A simple guide to what this project is, how it is built, and how to run it.

> Built for the **NASA Space Apps Challenge 2026** — Challenge: *Field Shift: Adapting Farms with NASA Data*.
> Internal/backend name: **FieldShift Planner**. App name shown to users: **AgroShift AI**.

---

## Contents
1. [What the app does](#1-what-the-app-does)
2. [How a farmer uses it](#2-how-a-farmer-uses-it)
3. [Technology used](#3-technology-used)
4. [Folder structure](#4-folder-structure)
5. [Run it on your computer](#5-run-it-on-your-computer)
6. [Settings (environment variables)](#6-settings-environment-variables)
7. [Features and where the code lives](#7-features-and-where-the-code-lives)
8. [API endpoints](#8-api-endpoints)
9. [Data sources](#9-data-sources)
10. [Database tables](#10-database-tables)
11. [Deployment](#11-deployment)
12. [Common problems and fixes](#12-common-problems-and-fixes)
13. [Team](#13-team)

---

## 1. What the app does

Farmers pick their field on a map and answer a few questions. The app then uses **20 years of NASA climate data** and **soil data** for that exact spot to:

- compare **three crop-rotation strategies** — *Current Rotation*, *Water Saver* and *Soil Builder* — with scores from 0 to 100,
- show **risk alerts** by month (drought, heat, frost) with what to do about them,
- explain the results in plain language in **English, Urdu, Sindhi or Punjabi**,
- answer farming questions in an **AI chat assistant** (text or voice).

The app **supports** farmers' decisions; it does not replace local agriculture experts.

---

## 2. How a farmer uses it

```
Landing page ──► Sign up / Log in ──► Dashboard
                                        │
   1. Pick farm location   (search, GPS, or click on the satellite map)
   2. Fill farm details    (area, current crop, soil, water, main goal)
   3. Click "Analyze"      ──► backend fetches NASA + soil data and scores 3 strategies
   4. Read the results     (score cards, charts, risk alerts, explanation in 4 languages)
   5. Ask the assistant    (chat by text or voice; chats are saved for logged-in users)
```

Pages:

| Page | Address | Who sees it |
|---|---|---|
| Landing | `/` | Visitors (logged out) |
| Dashboard | `/` | Logged-in users |
| Login | `/login` | Everyone |
| Sign up | `/signup` | Everyone |
| About Us | `/about` | Everyone |

---

## 3. Technology used

| Part | Technology |
|---|---|
| **Frontend** (`Client/`) | React 19, Vite, Tailwind CSS, React Router, Redux Toolkit (login state), React Hook Form + Yup (form validation), Leaflet (maps) |
| **Backend** (`backend/`) | Python 3.12+, Django 6, Django REST Framework, token login, pandas/numpy (climate calculations) |
| **Database** | PostgreSQL (local), Neon PostgreSQL (online) |
| **AI** | Anthropic Claude API (explanations + chat) — optional, the app works without it |
| **Images** | Cloudinary (profile pictures) |
| **Hosting** | Vercel (frontend), Render (backend) |

---

## 4. Folder structure

```
nasa_agroshift_AI/
├── Client/                     ← React frontend
│   └── src/
│       ├── pages/              ← full pages: Landing, Login, Signup, Dashboard, About
│       ├── components/         ← building blocks: Sidebar, Header, FarmMap, FarmerInputForm,
│       │                          Charts, ChatPanel, ExplanationCard, ProfileModal, Footer …
│       ├── services/api.js     ← every call to the backend lives here
│       ├── features/auth/      ← login state (Redux)
│       ├── hooks/useVoice.js   ← voice input / read-aloud
│       ├── utils/              ← store setup, language detection
│       ├── data/               ← example (mock) analysis for "See an example"
│       └── assets/             ← logo, team photos
│
├── backend/                    ← Django backend
│   ├── config/                 ← settings.py, main urls.py
│   ├── accounts/               ← sign up, login, logout, profile picture
│   ├── api/                    ← analyze, explain, chat, chat history, crops, locations
│   ├── engine/                 ← the "brain": climate profile, scoring, strategies, alerts
│   ├── datasources/            ← NASA POWER + SoilGrids clients, caching
│   ├── ai/                     ← AI prompts, Claude client, rate limit
│   ├── crops/, locations/      ← crop and location data models
│   ├── data/                   ← crops.csv, crop calendars, rotation templates, locations
│   ├── requirements.txt        ← Python packages
│   └── build.sh                ← build steps used on Render
│
├── docs/                       ← API_CONTRACT.md, this file, other notes
├── render.yaml                 ← Render (backend hosting) setup
└── FIELD_SHIFT_TEAM_PLAN.md    ← the original team plan
```

---

## 5. Run it on your computer

You need: **Python 3.12 or newer**, **Node.js 18+**, **PostgreSQL**, and **Git**.

### 5.1 Backend (run in its own terminal and keep it open)

```bash
cd backend
py -3.13 -m venv venv          # create a virtual environment (once)
venv\Scripts\activate          # Windows — you should now see (venv) in the prompt
pip install -r requirements.txt
```

Create `backend/.env` (see [section 6](#6-settings-environment-variables)), then:

```bash
python manage.py migrate         # create / update database tables
python manage.py seed_crops      # load the crop list into the database
python manage.py load_prepulled  # load the featured-location satellite data
python manage.py runserver       # start the backend at http://127.0.0.1:8000
```

Check it works: open <http://127.0.0.1:8000/api/health/> — you should see `"FieldShift Planner API is running."`

### 5.2 Frontend (second terminal)

```bash
cd Client
npm install
npm run dev                      # opens at http://localhost:5173
```

Create `Client/.env` with:

```
VITE_API_URL=http://127.0.0.1:8000/api
```

> **Use port 5173.** The backend only accepts browser requests from `localhost:5173` during development.

### 5.3 After pulling new code from GitHub

```bash
# backend (with venv active)
pip install -r requirements.txt
python manage.py migrate
# frontend
npm install
```

Missing packages or migrations are the most common reason a freshly pulled project won't start.

---

## 6. Settings (environment variables)

Never commit `.env` files — they are already in `.gitignore`.

### `backend/.env`

| Variable | Needed? | What it is |
|---|---|---|
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | **Yes (local)** | Your local PostgreSQL database |
| `DATABASE_URL` | Online only | Full database address (Neon). If set, it is used instead of the `DB_*` values |
| `SECRET_KEY` | Online only | Django secret key (any long random text) |
| `DEBUG` | Optional | `1` = development (default locally), `0` = production |
| `LLM_API_KEY` | Optional | Claude API key. **Without it**, the chat only gives basic crop facts and explanations are a short summary |
| `LLM_MODEL` | Optional | Claude model name (default `claude-opus-5-5`) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | For photos | Profile picture storage. Without them, photos are saved on the local disk |
| `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS` | Online only | The frontend's web address (e.g. your Vercel URL) |

### `Client/.env`

| Variable | What it is |
|---|---|
| `VITE_API_URL` | Backend address, e.g. `http://127.0.0.1:8000/api` locally, or your Render URL + `/api` online |

---

## 7. Features and where the code lives

| Feature | What it does | Main files |
|---|---|---|
| **Landing page** | 3D space-and-farmland welcome page | `pages/Landing.jsx` |
| **Sign up / Login** | Animated pages, form validation, token login | `pages/Login.jsx`, `pages/Signup.jsx`, `components/AuthShell.jsx`, `backend/accounts/` |
| **Dashboard** | Welcome banner with progress tracker, stat cards, all steps on one page | `pages/Dashboard.jsx` |
| **Sidebar** | Navigation, can be minimized, logout | `components/Sidebar.jsx`, `components/navItems.jsx` |
| **Farm map** | Satellite/street map, search, GPS, featured locations, person pin | `components/FarmMap.jsx` |
| **Farm form** | Area, crop (from backend list), soil, water, main goal | `components/FarmerInputForm.jsx` |
| **Analysis** | NASA climate + soil → 3 strategy scores, alerts | `backend/api/views.py` (`analyze`), `backend/engine/` |
| **Charts** | Overall score tiles + score breakdown bars + table view | `components/Charts.jsx` |
| **Empty state / example** | No fake numbers before analysis; optional labelled example | `pages/Dashboard.jsx`, `data/mockAnalysis.js` |
| **Explanation** | "Why this recommendation", switchable EN / اردو / سنڌي / پنجابی | `components/ExplanationCard.jsx`, `backend/ai/prompts.py` |
| **AI assistant** | Chat about any farming topic, replies in the user's language | `components/ChatPanel.jsx`, `backend/api/views.py` (`chat`) |
| **Voice** | 🎤 speak a question, 🔊 hear the answer (browser speech) | `hooks/useVoice.js` |
| **Chat history** | Saved per user; History / New chat / delete | `backend/api/chat_history.py`, `components/ChatPanel.jsx` |
| **Profile** | View account, upload/remove profile photo (Cloudinary) | `components/ProfileModal.jsx`, `backend/accounts/views.py` |
| **About Us** | Mission, how it works, data sources, team | `pages/About.jsx` |

---

## 8. API endpoints

Base address: `http://127.0.0.1:8000/api` (locally). Full details: [`API_CONTRACT.md`](API_CONTRACT.md).
🔒 = needs login (header `Authorization: Token <token>`).

### Data and AI
| Method | Endpoint | What it does |
|---|---|---|
| GET | `/health/` | Is the backend running? |
| GET | `/locations/` | Featured farm locations |
| GET | `/crops/` | List of crops (14) |
| POST | `/analyze/` | **Main endpoint** — analyzes a farm, returns strategies, scores, alerts |
| POST | `/explain/` | Plain-language explanation of an analysis (`lang`: `en`, `ur`, `sd`, `pa`) |
| POST | `/chat/` | Ask the assistant a question; saves the chat if logged in |
| GET 🔒 | `/chat/conversations/` | Your saved conversations |
| GET 🔒 / DELETE 🔒 | `/chat/conversations/<id>/` | Open or delete one conversation |

### Accounts
| Method | Endpoint | What it does |
|---|---|---|
| POST | `/auth/signup/` | Create account → returns user + token |
| POST | `/auth/login/` | Log in → returns user + token |
| POST 🔒 | `/auth/logout/` | Log out (deletes the token) |
| GET 🔒 | `/auth/me/` | Current user's details |
| POST 🔒 / DELETE 🔒 | `/auth/profile-picture/` | Upload or remove profile photo |

The AI endpoints (`/explain/`, `/chat/`) are limited to **20 requests per 10 minutes** per network address (IP) to control cost.

---

## 9. Data sources

| Source | What we get | Used for |
|---|---|---|
| **NASA POWER** | Daily rainfall, temperature, sunlight, humidity (20 years) | Every analysis |
| **SMAP** (NASA) | Soil moisture | Featured locations |
| **MODIS NDVI** (NASA) | Vegetation greenness | Featured locations |
| **ISRIC SoilGrids** | Sand, silt, clay, organic carbon, pH | Every analysis |
| SSURGO, CDL, PRISM (USDA etc.) | Ground soil, crop history, weather stations | Iowa featured location (comparison) |
| Esri / OpenStreetMap | Satellite and street map tiles | Farm map |

Planned next: GPM/IMERG rainfall, Landsat, ECOSTRESS.

---

## 10. Database tables

| Table | Stores |
|---|---|
| `auth_user` + `authtoken_token` | User accounts and login tokens (passwords hashed with Argon2) |
| `accounts_userprofile` | Profile picture (link to Cloudinary) |
| `api_chatconversation` | One row per saved chat (owner, title, dates) |
| `api_chatmessage` | Each question and answer (text, language, time) |
| `crops_crop`, `crops_cropcalendar`, `crops_rotationtemplate` | Crop knowledge base: crops, planting calendars, rotation templates |
| `locations_location` | Featured farm locations |
| `locations_locationcache` | Saved NASA / soil / AI responses, so repeat requests are fast |

You can browse them in the Django admin at `/admin/` (create an admin with `python manage.py createsuperuser`).

---

## 11. Deployment

### Backend → Render (with a Neon database)
1. In Render: **New → Blueprint →** pick this repository. It reads `render.yaml`.
2. Fill in the values Render asks for: `DATABASE_URL` (from Neon), `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS` (your Vercel URL), `LLM_API_KEY`, and the three `CLOUDINARY_*` values.
3. Every deploy runs `backend/build.sh`: install packages → collect static files → migrate → seed crops → load featured data.
4. Check: `https://<your-render-app>.onrender.com/api/health/`

### Frontend → Vercel
1. Import the repository in Vercel. Set **Root Directory** = `Client`, Framework = **Vite**.
2. Add the environment variable `VITE_API_URL` = `https://<your-render-app>.onrender.com/api`.
3. Add `Client/vercel.json` so page refreshes work:
   ```json
   { "rewrites": [{ "source": "/(.*)", "destination": "/" }] }
   ```
4. Put the Vercel URL into the backend's `CORS_ALLOWED_ORIGINS` on Render.

> The free Render plan "sleeps" when unused — the first request after a while can take ~30–60 seconds.

---

## 12. Common problems and fixes

| Problem | Cause | Fix |
|---|---|---|
| "Cannot reach the server" | Backend not running | Start it: `python manage.py runserver` (with `venv` active) |
| Requests fail randomly / 404 on a route that exists | Two backend servers running on port 8000 | Close all backend terminals, start only one |
| `No matching distribution found for Django==6…` | Python too old | Use Python 3.12+ (`py -3.13 -m venv venv`) |
| `No module named …` when starting backend | New packages after a pull | `pip install -r requirements.txt` |
| `relation "…" does not exist` | Database tables missing | `python manage.py migrate` |
| `fe_sendauth: no password supplied` | Database password not found | Check `DB_PASSWORD` in `backend/.env` |
| CORS error in the browser console | Frontend on wrong port / URL not allowed | Run frontend on port 5173; online, add the URL to `CORS_ALLOWED_ORIGINS` |
| Chat only gives crop facts / "AI not connected" | No AI key | Add `LLM_API_KEY` to `backend/.env` and restart |
| Urdu "Read aloud" not working | No Urdu voice in the browser | Use Microsoft Edge, or add a server text-to-speech service |
| "Current location" fails | Location permission blocked, or not https | Allow location from the 🔒 icon; it works on `localhost` and `https://` only |
| Analysis takes ~50 seconds the first time | Downloading 20 years of NASA data | Normal — the next analysis for the same area is cached and fast |
| Push to GitHub fails with "file too large" | A file over 100 MB is committed | Remove it from Git: `git rm --cached <file>`, then commit again |

---

## 13. Team

| Name | Team | Role |
|---|---|---|
| Shayan Khan | Backend | Tech lead — API, scoring, AI endpoints |
| Asif Nawaz | Backend | Climate engine, What-If scenarios, alerts |
| Aman Ullah | Backend | NASA data sources, caching, AI client |
| Abdul Rehman | Backend | Crop knowledge base, ground data, tests |
| Talha Ikram | Frontend | Frontend lead — app, map, chat |
| Ahmed Musab | Frontend | Charts, polish, story and slides |

---

*AgroShift AI provides decision support, not guaranteed yields or income. Always confirm major changes with your local agriculture extension office.*
