# PROJECT SENTINEL: Hospital IT Self-Healing Console

**Fake data only. IT operations demo, not for patient care.**

PROJECT SENTINEL is an AI-powered incident response and self-healing operations console for a **simulated** hospital appointment infrastructure. It monitors 6 dependent synthetic IT services, detects anomalies, correlates downstream cascade alerts, explains root causes with evidence, compares recovery trade-offs, requires human approval before modifying simulated state, verifies recovery, and persists incident history and operator feedback.

---

## Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, Motion (Framer Motion), Recharts, Lucide Icons
- **Backend:** Node.js + Express (`server.ts`) hosting the simulator, anomaly detector, `/health` probe, JSON persistent store (`data/sentinel-store.json`), and server-side Gemini integration
- **Generative AI:** `@google/genai` (`gemini-4-hydrogen`) with structured JSON output (`responseSchema`) and automatic deterministic rule-based fallback (`SIMULATE_AI_FAILURE=true` or missing API key)
- **Audio & Multilingual Voice:** Web Audio API siren/chime synthesizer + Web Speech API (`en-IN`, `ta-IN`, `hi-IN`, `te-IN`, `ml-IN`, `kn-IN`)

---

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (optional—falls back gracefully without a key):
   ```bash
   cp .env.example .env
   # Set GEMINI_API_KEY="your_key" in .env
   # Optional: set SIMULATE_AI_FAILURE="true" to force rule-based fallback
   ```
3. Run development server (Express + Vite on port 3000):
   ```bash
   npm run dev
   ```
4. Build and run production server:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```
5. Health check endpoint:
   ```
   GET /health -> { "status": "ok", "service": "project-sentinel-console", "simulationOnly": true }
   ```

---

## Cloud Deployment (Google Cloud Run / Render)

- **Google Cloud Run:**
  ```bash
  gcloud run deploy project-sentinel \
    --source . \
    --port 3000 \
    --allow-unauthenticated \
    --set-env-vars NODE_ENV=production \
    --set-secrets GEMINI_API_KEY=GEMINI_API_KEY:latest
  ```
- **Render:**
  - Build Command: `npm install && npm run build`
  - Start Command: `NODE_ENV=production npm start`
  - Health Check Path: `/health`
  - Environment Variables: `GEMINI_API_KEY`, `SIMULATE_AI_FAILURE=false`

---

## 3-Minute Demo Script

1. **Normal Baseline:** Show all 6 simulated services healthy on the Dashboard and click **Enable Alerts & Sound** in the top bar.
2. **Inject DB Delay (Main Demo):** Click **Run Demo** on the Hero banner. Watch Database Service latency jump past 1,900ms, cascading to Appointment API and Web App on the Dependency Map while the Critical siren & banner trigger.
3. **Acknowledge & Inspect:** Click **Acknowledge & Stop Siren**, then open the **Incident** page to view the 9-step vertical timeline, circular confidence meter, and terminal log evidence.
4. **Plain-Language & Multilingual AI:** Click **Why? (Explain Simply)** and switch the language dropdown (e.g., Tamil / Hindi) to inspect localized diagnosis & speech readout.
5. **What-If & Human Approval:** Toggle **What if? Preview** to inspect predicted outcomes, optionally test a non-optimal fix (`Clear Cache`) to observe failed-fix detection, then click **Review & Approve Fix** on **Failover to Standby Replica** and confirm in the modal.
6. **Verify & Learn:** Watch recovery verification succeed with a green confirmation banner, submit thumbs-up feedback, and inspect the saved record + audit log on **History**.
