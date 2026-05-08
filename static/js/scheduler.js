/* ════════════════════════════════════════
   Raichur Health-Reach — Scheduler Module
   Specialist Video Consultation Booking
   ════════════════════════════════════════ */

let specialistsData = [];

async function loadSpecialists() {
    try {
        const res = await fetch('/api/specialists');
        specialistsData = await res.json();
        renderSpecialists();
    } catch (err) {
        console.error('Failed to load specialists:', err);
    }
}

function renderSpecialists() {
    const grid = document.getElementById('specialists-grid');
    if (!specialistsData.length) {
        grid.innerHTML = '<p class="text-gray-500 text-center py-12 col-span-3">No specialists available</p>';
        return;
    }

    const specialtyIcons = {
        'Cardiologist': '🫀',
        'Endocrinologist': '💉',
        'General Physician': '👨‍⚕️',
        'Dermatologist': '🩹',
        'Pediatrician': '👶',
        'Orthopedic Surgeon': '🦴'
    };

    const specialtyColors = {
        'Cardiologist': 'from-red-500/20 to-red-900/10 border-red-500/20',
        'Endocrinologist': 'from-purple-500/20 to-purple-900/10 border-purple-500/20',
        'General Physician': 'from-blue-500/20 to-blue-900/10 border-blue-500/20',
        'Dermatologist': 'from-emerald-500/20 to-emerald-900/10 border-emerald-500/20',
        'Pediatrician': 'from-amber-500/20 to-amber-900/10 border-amber-500/20',
        'Orthopedic Surgeon': 'from-cyan-500/20 to-cyan-900/10 border-cyan-500/20'
    };

    grid.innerHTML = specialistsData.map(doc => {
        const icon = specialtyIcons[doc.specialty] || '👨‍⚕️';
        const colors = specialtyColors[doc.specialty] || 'from-blue-500/20 to-blue-900/10 border-blue-500/20';
        const docId = doc._id?.$oid || doc._id || '';
        const stars = '⭐'.repeat(Math.floor(doc.rating || 0));
        const slots = (doc.available_slots || []).join(', ');
        const langs = (doc.languages || []).join(', ');

        return `
            <div class="glass-card specialist-card rounded-2xl p-6 bg-gradient-to-br ${colors} border cursor-default">
                <div class="flex items-start justify-between mb-4">
                    <div class="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center text-2xl">${icon}</div>
                    <span class="text-xs text-gray-400">${doc.experience}+ yrs exp</span>
                </div>
                <h4 class="text-base font-bold text-white mb-1">${doc.name}</h4>
                <p class="text-sm text-med-accent mb-2">${doc.specialty}</p>
                <p class="text-xs text-gray-400 mb-3">${doc.hospital}</p>
                <div class="space-y-2 text-xs text-gray-400 mb-4">
                    <p>${stars} <span class="ml-1">${doc.rating}/5</span></p>
                    <p>🗣️ ${langs}</p>
                    <p>🕐 ${slots}</p>
                    <p>💰 ₹${doc.consultation_fee || 'N/A'} / session</p>
                </div>
                <button onclick='openBookingModal(${JSON.stringify({id: docId, name: doc.name, specialty: doc.specialty, slots: doc.available_slots})})'
                    class="w-full py-2.5 rounded-xl bg-gradient-to-r from-med-bright to-med-accent text-white text-sm font-semibold hover:opacity-90 transition-all active:scale-[0.98]">
                    Book Video Consult
                </button>
            </div>
        `;
    }).join('');
}

function openBookingModal(doc) {
    document.getElementById('modal-specialist-id').value = doc.id;
    document.getElementById('modal-specialist-name-hidden').value = doc.name;
    document.getElementById('modal-specialty-hidden').value = doc.specialty;
    document.getElementById('modal-doctor-name').textContent = `${doc.name} — ${doc.specialty}`;

    const slotsSelect = document.getElementById('modal-time-slots');
    slotsSelect.innerHTML = '<option value="">Select slot</option>' +
        (doc.slots || []).map(s => `<option value="${s}">${s}</option>`).join('');

    // Set min date to today
    const dateInput = document.querySelector('#booking-form input[name="date"]');
    dateInput.min = new Date().toISOString().split('T')[0];

    document.getElementById('booking-modal').classList.remove('hidden');
    document.getElementById('booking-modal').classList.add('flex');
}

function closeBookingModal() {
    document.getElementById('booking-modal').classList.add('hidden');
    document.getElementById('booking-modal').classList.remove('flex');
    document.getElementById('booking-form').reset();
}

function initScheduler() {
    document.getElementById('booking-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const data = {
            specialist_id: form.specialist_id.value,
            specialist_name: form.specialist_name.value,
            specialty: form.specialty.value,
            patient_name: form.patient_name.value,
            date: form.date.value,
            time_slot: form.time_slot.value,
            reason: form.reason.value
        };

        try {
            const res = await fetch('/api/appointments', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            const result = await res.json();

            if (res.ok) {
                closeBookingModal();
                showToast(`Appointment booked with ${data.specialist_name} on ${data.date} at ${data.time_slot}`);
            } else {
                alert(result.error || 'Booking failed');
            }
        } catch (err) {
            alert('Failed to book appointment. Please try again.');
        }
    });
}
