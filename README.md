# BigQuery Release Notes Explorer 🚀

A premium, highly interactive dashboard that parses, categorizes, searches, and shares Google Cloud BigQuery release updates. Built from scratch with a **Python Flask backend** and **plain vanilla HTML, CSS, and JavaScript**.

---

## 🎨 Dashboard Preview

The interface features a split-panel configuration:
- **Left Panel (Sidebar)**: houses search, update category badges with item counts, time range triggers, theme controls (supporting seamless dark/light mode transitions), and live-feed synchronization actions.
- **Right Panel (Main Canvas)**: includes overall metrics, visual counters, layout config buttons, and notes feeds (supporting timeline scroll and grouped daily summaries).

---

## 🏗️ Architecture

The application is structured around a lightweight, asynchronous client-server model:

```
                          ┌────────────────────────┐
                          │    Browser Client      │
                          └──────────┬─────────────┘
                                     │
                 GET /               │ GET /api/release-notes
                 POST /api/refresh   │ (JSON response data)
                                     ▼
                          ┌────────────────────────┐
                          │   Python Flask Server  │
                          └──────────┬─────────────┘
                                     │
                     Fetch XML Feed  │ (In-memory 10-min Cache)
                                     ▼
                    ┌────────────────────────────────┐
                    │ BigQuery Feed (Atom XML)       │
                    │ docs.cloud.google.com/feeds/...│
                    └────────────────────────────────┘
```

### 1. Backend (`app.py`)
- **XML Feed parser**: Fetches XML feed elements and parses individual updates using Python's standard `xml.etree.ElementTree`.
- **Item Classifier**: Parses the custom markup within updates, extracting individual bullets by `<h3>` header elements and classifying them into standardized status types (e.g. `Feature`, `Change`, `Announcement`, `Issue`, `Breaking`).
- **Cache Layer**: Caches parsed updates for 10 minutes to minimize traffic to the source server and increase client load times.
- **Live Refresher**: Implements a POST API `/api/refresh` to clear cached objects and fetch live data instantly.

### 2. Frontend (`index.html`, `style.css`, `app.js`)
- **Semantic DOM Layout**: Custom interface structured without any third-party UI frameworks.
- **Styling System**: Styled with CSS variables for seamless transitions between dark and light themes. Elements include skeleton card states, dynamic outline animations, and category-themed badges.
- **Highlighter Module**: Dynamically parses the HTML structure and traverses text nodes to safely highlight search matches without corrupting tag attributes or inline link syntax.
- **Twitter / X Intent Sharing**: Converts any individual release update into a pre-composed tweet with summary snippets, tag lists, and unique anchor links.

---

## ⚡ Key Features

- **Timeline vs Grouped Modes**: Switch between a chronological feed of flat updates or a daily digest grouped by publish date.
- **Keyword Search & Highlight**: Search by date, type, or body copy. Highlights are rendered in real time.
- **Timeframe Filtering**: Filter release notes by "Last 30 Days", "Last 90 Days", "This Year", or "All Time" relative to the current calendar date.
- **Metrics Dashboard**: Visual metric blocks displaying counts of matching features, changes, and issues.
- **Direct Anchors & Sharing**: Every card exposes a direct url hash (e.g., `#card-tag:google.com...-0`). Copying a link highlights the target card and triggers a Toast notification.
- **Twitter Web Intent Integration**: Share any release item instantly. Composes a truncated snippet under the Twitter 280-character limit, attaches hashtags (`#BigQuery`, `#GoogleCloud`), and embeds the link.
- **System Watcher**: Shows network status indicator states (`Connected`, `Syncing`, or `Offline`).

---

## 📂 Project Directory Structure

```
First-Antigravity-Project-event-talks-app/
├── app.py                     # Main Flask server script
├── .gitignore                 # Excluded directories (compiled cache, venv, IDE configs)
├── README.md                  # System overview and runner setup
├── templates/
│   └── index.html             # UI structure & templates
└── static/
    ├── css/
    │   └── style.css          # Design system & dark/light layout themes
    └── js/
        └── app.js             # Client state controller, search engine & share managers
```

---

## ⚙️ Setup and Installation

### Prerequisites
- Python 3.10.x or higher
- `pip` (Python Package Installer)

### Installation Steps

1. **Clone the repository**:
   ```bash
   git clone https://github.com/N-Maddhesiya/First-Antigravity-Project.git
   cd First-Antigravity-Project
   ```

2. **Install Flask**:
   ```bash
   pip install flask
   ```

3. **Run the Flask Development Server**:
   ```bash
   python app.py
   ```

4. **Open the Application**:
   Open your browser and navigate to:
   ```
   http://127.0.0.1:5000
   ```

---

## 🔧 API Endpoints

- **`GET /api/release-notes`**: Returns cached parsed JSON representation of the release notes. Bypasses and updates cache if cached content is older than 10 minutes.
- **`POST /api/refresh`**: Purges cached response data and fetches fresh live updates.
