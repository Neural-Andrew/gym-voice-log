# CheckItIn — Multilingual Voice & Document AI Gym Logger

**CheckItIn** is a fast, voice-first workout logger built for Indian gyms. Hold the mic to log sets in natural speech or code-mixed Indian languages (like Tanglish and Hinglish), toggle **Sarvam Dictate** for filler-free cleanup on short clips, ask **Spot me (Aarav)** for instant form and rest-time coaching, talk live with **Aarav** via **Sarvam Voice Agents**, scan a photo or PDF of your workout plan with **Sarvam Document AI**, get instant muscle-group tagging via **Sarvam Prism**, search past sessions semantically with **Token Factory**, hear spoken coaching tips back in your language with **Bulbul v4 Flash**, watch multilingual dubbed demos powered by **Sarvam Content Studio**, and run daily accountability summaries with **Sarvam Cowork**.

**Live Demo:** [https://checkitin.netlify.app](https://checkitin.netlify.app) · **Stack:** 11/11 Sarvam AI Products · **Languages:** 11 Indian Languages

---

## Sarvam AI Stack (11 Verified Products)

| Product | Model / Endpoint | Role in CheckItIn |
| :--- | :--- | :--- |
| **Saaras v4 (STT)** | `saaras:v4` (`/speech-to-text`) | Transcribes gym voice notes in `codemix` mode across 11 Indian languages |
| **Sarvam Dictate** | `/v2/dictate` | Cleans up short (< 30s) code-mixed dictation using custom gym vocabulary (`word`, `sounds_like`, `description`) |
| **Sarvam 105B** | `sarvam-105b-conversations` (`/v1/chat/completions` & `/v2/chat/completions`) | Parses natural-language/code-mixed logs into structured JSON (`exercise`, `sets`, `reps`, `weightKg`, `feel`, `coachTip`) and powers the **Spot me (Aarav)** live gym coach drawer |
| **Bulbul v4 Flash (TTS)** | `bulbul:v4-flash` (`/text-to-speech`) | Reads personalized coaching tips aloud in the user's selected language |
| **Mayura / Sarvam Translate** | `mayura:v1` (`/translate`) | Translates workout notes and coach tips across all 11 supported languages (`modern-colloquial` mode) |
| **Sarvam Prism** | `sarvam-prism` (`/v2/systemone`) | Fast calibrated classification of exercises into muscle groups (`Chest`, `Back`, `Legs`, `Shoulders`, `Arms`, `Core`, `Cardio`) |
| **Sarvam Document AI** | `/doc-ai/v1/job/extract` | Scans uploaded workout plan images/PDFs into structured exercises, sets, reps, and weights |
| **Token Factory (Embeddings)** | `embeddinggemma-2` (`/v2/embeddings`) | Powers semantic search (`Find similar`) over logged workouts using 768-dim vectors and cosine similarity |
| **Sarvam Content Studio** | Dubbing (`Urban colloquial` + Voice Cloning) | Dubs the English CheckItIn walkthrough into Tamil (`ta-IN`) and Hindi (`hi-IN`) while preserving speaker voice |
| **Sarvam Cowork** | Projects & Agent Tools | Runs the `CheckItIn — Front Alphas` accountability workflow: daily volume calculation, tracker tables, session wins, and next-session check-in reminders |
| **Sarvam Voice Agents** | Voice Agent Builder (`Aarav — CheckItIn Gym Spotter`) | Conversational voice check-in coach for rest-time pacing, form cues, and progressive overload tips in English and Tanglish |

---

## Reviewer Proof Links (Content Studio, Cowork & Voice Agents)

| Product | Details | Proof Link |
| :--- | :--- | :--- |
| **Content Studio (EN)** | Original English walkthrough | [Watch English walkthrough](https://drive.google.com/file/d/1oJWB9imgFgh4h8GUBiQO7pe6P7eKsnLQ/view?usp=drive_link) |
| **Content Studio (Tamil)** | `ta-IN` dub (`Urban colloquial` + voice cloning) | [Watch Tamil dub](https://drive.google.com/file/d/1Ilk_oerxVnRv3DbCmGpDojzdTKps5ZB2/view?usp=drive_link) |
| **Content Studio (Hindi)** | `hi-IN` dub (`Urban colloquial` + voice cloning) | [Watch Hindi dub](https://drive.google.com/file/d/1WrB49J-OYGoQX_YvpTDlM7E4cNHAdOvt/view?usp=drive_link) |
| **Content Studio (UI)** | Screenshot of project in Sarvam Content Studio | [View Content Studio proof](https://drive.google.com/file/d/1ATTH9b9XfHSKkutlv61ayK_SUFHcPad_/view?usp=drive_link) |
| **Sarvam Cowork** | `CheckItIn — Front Alphas` daily recap & tracker | [View Cowork proof](https://drive.google.com/file/d/1rOt9kXqhxsm910QaR5RbLb0bqXOVp18D/view?usp=sharing) |
| **Sarvam Voice Agents** | `Aarav — CheckItIn Gym Spotter` live voice coach | [View Voice Agents proof](https://drive.google.com/file/d/1FzWgTLWuvPVZmUzSZE5QmlCGAhTK-jcu/view?usp=drive_link) |

---

## Key Features

- **Spot me (Aarav) Live Coach:** Custom `SpotMeDrawer` and `useAaravCoach` hook backed by a secure Netlify proxy (`POST /api/sarvam/app-runtime` → `sarvam-105b-conversations`) for 1–2 sentence, high-energy coaching on rest times, form, progressive overload, and recovery in English, Tamil, or Tanglish.
- **Voice Check-In Agent (Sarvam Voice Agents):** Dedicated `Aarav — CheckItIn Gym Spotter` conversational voice agent for real-time session check-ins and rest-time coaching.
- **Hold-to-Talk Voice Logging (Saaras v4):** Record a set in any supported language and convert it straight into structured cards.
- **Sarvam Dictate Toggle:** Switch on **Dictate** for short (< 30s) gym clips to strip filler words, fix self-corrections, and apply custom gym terminology.
- **Semantic Workout Search (Token Factory):** Search past sessions by meaning (e.g., *"heavy back day"*) with percentage match badges powered by `embeddinggemma-2`.
- **Scan Plan (Document AI):** Upload a `.png`, `.jpg`, or `.pdf` workout sheet to batch-import exercises, sets, reps, and weights automatically.
- **Instant Muscle Tagging (Sarvam Prism):** Each logged or imported exercise is classified into its primary muscle group with confidence fallback.
- **Live Translation & Spoken Coach Tips:** Translate tips with Mayura and play them back via Bulbul v4 Flash.
- **Multilingual Walkthroughs (Content Studio):** Dubbed Tamil and Hindi demo videos generated with speaker voice cloning and `Urban colloquial` translation style.
- **Team Accountability (Cowork):** Automated daily workout log recaps, volume calculations, and next-session check-in reminders inside the `CheckItIn — Front Alphas` project.
- **Inspect JSON View:** Toggle between polished workout cards and the raw structured JSON log.
- **Rest Timer, Streaks & Daily Summary:** Track total sets, total volume (kg), and daily streaks with local persistence.

---

## Supported Indian Languages (11)

CheckItIn supports voice logging, translation, and coaching across **11 Indian languages** *(with code-mixed input like Tanglish and Hinglish out of the box)*:

`en-IN` English (India) · `hi-IN` Hindi · `ta-IN` Tamil · `te-IN` Telugu · `kn-IN` Kannada · `ml-IN` Malayalam · `bn-IN` Bengali · `mr-IN` Marathi · `gu-IN` Gujarati · `pa-IN` Punjabi · `od-IN` Odia

---

## Architecture & Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Backend Proxy:** Netlify Functions (`netlify/functions/sarvam.ts`) securely routing `/api/sarvam/*` requests to `https://api.sarvam.ai`
- **Security:** `SARVAM_API_KEY` stays strictly server-side in Netlify environment variables and is never exposed to the browser client.

---

## Run Locally

**Prerequisites:** Node.js (v18+)

1. **Install dependencies:**
   ```bash
   npm install