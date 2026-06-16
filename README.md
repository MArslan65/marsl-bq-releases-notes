# BigQuery Release Notes Navigator

A premium, interactive web application built with **Python Flask** and **plain vanilla HTML, CSS, and JavaScript** that fetches, parses, and displays BigQuery Release Notes from the official Google Cloud feeds. 

## Features

- **Live XML Sync**: Fetches the official Google Cloud BigQuery RSS/Atom XML feed dynamically.
- **Robust Offline Fallback Cache**: If the server is offline or cannot reach Google Cloud, it falls back to a locally cached version of the feed (`cached_feed.xml`), ensuring the application always loads.
- **Segmented Update Parsing**: Parses daily updates and splits them into individual cards (e.g. *Features*, *Issues*, *Breaking Changes*, *Announcements*).
- **Search & Filters**: Type-to-filter search box (instantly matches keywords like `Gemini` or `UDF`) and category tags.
- **Interactive Metrics Deck**: Automatically calculates total updates and categorized counts.
- **Twitter/X Sharing Composer**: Select any specific release note to compose a post for X/Twitter. Features a built-in character limit counter (adjusting URL lengths to `23` characters for X's `t.co` shortener), helper hashtag chips, and click-to-copy.
- **Favorites & Bookmarks**: Click the star icon to save key updates for later (persisted across refreshes in `localStorage`).
- **Rich Dark Aesthetics**: Sleek dark space styling, responsive design, glassmorphic timeline cards, glowing micro-animations, and animated dialog transitions.

---

## Installation & Running

### 1. Prerequisite
Ensure you have **Python 3.7+** installed.

### 2. Install Dependencies
Open your command terminal (Command Prompt, Git Bash, or Terminal) and run:
```bash
pip install -r requirements.txt
```

### 3. Run the Flask Server
Start the application:
```bash
python app.py
```

### 4. View the App
Open your web browser and navigate to:
```
http://127.0.0.1:5000
```

---

## Technical Architecture

- **Backend (`app.py`)**: Utilizes only Python standard library modules (`urllib.request`, `xml.etree.ElementTree`) for XML fetching and parsing to minimize third-party package dependencies. It is wrapped in a Flask route serving static files and API responses.
- **Frontend Controller (`static/js/main.js`)**: Employs browser-native `DOMParser` to extract child segments of entry content, segmenting daily release logs into structured individual updates.
- **Styling (`static/css/style.css`)**: Built with custom HSL property definitions for a cohesive dark-theme design system. Uses flex/grid layout patterns and custom animations for responsive transitions.
