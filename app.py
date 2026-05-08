"""
Raichur Health-Reach - Flask Backend
AI-Driven Healthcare Accessibility & Risk Mapping System
Uses mongomock for in-memory database (no MongoDB installation required).
"""

import os
import json
import time
import requests
from datetime import datetime
from flask import Flask, render_template, request, jsonify
from flask_cors import CORS
from bson import ObjectId
from dotenv import load_dotenv
import mongomock

load_dotenv()

app = Flask(__name__)
CORS(app)
app.config["SECRET_KEY"] = os.getenv("SECRET_KEY", "dev-secret-key")

# --- In-memory MongoDB via mongomock ---
_client = mongomock.MongoClient()
db = _client["raichur_healthreach"]

# --- API Keys ---
OPENWEATHER_API_KEY = os.getenv("OPENWEATHER_API_KEY", "")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

# --- Weather Cache ---
weather_cache = {"data": None, "timestamp": 0}
WEATHER_CACHE_DURATION = 1800

RAICHUR_LAT = 16.2120
RAICHUR_LNG = 77.3439


def to_json(docs):
    """Convert mongomock documents to JSON-serializable dicts."""
    result = []
    for doc in docs:
        d = dict(doc)
        if "_id" in d:
            d["_id"] = str(d["_id"])
        result.append(d)
    return result


def seed_database():
    """Auto-seed the in-memory database with sample data."""
    base = os.path.dirname(__file__)

    with open(os.path.join(base, "sample_data", "hospitals.json"), "r", encoding="utf-8") as f:
        hospitals = json.load(f)
    db.hospitals.drop()
    db.hospitals.insert_many(hospitals)

    with open(os.path.join(base, "sample_data", "patients.json"), "r", encoding="utf-8") as f:
        patients = json.load(f)
    db.patients.drop()
    db.patients.insert_many(patients)

    with open(os.path.join(base, "sample_data", "alerts.json"), "r", encoding="utf-8") as f:
        alerts = json.load(f)
    db.alerts.drop()
    db.alerts.insert_many(alerts)

    specialists = [
        {"name": "Dr. Priya Sharma", "specialty": "Cardiologist", "hospital": "AIIMS New Delhi",
         "experience": 15, "rating": 4.8, "available_slots": ["Mon 10:00 AM", "Wed 2:00 PM", "Fri 11:00 AM"],
         "consultation_fee": 500, "languages": ["English", "Hindi"]},
        {"name": "Dr. Rajesh Iyer", "specialty": "Endocrinologist", "hospital": "Manipal Hospital Bangalore",
         "experience": 12, "rating": 4.6, "available_slots": ["Tue 9:00 AM", "Thu 3:00 PM", "Sat 10:00 AM"],
         "consultation_fee": 400, "languages": ["English", "Hindi", "Kannada"]},
        {"name": "Dr. Anita Desai", "specialty": "General Physician", "hospital": "KLE Hospital Belgaum",
         "experience": 20, "rating": 4.9, "available_slots": ["Mon 9:00 AM", "Tue 2:00 PM", "Wed 4:00 PM", "Fri 10:00 AM"],
         "consultation_fee": 300, "languages": ["English", "Hindi", "Kannada"]},
        {"name": "Dr. Suresh Reddy", "specialty": "Dermatologist", "hospital": "Apollo Hospital Hyderabad",
         "experience": 10, "rating": 4.5, "available_slots": ["Wed 11:00 AM", "Sat 9:00 AM"],
         "consultation_fee": 450, "languages": ["English", "Hindi", "Telugu"]},
        {"name": "Dr. Meena Kulkarni", "specialty": "Pediatrician", "hospital": "Narayana Health Bangalore",
         "experience": 18, "rating": 4.7, "available_slots": ["Mon 2:00 PM", "Thu 10:00 AM", "Sat 11:00 AM"],
         "consultation_fee": 350, "languages": ["English", "Kannada"]},
        {"name": "Dr. Vikram Joshi", "specialty": "Orthopedic Surgeon", "hospital": "Fortis Hospital Mumbai",
         "experience": 14, "rating": 4.6, "available_slots": ["Tue 11:00 AM", "Fri 3:00 PM"],
         "consultation_fee": 600, "languages": ["English", "Hindi", "Marathi"]},
    ]
    db.specialists.drop()
    db.specialists.insert_many(specialists)
    db.appointments.drop()


# Seed on import
seed_database()


# ===================== PAGE ROUTES =====================

@app.route("/")
def dashboard():
    return render_template("index.html")


# ===================== HOSPITAL / MAP API =====================

@app.route("/api/hospitals", methods=["GET"])
def get_hospitals():
    return jsonify(to_json(db.hospitals.find()))


@app.route("/api/alerts", methods=["GET"])
def get_alerts():
    return jsonify(to_json(db.alerts.find()))


# ===================== WEATHER API =====================

@app.route("/api/weather", methods=["GET"])
def get_weather():
    global weather_cache

    if weather_cache["data"] and (time.time() - weather_cache["timestamp"]) < WEATHER_CACHE_DURATION:
        return jsonify(weather_cache["data"])

    if not OPENWEATHER_API_KEY:
        return jsonify({"error": False, "current": {"temp": 38, "humidity": 45, "description": "Clear sky", "icon": "01d", "wind_speed": 12},
                        "rain_probability": 0.25, "flood_alert": False, "alert_message": "", "forecast": [], "source": "demo_data"})

    try:
        cur = requests.get(f"https://api.openweathermap.org/data/2.5/weather?lat={RAICHUR_LAT}&lon={RAICHUR_LNG}&appid={OPENWEATHER_API_KEY}&units=metric", timeout=10).json()
        fc = requests.get(f"https://api.openweathermap.org/data/2.5/forecast?lat={RAICHUR_LAT}&lon={RAICHUR_LNG}&appid={OPENWEATHER_API_KEY}&units=metric", timeout=10).json()

        max_rain = 0
        items = []
        for it in fc.get("list", [])[:8]:
            pop = it.get("pop", 0)
            max_rain = max(max_rain, pop)
            items.append({"dt": it["dt"], "dt_txt": it["dt_txt"], "temp": it["main"]["temp"],
                          "description": it["weather"][0]["description"], "icon": it["weather"][0]["icon"], "rain_probability": pop})

        flood = max_rain > 0.7
        result = {
            "error": False,
            "current": {"temp": cur["main"]["temp"], "feels_like": cur["main"].get("feels_like"),
                        "humidity": cur["main"]["humidity"], "description": cur["weather"][0]["description"],
                        "icon": cur["weather"][0]["icon"], "wind_speed": cur["wind"]["speed"]},
            "rain_probability": max_rain, "flood_alert": flood,
            "alert_message": "HIGH RISK: Krishna/Tungabhadra river belts may flood. Road access to hospitals in Red Zones may be compromised." if flood else "",
            "forecast": items, "source": "openweathermap"
        }
        weather_cache = {"data": result, "timestamp": time.time()}
        return jsonify(result)
    except Exception as e:
        return jsonify({"error": True, "message": str(e),
                        "current": {"temp": 38, "humidity": 45, "description": "Data unavailable", "icon": "01d", "wind_speed": 0},
                        "rain_probability": 0, "flood_alert": False, "alert_message": "", "forecast": [], "source": "fallback"})


# ===================== PATIENT CRUD =====================

@app.route("/api/patients", methods=["GET"])
def get_patients():
    return jsonify(to_json(db.patients.find()))


@app.route("/api/patients", methods=["POST"])
def create_patient():
    data = request.get_json()
    for f in ["name", "age", "gender", "village", "taluk"]:
        if f not in data:
            return jsonify({"error": f"Missing required field: {f}"}), 400
    patient = {
        "name": data["name"], "age": int(data["age"]), "gender": data["gender"],
        "village": data["village"], "taluk": data["taluk"],
        "lat": float(data.get("lat", 0)), "lng": float(data.get("lng", 0)),
        "conditions": data.get("conditions", []),
        "lastVisit": datetime.now().strftime("%Y-%m-%d"),
        "emergencyContact": data.get("emergencyContact", ""),
        "vitals": data.get("vitals", {}), "notes": data.get("notes", "")
    }
    result = db.patients.insert_one(patient)
    patient["_id"] = str(result.inserted_id)
    return jsonify({"message": "Patient record created successfully", "patient": patient}), 201


@app.route("/api/patients/<patient_id>", methods=["PUT"])
def update_patient(patient_id):
    data = request.get_json()
    try:
        result = db.patients.update_one({"_id": ObjectId(patient_id)}, {"$set": data})
        if result.matched_count == 0:
            return jsonify({"error": "Patient not found"}), 404
        return jsonify({"message": "Patient record updated successfully"})
    except Exception as e:
        return jsonify({"error": str(e)}), 400


@app.route("/api/patients/<patient_id>", methods=["DELETE"])
def delete_patient(patient_id):
    try:
        result = db.patients.delete_one({"_id": ObjectId(patient_id)})
        if result.deleted_count == 0:
            return jsonify({"error": "Patient not found"}), 404
        return jsonify({"message": "Patient record deleted successfully"})
    except Exception as e:
        return jsonify({"error": str(e)}), 400


# ===================== AI CHATBOT =====================

CHATBOT_SYSTEM_PROMPT = """You are a rural healthcare first-aid assistant for Raichur district, Karnataka, India.
Provide IMMEDIATE, SIMPLE, ACTIONABLE first-aid advice.
Guidelines:
1. Use simple English mixed with Hindi/Kannada terms (Hinglish)
2. Always recommend visiting the nearest hospital
3. Focus on: snake bites, scorpion stings, heatstroke, dehydration, burns, fractures, heart attack, diabetic emergencies
4. Step-by-step instructions anyone can follow
5. Include DO NOT warnings for dangerous folk remedies
6. Keep responses concise (max 150 words)
7. If life-threatening, emphasize calling 108 ambulance immediately
8. Be empathetic and reassuring
You are NOT a replacement for a doctor."""

FIRST_AID_FALLBACK = {
    "snake bite": "**Snake Bite First Aid:**\n1. Keep the person CALM and STILL\n2. Remove jewelry/tight clothing near bite\n3. Keep bitten limb BELOW heart level\n4. Do NOT cut the wound or try to suck venom\n5. Do NOT apply tourniquet or ice\n6. **Call 108 ambulance IMMEDIATELY**\n7. Note the snake appearance if possible\n8. Rush to nearest hospital with anti-venom\n\nAnti-venom is the ONLY treatment. Get to hospital fast!",
    "heatstroke": "**Heatstroke First Aid:**\n1. Move person to SHADE immediately\n2. Remove excess clothing\n3. Pour cool water on body, especially head and neck\n4. Fan the person continuously\n5. Give small sips of ORS/salted water if conscious\n6. Apply wet cloth on forehead, armpits, groin\n7. Do NOT give very cold water\n8. **Call 108 if temperature >104 F**\n\nPani pilaate raho, shade mein rakho!",
    "dehydration": "**Dehydration First Aid:**\n1. Give ORS solution (1L water + 6 tsp sugar + 1/2 tsp salt)\n2. Small, frequent sips - not large gulps\n3. Rest in cool, shaded area\n4. If vomiting, give 1 tsp every minute\n5. Coconut water, buttermilk (chaas) also helpful\n6. Watch for: dry mouth, dark urine, dizziness\n7. **Seek hospital if no improvement in 2 hours**\n\nORS ghar pe banao: 1L paani + 6 chammach cheeni + aadha chammach namak",
    "chest pain": "**Chest Pain / Heart Attack Signs:**\n1. **Call 108 IMMEDIATELY**\n2. Make person sit upright, loosen clothing\n3. Give Aspirin (Disprin) 325mg if available - chew, don't swallow\n4. Keep person calm, don't let them walk\n5. If unconscious, start CPR: 30 chest compressions, 2 breaths\n6. Do NOT ignore - golden hour saves lives\n\nSeene mein dard ho toh TURANT 108 call karo!"
}


@app.route("/api/chatbot", methods=["POST"])
def chatbot():
    data = request.get_json()
    user_message = data.get("message", "").strip()
    if not user_message:
        return jsonify({"error": "Empty message"}), 400

    if GEMINI_API_KEY:
        try:
            import google.generativeai as genai
            genai.configure(api_key=GEMINI_API_KEY)
            model = genai.GenerativeModel("gemini-2.0-flash")
            response = model.generate_content(f"{CHATBOT_SYSTEM_PROMPT}\n\nUser Question: {user_message}")
            return jsonify({"response": response.text, "source": "gemini"})
        except Exception as e:
            print(f"Gemini API error: {e}")

    msg_lower = user_message.lower()
    for keyword, resp in FIRST_AID_FALLBACK.items():
        if keyword in msg_lower:
            return jsonify({"response": resp, "source": "local"})

    return jsonify({
        "response": "**General Advice:**\nFor any medical emergency in Raichur district:\n1. **Call 108** for ambulance\n2. Go to nearest PHC or hospital\n3. Keep the patient calm and hydrated\n4. Carry all previous medical records\n\nAap mujhse specific symptoms ke baare mein pooch sakte hain - jaise snake bite, heatstroke, chest pain, dehydration.\n\nI'm here to help!",
        "source": "local"
    })


# ===================== SPECIALIST & APPOINTMENT =====================

@app.route("/api/specialists", methods=["GET"])
def get_specialists():
    return jsonify(to_json(db.specialists.find()))


@app.route("/api/appointments", methods=["GET"])
def get_appointments():
    return jsonify(to_json(db.appointments.find()))


@app.route("/api/appointments", methods=["POST"])
def book_appointment():
    data = request.get_json()
    for f in ["specialist_id", "patient_name", "date", "time_slot", "reason"]:
        if f not in data:
            return jsonify({"error": f"Missing required field: {f}"}), 400
    appointment = {
        "specialist_id": data["specialist_id"],
        "specialist_name": data.get("specialist_name", ""),
        "specialty": data.get("specialty", ""),
        "patient_name": data["patient_name"],
        "date": data["date"],
        "time_slot": data["time_slot"],
        "reason": data["reason"],
        "status": "confirmed",
        "video_link": f"https://meet.healthreach.in/room-{ObjectId()}",
        "created_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    }
    result = db.appointments.insert_one(appointment)
    appointment["_id"] = str(result.inserted_id)
    return jsonify({"message": "Appointment booked successfully!", "appointment": appointment}), 201


# ===================== RUN =====================

if __name__ == "__main__":
    print("\n" + "=" * 55)
    print("  RAICHUR HEALTH-REACH")
    print("  AI-Driven Healthcare Accessibility System")
    print("=" * 55)
    print(f"  Serving Raichur District, Karnataka")
    print(f"  Dashboard: http://127.0.0.1:5000")
    print(f"  Database:  In-memory (mongomock)")
    print(f"  Weather:   {'Connected' if OPENWEATHER_API_KEY else 'Demo Mode'}")
    print(f"  Chatbot:   {'Gemini AI' if GEMINI_API_KEY else 'Local Fallback'}")
    print("=" * 55 + "\n")
    app.run(debug=True, port=5000)
