/* ════════════════════════════════════════
   Raichur Health-Reach — Main Application Script
   Dashboard Controller, Patient Management, Weather
   ════════════════════════════════════════ */

let patientsData = [];

// ─── Initialize App ───
document.addEventListener('DOMContentLoaded', () => {
    initMap();
    initChatbot();
    initScheduler();
    loadWeather();
    loadPatients();
    loadSpecialists();
    updateClock();
    setInterval(updateClock, 60000);
    setupNewPatientForm();
    setupPatientFilters();
});

// ─── View Switching ───
function switchView(view) {
    // Hide all panels
    document.querySelectorAll('.view-panel').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));

    // Show selected
    document.getElementById(`view-${view}`).classList.add('active');
    document.getElementById(`nav-${view}`).classList.add('active');

    const titles = {
        map: ['Geographic Intelligence Dashboard', 'Real-time healthcare facility mapping • Raichur District, Karnataka'],
        records: ['Patient Health Records', 'Existing patient data for Raichur district'],
        newcase: ['New Case Entry', 'Rapid patient registration for emergencies and field visits'],
        consult: ['Specialist Video Consultation', 'Book teleconsultation with urban specialists']
    };

    document.getElementById('view-title').textContent = titles[view][0];
    document.getElementById('view-subtitle').textContent = titles[view][1];

    // Refresh map size when switching to map
    if (view === 'map' && map) {
        setTimeout(() => map.invalidateSize(), 100);
    }
}

// ─── Weather Loading ───
async function loadWeather() {
    try {
        const res = await fetch('/api/weather');
        const data = await res.json();

        // Update header bar
        document.getElementById('weather-temp').textContent = Math.round(data.current.temp);
        document.getElementById('weather-humidity').textContent = data.current.humidity;
        document.getElementById('rain-prob').textContent = Math.round(data.rain_probability * 100) + '%';

        // Weather icon
        if (data.current.icon) {
            const iconEl = document.getElementById('weather-icon');
            iconEl.src = `https://openweathermap.org/img/wn/${data.current.icon}@2x.png`;
            iconEl.classList.remove('hidden');
        }

        // Rain probability color
        const rainEl = document.getElementById('rain-prob');
        if (data.rain_probability > 0.7) {
            rainEl.classList.remove('text-med-accent');
            rainEl.classList.add('text-med-danger');
        } else if (data.rain_probability > 0.4) {
            rainEl.classList.remove('text-med-accent');
            rainEl.classList.add('text-med-warn');
        }

        // Sidebar mini weather
        const weatherEmojis = { '01': '☀️', '02': '⛅', '03': '☁️', '04': '☁️', '09': '🌧️', '10': '🌦️', '11': '⛈️', '13': '❄️', '50': '🌫️' };
        const iconCode = (data.current.icon || '01d').substring(0, 2);
        document.getElementById('weather-icon-mini').textContent = weatherEmojis[iconCode] || '☀️';
        document.getElementById('weather-temp-mini').textContent = Math.round(data.current.temp) + '°C';
        document.getElementById('weather-desc-mini').textContent = data.current.description;

        // Flood alert banner
        if (data.flood_alert) {
            const banner = document.getElementById('alert-banner');
            document.getElementById('alert-text').textContent = data.alert_message;
            banner.classList.remove('hidden');
            if (typeof activateFloodAlert === 'function') activateFloodAlert();
        }

    } catch (err) {
        console.error('Weather load failed:', err);
        document.getElementById('weather-temp-mini').textContent = '--°C';
        document.getElementById('weather-desc-mini').textContent = 'Unavailable';
    }
}

// ─── Patient Data Loading ───
async function loadPatients() {
    try {
        const res = await fetch('/api/patients');
        patientsData = await res.json();
        renderPatients(patientsData);
        document.getElementById('stat-patients').textContent = patientsData.length;
    } catch (err) {
        console.error('Failed to load patients:', err);
    }
}

function renderPatients(patients) {
    const tbody = document.getElementById('patients-table-body');

    if (!patients.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="px-5 py-12 text-center text-gray-500">No patient records found</td></tr>';
        return;
    }

    tbody.innerHTML = patients.map(p => {
        const patientId = p._id?.$oid || p._id || '';
        const conditions = (p.conditions || []).map(c => {
            const cls = c.toLowerCase().includes('heart') ? 'badge-heart' :
                        c.toLowerCase().includes('diabetes') ? 'badge-diabetes' :
                        c.toLowerCase().includes('heat') ? 'badge-heatstroke' :
                        c.toLowerCase().includes('dehydration') ? 'badge-dehydration' : 'badge-default';
            return `<span class="badge ${cls}">${c}</span>`;
        }).join(' ');

        const vitals = p.vitals || {};
        const vitalsHtml = [
            vitals.bp ? `BP: ${vitals.bp}` : '',
            vitals.spo2 ? `SpO2: ${vitals.spo2}%` : '',
            vitals.heartRate ? `HR: ${vitals.heartRate}` : ''
        ].filter(Boolean).join('<br>');

        return `
            <tr class="group">
                <td class="px-5 py-4">
                    <div class="flex items-center gap-3">
                        <div class="w-9 h-9 rounded-full bg-gradient-to-br from-med-bright/30 to-med-accent/30 flex items-center justify-center text-xs font-bold text-white border border-white/10">
                            ${p.name ? p.name.charAt(0) : '?'}
                        </div>
                        <div>
                            <p class="font-semibold text-white text-sm">${p.name}</p>
                            <p class="text-[11px] text-gray-500">📞 ${p.emergencyContact || 'N/A'}</p>
                        </div>
                    </div>
                </td>
                <td class="px-5 py-4 text-sm">${p.age} / ${p.gender ? p.gender.charAt(0) : '-'}</td>
                <td class="px-5 py-4">
                    <p class="text-sm text-white">${p.village || '-'}</p>
                    <p class="text-[11px] text-gray-500">${p.taluk || ''} Taluk</p>
                </td>
                <td class="px-5 py-4"><div class="flex flex-wrap gap-1">${conditions || '<span class="text-gray-500 text-xs">None</span>'}</div></td>
                <td class="px-5 py-4 text-xs text-gray-400">${vitalsHtml || '-'}</td>
                <td class="px-5 py-4 text-sm">${p.lastVisit || '-'}</td>
                <td class="px-5 py-4">
                    <button onclick="deletePatient('${patientId}')" class="delete-btn opacity-0 group-hover:opacity-100">Delete</button>
                </td>
            </tr>
        `;
    }).join('');
}

// ─── Patient Search & Filter ───
function setupPatientFilters() {
    const searchInput = document.getElementById('search-patients');
    const filterSelect = document.getElementById('filter-condition');

    function applyFilters() {
        const query = searchInput.value.toLowerCase();
        const condition = filterSelect.value;

        const filtered = patientsData.filter(p => {
            const matchesSearch = !query ||
                (p.name || '').toLowerCase().includes(query) ||
                (p.village || '').toLowerCase().includes(query) ||
                (p.taluk || '').toLowerCase().includes(query);

            const matchesCondition = !condition ||
                (p.conditions || []).includes(condition);

            return matchesSearch && matchesCondition;
        });

        renderPatients(filtered);
    }

    searchInput.addEventListener('input', applyFilters);
    filterSelect.addEventListener('change', applyFilters);
}

// ─── New Patient Form ───
function setupNewPatientForm() {
    document.getElementById('new-patient-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;

        const conditions = Array.from(form.querySelectorAll('input[name="conditions"]:checked')).map(c => c.value);

        const patient = {
            name: form.name.value,
            age: parseInt(form.age.value),
            gender: form.gender.value,
            village: form.village.value,
            taluk: form.taluk.value,
            conditions: conditions,
            emergencyContact: form.emergencyContact.value,
            notes: form.notes.value,
            vitals: {
                bp: form.bp.value,
                temperature: parseFloat(form.temperature.value) || 0,
                spo2: parseInt(form.spo2.value) || 0,
                heartRate: parseInt(form.heartRate.value) || 0
            }
        };

        try {
            const res = await fetch('/api/patients', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(patient)
            });
            const result = await res.json();

            if (res.ok) {
                showToast('Patient registered successfully!');
                form.reset();
                loadPatients();
                switchView('records');
            } else {
                alert(result.error || 'Failed to register patient');
            }
        } catch (err) {
            alert('Network error. Please try again.');
        }
    });
}

// ─── Delete Patient ───
async function deletePatient(id) {
    if (!confirm('Are you sure you want to delete this patient record?')) return;
    try {
        const res = await fetch(`/api/patients/${id}`, { method: 'DELETE' });
        if (res.ok) {
            showToast('Patient record deleted');
            loadPatients();
        }
    } catch (err) {
        alert('Failed to delete record');
    }
}

// ─── Toast Notification ───
function showToast(message) {
    const toast = document.getElementById('toast');
    document.getElementById('toast-text').textContent = message;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 3500);
}

// ─── Clock ───
function updateClock() {
    const now = new Date();
    document.getElementById('current-date').textContent = now.toLocaleDateString('en-IN', {
        weekday: 'short', year: 'numeric', month: 'short', day: 'numeric'
    });
    document.getElementById('current-time').textContent = now.toLocaleTimeString('en-IN', {
        hour: '2-digit', minute: '2-digit'
    });
}
