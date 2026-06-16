import os
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, send_from_directory

app = Flask(__name__)

# Constants
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_FILE = "cached_feed.xml"

def fetch_feed_xml():
    """Fetches the XML feed from the network, fallback to local cache if offline."""
    try:
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
            # Save to cache
            try:
                with open(CACHE_FILE, 'wb') as f:
                    f.write(xml_data)
            except Exception as cache_err:
                print(f"Failed to cache feed locally: {cache_err}")
            return xml_data, "live"
    except Exception as e:
        print(f"Network fetch failed: {e}. Attempting local cache...")
        if os.path.exists(CACHE_FILE):
            try:
                with open(CACHE_FILE, 'rb') as f:
                    return f.read(), "cache"
            except Exception as file_err:
                print(f"Failed to read local cache: {file_err}")
        
        # Fallback raw mock xml if cache is missing too
        return None, "error"

def parse_xml_feed(xml_data):
    """Parses the XML Atom feed data into a structured list of entries."""
    if not xml_data:
        return []
    
    try:
        root = ET.fromstring(xml_data)
        # Atom Namespace
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = []
        for entry_elem in root.findall('atom:entry', ns):
            title = entry_elem.find('atom:title', ns)
            updated = entry_elem.find('atom:updated', ns)
            link = entry_elem.find("atom:link[@rel='alternate']", ns)
            content = entry_elem.find('atom:content', ns)
            
            title_text = title.text.strip() if title is not None and title.text else "No Date"
            updated_text = updated.text.strip() if updated is not None and updated.text else ""
            link_href = link.attrib.get('href', '').strip() if link is not None else ""
            content_html = content.text.strip() if content is not None and content.text else ""
            
            entries.append({
                'title': title_text,
                'updated': updated_text,
                'link': link_href,
                'content': content_html
            })
        return entries
    except Exception as e:
        print(f"XML Parsing error: {e}")
        return []

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    xml_data, source = fetch_feed_xml()
    if xml_data is None:
        return jsonify({
            'status': 'error',
            'message': 'Failed to retrieve release notes feed.',
            'source': 'none',
            'data': []
        }), 500
    
    entries = parse_xml_feed(xml_data)
    return jsonify({
        'status': 'success',
        'source': source,
        'count': len(entries),
        'data': entries
    })

if __name__ == '__main__':
    # Run locally
    app.run(host='127.0.0.1', port=5000, debug=True)
