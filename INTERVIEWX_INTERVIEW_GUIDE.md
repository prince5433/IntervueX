# INTERVIEWX (IntervueX) — Interview Guide (Easy Hinglish, Code-Verified)

> Ye guide tumhare **actual repo code** padh ke bana hai. Jo cheez code me hai wahi "Hai" likha hai, jo nahi hai wahi "Nahi hai".
> Is project me tumne kaafi kuch **real** banaya hai (Stream video, Clerk auth, Prisma transaction, Deepgram + Gemini pipeline). Bas kuch resume numbers aur words ko sahi tarike se bolna seekhna hai.

---

## 0. SABSE PEHLE YE PADHO (Reality Check)

| Resume Claim | Code me kya hai? | Status |
|---|---|---|
| "Stream SDK (1080p + WebRTC)" | Stream Video SDK use hua hai ✅ (WebRTC Stream handle karta hai). **1080p** sirf call ki **recording quality** setting hai (`recording: { mode: "auto-on", quality: "1080p" }` in `actions/booking.js`). Live video resolution Stream/browser decide karta hai. | ✅ Hai, par wording dhyan se |
| "100+ real-time sessions/month" | Code me koi analytics / counter nahi hai. Ye number code se prove nahi hota. | ⚠️ Sirf tabhi bolo jab tumhare paas real usage data ho |
| "Role-based access for interviewers and candidates" | `UserRole` enum (UNASSIGNED / INTERVIEWEE / INTERVIEWER). Server actions me role check hota hai ✅ | ✅ Hai |
| "collaborating with stakeholders" | Code se koi evidence nahi | ⚠️ Honest context batao (niche section 7) |
| "PostgreSQL with Supabase and Prisma" | PostgreSQL + Prisma ✅. README me Supabase likha hai, par `schema.prisma` ke comment me "Neon hosted" likha hai — **confirm karo tum actually kaunsa use kar rahe ho** | ⚠️ Confirm karo |
| "authoring RESTful APIs" | App mostly **Next.js Server Actions** use karta hai. Sirf **2 API route handlers** hain: `POST /api/webhooks/stream` aur `GET /api/recordings/[callId]` | ⚠️ "Server Actions + API routes" bolna zyada accurate hai |
| "complex scheduling and availability" | Interviewer ka **ek daily time window** (ek Availability row). Slots frontend me **2-minute** ke bante hain, agle **7 din** ke liye. Conflict check transaction ke andar hai. Timezone ka alag logic nahi hai | ⚠️ "Complex" bada word hai — "slot-based scheduling" safe hai |
| "credit-based transaction system" | Credits, ledger (`CreditTransaction`), Prisma `$transaction` ✅. Par refund/cancel logic **nahi hai** | ✅ Hai (gaps ke saath) |
| "Gemini AI to parse transcripts, auto-generate evaluation reports" | ✅ Gemini (`gemini-2.5-flash-lite`) + **Deepgram** (transcription, diarization). Resume me Deepgram nahi hai — add kar sakte ho | ✅ Hai |
| "automating 80% of manual review" | Koi measurement / calculation code me nahi | ❌ Defend karna mushkil |

### Resume ke liye honest suggestions (minimal changes)
- "100+ sessions/month" → agar real data nahi hai to **"supporting real-time video sessions"** likho (number hata do).
- "RESTful APIs" → **"Server Actions and API routes"** (ATS ke liye "REST APIs" bhi rakh sakte ho agar comfortable ho, par interview me sach batao).
- "80%" → hata do, ya **"automating post-interview feedback generation"** likho.
- "stakeholders" → agar solo/personal project hai to **"role-based flows for interviewers and candidates"** bas.
- Skills me **Deepgram, Clerk, Arcjet** add kar sakte ho — ye code me hain.

> ⚠️ Ek chhoti baat: `SLOT_DURATION_MINUTES = 2` code me hai (`SlotPicker.jsx`). Ye testing value lagti hai. Demo/interview se pehle 30 ya 45 kar do, warna "mock interview 2 minute ka?" sawal aayega.

---

## 1. Project Overview & Pitch

### Problem
Mock interview practice ke liye real experts dhoondhna mushkil hai, scheduling messy hoti hai, aur interview ke baad **structured feedback** milta nahi.

### InterviewX ka idea
Candidate (INTERVIEWEE) experts (INTERVIEWER) ko browse karta hai → slot book karta hai (credits se) → Stream video call me interview hota hai (recording + transcription auto) → call ke baad AI (Deepgram + Gemini) ek **structured feedback report** bana deta hai. Interviewer ko earnings milte hain aur wo withdrawal request kar sakta hai.

### 🎤 30-Second Pitch
**Hinglish:** "InterviewX ek Next.js full-stack platform hai jaha candidates mock interviews book kar sakte hain. Clerk se auth aur role-based flow hai, Stream SDK se video call hoti hai, aur credits ke saath booking Prisma transaction me hoti hai. Call ke baad recording ko Deepgram se transcribe karke Gemini se structured feedback report banti hai."

**English:** "InterviewX is a Next.js platform for mock interviews. It uses Clerk for authentication and role-based flows, Stream for video calls, and a credit system with Prisma transactions for bookings. After each call, the recording is transcribed with Deepgram and Gemini generates a structured feedback report."

### 🎤 2-Minute Pitch
1. **Problem:** Mock interviews arrange karna + feedback ka na milna.
2. **Roles:** Interviewee (credits kharchta hai), Interviewer (slots set karta hai, earn karta hai).
3. **Booking:** Interviewer ek daily availability window set karta hai → slots generate hote hain → interviewee book karta hai → ek **atomic DB transaction** me booking + credit deduction + earning hoti hai.
4. **Call:** Booking ke time Stream call pehle se create hoti hai (recording + transcription auto-on). `/call/[callId]` page pe server participant verify karke **short-lived Stream token** deta hai.
5. **Feedback:** Stream webhook → recording URL → Deepgram transcript → Gemini → structured JSON → `Feedback` table + booking `COMPLETED`.
6. **Extras:** Arcjet rate limiting, Clerk plans (free/starter/pro) se monthly credits, payout request + Resend email, AI question generator interviewer ke liye.
7. **Honest next steps:** Webhook signature verification, background queue, refund/cancel flow, stronger double-booking protection.

### 🧠 Real-life Analogy
**Coaching institute + doctor appointment:** Teacher (interviewer) apna time slot dikhata hai. Student (candidate) coupons (credits) se slot book karta hai. Class ho jaane ke baad ek **AI assistant class ki recording sun ke report card** bana deta hai.

---

## 2. Architecture (Easy Diagrams)

### 2.1 Bade Picture me

```
  ┌───────────────────────────── BROWSER ─────────────────────────────┐
  │  Next.js (React 19, App Router)  +  Stream Video React SDK        │
  └───────────────┬───────────────────────────────┬──────────────────┘
                  │ Server Actions / Server Components │ WebRTC (video/audio)
                  ▼                                   ▼
  ┌──────────────────────────────────┐        ┌────────────────────┐
  │   NEXT.JS SERVER (Vercel)        │        │   STREAM (SFU)     │
  │  middleware.js  → Clerk login    │◀───────│ call, recording,   │
  │  actions/*      → business logic │ webhook│ transcription      │
  │  app/api/*      → webhook + rec. │        └────────────────────┘
  └───┬────────┬──────────┬─────────┘
      │        │          │
      ▼        ▼          ▼
 ┌────────┐ ┌────────┐ ┌─────────────────────────────┐
 │ Clerk  │ │ Arcjet │ │ PostgreSQL (via Prisma +pg) │
 │ auth + │ │ rate   │ │ users, availability,        │
 │ plans  │ │ limit  │ │ bookings, feedback,         │
 └────────┘ └────────┘ │ credit_transactions, payouts│
                       └─────────────────────────────┘
      After call:   Deepgram (transcript)  →  Gemini (feedback JSON)  →  DB
      Extras:       Resend (payout email)
```

**Ek line me:** *Next.js (UI + server actions) → Clerk (kaun hai) → Postgres (data) → Stream (video) → Deepgram + Gemini (feedback).*

### 2.2 Flow 1 — Login + Role Setup

```
User Clerk se sign-in/sign-up karta hai
        │
        ▼
Header (server component) → checkUser()
        ├─ DB me user nahi? → naya row banao (role = UNASSIGNED) + plan ke hisaab se credits
        └─ user hai? → monthly credit allocation check
        ▼
RoleRedirect: role UNASSIGNED hai? → /onboarding pe bhejo
        ▼
Onboarding form: role chuno
   ├─ INTERVIEWEE → bas role save
   └─ INTERVIEWER → title, company, experience, bio, categories bhi mandatory
        ▼
completeOnboarding() (server action) → DB me role save
        ▼
Interviewer → /dashboard (availability set kare)   |   Interviewee → /explore
```

### 2.3 Flow 2 — Slot Booking + Credit Deduction

```
Interviewee, interviewer ka profile kholta hai
        │
        ▼
getInterviewerProfile(): availability window + already SCHEDULED bookings
        │
        ▼
Frontend (generateSlots): window ko 2-min slots me todta hai, booked slots hide, agle 7 din
        │
        ▼
"Confirm Booking" → bookSlot() server action
   1. Clerk se user verify
   2. Arcjet rate limit (5 burst, 2/hour refill)
   3. Role check → sirf INTERVIEWEE
   4. Credits kaafi hain? (credits >= creditRate)
   5. Stream call + users create (recording + transcription auto-on)
   6. db.$transaction:
        ├─ same interviewer ka overlapping SCHEDULED booking hai? → error
        ├─ Booking row create
        ├─ CreditTransaction (-credits) ledger
        ├─ Interviewee.credits  − credits
        └─ Interviewer.creditBalance + credits
   7. Pages revalidate → success + streamCallId
```

### 2.4 Flow 3 — Live Video Call

```
/call/[callId] khulta hai (server component)
        │
        ▼
getCallData(callId)
   ├─ Clerk user nahi? → "/" pe redirect
   ├─ booking nahi mili (streamCallId) → 404
   ├─ user na interviewer, na interviewee → Forbidden → "/" pe redirect
   └─ sahi user → Stream token (1 ghante valid) generate (server pe, secret key se)
        ▼
CallRoom (client): StreamVideoClient(token) → call.join({create:false})
        ▼
CallUI: video (SpeakerLayout) + controls + chat pane
        └─ Interviewer ko AI Questions panel bhi dikhta hai
        ▼
Pehla participant join → recording + transcription auto start
Leave → /dashboard (interviewer) ya /appointments (interviewee)
```

### 2.5 Flow 4 — Post-Interview AI Feedback

```
Call khatam → Stream webhook: POST /api/webhooks/stream
        │
        ├─ event "call.recording_ready"
        │      ├─ booking.recordingUrl save
        │      ├─ feedback pehle se hai? → skip
        │      └─ Deepgram (nova-3, diarize) → "Speaker A: ... Speaker B: ..."
        │             └─ generateAndPersistFeedback()
        │
        └─ event "call.transcription_ready"  (fallback)
               └─ Stream ka transcript (speakers known) → generateAndPersistFeedback()

generateAndPersistFeedback():
   Gemini prompt (JSON only) → text se ``` fences hatao → JSON.parse
        ├─ parse fail → "parse-error" (kuch save nahi)
        └─ parse ok → ek $transaction me:
               Feedback upsert  +  Booking.status = COMPLETED  +  BOOKING_EARNING ledger row
```

### 2.6 Codebase Mental Map

| Folder / File | Kaam (1 line) |
|---|---|
| `middleware.js` | Clerk middleware — /appointments, /explore, /dashboard, /onboarding pe login zaroori |
| `prisma/schema.prisma` | Poora DB blueprint (6 models, enums) |
| `lib/prisma.js` | Prisma client (pg Pool + PrismaPg adapter), dev me singleton |
| `lib/checkUser.js` | Clerk ↔ DB user sync + monthly credit allocation |
| `lib/arcjet.js` | Token-bucket rate limiter helper |
| `lib/feedbackPipeline.js` | Deepgram transcript + Gemini feedback + DB save |
| `lib/helpers.js` | `generateSlots`, date helpers |
| `actions/booking.js` | Interviewer profile fetch + `bookSlot` (main transaction) |
| `actions/call.js` | Participant check + Stream token |
| `actions/dashboard.js` | Availability, stats, appointments, withdrawal request (+ Resend email) |
| `actions/payout.js` | Admin payout approve (password based) |
| `actions/onboarding.js` | Role + interviewer profile save |
| `actions/aiQuestions.jsx` | Gemini se category-wise interview questions |
| `app/api/webhooks/stream/route.js` | Stream webhook — feedback pipeline trigger |
| `app/api/recordings/[callId]/route.js` | Recording URL access (participant + plan check) |
| `app/(main)/...` | Pages: explore, interviewers/[id], call/[callId], dashboard, appointments, onboarding, payout/[id] |
| `components/RoleRedirect.jsx` | Client-side role-based route redirect |
| `scripts/backfill-feedback.js` | Missed-webhook bookings ke liye manual feedback generation |

---

## 3. Database Schema & APIs

### 3.1 Tables (Prisma + PostgreSQL)

| Model | Key fields | Notes |
|---|---|---|
| **User** | id (uuid), clerkUserId (unique), email (unique), role, credits, currentPlan, creditsLastAllocatedAt, creditBalance, creditRate, title/company/yearsExp/bio/categories | Dono roles ek hi table me; role-specific fields null rehte hain |
| **Availability** | interviewerId, startTime, endTime, status | Index: `(interviewerId, startTime)`. Cascade delete |
| **Booking** | intervieweeId, interviewerId, startTime, endTime, status, creditsCharged, streamCallId (**unique**), recordingUrl | Indexes: `(status, createdAt)`, `(interviewerId, status)`, `(intervieweeId, status)` |
| **Feedback** | bookingId (**unique**, 1:1), summary, technical, communication, problemSolving, recommendation, strengths[], improvements[], overallRating, sessionRating?, sessionComment? | `sessionRating/sessionComment` schema me hain, code me abhi use nahi |
| **CreditTransaction** | userId, amount (+/-), type, bookingId? | Ledger / audit log |
| **Payout** | interviewerId, credits, platformFee, netAmount, paymentMethod, paymentDetail, status, processedAt | Indexes on status |

**Enums:** `UserRole`, `BookingStatus` (SCHEDULED / COMPLETED / CANCELLED), `AvailabilityStatus`, `PayoutStatus`, `InterviewCategory` (8), `FeedbackRating`, `TransactionType`.

> ⚠️ `CANCELLED` status, `CREDIT_PURCHASE` aur `ADMIN_ADJUSTMENT` transaction types enum me hain par **code me kahin use nahi hote** (cancel/refund flow nahi hai).

**ER Diagram (simple):**
```
 User (interviewer) 1 ───< Availability
 User (interviewee) 1 ───< Booking >─── 1 User (interviewer)
 Booking 1 ─── 0..1 Feedback
 Booking 1 ───< CreditTransaction >─── 1 User
 User (interviewer) 1 ───< Payout
```

### 3.2 "APIs" — Server Actions + 2 Route Handlers

Ye project mostly **Server Actions** use karta hai (Next.js ka built-in server function call, alag REST endpoint nahi).

| Type | Name | Kaam | Role / Auth | Errors (kaise dikhte hain) |
|---|---|---|---|---|
| Route | `POST /api/webhooks/stream` | Stream events (recording/transcription ready) | **Koi auth/signature check nahi** | Hamesha 200 return karta hai (errors log hote hain) |
| Route | `GET /api/recordings/[callId]` | Recording pe redirect | Login + participant; interviewee ko **Pro plan** chahiye | Redirect `/appointments?recording=<reason>` |
| Action | `completeOnboarding` | Role + profile | Login | Error throw |
| Action | `getInterviewers` | Explore list | Login | `[]` on error |
| Action | `getInterviewerProfile` | Profile + slots data | — | null / error |
| Action | `bookSlot` | Booking + credits | INTERVIEWEE | Error throw (insufficient credits, slot taken, rate limit) |
| Action | `getCallData` | Participant check + token | Participant | `{ error }` → redirect/404 |
| Action | `setAvailability` | Availability window | INTERVIEWER | Error throw |
| Action | `getInterviewerAppointments / Stats / WithdrawalHistory` | Dashboard data | Login | Error throw |
| Action | `requestWithdrawal` | Payout request | INTERVIEWER + rate limit | Error throw |
| Action | `approvePayout` | Admin approve | **Shared admin password** (login/role check nahi) | "Incorrect password" |
| Action | `getIntervieweeAppointments` | Appointments (recordingUrl sirf Pro ko) | Login | `[]` |
| Action | `generateInterviewQuestions` | Gemini Q&A | Login | Error throw |

### 3.3 Error Handling — kab kya hota hai

| Situation | Backend | Frontend |
|---|---|---|
| Credits kam | `"Insufficient credits. Please upgrade your plan."` | Error toast + upgrade prompt (UpgradeModal) |
| Slot already booked | `"This slot was just booked. Please pick another."` (transaction ke andar) | Error toast |
| Galat role | `"Only interviewees can book sessions"` / `"Forbidden"` | Error toast / redirect |
| Rate limit | `"Too many requests. Please try again later."` | Error toast |
| Stream call create fail | `"Failed to create video call"` — DB transaction start hi nahi hota | Error toast |
| Call pe koi aur user | `Forbidden` | Redirect `/` |
| Gemini JSON parse fail (feedback) | Log + `parse-error`, feedback save nahi | Report nahi dikhti (retry nahi hota) |
| Gemini JSON parse fail (questions) | `"Failed to parse AI response. Please try generating again."` | User dobara click kar sakta hai |
| Deepgram fail | Log; Stream transcript fallback ka wait | — |
| Resend email fail (payout) | Payout phir bhi ban jata hai, `emailSent=false` return | UI me status |

---

## 4. Feature-by-Feature Deep Dive

### 4.1 Authentication (Clerk) + User Sync
- Login/signup **Clerk** handle karta hai (sessions, OAuth, plans). Hum password store nahi karte.
- `middleware.js` sirf **login check** karta hai 4 route groups pe (`/appointments`, `/explore`, `/dashboard`, `/onboarding`). Bina login ke Clerk sign-in pe redirect.
- `checkUser()` (header me har request pe): Clerk user ko DB `User` se map karta hai; naya ho to row banata hai.
- 🧠 Analogy: Clerk = **gate ka guard** (kaun hai?), hamara DB = **register** (uska role, credits, history).

### 4.2 RBAC (Role-Based Access)
- 3 roles: `UNASSIGNED` → onboarding ke baad `INTERVIEWEE` ya `INTERVIEWER`.
- **Asli enforcement server pe** (server actions): `bookSlot` sirf INTERVIEWEE, `setAvailability` aur `requestWithdrawal` sirf INTERVIEWER, `getCallData` sirf participant.
- **Client-side UX layer:** `RoleRedirect` — interviewer `/appointments` nahi dekh sakta, interviewee `/dashboard` nahi dekh sakta, UNASSIGNED hamesha `/onboarding` pe.
- **Honest baat:** `RoleRedirect` client-side hai (UX), real security server actions me hai. Middleware sirf login check karta hai, role nahi. Admin ke liye alag role nahi — payout approve **shared password** se hota hai.

### 4.3 Scheduling & Availability
- Interviewer **ek daily time window** set karta hai (jaise 9:00–17:00). DB me ek `Availability` row (agar pehle se hai to update, nahi to create).
- Interviewee profile page pe `generateSlots()` (frontend) us window ko **2-minute** slots me todta hai, **agle 7 din** ke liye. Past slots aur already-booked slots hide.
- **Overlap check:** `existing.start < new.end AND existing.end > new.start` (classic interval overlap).
- Final conflict check server pe `bookSlot` ke transaction ke andar bhi hota hai (UI par bharosa nahi).
- **Timezone:** Alag timezone logic nahi hai — times browser local me dikhte hain, DB me `DateTime`. Cross-timezone/DST edge cases handle nahi.
- 🧠 Analogy: Doctor ka OPD timing board. Receptionist (code) us timing ko 15-min tokens me baant deta hai.

### 4.4 Credit System
- **Monthly credits (plan ke hisaab se):** free = 1, starter = 5, pro = 15. `checkUser` naye month pe ya plan change pe credits **rollover + add** karta hai.
- **Booking me:** interviewee ke credits ghatte hain (Prisma atomic `decrement`), interviewer ka `creditBalance` badhta hai, aur ledger row banti hai — sab **ek `$transaction`** me.
- **Payout:** 1 credit = $5; 20% platform fee; `requestWithdrawal` payout row banata hai aur `creditBalance` ghatata hai (ek transaction me). Admin password se approve karta hai.
- 🧠 Analogy: **Mobile recharge wallet** — recharge (monthly credits), call pe paisa katta hai (booking), aur ledger me har entry likhi jaati hai.
- **Known gaps (interview me khud batane layak):**
  1. Credit balance ka check **transaction se pehle** hota hai → do parallel requests me balance negative ja sakta hai.
  2. Interviewer ko credit **booking ke time** mil jata hai (creditBalance), jabki `BOOKING_EARNING` ledger row **call complete hone pe** banti hai → timing mismatch.
  3. Cancel/refund flow nahi hai.
  4. `shouldAllocateCredits` me `credits === 0` hone pe allocation dobara trigger ho jata hai → free user ke 0 credits hone par har request pe 1 credit mil sakta hai (bug jaisa behavior). Fix: sirf month/plan change pe allocate karo.

### 4.5 Stream Video (WebRTC)
- **WebRTC kya hai:** Browser-to-browser real-time audio/video. Alag se banana mushkil (signaling, STUN/TURN, scaling) — isliye **Stream SDK** use kiya.
- **Room create kab:** `bookSlot` me, booking ke waqt. Call ID = `mock_<timestamp>_<random>`. Call type `"default"`, dono users `host`.
- **Settings:** recording auto-on (1080p), transcription auto-on, screensharing enabled.
- **Token:** Server pe `generateUserToken` (1 ghanta valid), secret key (`STREAM_SECRET_KEY`) kabhi browser ko nahi jaati. Public key `NEXT_PUBLIC_STREAM_API_KEY` safe hai.
- **Join:** `join({ create: false })` — sirf pre-created call me join, naya room nahi.
- **Honest gaps:** call join ko slot time se restrict nahi kiya (koi bhi participant kabhi bhi join kar sakta hai); "no-show" detection nahi hai.

### 4.6 AI Feedback Pipeline
1. Stream webhook aata hai → booking `streamCallId` se dhoondhte hain.
2. **Primary path:** `call.recording_ready` → Deepgram `nova-3` se transcript (diarization = kaun bola, Speaker A/B).
3. **Fallback path:** `call.transcription_ready` → Stream ka transcript (speaker IDs pehchane hue).
4. Gemini (`gemini-2.5-flash-lite`) ko prompt: *"Respond ONLY with valid JSON"* + fixed fields (summary, technical, communication, problemSolving, recommendation, strengths[], improvements[], overallRating).
5. Response se markdown fences hatake `JSON.parse`; fail ho to `parse-error` (retry nahi).
6. Ek `$transaction`: Feedback upsert + Booking `COMPLETED` + earning ledger row.
- **Idempotency:** feedback pehle se ho to skip; `upsert` duplicate se bachata hai.
- **Backfill:** `scripts/backfill-feedback.js` missed-webhook wali bookings ke liye.
- **Gaps:** Webhook signature verify nahi hota; webhook handler ke andar hi Deepgram + Gemini chalte hain (slow, serverless timeout risk); hamesha 200 return hota hai (Stream retry nahi karega); Gemini output ka schema validation (Zod) nahi.
- 🧠 Analogy: Class ki recording → **typist** (Deepgram) likhta hai → **examiner** (Gemini) report card banata hai.

### 4.7 AI Question Generator
- Interviewer call ke dauraan category ke hisaab se 6 questions + answers generate kar sakta hai (Gemini). Category allowlist (`CATEGORY_PROMPTS`) se validate hoti hai taaki random prompt inject na ho.

### 4.8 Rate Limiting (Arcjet)
- **Token bucket:** bucket me tokens hote hain, har request 1 token leti hai, tokens dheere refill hote hain. Burst allow, abuse block.
- `bookSlot`: capacity 5, refill 2/hour. `requestWithdrawal`: capacity 6, refill 2/hour. User ID (Clerk) ke basis pe.
- **Dhyan:** README "Arcjet shields all routes" bolta hai, par `middleware.js` ke comment ke hisaab se Arcjet middleware se **hata diya** (Edge bundle 1MB Vercel free limit). Abhi rate limiting sirf in 2 actions me hai.

### 4.9 Payout Flow
- Interviewer withdrawal request karta hai → `Payout` row (PROCESSING) + balance minus → Resend se admin ko email (review link `/payout/[id]`).
- Admin us page pe shared password dalke approve karta hai → `PROCESSED`.
- ⚠️ Code me `RESEND_TEST_RECIPIENT` ka default ek **personal email** hardcode hai (`actions/dashboard.js`) — repo public karne se pehle hata do / env me daalo.

---

## 5. Tech Stack — "Why This Over That?"

### 5.1 Summary

| Layer | Use hua |
|---|---|
| Framework | Next.js 16 (App Router), React 19 |
| Styling/UI | Tailwind CSS 4, Radix UI, shadcn-style components, motion |
| Auth | Clerk (plans/billing bhi) |
| DB | PostgreSQL (README: Supabase) + Prisma 7 (`@prisma/adapter-pg`, `pg`) |
| Video | Stream (`@stream-io/video-react-sdk`, `@stream-io/node-sdk`), stream-chat |
| AI | Gemini (`@google/generative-ai`), Deepgram (`@deepgram/sdk`) |
| Security | Arcjet (rate limit) |
| Email | Resend + React Email |

### 5.2 Comparison Tables

**Next.js vs separate React + Express**

| | Next.js (chosen) | React + Express |
|---|---|---|
| Setup | Ek project, frontend+backend | Do alag projects |
| Backend calls | Server Actions (direct function call) | REST endpoints + axios |
| Deploy | Vercel pe easy | Do deployments |
| SEO / SSR | Built-in | Extra setup |

🎤 *"Ek hi codebase me UI + server logic chahiye tha, Server Actions se boilerplate kam hua, Vercel pe deploy easy."*

**PostgreSQL vs MongoDB**

| | PostgreSQL (chosen) | MongoDB |
|---|---|---|
| Transactions | Strong ACID | Possible par relational jitna natural nahi |
| Relations | Foreign keys, joins | Manual refs |
| Credits/ledger | Perfect fit | Riskier |

🎤 *"Booking + credits + ledger ko ACID transaction chahiye, aur data relational hai — isliye PostgreSQL."*

**Prisma vs raw SQL / Drizzle / TypeORM**

| | Prisma (chosen) | Raw SQL | Drizzle/TypeORM |
|---|---|---|---|
| Type safety | Auto-generated | Manual | Good |
| Migrations | Built-in | Manual | Built-in |
| Learning | Easy | SQL expertise | Medium |

🎤 *"Type-safe queries aur migrations out-of-the-box; schema ek file me samajh aata hai."*

**Stream vs raw WebRTC vs Agora/Twilio**

| | Stream (chosen) | Raw WebRTC | Agora / Twilio |
|---|---|---|---|
| Effort | SDK + token | STUN/TURN/SFU khud | SDK |
| Recording / transcription | Built-in settings + webhooks | Khud banao | Alag setup |
| Chat | stream-chat bhi available | Khud | Alag |

🎤 *"Raw WebRTC me signaling/TURN/scaling khud sambhalna padta; Stream me recording, transcription aur webhooks mil gaye — fast delivery."*

**Gemini vs OpenAI vs open-source**

| | Gemini Flash-Lite (chosen) | OpenAI GPT | Open-source |
|---|---|---|---|
| Cost/speed | Sasta + fast | Costlier | Hosting khud |
| Structured JSON task | Kaafi | Kaafi | Setup heavy |

🎤 *"Transcript summarization jaise structured task ke liye Flash-Lite fast aur cost-effective tha; free tier se start kiya."* (Agar free tier nahi use kiya to ye line mat bolo.)

**Clerk vs custom JWT auth**
🎤 *"Auth khud banana security risk hai; Clerk ne sessions, OAuth aur subscription plans de diye, to focus core features pe raha."*

**Deepgram + Stream transcript dono kyu?**
🎤 *"Deepgram diarization ke saath accurate transcript deta hai, Stream ka transcript fallback hai agar Deepgram fail ho."*

---

## 6. Deployment, Config, Testing

### 6.1 Environment Variables (README + code)

| Variable | Kaam |
|---|---|
| `DATABASE_URL` | Pooled connection (app runtime) |
| `DIRECT_URL` | Direct connection (Prisma migrations) |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk |
| `NEXT_PUBLIC_STREAM_API_KEY`, `STREAM_SECRET_KEY` | Stream (secret sirf server) |
| `GEMINI_API_KEY`, `DEEPGRAM_API_KEY` | AI |
| `ARCJET_KEY` | Rate limiting |
| `RESEND_API_KEY` (+ `RESEND_FROM`, `RESEND_TEST_RECIPIENT`) | Emails |
| `ADMIN_PAYOUT_PASSWORD` | Payout approve |
| `NEXT_PUBLIC_APP_URL` | Links (recording redirect, payout review URL) |

- `.env*` `.gitignore` me hai ✅.
- **Hosting:** README me Vercel recommended hai; repo me `vercel.json` nahi hai. Tumne actually jaha deploy kiya wahi bolo.
- **Webhook setup:** Stream dashboard me webhook URL `https://<domain>/api/webhooks/stream` dena padta hai. Local testing ke liye tunnel (ngrok) chahiye — backfill script ke comment me bhi ngrok/webhook down ka zikr hai.
- **Prisma:** `postinstall` me `prisma generate`; generated client `lib/generated/prisma` (gitignored). Prisma client dev me `globalThis` singleton (hot reload pe connections na badhein).
- **Auth/session security:** Clerk sessions; Stream token server-generated & 1h expiry; Stream secret kabhi client ko nahi.

### 6.2 Testing — repo me automated tests nahi hain
Honest answer: *"Maine manual end-to-end testing kiya; automated tests (Vitest/Jest + Playwright) roadmap pe hain."*

**Manual Test Checklist:**

| # | Test | Expected |
|---|---|---|
| 1 | Bina login `/dashboard` kholo | Clerk sign-in redirect |
| 2 | Interviewer se `bookSlot` try | "Only interviewees can book" |
| 3 | Credits 0 pe book karo | Insufficient credits |
| 4 | Same slot do browsers/accounts se book karo | Ek success, doosra "just booked" |
| 5 | Booking ke baad DB check | Booking + ledger row + dono balances sahi |
| 6 | Kisi aur user ke account se `/call/<id>` kholo | Redirect (Forbidden) |
| 7 | Call me join, leave, dobara join | Reconnect ho |
| 8 | Call ke baad webhook | Feedback row + booking COMPLETED |
| 9 | Gemini ko garbage/empty transcript | Parse error handle, crash nahi |
| 10 | Bohot baar bookSlot spam | Rate limit message |

> Double booking aur credit race ko **properly** test karne ke liye parallel requests ka script chahiye (Promise.all / k6). Ye abhi nahi bana — isko "next step" bolo.

---

## 7. Resume Points — Defense Guide

### Bullet 1
> *"Developed a full-stack web application supporting 100+ real-time video sessions/month via Stream SDK (1080p + WebRTC), collaborating with stakeholders to deliver role-based access for interviewers and candidates."*

| Keyword | Code reality | Safe jawab |
|---|---|---|
| Full-stack | ✅ Next.js UI + server actions + Postgres | Confidently |
| Stream SDK + WebRTC | ✅ | "Stream WebRTC handle karta hai; token server-side generate hota hai" |
| 1080p | Recording quality setting | "Recording 1080p pe configure ki hai; live quality Stream adaptive bitrate se manage hoti hai" |
| 100+ sessions/month | Code me nahi | Niche dekho |
| Role-based access | ✅ (server checks + client redirect) | Section 4.2 |
| Stakeholders | Code se nahi | Niche dekho |

**"100+ sessions/month kaise support/estimate kiya?"**
- Agar real usage hua: *"Itne sessions hue / ye numbers Stream dashboard + DB se aaye."* (data dikha sako to hi)
- Agar nahi hua: *"Ye capacity-level claim tha — architecture me Stream SFU scale handle karta hai aur DB indexed hai; maine load test nahi kiya. Real usage numbers nahi hain."* Resume me "supporting" ki jagah neutral wording rakh lo.

**"Stakeholders ke saath collaborate karne ka matlab?"**
- Sach batao: kis se feedback liya (dost/mentor/test users/classmates). Agar koi nahi tha to resume se ye phrase hata do. Interview me: *"Friends se feedback leke role flows aur booking UX improve kiya."* — **sirf agar sach ho.**

### Bullet 2
> *"Architected a scalable PostgreSQL database with Supabase and Prisma, authoring RESTful APIs that managed complex scheduling, availability, and a credit-based transaction system."*

| Keyword | Code reality | Safe jawab |
|---|---|---|
| PostgreSQL + Prisma | ✅ 6 models, indexes, migrations | Confidently |
| Supabase | README me hai, schema comment me Neon | **Jo use kiya wahi bolo** |
| Scalable | Indexes hain, connection pooling (pooled + direct URL) | "Indexed queries + pooled connections; load test nahi kiya" |
| RESTful APIs | Server Actions + 2 route handlers | "Server Actions aur API routes — REST-style endpoints sirf webhook/recordings" |
| Complex scheduling | Ek daily window + slots | "Slot-based scheduling with overlap check inside a transaction" |
| Credit transactions | ✅ `$transaction` + ledger | Section 4.4 |

**"Credit kat gaya par booking fail ho gayi to?"**
> "Booking, ledger row, credit deduction aur interviewer earning — sab ek `db.$transaction` me hain, to koi bhi step fail ho to poora rollback hota hai; credit nahi katega. Stream call pehle create hoti hai, to agar wo fail ho to transaction shuru hi nahi hota. Ulta case (transaction fail par Stream call bachi reh jaana) me ek unused call reh jati hai — harmless hai, par cleanup next step hai."

**"Credit check race condition?"**
> "Haan, balance check transaction se pehle hai, to parallel requests me negative balance ho sakta hai. Fix: transaction ke andar conditional update (`updateMany where credits >= n`) ya `SELECT FOR UPDATE`/Serializable isolation."

### Bullet 3
> *"Integrated an AI feedback system using Gemini AI to parse interview transcripts and auto-generate evaluation reports, automating 80% of manual review workflows."*

| Keyword | Code reality | Safe jawab |
|---|---|---|
| Gemini | ✅ `gemini-2.5-flash-lite` | Confidently |
| Parse transcripts | ✅ Deepgram (diarized) / Stream transcript | Deepgram bhi mention karo — plus point |
| Auto-generate reports | ✅ structured JSON → Feedback table | Confidently |
| "80% automation" | Koi measurement nahi | Niche dekho |

**"80% manual review automation kaise calculate kiya?"**
> "Ye precise measurement nahi tha — ye estimate tha ki structured feedback ka bada hissa (summary, ratings, strengths/improvements) AI draft karta hai. Formal comparison nahi kiya, isliye main isko 'automates feedback drafting' bolna prefer karta hoon."
> ⚠️ **Recommendation:** resume se 80% hata do.

---

## 8. Technical Challenges (STAR)

> Inme se wahi bolo jo tumne **actually face kiya**. Ye code ke signals pe based hain.

### Challenge 1 — Booking me consistency (credits + booking + ledger)
- **Challenge:** Ek booking me 4 changes hote hain (booking row, ledger, interviewee credits, interviewer earning). Beech me fail hua to wallet out-of-sync.
- **Approach:** Alag alag queries.
- **Problem:** Partial failure = paise kate par booking nahi.
- **Solution:** `db.$transaction` (`actions/booking.js`), Prisma atomic `decrement/increment`, conflict check bhi transaction ke andar.
- **Seekha:** Multi-step money-like operations ACID me hi hone chahiye. (Aur ye bhi: credit *check* bhi transaction ke andar hona chahiye — known gap.)

### Challenge 2 — Stream call lifecycle ordering
- **Challenge:** Call room aur DB booking ek dusre pe depend karte hain.
- **Solution:** Pehle Stream call create (`getOrCreate`), phir DB transaction — taaki Stream fail ho to DB me orphan booking na bane. `streamCallId` DB me `@unique`, aur call page us ID se booking dhoondta hai.
- **Seekha:** External service + DB ka order sochna padta hai; cleanup/compensation plan chahiye.

### Challenge 3 — Secure call access (token + participant check)
- **Challenge:** Call URL guess karke koi aur join na kar paye.
- **Solution:** `getCallData` (`actions/call.js`) booking se interviewer/interviewee compare karta hai; token server pe, 1h expiry, secret key client ko nahi.
- **Seekha:** URL secret nahi hota; authorization hamesha server pe verify karo.

### Challenge 4 — Reliable post-call AI pipeline
- **Challenge:** Transcript kabhi Stream se aata hai, kabhi Deepgram se; webhook miss bhi ho sakta hai.
- **Solution:** Dual path (Deepgram primary, Stream transcript fallback), idempotency check (feedback exists → skip, `upsert`), aur `scripts/backfill-feedback.js` missed webhooks ke liye.
- **Seekha:** Webhooks unreliable hote hain — idempotency + backfill ka plan rakho.

### Challenge 5 — Gemini ka JSON output
- **Challenge:** LLM kabhi markdown/backticks ke saath JSON deta hai.
- **Solution:** Prompt me "ONLY valid JSON, no markdown", response se fences strip, `JSON.parse` try/catch, fail ho to graceful return.
- **Seekha:** LLM output pe bharosa mat karo — validate karo. Next: Zod schema + retry + Gemini ka JSON mode.

### Challenge 6 — Arcjet vs Vercel Edge size limit
- **Challenge:** Arcjet middleware me daalne se Edge bundle ~1.1MB ho gaya (Vercel free limit 1MB) — `middleware.js` ke comment me documented.
- **Solution:** Middleware me sirf Clerk rakha; rate limiting Node.js server actions (`bookSlot`, `requestWithdrawal`) me move ki.
- **Seekha:** Edge runtime ki limits hoti hain; security layers ko sahi jagah rakhna padta hai. (Trade-off: ab sab routes protected nahi.)

---

## 9. Edge Cases & "Grill" Scenarios

### 9.1 Double Booking / Race Condition
- **Abhi:** Conflict check `$transaction` ke andar hai, par Postgres ka default isolation (READ COMMITTED) hai aur DB pe koi unique/exclusion constraint nahi. Do transactions same millisecond pe dono "no conflict" dekh sakte hain → rare double booking possible.
- **Fix:** (a) Slot-level unique constraint (`interviewerId + startTime`), ya Postgres exclusion constraint on time range, (b) Serializable isolation + retry, (c) interviewer row pe `SELECT ... FOR UPDATE`.
- 🧠 Analogy: Do log ek saath last cinema seat pe tick karte hain — seat pe "lock" ya unique ticket number chahiye.

### 9.2 Credit Consistency
- Booking ke andar sab atomic hai → rollback safe.
- Stream call pehle bani hui hai → transaction fail ho to unused call reh jati hai (harmless).
- **Gap:** cancel/refund flow nahi; credit check transaction ke bahar.

### 9.3 Network Drop mid-call
- Stream SDK reconnect handle karta hai; user dobara join kar sakta hai (token 1 ghante valid).
- Recording/transcript call state pe depend karte hain; incomplete transcript ka bhi Gemini report ban jayegi (quality kam). **Gap:** minimum transcript length check nahi.

### 9.4 AI Failure / Rate Limits / Hallucination
- Malformed JSON → `parse-error`, feedback save nahi, **retry nahi** (backfill script se manually dobara).
- Timeout/rate limit → exception catch hota hai; webhook phir bhi 200 return karta hai (Stream retry nahi karega).
- Hallucination: transcript-grounded prompt, par fact-check nahi. Fix: rubric-based prompt, schema validation (Zod), retries/backoff, queue.

### 9.5 Webhook Security
- **Gap:** `/api/webhooks/stream` pe signature verification nahi — koi fake POST bhej sakta hai (jaise fake recording URL). Fix: Stream ka `x-signature` verify karo, aur recording URL ko trusted domain tak limit karo.

### 9.6 Scalability — 100 → 10,000 sessions/month
Sabse pehle kya toot'ega:
1. **Webhook handler** — Deepgram + Gemini request ke andar chalte hain (serverless timeout) → background queue (Inngest/BullMQ/QStash).
2. **AI cost/rate limits** — Gemini/Deepgram quotas → queue + retries.
3. **Stream cost** — recordings/minutes ka bill.
4. **DB connections** — serverless pe pooling zaroori (pooled `DATABASE_URL` pehle se hai).
5. **Header me `checkUser()` har request pe** — DB hit; caching/optimize.

---

## 10. Future Improvements

| Area | Abhi ka gap | Upgrade |
|---|---|---|
| Double booking | Transaction hai par DB constraint nahi | Unique/exclusion constraint + Serializable/`FOR UPDATE` |
| Credit race | Check transaction ke bahar | Conditional update / lock |
| Idempotency | Retry pe duplicate booking possible | Idempotency key per booking request |
| Refund/cancel | Flow nahi | Cancel action + refund ledger + policy |
| Earnings timing | Balance booking pe, ledger completion pe | Earning ko completion pe hi credit karo |
| Free credit bug | `credits === 0` pe re-allocation | Sirf month/plan change pe allocate |
| Webhook | No signature, sync heavy work, always 200 | Signature verify + queue + proper status codes |
| AI output | Plain JSON.parse | Zod schema, retries, JSON mode |
| Admin | Shared password | Proper ADMIN role (RBAC) + audit |
| Rate limit | Sirf 2 actions | Middleware-level protection (size-friendly) |
| Scheduling | Single window, 2-min slots, no timezone | Multiple windows, configurable duration, explicit timezone |
| Call access | Time window enforce nahi | Join sirf slot time ke aas-paas; no-show detection via webhook |
| Tests | Nahi | Vitest + Playwright + concurrency tests |
| Video UX | Chat + screenshare | Live code editor / whiteboard |

### ⭐ Interview se pehle (quick wins, 1–2 din)
1. `SLOT_DURATION_MINUTES` 2 → 30/45.
2. Personal email hardcode hatao (`actions/dashboard.js`).
3. `checkUser` ka `credits === 0` bug fix.
4. Webhook pe signature verify add karo.
5. Credit check ko transaction ke andar conditional update me move karo.

---

## 11. Top 30 Interview Questions + Easy Answers

### Category A — Architecture, Next.js & RBAC (7)

**Q1. InterviewX kya hai?**
Mock interview platform — candidate expert ka slot credits se book karta hai, Stream video call hoti hai, aur AI se feedback report banti hai.

**Q2. Architecture samjhao.**
Next.js (UI + Server Actions) → Clerk auth → Prisma + PostgreSQL → Stream video → webhook se Deepgram + Gemini pipeline. Rate limiting Arcjet se.

**Q3. Server Actions kya hain? REST kyu nahi?**
Next.js ka feature jisme client se server function directly call hota hai. Boilerplate kam, type-safe. Webhook jaise external callers ke liye API route handler use kiya.

**Q4. Auth kaise kiya?**
Clerk — login/OAuth/sessions. `middleware.js` login check karta hai, aur `checkUser` Clerk user ko apne DB user se sync karta hai.

**Q5. RBAC kaise implement kiya?**
`UserRole` enum. Asli checks server actions me (book sirf INTERVIEWEE, availability/withdrawal sirf INTERVIEWER, call sirf participants). Client me `RoleRedirect` UX ke liye.

**Q6. Client-side redirect se security ho jati hai?**
Nahi, wo sirf UX hai. Real enforcement server pe hai — bina uske koi bhi action call kar sakta hai.

**Q7. Admin kaise handle hota hai?**
Alag admin role nahi; payout approve shared password se hota hai. Production me proper ADMIN role chahiye.

### Category B — PostgreSQL, Prisma, Scheduling & Credits (8)

**Q8. PostgreSQL kyu, MongoDB kyu nahi?**
Booking + credits + ledger ko ACID transactions aur relations chahiye — Postgres natural fit.

**Q9. Schema me kitne models?**
6 — User, Availability, Booking, Feedback, CreditTransaction, Payout. Feedback Booking se 1:1.

**Q10. Indexes kaun se lagaye?**
Booking pe `(interviewerId, status)`, `(intervieweeId, status)`, `(status, createdAt)`; Availability pe `(interviewerId, startTime)`; Payout pe status wale. `streamCallId` aur `clerkUserId` unique.

**Q11. Slots kaise calculate hote hain?**
Interviewer ek daily window set karta hai; frontend `generateSlots` usse fixed-duration slots me todta hai, past aur booked (overlap) slots hide karta hai, agle 7 din ke liye.

**Q12. Overlap kaise detect karte ho?**
`existing.start < new.end` aur `existing.end > new.start` — dono true ho to overlap.

**Q13. Booking transaction me kya hota hai?**
Conflict check, booking create, ledger row, interviewee credits decrement, interviewer balance increment — sab atomic.

**Q14. Do log same slot book karein to?**
Transaction me conflict check hai, par DB constraint nahi — rare race possible hai. Fix: unique/exclusion constraint ya Serializable isolation + retry.

**Q15. Credits negative ho sakte hain?**
Credit check transaction se pehle hai, to parallel requests me possible hai. Fix: transaction ke andar conditional update (`credits >= n`) ya row lock.

### Category C — Stream (WebRTC) & Gemini Pipeline (8)

**Q16. WebRTC kya hai?**
Browsers ke beech real-time audio/video ka standard. Signaling, STUN/TURN aur scaling mushkil hote hain, isliye Stream SDK.

**Q17. Stream kyu, raw WebRTC kyu nahi?**
Raw me TURN/SFU/recording khud banana padta. Stream se recording, transcription, webhooks aur chat mil gaye.

**Q18. Stream token kaise generate hota hai?**
Server action `getCallData` me `generateUserToken` (1 ghanta), secret key se. Secret kabhi client ko nahi jati.

**Q19. Call me koi aur join kar sakta hai?**
Nahi — page pe server booking ke interviewer/interviewee se user compare karta hai; baaki ko redirect. (Gap: time window enforce nahi.)

**Q20. 1080p kaise?**
Call create karte time recording quality 1080p set ki hai; live video Stream adaptive bitrate se chalta hai.

**Q21. AI feedback pipeline samjhao.**
Stream webhook → recording URL → Deepgram diarized transcript → Gemini JSON prompt → parse → Feedback save + booking COMPLETED (ek transaction).

**Q22. Gemini ka JSON galat aaya to?**
Fences strip karke parse karte hain; fail ho to `parse-error` log karke return — retry nahi. Next: Zod validation + retry/backoff.

**Q23. Webhook miss ho jaye to?**
Backfill script (`scripts/backfill-feedback.js`) un bookings ke liye pipeline manually chalata hai. Better: signature verify, queue, aur proper status codes taaki Stream retry kare.

### Category D — Challenges, Resume Grilling & Future (7)

**Q24. Sabse bada challenge?**
Booking ke multi-step operation ko consistent rakhna (credits + booking + ledger) — `$transaction` se solve kiya; baad me pata chala ki credit check bhi andar hona chahiye.

**Q25. 100+ sessions/month ka proof?**
*(Honest)* Real usage data ho to wahi dikhao; nahi to: "capacity-level claim tha, load test nahi kiya."

**Q26. 80% automation kaise nikala?**
Precise measurement nahi, estimate tha. Isliye ab "automates feedback drafting" bolta hoon.

**Q27. Zero downtime / scale kaise karoge?**
Pehle webhook ka heavy kaam queue me, AI/Stream quotas manage, DB pooling, caching. Stateless Next.js serverless horizontally scale hota hai.

**Q28. Security gaps kaun se hain?**
Webhook signature missing, shared admin password, sirf 2 actions pe rate limit, credit race. Plan: signature verify, ADMIN role, broader rate limiting, conditional updates.

**Q29. Agar time hota to kya add karte?**
Refund/cancel, no-show detection, DB-level double-booking protection, queue for AI, tests, aur live code editor.

**Q30. Is project se kya seekha?**
External services (Stream, Gemini, webhooks) ke saath failure handling, idempotency aur transactions ka importance; aur resume me sirf wahi claim karo jo prove kar sako.

---

## 12. 5-Minute Pre-Interview Cheat Sheet

### Key Numbers
| Cheez | Value |
|---|---|
| Models | 6 (User, Availability, Booking, Feedback, CreditTransaction, Payout) |
| Roles | UNASSIGNED / INTERVIEWEE / INTERVIEWER |
| Plan credits | free 1, starter 5, pro 15 |
| Slot duration (code) | 2 min (change karo) |
| Booking window | agle 7 din |
| Stream token | 1 hour |
| Rate limit | book: 5 burst + 2/hr; withdraw: 6 burst + 2/hr |
| Payout | $5/credit, 20% fee |
| Gemini model | gemini-2.5-flash-lite |
| Deepgram model | nova-3 (diarize) |

### Flow 5 bullets me
1. Clerk login → `checkUser` DB sync → onboarding (role).
2. Interviewer availability window set; interviewee slot chunta hai.
3. `bookSlot`: rate limit → role/credits → Stream call → `$transaction` (booking + ledger + balances).
4. `/call/[callId]`: participant check → 1h Stream token → WebRTC call (auto record + transcribe).
5. Webhook → Deepgram → Gemini JSON → Feedback + COMPLETED.

### Stack Summary
Next.js 16 + React 19 | Clerk | PostgreSQL + Prisma 7 | Stream | Gemini + Deepgram | Arcjet | Resend

### Top 3 Challenges (1 line each)
1. Booking + credits ko atomic transaction me rakhna.
2. Stream call + DB ordering aur secure token/participant check.
3. Unreliable webhook + LLM JSON ko idempotency/backfill se handle karna.

### 5 Golden Lines
1. *"Money-like operations ACID transaction me hi hone chahiye."*
2. *"Authorization server pe hoti hai, client redirect sirf UX hai."*
3. *"Webhooks unreliable hote hain — idempotency aur backfill ka plan rakho."*
4. *"LLM output ko hamesha validate karo."*
5. *"Maine known gaps identify kiye hain aur fix plan clear hai."*

---

> ✅ **Last advice:** "Ye measure nahi kiya, estimate tha" bolna kamzori nahi hai — galat number defend karna kamzori hai.

---

## 13. Quick Revision — Sirf Interview Ki Zaroori Baatein

> Sections 1–12 mein detailed explanation aur 30 Q&A already hain. Ye last section unhe repeat kiye bina commands, bolne wali lines aur important corrections cover karta hai. **Pending fixes ko implemented feature mat bolna.**

### 13.1 Project ko 30 seconds mein explain karo

> "IntervueX ek mock interview platform hai. Candidate expert ka slot credits se book karta hai aur human interviewer ke saath video call karta hai. Interviewer availability aur earnings manage karta hai. Next.js UI/server, Clerk login, PostgreSQL/Prisma bookings, Stream video/chat aur Deepgram/Gemini feedback handle karte hain. AI interview nahi leta; questions aur post-call report mein help karta hai."

**Flow yaad rakho:** Login → role → expert/slot → booking + credits → video interview → transcript → AI feedback.

### 13.2 Start commands — daily aur first-time

**Setup pehle se hai? Bas ye chalao:**

```powershell
cd "C:\Users\Prince\OneDrive\Desktop\IntervueX\ai-interview-platform"
npm run dev
```

Browser: `http://localhost:3000`; terminal jo alternate port bataye to wahi kholo. Stop: **Ctrl+C**.

**Pehli baar:** Node **22.12+ within 22.x ya 24.x** use karo; installed Next/Prisma ke liye README ka Node 18 suggestion outdated hai. Project root ki existing `.env` preserve karo; nayi machine par apni service keys bharo, phir:

```powershell
npm install
npx prisma migrate deploy
npx prisma generate
npm run dev
```

`migrate deploy` saved migrations intended DB par apply karta hai; `generate` DB client banata hai. Daily ye steps repeat nahi karne.

| `.env` mein kya chahiye | Variable names |
|---|---|
| PostgreSQL: app connection / migrations, same intended DB | `DATABASE_URL`, `DIRECT_URL` |
| Clerk login | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` |
| Stream video/chat | `NEXT_PUBLIC_STREAM_API_KEY`, `STREAM_SECRET_KEY` |
| AI aur request limiting | `GEMINI_API_KEY`, `DEEPGRAM_API_KEY`, `ARCJET_KEY` |
| Email aur payout | `RESEND_API_KEY`, `RESEND_FROM`, `RESEND_TEST_RECIPIENT`, `ADMIN_PAYOUT_PASSWORD` |
| Local app address | `NEXT_PUBLIC_APP_URL=http://localhost:3000` |
| Optional paid checkout | `NEXT_PUBLIC_CLERK_BILLING_ENABLED=true` + `NEXT_PUBLIC_CLERK_STARTER_PLAN_ID`, `NEXT_PUBLIC_CLERK_PRO_PLAN_ID`; enable/configure Clerk Billing first |

Fresh DB mein ek interviewer account/profile/availability aur doosra candidate account banao. **`middleware.js` already hai; rename nahi karna. Seed script generic setup nahi**, woh hardcoded existing booking mein sample feedback add karta hai.

**Local AI feedback:** App running rakho. Configured ngrok ho to second terminal mein `ngrok http 3000`; public HTTPS URL ke `/api/webhooks/stream` path ko Stream webhook mein set karo. Events: `call.recording_ready`, `call.transcription_ready`. Tunnel URL badle to webhook update karo. Video recording/transcription aur Chat account configuration bhi ready honi chahiye.

**Useful commands:** `npm run build` → successful build ke baad `npm run start`; `npm run lint` code rules check; `npx prisma studio` DB inspect. `npm run backfill-feedback` past, feedback-missing bookings process karta hai—DB writes/API usage hoti hai, existing report replace nahi hoti; Deepgram key chahiye.

**Problem aaye?** Empty experts → interviewer account check; no slots → availability/date check; call stuck → permissions/Stream/browser console; no report → webhook/events/API keys/logs; no email → pehle payout DB row, phir Resend sender/sandbox check. Env change ke baad server restart karo.

### 13.3 Why this stack? Ye short answers bolo

| Choice | Interview mein bolne wali line | Trade-off / alternative |
|---|---|---|
| Next.js over separate React + Express | "UI aur server ek project mein chahiye the; routing aur Server Actions se setup kam hua." | Independent backend/public API ke liye Express bhi useful. |
| React + local state | "Search, selected slot aur modals components/state se manage hue; abhi Redux ki need nahi padi." | Complex shared state par store consider karunga. |
| Tailwind + shadcn/Radix | "Reusable controls aur utility classes se UI consistent bana." | Plain CSS bhi valid; accessibility phir bhi test karni hai. |
| Clerk over custom auth | "Login, sessions aur plan checks ready mile; focus booking par raha." | Service dependency; custom/Auth.js se control zyada. |
| PostgreSQL over MongoDB | "Users, bookings aur credits linked hain; relations aur transactions natural fit the." | MongoDB bhi transactions support karta hai. |
| Prisma over raw SQL | "Readable queries, common schema aur migrations mile." | Complex locks/constraints ke liye SQL chahiye; ORM races khud solve nahi karta. |
| Stream over raw WebRTC | "Video, screen share, recording aur events integrate hue; video infrastructure scratch se nahi banana pada." | Agora/Twilio bhi options; permissions, usage cost aur vendor dependency hain. |
| Stream Chat over custom sockets | "Existing service ke saath channels/messages integrate kiye." | Custom chat mein storage/auth/delivery bhi banana hota. |
| Gemini + Deepgram | "Deepgram awaaz ko text banata hai; Gemini text se report/questions banata hai." | Provider quality/cost benchmark nahi kiya; best/cheapest claim nahi. |
| Arcjet + Resend | "Selected actions ki request limiting aur API-based email ke liye managed tools liye." | Poore app ki protection ya email delivery guarantee nahi. |
| Server Actions + API routes | "App ke actions server functions se; external webhook aur recording redirect route handlers se." | Action inputs aur permissions phir bhi validate karne hain. |

**Hosting clarity:** Supabase/Neon PostgreSQL host ho sakte hain; actual provider confirm karke bolo. Supabase Auth/Storage/Realtime use karne ka code evidence nahi. App mostly **JavaScript/JSX** hai, full TypeScript nahi.

### 13.4 Resume defend karne ki ready lines

Sirf apni actual contribution ke liye ye wording use karo:

| Resume point | Defend aise karo |
|---|---|
| **Full-stack mock interview platform** | "Expert listing, booking, dashboard aur call UI ke saath server-side auth, booking aur token flow connect kiya. Stream video engine provide karta hai; mera kaam app integration hai." |
| **PostgreSQL + Prisma credit bookings** | "Candidate ke 5 credits aur session cost 1 ho to successful booking par 4 bachte hain. Booking, deduction entry aur balances ek DB transaction mein update hote hain; failure par rollback hota hai." |
| **AI feedback automation** | "Transcript se summary, technical/communication feedback, strengths aur improvements generate/save hote hain. Pretrained APIs integrate ki hain; model train nahi kiya." |
| **Biggest challenge** | "Booking, credits aur external room ko consistent rakhna. DB transaction partial updates se bachata hai; failed DB booking ki Stream room cleanup pending hai." |

**Numbers par:** "1080p recording setting hai, live resolution guarantee nahi. 100+ sessions/month aur 80% time saving measured evidence ke bina claim nahi karunga."

**Ownership par:** Libraries/tutorial/AI assistance use hui ho to honestly batao; apne changes code se explain karo. Stakeholders aur manual testing ka claim bhi sirf actual experience ke basis par karo.

### 13.5 Code reality — ye corrections zaroor yaad rakho

Purane sections ka short answer inse conflict kare to **ye clarification follow karo**:

| Topic | Actual behavior / pending gap |
|---|---|
| Scheduling | Code mein **2-minute** slots, copy mein 45 minutes. Daily window ko next 7 days par reuse karta hai; booked slots disabled hote hain. Explicit timezone handling nahi. |
| Backend slot checks | Role/credits/interviewer overlap checks hain; valid future time, duration, availability, 7-day range aur candidate overlap ki full validation missing hai. |
| Transaction ≠ complete race protection | Parallel bookings/withdrawals se duplicate slot ya negative balance possible. Safe balance deduction, DB constraints/locking aur repeat-request protection pending. |
| Credits/earnings | Balance booking par badhta hai, earning ledger feedback save par. Monthly grants/withdrawals ka complete ledger nahi. Credits zero par reallocation bug hai; monthly allocation request-time check hai, background job nahi. |
| Access gaps | AI panel interviewer-only dikhta hai, action sirf login/category check karta hai. Onboarding existing role lock nahi karta. Har read action par complete role check nahi. |
| Payout | Approval **status update** hai, bank transfer nahi. Review page payment details admin guard ke bina render karta hai. Email normally requester ko jaati hai; dedicated admin recipient nahi. |
| AI ordering/duplicates | Jo transcript path pehle report save kare wahi rehti hai; strict Deepgram-first order nahi. Feedback row unique hai, earning ledger duplicate protection incomplete. |
| AI failure | JSON parse field validation nahi. Feedback save se booking COMPLETED hoti hai; AI fail ho to session status scheduled reh sakta hai. Webhook caught failures par 200 deta hai; malformed JSON parsing catch ke bahar hai. |
| Webhook/privacy | Signature/media URL verification missing. Recording route permission check ke baad URL redirect karta hai; URL expiry/privacy provider settings par depend hai. |
| Plans | Candidate recording playback Pro-gated hai; feedback paid-only enforce nahi. Recording URL plan se independent save hota hai. UI Clerk plan aur recording endpoint DB plan check karte hain. |
| UI gaps | Ongoing session upcoming/past filters ke beech miss ho sakti hai. Call join failure par retry UI/token refresh incomplete. Session chat hai, separate chat inbox nahi. |
| Claims | Custom rate editor, experience filter, cancel/refund aur user rating submission flow nahi. Static logos/avatars proof of users/partnerships nahi. Unused enum/field complete feature nahi. |

### 13.6 Extra follow-ups — one-line answers

Detailed Q&A Sections 7–11 mein hain; ye extra questions revise karo:

| Question | Easy answer |
|---|---|
| Login aur permission mein difference? | Clerk batata hai **kaun ho**; server role/participant check batata hai **kya kar sakte ho**. Client redirect security nahi. |
| Clerk ID aur DB ID dono? | Clerk ID login identity; DB ID internal relations; unique `clerkUserId` dono ko map karta hai. |
| Server vs client component? | Server data laata hai; client clicks/state handle karta hai. Example: dashboard page vs availability form. |
| `useFetch`, `useMemo`, `Promise.all`? | Async action ka loading/error; repeated calculation bachana; independent reads saath chalana. Ye security checks nahi. |
| Same request dobara aaye to? | Idempotency = repeat par duplicate effect avoid karna. Current booking flow mein full protection pending. |
| AI par kitna trust? | Practice feedback draft hai; transcript/speaker errors aur misleading instructions se galti ho sakti hai. Human review + output validation chahiye. |
| Transcript DB mein hai? RAG/training? | Transcript field nahi; report aur recording URL save hote hain. RAG, vector DB, model training nahi. |
| Withdrawal calculation? | 10 credits × $5 = $50; 20% fee $10; net $40. Production amounts ke liye Float se better fixed decimal/cents. |
| First tests kya honge? | Unauthorized access, transaction rollback, parallel slot/balance requests aur duplicate webhook. Automated suite nahi mili; lint feature testing nahi. |
| Scale kaise karoge? | Heavy AI ko background queue mein, retries/status tracking, safe bookings, pagination aur monitoring. Measured capacity/cost numbers nahi hain. |
| Production-ready? | Core flows implemented; security, validation, concurrency aur tests improve karne hain. Working MVP kehna accurate hai. |

### 13.7 Demo aur code proof — bas itna prepare karo

**Demo:** Problem bolo → expert/slot dikhao → booking + credits → two-account video/chat → interviewer AI questions → previous/live feedback report. Processing time allow karo; previous report ho to clearly batao.

**5 code anchors:** `prisma/schema.prisma` (data), `actions/booking.js` (booking/credits), `actions/call.js` (access/token), `app/api/webhooks/stream/route.js` + `lib/feedbackPipeline.js` (AI), `actions/dashboard.js` + `actions/payout.js` (withdrawal).

**Next priorities:** Webhook/payout security → server validation + safe balances/slots → background AI retries + validated output → tests + timezone/ongoing-call UX.

**Answer dene ka formula:** User kya chahta hai → server kya check karta hai → kya save hota hai → current limitation kya hai. Pata na ho to bolo: "Ye implement/measure nahi kiya; current behavior itna hai aur next improvement ye hoga."
