"""
SmartTripAI — Single-File Flask Website
========================================
Install:  pip install flask requests
Run:      python smarttripai_site.py
Open:     http://127.0.0.1:5000
"""

from flask import Flask, request, jsonify, session
import requests, math, copy, secrets, json
from datetime import datetime

app = Flask(__name__)
app.secret_key = secrets.token_hex(16)

HDR = {"User-Agent": "SmartTripAI/3.0"}

# ══════════════════════════════════════════════════════════
#  DATA: Weather codes, category profiles
# ══════════════════════════════════════════════════════════

WMO = {
    0:("Clear Sky","☀️",10),      1:("Mainly Clear","🌤️",9),
    2:("Partly Cloudy","⛅",7),   3:("Overcast","☁️",5),
    45:("Fog","🌫️",3),            48:("Icy Fog","🌫️",2),
    51:("Light Drizzle","🌦️",4), 53:("Drizzle","🌦️",3),
    55:("Dense Drizzle","🌧️",2), 61:("Slight Rain","🌧️",4),
    63:("Moderate Rain","🌧️",3), 65:("Heavy Rain","🌧️",1),
    80:("Showers","🌦️",4),        81:("Heavy Showers","🌧️",2),
    82:("Violent Showers","⛈️",1),95:("Thunderstorm","⛈️",0),
    96:("T-Storm+Hail","⛈️",0),  99:("Heavy T-Storm","⛈️",0),
}

CAT_PROFILE = {
    "museum":(0,["indoor","culture","history","art"]),
    "gallery":(0,["indoor","art","culture"]),
    "theatre":(0,["indoor","entertainment"]),
    "arts_centre":(0,["indoor","culture","art"]),
    "place_of_worship":(3,["spiritual","historic"]),
    "attraction":(5,["outdoor","sightseeing"]),
    "viewpoint":(8,["outdoor","scenic","photography"]),
    "park":(9,["outdoor","nature","relaxing"]),
    "garden":(8,["outdoor","nature","relaxing"]),
    "beach":(10,["outdoor","nature","water"]),
    "zoo":(7,["outdoor","nature","family"]),
    "aquarium":(1,["indoor","nature","family"]),
    "historic":(5,["history","outdoor"]),
    "monument":(7,["outdoor","history","photography"]),
    "fort":(7,["outdoor","history"]),
    "palace":(6,["history","culture"]),
    "ruins":(8,["outdoor","history","photography"]),
}

SLOTS = [
    ("🌅 Morning",   "08:00 – 11:00"),
    ("☀️  Midday",    "11:00 – 14:00"),
    ("🌇 Afternoon", "14:00 – 17:30"),
    ("🌆 Evening",   "17:30 – 20:00"),
]

# ══════════════════════════════════════════════════════════
#  UTILITIES
# ══════════════════════════════════════════════════════════

def _hav(lat1,lon1,lat2,lon2):
    R=6371; dlat=math.radians(lat2-lat1); dlon=math.radians(lon2-lon1)
    a=math.sin(dlat/2)**2+math.cos(math.radians(lat1))*math.cos(math.radians(lat2))*math.sin(dlon/2)**2
    return R*2*math.asin(math.sqrt(a))

def _out_score(cat):
    c=str(cat).lower().replace(" ","_")
    for k,(s,_) in CAT_PROFILE.items():
        if k in c: return s
    return 5

def _tags(cat):
    c=str(cat).lower().replace(" ","_")
    for k,(_,t) in CAT_PROFILE.items():
        if k in c: return t
    return ["sightseeing"]

def _wdir(deg):
    d=["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"]
    return d[round((deg or 0)/22.5)%16]

# ══════════════════════════════════════════════════════════
#  DATA FETCHERS
# ══════════════════════════════════════════════════════════

def nominatim(q):
    try:
        r=requests.get("https://nominatim.openstreetmap.org/search",
            params={"q":q,"format":"json","limit":1},headers=HDR,timeout=12)
        d=r.json()
        if d: return float(d[0]["lat"]),float(d[0]["lon"]),d[0]["display_name"]
    except: pass
    return None

def get_weather(lat,lon,days):
    try:
        r=requests.get("https://api.open-meteo.com/v1/forecast",params={
            "latitude":lat,"longitude":lon,
            "current":["temperature_2m","relative_humidity_2m","apparent_temperature",
                       "weather_code","wind_speed_10m","wind_direction_10m","uv_index","is_day"],
            "daily":["weather_code","temperature_2m_max","temperature_2m_min",
                     "precipitation_probability_max","uv_index_max","sunrise","sunset"],
            "forecast_days":min(days,16),"timezone":"auto","wind_speed_unit":"kmh",
        },headers=HDR,timeout=15)
        return r.json()
    except: return {}

def get_places(lat,lon,radius_m=10000):
    q=f"""[out:json][timeout:35];
    (node["tourism"](around:{radius_m},{lat},{lon});
     node["historic"](around:{radius_m},{lat},{lon});
     node["leisure"="park"](around:{radius_m},{lat},{lon});
     node["leisure"="garden"](around:{radius_m},{lat},{lon});
     node["amenity"="place_of_worship"](around:{radius_m},{lat},{lon});
     node["amenity"="museum"](around:{radius_m},{lat},{lon});
     node["amenity"="theatre"](around:{radius_m},{lat},{lon});
     node["amenity"="arts_centre"](around:{radius_m},{lat},{lon}););
    out body;"""
    try:
        r=requests.post("https://overpass-api.de/api/interpreter",data=q,headers=HDR,timeout=40)
        places,seen=[],set()
        for el in r.json().get("elements",[]):
            tags=el.get("tags",{}); name=tags.get("name","").strip()
            if not name or name.lower() in seen: continue
            seen.add(name.lower())
            cat=(tags.get("tourism") or tags.get("historic") or
                 tags.get("leisure") or tags.get("amenity") or "attraction")
            dist=_hav(lat,lon,el.get("lat",lat),el.get("lon",lon))
            out_s=_out_score(cat)
            places.append({"name":name,"category":cat.replace("_"," ").title(),
                "lat":el.get("lat"),"lon":el.get("lon"),"dist_km":round(dist,2),
                "outdoor_score":out_s,"indoor":out_s<4,"tags":_tags(cat),
                "maps":f"https://www.google.com/maps?q={el.get('lat')},{el.get('lon')}"})
        return sorted(places,key=lambda x:x["dist_km"])
    except: return []

def get_hotels(lat,lon,radius_m=5000):
    q=f"""[out:json][timeout:25];
    (node["tourism"="hotel"](around:{radius_m},{lat},{lon});
     node["tourism"="guest_house"](around:{radius_m},{lat},{lon});
     node["tourism"="resort"](around:{radius_m},{lat},{lon});
     way["tourism"="hotel"](around:{radius_m},{lat},{lon}););
    out center body;"""
    try:
        r=requests.post("https://overpass-api.de/api/interpreter",data=q,headers=HDR,timeout=30)
        hotels,seen=[],set()
        for el in r.json().get("elements",[]):
            tags=el.get("tags",{}); name=tags.get("name","").strip()
            if not name or name.lower() in seen: continue
            seen.add(name.lower())
            if el["type"]=="node": hl,hln=el.get("lat"),el.get("lon")
            else: c=el.get("center",{}); hl,hln=c.get("lat"),c.get("lon")
            dist=_hav(lat,lon,hl or lat,hln or lon)
            hotels.append({"name":name,"type":tags.get("tourism","hotel").replace("_"," ").title(),
                "stars":tags.get("stars","N/A"),"phone":tags.get("phone","N/A"),
                "website":tags.get("website","N/A"),"dist_km":round(dist,2),
                "maps":f"https://www.google.com/maps?q={hl},{hln}"})
        return sorted(hotels,key=lambda x:x["dist_km"])[:10]
    except: return []

# ══════════════════════════════════════════════════════════
#  GREEDY WEIGHTED SCHEDULER
# ══════════════════════════════════════════════════════════

def _wfit(p,code,rain,uv):
    _,_,ds=WMO.get(code,("","",5)); out=p["outdoor_score"]
    if ds>=8: return 5+(out/2)
    if ds<=2: return 10-out if out<4 else max(0,4-out)
    if ds<=5: return 7-(out*0.3)
    return 5

def _div(p,today):
    today_tags=set()
    for x in today: today_tags|=set(x["tags"])
    return len(set(p["tags"])-today_tags)*0.8

def _dpen(p,prev):
    if not prev or not p.get("lat") or not prev.get("lat"): return 0
    return -min(_hav(p["lat"],p["lon"],prev["lat"],prev["lon"])*0.5,3)

def build_itinerary(days,weather,candidates,pinned=None,excluded=None):
    pinned=set(pinned or []); excluded=set(excluded or [])
    daily=weather.get("daily",{})
    dates=daily.get("time",[]); codes=daily.get("weather_code",[])
    rains=daily.get("precipitation_probability_max",[])
    tmax=daily.get("temperature_2m_max",[]); tmin=daily.get("temperature_2m_min",[])
    uvs=daily.get("uv_index_max",[]); srs=daily.get("sunrise",[]); sss=daily.get("sunset",[])
    pool=[p for p in candidates if p["name"] not in excluded]
    used=set(); result=[]
    for di in range(days):
        code=codes[di] if di<len(codes) else 0
        rain=rains[di] if di<len(rains) else 0
        th=tmax[di] if di<len(tmax) else "?"
        tl=tmin[di] if di<len(tmin) else "?"
        uv=uvs[di] if di<len(uvs) else 0
        sr=srs[di].split("T")[-1][:5] if di<len(srs) else "06:00"
        ss=sss[di].split("T")[-1][:5] if di<len(sss) else "18:30"
        date=dates[di] if di<len(dates) else f"Day {di+1}"
        desc,icon,_=WMO.get(code,("Unknown","🌡️",5))
        slots=[]; today=[]; prev=None
        for si,(label,time) in enumerate(SLOTS):
            best_s=-999; best_p=None
            for p in pool:
                if p["name"] in used: continue
                uv_pen=-3 if si==1 and (uv or 0)>=7 and p["outdoor_score"]>=7 else 0
                score=_wfit(p,code,rain,uv)+_div(p,today)+_dpen(p,prev)+uv_pen+(5 if p["name"] in pinned else 0)
                if score>best_s: best_s=score; best_p=p
            if best_p:
                used.add(best_p["name"]); today.append(best_p); prev=best_p
                slots.append({"slot":label,"time":time,"place":copy.copy(best_p),"score":round(best_s,1)})
            else: used.clear()
        result.append({"day":di+1,"date":date,"icon":icon,"description":desc,
            "temp_hi":th,"temp_lo":tl,"rain_prob":rain,"uv":uv,"sunrise":sr,"sunset":ss,"slots":slots})
    return result

def get_suggestions(placed_names,all_places,weather,n=6):
    placed_tags=set()
    for nm in placed_names:
        p=next((x for x in all_places if x["name"]==nm),None)
        if p: placed_tags|=set(p["tags"])
    code=weather.get("daily",{}).get("weather_code",[0])[0]
    scored=[]
    for p in all_places:
        if p["name"] in placed_names: continue
        aff=len(set(p["tags"])&placed_tags)
        wf=_wfit(p,code,30,5)
        sc=aff*2+wf-p["dist_km"]*0.1
        scored.append((sc,p))
    scored.sort(key=lambda x:-x[0])
    return [p for _,p in scored[:n]]

# ══════════════════════════════════════════════════════════
#  FLASK ROUTES
# ══════════════════════════════════════════════════════════

@app.route("/")
def index():
    return HTML_PAGE

@app.route("/api/fetch", methods=["POST"])
def api_fetch():
    data=request.json
    dest=data.get("destination","").strip()
    days=int(data.get("days",3))
    if not dest: return jsonify({"error":"No destination"}),400
    loc=nominatim(dest)
    if not loc: return jsonify({"error":"Location not found"}),404
    lat,lon,display=loc
    places=get_places(lat,lon)
    hotels=get_hotels(lat,lon)
    weather=get_weather(lat,lon,days)
    session.update({"lat":lat,"lon":lon,"dest":dest,"days":days,
                    "places":places,"hotels":hotels,"weather":weather})
    itin=build_itinerary(days,weather,places)
    session["itinerary"]=itin
    c=weather.get("current",{}); code=c.get("weather_code",0)
    desc,icon,_=WMO.get(code,("Unknown","🌡️",5))
    placed={sl["place"]["name"] for day in itin for sl in day["slots"]}
    sugs=get_suggestions(placed,places,weather)
    return jsonify({"display":display,"lat":lat,"lon":lon,
        "places_count":len(places),"hotels_count":len(hotels),
        "current_weather":{"temp":c.get("temperature_2m"),"feels":c.get("apparent_temperature"),
            "humidity":c.get("relative_humidity_2m"),"wind":c.get("wind_speed_10m"),
            "wind_dir":_wdir(c.get("wind_direction_10m",0)),"desc":desc,"icon":icon,
            "uv":c.get("uv_index")},
        "places":places,"hotels":hotels,"itinerary":itin,"suggestions":sugs})

@app.route("/api/regenerate", methods=["POST"])
def api_regenerate():
    data=request.json
    pinned=data.get("pinned",[])
    excluded=data.get("excluded",[])
    custom=data.get("custom",[])
    places=session.get("places",[]); weather=session.get("weather",{})
    days=session.get("days",3); lat=session.get("lat"); lon=session.get("lon")
    for cp in custom:
        if not any(p["name"]==cp["name"] for p in places):
            loc=nominatim(f"{cp['name']}, {session.get('dest','')}")
            if loc:
                clat,clon,_=loc; dist=_hav(lat,lon,clat,clon)
            else: clat=clon=lat; dist=0
            places.append({"name":cp["name"],"category":"Custom",
                "lat":clat,"lon":clon,"dist_km":round(dist,2),
                "outdoor_score":5,"indoor":False,"tags":["sightseeing"],
                "maps":f"https://www.google.com/maps?q={clat},{clon}"})
    session["places"]=places
    itin=build_itinerary(days,weather,places,pinned,excluded)
    session["itinerary"]=itin
    placed={sl["place"]["name"] for day in itin for sl in day["slots"]}
    sugs=get_suggestions(placed,places,weather)
    return jsonify({"itinerary":itin,"suggestions":sugs})