<div align="center">

# Samiullah Akram, full-stack developer

**My portfolio, built as one wall of 3D ceramic tiles** inspired by the star-and-cross tilework of old Lahore.

[**Open the site**](https://samiullah-portfolio-orpin.vercel.app/)

![Portfolio preview](Webview.png)

</div>

---

## How it works

Around 1,100 glazed tiles (about 500 on phones) sit behind the page. Each section reserves a slot, and the same tiles fly there and take a new shape:

| Section | What the tiles become |
| --- | --- |
| Opening | A star drawn with compass and ruler and filled with gold. The view pulls back to a drawn pattern, clay tiles rise into it, take their glaze and fly off into the page, and the gold star becomes the logo. On every visit and refresh |
| Home | A sheet that moves like cloth. Move over it to lift tiles, click to flip them |
| Work | A frame whose tiles turn over to show each project's screenshots |
| Stack | Five floating floors, one per part of the stack |
| About | A globe you can turn, with one saffron tile marking Lahore |
| Contact | A board that spells any word you type, ready to send on WhatsApp |

- **An opening that starts at once:** it is written into the HTML and drawn in its own thread, so it keeps moving while the 3D scene is built. A click, a key or a scroll speeds it up.
- **Real 3D:** three.js, in a file of its own. Plain images take over if a device can't draw 3D, and quality steps down by itself on slow graphics.
- **Dark by default**, with a light theme one click away. The choice is remembered.
- **Search everything** with Ctrl K or `/`.
- **Accessible:** keyboard friendly, visible focus, skip link, and an animations on/off switch.
- **Search engines:** the build writes a complete HTML page for every route, with structured data and a sitemap.

---

## Project structure

```text
src/
├── boot/            # The opening drawing, written into index.html by scripts/inline-boot.js
├── data/            # All site content: edit text here without touching components
├── three/           # The tile wall: engine, layouts, tile shapes, glaze, tile alphabet
├── lib/             # Wall controller, opening, theme, motion, frame loop
├── sections/        # Hero, Work, Stack, Experience, About, Contact
├── pages/           # HomePage, AllProjects, DetailPage, NotFound
├── components/      # Nav, WhatsApp button, search, WallSlot (reserves a place for the tiles)
└── layout/          # Page changes and scroll restoration
scripts/seo-pages.js # Writes the static HTML for every route at build time
```

### Adding a project

1. Put screenshots (WebP or PNG) in `src/assets/images/projects/`.
2. Add an entry to `src/data/projects.js` (copy an existing one).
3. Set `featured: true` to give it a place in the Work section on the home page.

Its page, links, search entry and sitemap entry are created automatically.

---

## Getting started

```bash
git clone https://github.com/Samiullah-2004/portfolio.git
cd portfolio
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm run lint
```

Add `?no3d` to the address to see the version without 3D. The site is deployed on Vercel.

---

## 📦 Featured Work

### 🎥 SmokeScreen — Live AI video SaaS *(client project, JayTech Elite Firm)*
A creator turns on their webcam, picks a scene, and an AI model transforms them live; the output goes through OBS into WhatsApp, Telegram, Zoom and Meet. I co-built V2 (now live) with the Lead Developer: the design system and 35+ page frontend, the Express + Supabase backend, Flutterwave/Squad payments with signed webhooks and per-second credit billing, AI creative tools (photo editing with Gemini, photo-to-video, voice cloning), the admin panel, Jest + Supertest tests on GitHub Actions, and deployment to Railway and Hostinger.
**Stack:** JavaScript · Node.js · Express · Supabase (PostgreSQL, RLS) · Flutterwave · Squad · Gemini · Jest · Railway · Hostinger

### 🧰 Toolbox — 35 free file tools
PDF, video, audio and image tools for everyday users in Pakistan. Most run inside the browser, with a Rust PDF engine compiled to WebAssembly; a Python FastAPI server handles Urdu and English OCR, speech to text and more. [Source code](https://github.com/Samiullah-2004/Toolbox)
**Stack:** Next.js · TypeScript · Rust · WebAssembly · Python · FastAPI · Docker

### 🤖 ChatSpark AI — RAG chatbot SaaS
Upload documents, create a chatbot trained on them and embed it anywhere with one script tag. Full RAG pipeline: PDF extraction, chunking, Hugging Face embeddings, pgvector search and Groq (Llama 3.3) answers, with multi-tenant isolation and NextAuth.js v5.
**Stack:** Next.js · TypeScript · PostgreSQL · Prisma · pgvector · Hugging Face · Groq · NextAuth.js · Vercel

### 💻 CodeMeet AI — Real-time interview platform
Peer-to-peer WebRTC video, a live shared Monaco editor, chat, Gemini code review and client-side call recording.
**Stack:** Next.js · TypeScript · WebRTC · Socket.IO · DynamoDB · AWS EC2 · NextAuth.js · Gemini

### 🍕 Comptoir — Restaurant ordering platform
Live GraphQL menu, Stripe checkout, Socket.IO order tracking and an admin dashboard with Recharts analytics. Docker, Kubernetes, Vitest/Supertest/Playwright tests and GitHub Actions CI/CD.
**Stack:** React · TypeScript · Apollo GraphQL · Express · PostgreSQL · Prisma · Stripe · Socket.IO · Docker

### 🧾 BillMate · 📝 ResumeForge AI · 🛍️ Stowe · ♟️ OnyxChess · 📍 LivePin · 🎬 Movie Browser · 📋 Paste App · 📈 Crypto Tracker · 🌤️ Skycast
Invoicing SaaS (Express + Prisma), AI resume tailoring (Next.js + Groq), an Express + MongoDB e-commerce store, real-time chess and location tracking (Socket.IO), a TMDB movie browser, a Redux paste manager, a CoinGecko crypto dashboard and an Open-Meteo weather app. Every project has its own page on the site.

---

## 👤 Author

**Samiullah Akram** — Full-Stack Developer · Lahore, Pakistan 🇵🇰

[![GitHub](https://img.shields.io/badge/GitHub-Samiullah--2004-181717?style=flat-square&logo=github)](https://github.com/Samiullah-2004)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-samiullah--akram-0A66C2?style=flat-square&logo=linkedin)](https://www.linkedin.com/in/samiullah-akram-a28461404/)
[![Upwork](https://img.shields.io/badge/Upwork-samiullah--akram-6FDA44?style=flat-square&logo=upwork)](https://www.upwork.com/freelancers/~01ffa5cf678d8eff63)
[![Email](https://img.shields.io/badge/Email-samiullah.akram.3009@gmail.com-0f42cf?style=flat-square&logo=gmail)](mailto:samiullah.akram.3009@gmail.com)

---

## 📄 License

Open source and free to use for personal and educational purposes. If you use it as a reference, a credit is appreciated! 🙏

<div align="center">

**Built in Lahore by Samiullah Akram, 2026**

</div>
