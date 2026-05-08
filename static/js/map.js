/* ════════════════════════════════════════
   Raichur Health-Reach — Leaflet Map Module
   Geographic Intelligence & Healthcare Desert Detection
   ════════════════════════════════════════ */

let map;
let hospitalMarkers = [];
let desertLayer;
let heatLayer;
let floodLayers = [];
let hospitalData = [];

// Raichur district bounds
const RAICHUR_CENTER = [16.2120, 77.3439];
const RAICHUR_BOUNDS = [[15.5, 76.2], [16.6, 77.8]];

// ─── Initialize Map ───
function initMap() {
    map = L.map('map', {
        center: RAICHUR_CENTER,
        zoom: 10,
        maxBounds: RAICHUR_BOUNDS,
        maxBoundsViscosity: 1.0,
        minZoom: 9,
        maxZoom: 15,
        zoomControl: true
    });

    // Dark tile layer
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://carto.com/">CARTO</a> | Health-Reach',
        subdomains: 'abcd',
        maxZoom: 19
    }).addTo(map);

    // District boundary outline
    const districtOutline = L.rectangle(RAICHUR_BOUNDS, {
        color: 'rgba(0,188,212,0.3)',
        weight: 2,
        fillColor: 'transparent',
        dashArray: '8,4'
    }).addTo(map);

    loadHospitals();
    loadFloodZones();
}

// ─── Create custom marker icon ───
function createHospitalIcon(type) {
    const typeClass = type.toLowerCase().includes('district') ? 'district' :
                      type.toLowerCase().includes('taluk') ? 'taluk' : 'phc';
    const emoji = type.toLowerCase().includes('district') ? '🏥' :
                  type.toLowerCase().includes('taluk') ? '🏨' : '➕';
    const size = type.toLowerCase().includes('district') ? 36 : 30;

    return L.divIcon({
        html: `<div class="hospital-icon ${typeClass}" style="width:${size}px;height:${size}px;">${emoji}</div>`,
        className: '',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        popupAnchor: [0, -size / 2]
    });
}

// ─── Load & Plot Hospitals ───
async function loadHospitals() {
    try {
        const res = await fetch('/api/hospitals');
        hospitalData = await res.json();

        hospitalData.forEach(h => {
            const marker = L.marker([h.lat, h.lng], {
                icon: createHospitalIcon(h.type)
            });

            const servicesHtml = (h.services || []).map(s =>
                `<span style="display:inline-block;padding:2px 8px;margin:2px;border-radius:10px;background:rgba(0,188,212,0.15);color:#4dd0e1;font-size:10px;border:1px solid rgba(0,188,212,0.2);">${s}</span>`
            ).join('');

            marker.bindPopup(`
                <div style="min-width:200px;">
                    <h3 style="font-weight:700;font-size:14px;color:white;margin-bottom:4px;">${h.name}</h3>
                    <p style="font-size:11px;color:#64748b;margin-bottom:8px;">${h.type} • ${h.taluk} Taluk</p>
                    <div style="display:flex;gap:16px;margin-bottom:8px;">
                        <div><span style="font-size:10px;color:#64748b;">Beds</span><br><strong style="color:#4dd0e1;">${h.beds}</strong></div>
                        <div><span style="font-size:10px;color:#64748b;">Contact</span><br><strong style="color:white;">${h.contact || 'N/A'}</strong></div>
                    </div>
                    <div style="margin-top:6px;">${servicesHtml}</div>
                </div>
            `);

            marker.addTo(map);
            hospitalMarkers.push(marker);

            // Add 15km service radius (faint)
            L.circle([h.lat, h.lng], {
                radius: 15000,
                color: 'rgba(26,115,232,0.15)',
                fillColor: 'rgba(26,115,232,0.04)',
                weight: 1,
                dashArray: '4,4'
            }).addTo(map);
        });

        // Update stats
        document.getElementById('stat-hospitals').textContent = hospitalData.length;

        // Generate healthcare deserts
        generateDesertLayer();

    } catch (err) {
        console.error('Failed to load hospitals:', err);
    }
}

// ─── Healthcare Desert Detection ───
function generateDesertLayer() {
    const desertPoints = [];
    const gridSpacing = 0.02; // ~2.2km

    // Create grid across district
    for (let lat = 15.55; lat <= 16.55; lat += gridSpacing) {
        for (let lng = 76.25; lng <= 77.75; lng += gridSpacing) {
            let minDist = Infinity;

            hospitalData.forEach(h => {
                const dist = haversineDistance(lat, lng, h.lat, h.lng);
                if (dist < minDist) minDist = dist;
            });

            // If >15km from any hospital, it's a desert
            if (minDist > 15) {
                const intensity = Math.min((minDist - 15) / 20, 1); // Normalize
                desertPoints.push([lat, lng, intensity]);
            }
        }
    }

    // Add heat layer for deserts
    if (desertPoints.length > 0) {
        heatLayer = L.heatLayer(desertPoints, {
            radius: 25,
            blur: 20,
            maxZoom: 12,
            max: 1,
            gradient: {
                0.0: 'transparent',
                0.3: 'rgba(229,57,53,0.2)',
                0.5: 'rgba(229,57,53,0.4)',
                0.7: 'rgba(229,57,53,0.6)',
                1.0: 'rgba(229,57,53,0.8)'
            }
        }).addTo(map);
    }

    document.getElementById('stat-deserts').textContent = desertPoints.length;

    // Layer control
    const overlays = {};
    if (heatLayer) overlays['🔴 Healthcare Deserts'] = heatLayer;

    L.control.layers(null, overlays, { position: 'topright', collapsed: false }).addTo(map);
}

// ─── Haversine Distance (km) ───
function haversineDistance(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ─── Flood Zone Rendering ───
async function loadFloodZones() {
    try {
        const res = await fetch('/api/alerts');
        const alerts = await res.json();

        alerts.forEach(alert => {
            if (alert.type === 'flood_zone' && alert.coordinates) {
                const coords = alert.coordinates.map(c => [c[0], c[1]]);

                // River path
                const riverLine = L.polyline(coords, {
                    color: alert.river === 'Krishna' ? '#42a5f5' : '#26c6da',
                    weight: 3,
                    opacity: 0.7,
                    dashArray: '10,6'
                }).addTo(map);

                riverLine.bindPopup(`<strong>${alert.river} River</strong><br><span style="font-size:11px;color:#94a3b8;">${alert.description}</span>`);

                // Buffer zone circles along river
                coords.forEach(coord => {
                    const circle = L.circle(coord, {
                        radius: alert.buffer_km * 1000,
                        color: 'rgba(66,165,245,0.2)',
                        fillColor: 'rgba(66,165,245,0.06)',
                        weight: 1,
                        className: 'flood-zone-circle'
                    }).addTo(map);
                    floodLayers.push(circle);
                });
            }
        });
    } catch (err) {
        console.error('Failed to load flood zones:', err);
    }
}

// ─── Activate Flood Alert Visuals ───
function activateFloodAlert() {
    floodLayers.forEach(circle => {
        circle.setStyle({
            color: 'rgba(229,57,53,0.5)',
            fillColor: 'rgba(229,57,53,0.15)',
            weight: 2
        });
    });
}

function deactivateFloodAlert() {
    floodLayers.forEach(circle => {
        circle.setStyle({
            color: 'rgba(66,165,245,0.2)',
            fillColor: 'rgba(66,165,245,0.06)',
            weight: 1
        });
    });
}
