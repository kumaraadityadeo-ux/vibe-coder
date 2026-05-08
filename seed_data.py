"""
Raichur Health-Reach — MongoDB Seed Script
Seeds the database with sample hospitals, patients, and alert data.
Run: python seed_data.py
"""

import json
import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/raichur_healthreach")

def seed_database():
    client = MongoClient(MONGO_URI)
    db = client.get_database()

    print("[+] Raichur Health-Reach -- Database Seeder")
    print("=" * 50)

    # --- Seed Hospitals ---
    with open("sample_data/hospitals.json", "r", encoding="utf-8") as f:
        hospitals = json.load(f)
    db.hospitals.drop()
    db.hospitals.insert_many(hospitals)
    print(f"[OK] Inserted {len(hospitals)} hospitals/PHCs")

    # --- Seed Patients ---
    with open("sample_data/patients.json", "r", encoding="utf-8") as f:
        patients = json.load(f)
    db.patients.drop()
    db.patients.insert_many(patients)
    print(f"[OK] Inserted {len(patients)} patient records")

    # --- Seed Alerts ---
    with open("sample_data/alerts.json", "r", encoding="utf-8") as f:
        alerts = json.load(f)
    db.alerts.drop()
    db.alerts.insert_many(alerts)
    print(f"[OK] Inserted {len(alerts)} alert configurations")

    # --- Seed Specialists ---
    specialists = [
        {
            "name": "Dr. Priya Sharma",
            "specialty": "Cardiologist",
            "hospital": "AIIMS New Delhi",
            "experience": 15,
            "rating": 4.8,
            "available_slots": ["Mon 10:00 AM", "Wed 2:00 PM", "Fri 11:00 AM"],
            "consultation_fee": 500,
            "languages": ["English", "Hindi"]
        },
        {
            "name": "Dr. Rajesh Iyer",
            "specialty": "Endocrinologist",
            "hospital": "Manipal Hospital Bangalore",
            "experience": 12,
            "rating": 4.6,
            "available_slots": ["Tue 9:00 AM", "Thu 3:00 PM", "Sat 10:00 AM"],
            "consultation_fee": 400,
            "languages": ["English", "Hindi", "Kannada"]
        },
        {
            "name": "Dr. Anita Desai",
            "specialty": "General Physician",
            "hospital": "KLE Hospital Belgaum",
            "experience": 20,
            "rating": 4.9,
            "available_slots": ["Mon 9:00 AM", "Tue 2:00 PM", "Wed 4:00 PM", "Fri 10:00 AM"],
            "consultation_fee": 300,
            "languages": ["English", "Hindi", "Kannada"]
        },
        {
            "name": "Dr. Suresh Reddy",
            "specialty": "Dermatologist",
            "hospital": "Apollo Hospital Hyderabad",
            "experience": 10,
            "rating": 4.5,
            "available_slots": ["Wed 11:00 AM", "Sat 9:00 AM"],
            "consultation_fee": 450,
            "languages": ["English", "Hindi", "Telugu"]
        },
        {
            "name": "Dr. Meena Kulkarni",
            "specialty": "Pediatrician",
            "hospital": "Narayana Health Bangalore",
            "experience": 18,
            "rating": 4.7,
            "available_slots": ["Mon 2:00 PM", "Thu 10:00 AM", "Sat 11:00 AM"],
            "consultation_fee": 350,
            "languages": ["English", "Kannada"]
        },
        {
            "name": "Dr. Vikram Joshi",
            "specialty": "Orthopedic Surgeon",
            "hospital": "Fortis Hospital Mumbai",
            "experience": 14,
            "rating": 4.6,
            "available_slots": ["Tue 11:00 AM", "Fri 3:00 PM"],
            "consultation_fee": 600,
            "languages": ["English", "Hindi", "Marathi"]
        }
    ]
    db.specialists.drop()
    db.specialists.insert_many(specialists)
    print(f"[OK] Inserted {len(specialists)} specialist doctors")

    # --- Seed Appointments (empty) ---
    db.appointments.drop()
    print("[OK] Appointments collection created (empty)")

    print("=" * 50)
    print("[DONE] Database seeded successfully!")
    print(f"   Database: {db.name}")
    print(f"   Collections: {db.list_collection_names()}")

    client.close()

if __name__ == "__main__":
    seed_database()
