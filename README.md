# Douzxy IT — Kantor AI Agent Pro (OpenClaw 2.0)

Simulasi kantor isometrik 3D interaktif berbasis **Three.js + Express + OpenClaw 2.0** berisi **15 karyawan AI spesialis IT lintas 8 divisi** dalam gedung 3 lantai. Anda berperan sebagai **Bos / Head of IT** yang dapat memberi perintah, mendelegasikan tugas coding langsung ke workspace lokal, memantau To-Do & Git Diff, maupun berjalan sendiri berkeliling kantor sebagai avatar 3D.

---

## Preview

**Tampilan Gedung 3 Lantai (Mushola Al-Qalam, Sky Rooftop, Ruang Meeting & Data/AI Lab)**
![Douzxy IT Tower Overview](docs/screenshots/overview-tower.jpg)

**Mode Jalan (Boss Avatar) di Lantai 2 — Core Engineering Floor**
![Mode Jalan Boss Avatar di Lt. 2](docs/screenshots/boss-mode-floor2.jpg)

**Interaksi Langsung & Chat Agent di Ruang Kerja (`E` untuk menyapa)**
![Interaksi & Chat Agent](docs/screenshots/boss-chat-interaction.jpg)

---

## Fitur Utama

### 1. Gedung 3D 3 Lantai & 15 Agent IT (8 Divisi)
Setiap divisi memiliki ruangan, papan nama, properti khas (server rack, whiteboard, chart, rak device), serta rutinitas hidup (bekerja, rapat pimpinan, istirahat di Pantry/Rooftop, wudhu & sholat di Mushola Al-Qalam).

| Lantai | Divisi / Ruangan | Anggota Tim |
|---|---|---|
| **Lt. 1** | **PM & System Analyst** | Meja Komando PM *(Leader, lintas divisi)*, Sari Wulandari *(System & Business Analyst)* |
| **Lt. 1** | **UI/UX Design** | Putri Maharani *(Lead Product & UI/UX Designer)* |
| **Lt. 1** | **QA & Testing** | Dewi Kartika *(Lead QA & Automation Eng)* |
| **Lt. 1** | **Kitchen & Dining** | Pantry, mesin kopi, kulkas, vending machine, meja makan & speaker |
| **Lt. 2** | **Backend Engineering** | Arief Setiawan *(Lead)*, Bagas Nugroho *(Fullstack)*, Reza Kurniawan *(DB & Caching)* |
| **Lt. 2** | **Frontend Engineering** | Tari Susanti *(Lead)*, Yoga Pratama *(UI Styling & WebGL)* |
| **Lt. 2** | **Mobile Development** | Bayu Firmansyah *(Lead)*, Rendi Gunawan *(Native iOS & Android)* |
| **Lt. 2** | **DevOps & Cloud** | Hendra Wijaya *(Lead)*, Maya Anggraini *(SecOps & SRE)* |
| **Lt. 3** | **Data & AI Engineering** | Kirana Dewanti *(Lead AI & LLM)*, Aldiansyah Putra *(Data & BI)* |
| **Lt. 3** | **Ruang Meeting** | Meja konferensi 7 kursi & layar status sprint real-time |
| **Lt. 3** | **Mushola Al-Qalam** | Shaf imam & makmum, sajadah, tempat wudhu & rak Al-Qur'an |
| **Lt. 3** | **Sky Rooftop** | Pergola lounge, sofa, Sky Bar, meja santai & speaker |

### 2. Dua Mode Navigasi (Mode Komando & Mode Jalan)
- **Mode Komando**: Kamera isometrik bebas 360°, zoom, fokus cepat per lantai atau divisi, serta pemantauan seluruh gedung.
- **Mode Jalan (Boss Avatar)**: Kendalikan langsung karakter Bos di dalam gedung dengan tabrakan dinding/furnitur, cutaway dinding otomatis agar karakter tidak tertutup tembok, dan indikator ruangan aktif.
  - `W` `A` `S` `D` / Panah / Klik lantai — Jalan relatif terhadap kamera
  - `Shift` — Lari lebih cepat
  - `E` / `Enter` — Sapa & buka chat karyawan terdekat
  - `F` — Sholat di Mushola, wudhu, duduk di kursi/sofa/bar, seduh kopi, atau berdiri
  - `1` `2` `3` — Pilih lantai saat berada di area Lift
  - `R` — Reset kamera di belakang karakter Bos
  - `Q` / `Z` — Putar kamera (atau `Q` untuk tutup chat saat panel chat terbuka)
  - `M` — Buka/tutup daftar Karyawan · `B` — Papan To-Do · `C` — Chat Komando PM · `V` — Musik · `?` / `H` — Panduan Controls

### 3. OpenClaw 2.0 Agentic Engine & Workspace Tools
- **Akses Workspace Lokal**: Agent dapat membaca, menulis, mengedit file, dan menjalankan perintah terminal langsung di folder project yang Anda pilih (`read_file`, `write_file`, `edit_file`, `list_files`, `run_command`).
- **Web Search, Fetch URL & Cek Localhost**: Agent dapat mencari dokumentasi/solusi (`web_search`) dan mengetes endpoint lokal `http://localhost:...` (`fetch_url`).
- **Memori Proyek Bersama (`.openclaw-memory.md`)**: Tool `save_memory` & `read_memory` agar hasil kerja Backend (endpoint, skema DB) otomatis diketahui Frontend & QA.
- **Delegasi Lintas Divisi Live**: Saat Komando PM mendelegasikan tugas, karakter 3D berjalan menghampiri meja divisi terkait untuk serah-terima tugas secara visual.
- **Git Status, Diff Viewer & Undo 1-Klik**: Pantau badge jumlah file berubah di topbar, lihat diff merah/hijau per file, atau revert perubahan AI dalam 1 klik.
- **To-Do & Mode Auto-Pilot**: Tulis daftar tugas di papan To-Do dan jalankan berurutan secara otomatis.

---

## Teknologi

- **Frontend**: Vanilla JavaScript (ES Modules), Three.js, Vite
- **Backend**: Node.js + Express (`server/index.js`, `server/hermes.js`, `server/delegate.js`, `server/local.js`)
- **Model AI**: Mendukung **OpenAI-compatible / 9router / llama.cpp / Ollama / LM Studio** maupun **Anthropic Claude**

---

## Persiapan & Instalasi

### Kebutuhan
- **Node.js 20+** (disarankan versi LTS)
- Git (opsional, untuk fitur Git Diff & Undo di workspace)

### Langkah Menjalankan

```bash
# 1. Clone repository
git clone https://github.com/Douzxy/kantor-ai-agent-pro.git
cd kantor-ai-agent-pro

# 2. Install dependency
npm install

# 3. Salin konfigurasi environment
cp env.example .env
# Edit .env sesuai kebutuhan (API key / URL model lokal 9router / llama.cpp)

# 4. Jalankan mode development (frontend + backend)
npm run dev
```

Buka browser ke **http://localhost:5173**.

Untuk build produksi:
```bash
npm run build
npm start
```

---

## Struktur Project

```text
├── index.html              # Layout utama, HUD Mode Jalan, modal Controls, Workspace & Git
├── shared/
│   └── roster.js           # Data 8 divisi & 15 karyawan AI (Douzxy IT)
├── server/
│   ├── index.js            # Server Express, API chat, workspace, Git diff/undo & state persistence
│   ├── hermes.js           # Engine OpenClaw 2.0 (tool calling, web_search, fetch_url, memory)
│   ├── delegate.js         # Delegasi tugas lintas divisi
│   ├── local.js            # Adapter model lokal (OpenAI-compatible / 9router / llama.cpp)
│   └── prompts.js          # System prompt & persona tiap agent IT
└── src/
    ├── main.js             # Orkestrasi UI, To-Do Auto-Pilot, shortcut keyboard, Git & Workspace modal
    ├── boss.js             # Controller Mode Jalan (Boss Avatar, collision, lift, sholat/duduk)
    ├── office.js           # Arsitektur gedung 3 lantai, furniture, obstacles, spot aktivitas & AI rutin
    ├── character.js        # Rigging karakter voxel 3D, animasi jalan, duduk, sholat & props
    ├── furniture.js        # Aset 3D meja, kursi, rak server, mihrab, pergola rooftop, pantry
    ├── stage.js            # Scene Three.js, kamera isometrik, follow camera & raycast
    ├── chat.js             # Logika percakapan & streaming tool execution
    ├── panel.js            # Panel detail agent & chat UI
    ├── music.js            # Pemutar musik BGM & playlist
    ├── tags.js             # Label nama mengambang di atas karakter
    └── style.css           # Styling UI, HUD, dan modal
```
