import requests, re, json
from urllib.parse import quote_plus
try:
    from selenium import webdriver
    SELENIUM_AVAILABLE = True
except ImportError:
    SELENIUM_AVAILABLE = False

def test_google_images(location):
    query = quote_plus(location + " travel photography")
    url = f"https://www.google.com/images?q={query}&hl=en"
    
    # Modern headers and consent cookies
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Referer": "https://www.google.com/"
    }
    cookies = {
        'CONSENT': 'YES+cb.20230531-04-p0.en+FX+908',
        'SOCS': 'CAISHAgBEhJnd3NfMjAyNDA1MDktMF9SQzIaBWVuLVVTIACGAbUBA'
    }
    
    print(f"Testing Google Images for: {location}")
    print(f"SELENIUM_AVAILABLE: {SELENIUM_AVAILABLE}")
    r = requests.get(url, headers=headers, cookies=cookies, timeout=12)
    print(f"Status Code: {r.status_code}")
    print(f"Content Length: {len(r.text)}")
    print("--- FIRST 500 CHARS ---")
    print(r.text[:500])
    print("-----------------------")
    
    if "CAPTCHA" in r.text or "To continue, please type" in r.text:
        print("❌ Blocked by CAPTCHA")
        return

    # Try Mobile UA
    mobile_headers = {
        "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 14_8 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.2 Mobile/15E148 Safari/604.1"
    }
    r2 = requests.get(url, headers=mobile_headers, timeout=12)
    print(f"Mobile Status: {r2.status_code}")
    print(f"Mobile Content Length: {len(r2.text)}")
    
    # Check for img tags in mobile
    imgs = re.findall(r'<img [^>]*src=\"(https://[^\"]+?)\"', r2.text)
    print(f"Found {len(imgs)} img tags in mobile")
    for ui in imgs[:3]: print(f" - {ui[:100]}")

    # Check for high-res JSON in desktop
    potential_urls = re.findall(r'\"(https://[^\"]+?)\"', r.text)
    images = []
    for u in potential_urls:
        img_url = u.replace('\\u003d', '=').replace('\\u0026', '&')
        low_u = img_url.lower()
        if any(x in low_u for x in ['encrypted-tbn', 'gstatic.com', 'logo', 'icon', 'sprite', 'ad-', 'pixel', 'tracker']): continue
        if not any(ext in low_u for ext in ['.jpg', '.jpeg', '.png', '.webp']): continue
        images.append(img_url)
    
    print(f"Found {len(images)} high-res URLs in desktop")
    for ui in images[:3]: print(f" - {ui[:100]}")

if __name__ == "__main__":
    test_google_images("Chennai")
