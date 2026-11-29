# 🎙️ KhaataVaani (ಖಾತಾ ವಾಣಿ)
### *Voice-First Multilingual Ledger for Bharat's Local Retailers*
**Built for the Scaler × Wispr Flow "India Runs on Voice" Hackathon 2026**

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)
[![Docker](https://img.shields.io/badge/Docker-Ready-blue.svg)](docker-compose.yml)
[![Node.js](https://img.shields.io/badge/Node.js-Built--in%20Modules-green.svg)](server.js)

---

## 📌 Problem Overview
Across India, over 15 million neighborhood Kirana stores, vegetable vendors, and local merchants manage credit (*Udhaar*) for their daily customers. 
* **The Reality:** During peak business hours (morning and evening rushes), shopkeepers' hands are physically busy holding weighing scales, packing groceries, and counting cash.
* **Why Paper Fails:** Flipping through paper registers (*Bahi-Khata*) is slow, causing shopkeepers to postpone writing entries and forget 10–15% of daily credit transactions.
* **Why Existing Apps Fail:** Existing digital apps (Khatabook, OkCredit) require tedious manual typing, searching contacts, and numeric keypad entry on small screens. Most vendors cannot type in regional scripts like Kannada or Hindi.

---

## 💡 The Solution: KhaataVaani
**KhaataVaani** is a zero-friction, hands-free voice ledger that transforms natural spoken sentences into structured business accounting records in under 5 seconds.

### 🌟 Key Features
1. **Multilingual Speech Input (Web Speech API):** Supports Kannada (`kn-IN`), Hindi (`hi-IN`), and Indian English (`en-IN`).
2. **Intelligent Indic Entity Extraction:** Automatically extracts:
   - **Customer Name** (e.g., *"Ramesh avarge"* ➔ `Ramesh Kumar`)
   - **Item Breakdown** (e.g., *"2 packet haalu"* ➔ `2 packet Milk`)
   - **Monetary Value** (Spoken amount or auto-calculated via built-in Kirana price book)
   - **Transaction Type** (*Udhaar / Credit* vs *Paid / Cash*)
3. **Voice Confirmation (TTS Feedback Loop):** Speaks back an audio confirmation in the customer's language (*"Ramesh avara khaatege ₹92 udhaara serisalaagide. Sari ideya?"*) to eliminate speech recognition errors.
4. **Live Real-time Ledger:** Dynamic table with search, balance tracking, and instant updates.
5. **WhatsApp Udhaar Reminder:** 1-click trigger to send formatted credit reminder receipts to customers.
6. **Zero-Key Fallback:** Starts and runs 100% out-of-the-box without requiring any external paid API keys.

---

## 🚀 Quick Start (Running the App)

### Option 1: Running with Docker (Recommended for Judges)
```bash
docker compose up
```
Open your browser and navigate to:
👉 **`http://localhost:3000`**

---

### Option 2: Running directly with Node.js
No `npm install` needed! Uses 100% native Node.js standard library:
```bash
node server.js
```
Open your browser and navigate to:
👉 **`http://localhost:3000`**

---

## 🎯 How to Test the Voice Interaction

1. Open **`http://localhost:3000`** in Google Chrome or Microsoft Edge.
2. Select your language from the top dropdown: **Kannada**, **Hindi**, or **English**.
3. Click the big green **Microphone** button and speak naturally:
   - *Kannada:* `"Ramesh avarge 2 packet haalu udhaara baredkolli"`
   - *Hindi:* `"Suresh ko 200 rupaye ka rashan udhaar likho"`
   - *English:* `"Record 150 rupees credit for Anita"`
4. **Quick Demo Mode:** If you do not have a microphone connected, simply click any of the **3 Quick Demo Sample buttons** on the dashboard to test the complete voice parsing and ledger flow instantly!

---

## 🛠️ Architecture & Tech Stack

```
[Voice Input] (Mic)
     │
     ▼
[Web Speech API] (Browser Native Indic ASR)
     │
     ▼
[Indic Entity Extractor] (Regex & Semantic Grammar Parser)
     │
     ├── Extracted Entities (Customer, Items, Amount, Type)
     │
     ▼
[Spoken Audio Feedback] (SpeechSynthesis TTS in Kannada/Hindi)
     │
     ▼
[Persistent Storage] (REST API ➔ transactions.json)
     │
     ▼
[Live UI Dashboard] (Real-time Metric Cards & Ledger Table)
```

- **Frontend:** Vanilla HTML5, Modern CSS3 (CSS Grid & Flexbox), Native Web Speech API & SpeechSynthesis.
- **Backend:** Native Node.js `http` and `fs` server.
- **Containerization:** Docker & Docker Compose.

---

## 📄 License
MIT License. Created by Mythri BM for the Scaler × Wispr Flow Hackathon 2026.
