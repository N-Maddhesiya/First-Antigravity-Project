import urllib.request
import xml.etree.ElementTree as ET
import re
import datetime
import time
import os
from flask import Flask, jsonify, render_template

app = Flask(__name__)

# Simple in-memory cache configuration
CACHE_EXPIRATION_SECONDS = 600  # 10 minutes cache
cache = {
    "data": None,
    "last_fetched": 0
}

def parse_feed_content(content_html):
    """
    Parses the Atom entry's HTML content, splitting it into separate updates
    based on the <h3> headings (e.g., Feature, Announcement, Change, Issue, Breaking).
    """
    if not content_html:
        return []
    
    # We look for <h3>...</h3> headers to divide the entry
    matches = list(re.finditer(r'<h3>(.*?)</h3>', content_html))
    
    if not matches:
        # Fallback if there are no <h3> tags in the release note entry
        return [{
            "type": "General",
            "html": content_html.strip()
        }]
    
    items = []
    for i, match in enumerate(matches):
        category = match.group(1).strip()
        start = match.end()
        end = matches[i+1].start() if i + 1 < len(matches) else len(content_html)
        item_html = content_html[start:end].strip()
        
        # Clean up tags and extra whitespace
        items.append({
            "type": category,
            "html": item_html
        })
        
    return items

def fetch_and_parse_feed():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    req = urllib.request.Request(
        url,
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AntigravityFeedReader/1.0'}
    )
    
    with urllib.request.urlopen(req) as response:
        xml_data = response.read()
        
    root = ET.fromstring(xml_data)
    
    # XML namespace for Atom
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    feed_title = root.find('atom:title', ns)
    feed_title = feed_title.text if feed_title is not None else "BigQuery Release Notes"
    
    feed_updated = root.find('atom:updated', ns)
    feed_updated = feed_updated.text if feed_updated is not None else ""
    
    entries = []
    
    for entry in root.findall('atom:entry', ns):
        title = entry.find('atom:title', ns)
        title = title.text if title is not None else ""
        
        entry_id = entry.find('atom:id', ns)
        entry_id = entry_id.text if entry_id is not None else ""
        
        updated = entry.find('atom:updated', ns)
        updated = updated.text if updated is not None else ""
        
        content = entry.find('atom:content', ns)
        content_html = content.text if content is not None else ""
        
        items = parse_feed_content(content_html)
        
        entries.append({
            "id": entry_id,
            "title": title,  # Typically the date, e.g., "June 17, 2026"
            "updated": updated,
            "items": items
        })
        
    return {
        "title": feed_title,
        "updated": feed_updated,
        "entries": entries
    }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    current_time = time.time()
    
    # Return cached data if valid
    if cache["data"] and (current_time - cache["last_fetched"] < CACHE_EXPIRATION_SECONDS):
        return jsonify({
            "source": "cache",
            "cached_at": datetime.datetime.fromtimestamp(cache["last_fetched"]).isoformat(),
            "data": cache["data"]
        })
    
    try:
        data = fetch_and_parse_feed()
        cache["data"] = data
        cache["last_fetched"] = current_time
        return jsonify({
            "source": "live",
            "fetched_at": datetime.datetime.fromtimestamp(current_time).isoformat(),
            "data": data
        })
    except Exception as e:
        # If live fetch fails, fall back to cache even if expired
        if cache["data"]:
            return jsonify({
                "source": "expired_cache_fallback",
                "error": str(e),
                "cached_at": datetime.datetime.fromtimestamp(cache["last_fetched"]).isoformat(),
                "data": cache["data"]
            })
        return jsonify({
            "error": "Failed to fetch release notes: " + str(e)
        }), 500

@app.route('/api/refresh', methods=['POST'])
def force_refresh():
    try:
        data = fetch_and_parse_feed()
        cache["data"] = data
        cache["last_fetched"] = time.time()
        return jsonify({
            "source": "live_refresh",
            "fetched_at": datetime.datetime.fromtimestamp(cache["last_fetched"]).isoformat(),
            "data": data
        })
    except Exception as e:
        return jsonify({
            "error": "Failed to refresh release notes: " + str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
