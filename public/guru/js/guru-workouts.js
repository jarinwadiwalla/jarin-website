/* ==========================================================================
   Guru Dashboard — Workout Tracker Module
   Log workouts, track progression, body measurements
   ========================================================================== */

const EXERCISE_LIBRARY = [
    // Chest
    { name: 'Bench Press', muscle: 'Chest' },
    { name: 'Incline Bench Press', muscle: 'Chest' },
    { name: 'Decline Bench Press', muscle: 'Chest' },
    { name: 'Dumbbell Chest Press', muscle: 'Chest' },
    { name: 'Incline Dumbbell Press', muscle: 'Chest' },
    { name: 'Chest Fly', muscle: 'Chest' },
    { name: 'Cable Fly', muscle: 'Chest' },
    { name: 'Push-up', muscle: 'Chest' },
    // Back
    { name: 'Deadlift', muscle: 'Back' },
    { name: 'Barbell Row', muscle: 'Back' },
    { name: 'Dumbbell Row', muscle: 'Back', defaultUnilateral: true },
    { name: 'Lat Pulldown', muscle: 'Back' },
    { name: 'Pull-up', muscle: 'Back' },
    { name: 'Chin-up', muscle: 'Back' },
    { name: 'Seated Cable Row', muscle: 'Back' },
    { name: 'T-Bar Row', muscle: 'Back' },
    { name: 'Face Pull', muscle: 'Back' },
    // Shoulders
    { name: 'Overhead Press', muscle: 'Shoulders' },
    { name: 'Dumbbell Shoulder Press', muscle: 'Shoulders' },
    { name: 'Lateral Raise', muscle: 'Shoulders', defaultUnilateral: true },
    { name: 'Front Raise', muscle: 'Shoulders' },
    { name: 'Rear Delt Fly', muscle: 'Shoulders' },
    { name: 'Arnold Press', muscle: 'Shoulders' },
    // Biceps
    { name: 'Barbell Curl', muscle: 'Biceps' },
    { name: 'Dumbbell Curl', muscle: 'Biceps', defaultUnilateral: true },
    { name: 'Hammer Curl', muscle: 'Biceps', defaultUnilateral: true },
    { name: 'Preacher Curl', muscle: 'Biceps' },
    { name: 'Cable Curl', muscle: 'Biceps' },
    { name: 'Concentration Curl', muscle: 'Biceps', defaultUnilateral: true },
    // Triceps
    { name: 'Tricep Pushdown', muscle: 'Triceps' },
    { name: 'Tricep Dip', muscle: 'Triceps' },
    { name: 'Overhead Tricep Extension', muscle: 'Triceps' },
    { name: 'Skull Crusher', muscle: 'Triceps' },
    { name: 'Close-Grip Bench Press', muscle: 'Triceps' },
    // Legs
    { name: 'Back Squat', muscle: 'Legs' },
    { name: 'Front Squat', muscle: 'Legs' },
    { name: 'Leg Press', muscle: 'Legs' },
    { name: 'Leg Extension', muscle: 'Legs' },
    { name: 'Leg Curl', muscle: 'Legs' },
    { name: 'Romanian Deadlift', muscle: 'Legs' },
    { name: 'Bulgarian Split Squat', muscle: 'Legs', defaultUnilateral: true },
    { name: 'Lunge', muscle: 'Legs', defaultUnilateral: true },
    { name: 'Calf Raise', muscle: 'Legs' },
    { name: 'Hip Thrust', muscle: 'Legs' },
    // Glutes
    { name: 'Glute Bridge', muscle: 'Glutes' },
    { name: 'Cable Kickback', muscle: 'Glutes', defaultUnilateral: true },
    { name: 'Sumo Deadlift', muscle: 'Glutes' },
    // Core
    { name: 'Plank', muscle: 'Core' },
    { name: 'Hanging Leg Raise', muscle: 'Core' },
    { name: 'Cable Crunch', muscle: 'Core' },
    { name: 'Ab Wheel Rollout', muscle: 'Core' },
    { name: 'Russian Twist', muscle: 'Core' },
    // Cardio
    { name: 'Running', muscle: 'Cardio' },
    { name: 'Cycling', muscle: 'Cardio' },
    { name: 'Rowing Machine', muscle: 'Cardio' },
    { name: 'Jump Rope', muscle: 'Cardio' },
];

const kgToLb = (kg) => kg ? (kg * 2.20462).toFixed(1) : '0';
const lbToKg = (lb) => lb ? (lb / 2.20462).toFixed(1) : '0';
function wkFmtDuration(sec) {
    if (!sec) return '';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? m + 'm ' + (s > 0 ? s + 's' : '') : s + 's';
}

let wkAllWorkouts = [];
let wkAllMeasurements = [];
let wkAllBloodMarkers = [];
let wkAllSex = [];
let wkSexEditId = null;
let wkBloodRanges = {};
let wkForm = null;
let wkView = 'bloodwork';
const WK_DRAFT_KEY = 'guru-wk-draft';

// Marker catalogue, grouped the way lab reports are laid out. Ranges are the
// adult female reference ranges from Bumi Sehat (Gianyar); each can be
// changed by clicking it in Trends. type 'text' markers take a word result
// (Negative, AB+, Clear…) and `normal` lists the results that count as normal.
const BLOOD_MARKER_GROUPS = [
    { id: 'cbc',       label: 'Complete blood count' },
    { id: 'chemistry', label: 'Blood chemistry' },
    { id: 'screening', label: 'Screening tests' },
    { id: 'urine',     label: 'Urine test' },
    { id: 'hormones',  label: 'Hormones' },
];

const BLOOD_MARKER_DEFS = {
    // Complete blood count (Darah lengkap / CBC 3 diff)
    wbc:        { group: 'cbc', label: 'White blood cells (WBC)',       unit: '10³/µL', defaultRange: [4, 10] },
    rbc:        { group: 'cbc', label: 'Red blood cells (RBC)',         unit: '10⁶/µL', defaultRange: [4, 5.2] },
    hemoglobin: { group: 'cbc', label: 'Hemoglobin',                    unit: 'g/dL',   defaultRange: [12, 16] },
    hematocrit: { group: 'cbc', label: 'Hematocrit',                    unit: '%',      defaultRange: [36, 46] },
    mcv:        { group: 'cbc', label: 'MCV (avg red cell size)',       unit: 'fL',     defaultRange: [80, 100] },
    mch:        { group: 'cbc', label: 'MCH (hemoglobin per cell)',     unit: 'pg',     defaultRange: [26, 34] },
    mchc:       { group: 'cbc', label: 'MCHC',                          unit: 'g/dL',   defaultRange: [31, 36] },
    platelets:  { group: 'cbc', label: 'Platelets',                     unit: '10³/µL', defaultRange: [150, 450] },
    lym_pct:    { group: 'cbc', label: 'Lymphocytes %',                 unit: '%',      defaultRange: [20, 40] },
    mxd_pct:    { group: 'cbc', label: 'Mixed cells % (MXD)',           unit: '%',      defaultRange: [1.3, 25.9] },
    neut_pct:   { group: 'cbc', label: 'Neutrophils %',                 unit: '%',      defaultRange: [47, 80] },
    lym_abs:    { group: 'cbc', label: 'Lymphocytes (count)',           unit: '10³/µL', defaultRange: [1, 4] },
    mxd_abs:    { group: 'cbc', label: 'Mixed cells (count)',           unit: '10³/µL', defaultRange: [0.1, 1.6] },
    neut_abs:   { group: 'cbc', label: 'Neutrophils (count)',           unit: '10³/µL', defaultRange: [2.5, 7.5] },
    rdw_cv:     { group: 'cbc', label: 'RDW-CV (red cell size spread)', unit: '%',      defaultRange: [11.6, 15.7] },
    rdw_sd:     { group: 'cbc', label: 'RDW-SD',                        unit: 'fL',     defaultRange: [35, 47] },
    pdw:        { group: 'cbc', label: 'PDW (platelet size spread)',    unit: 'fL',     defaultRange: [9, 13] },
    mpv:        { group: 'cbc', label: 'MPV (avg platelet size)',       unit: 'fL',     defaultRange: [6.8, 10] },
    p_lcr:      { group: 'cbc', label: 'P-LCR (large platelets)',       unit: '%',      defaultRange: [15, 25] },

    // Blood chemistry (Kimia klinik)
    glucose_fasting: { group: 'chemistry', label: 'Fasting blood glucose', unit: 'mg/dL', defaultRange: [70, 105] },

    // Screening (Imuno-serologi)
    hbsag:       { group: 'screening', label: 'Hepatitis B (HBsAg rapid)', type: 'text', options: ['Negative', 'Positive'], normal: ['Negative'] },
    blood_type:  { group: 'screening', label: 'Blood type',                type: 'text', options: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] },
    syphilis:    { group: 'screening', label: 'Syphilis (rapid)',          type: 'text', options: ['Negative', 'Positive'], normal: ['Negative'] },
    hiv:         { group: 'screening', label: 'HIV (rapid screen)',        type: 'text', options: ['Non-reactive', 'Reactive'], normal: ['Non-reactive'] },

    // Urine test (Urinalisa)
    urine_color:        { group: 'urine', label: 'Color',            type: 'text', options: ['Light yellow', 'Yellow', 'Dark yellow', 'Amber', 'Red', 'Brown'], normal: ['Light yellow', 'Yellow', 'Dark yellow'] },
    urine_clarity:      { group: 'urine', label: 'Clarity',          type: 'text', options: ['Clear', 'Slightly cloudy', 'Cloudy'], normal: ['Clear'] },
    urine_sg:           { group: 'urine', label: 'Specific gravity', unit: '',  defaultRange: [1.003, 1.030] },
    urine_ph:           { group: 'urine', label: 'pH',               unit: '',  defaultRange: [4.5, 8.0] },
    urine_leukocytes:   { group: 'urine', label: 'White blood cells', type: 'text', options: ['Negative', 'Trace', '1+', '2+', '3+'], normal: ['Negative'] },
    urine_nitrite:      { group: 'urine', label: 'Nitrite',          type: 'text', options: ['Negative', 'Positive'], normal: ['Negative'] },
    urine_protein:      { group: 'urine', label: 'Protein',          type: 'text', options: ['Negative', 'Trace', '1+', '2+', '3+'], normal: ['Negative'] },
    urine_glucose:      { group: 'urine', label: 'Glucose',          type: 'text', options: ['Negative', 'Trace', '1+', '2+', '3+'], normal: ['Negative'] },
    urine_ketones:      { group: 'urine', label: 'Ketones',          type: 'text', options: ['Negative', 'Trace', '1+', '2+', '3+'], normal: ['Negative'] },
    urine_urobilinogen: { group: 'urine', label: 'Urobilinogen',     type: 'text', options: ['Negative', 'Normal', '1+', '2+'], normal: ['Negative', 'Normal'] },
    urine_bilirubin:    { group: 'urine', label: 'Bilirubin',        type: 'text', options: ['Negative', '1+', '2+', '3+'], normal: ['Negative'] },
    urine_blood:        { group: 'urine', label: 'Blood',            type: 'text', options: ['Negative', 'Trace', '1+', '2+', '3+'], normal: ['Negative'] },

    // Hormones (kept from the original panel)
    free_test_ngdl:  { group: 'hormones', label: 'Free Testosterone',   unit: 'ng/dL',  defaultRange: [5, 21] },
    free_test_pct:   { group: 'hormones', label: 'Free Testosterone %', unit: '%',      defaultRange: [1.5, 4.0] },
    total_test:      { group: 'hormones', label: 'Total Testosterone',  unit: 'ng/dL',  defaultRange: [264, 916] },
    shbg:            { group: 'hormones', label: 'SHBG',                unit: 'nmol/L', defaultRange: [16, 55] },
    estradiol_ratio: { group: 'hormones', label: 'Estradiol Ratio',     unit: '',       defaultRange: [14, 50] },
    estradiol:       { group: 'hormones', label: 'Estradiol',           unit: 'pg/mL',  defaultRange: [7.6, 42.6] },
    prolactin:       { group: 'hormones', label: 'Prolactin',           unit: 'ng/mL',  defaultRange: [4, 15.2] },
    lh:              { group: 'hormones', label: 'LH',                  unit: 'mIU/mL', defaultRange: [1.7, 8.6] },
};

function switchWkView(view) {
    wkView = view;
    document.querySelectorAll('.wk-view-btn').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    document.querySelectorAll('.wk-panel').forEach(p => p.style.display = 'none');
    document.getElementById('wkPanel-' + view).style.display = '';
    if (view === 'history') renderWkHistory();
    if (view === 'progression') renderWkProgression();
    if (view === 'measurements') renderWkMeasurements();
    if (view === 'bloodwork') renderWkBloodwork();
    if (view === 'sex') renderWkSex();
}

// Health tab: Bloodwork and Intimacy. (Workout log, history, progression and
// measurements were removed from the tab; their code and data are kept.)
async function loadWorkouts() {
    try {
        const [bmData, sxData, settingsData] = await Promise.all([
            apiFetch('/api/blood-markers').catch(() => ({ markers: [] })),
            apiFetch('/api/sex').catch(() => ({ entries: [] })),
            apiFetch('/api/settings').catch(() => ({})),
        ]);
        wkAllBloodMarkers = bmData.markers || [];
        wkAllSex = sxData.entries || [];
        wkBloodRanges = settingsData.bloodMarkerRanges || {};
        switchWkView(wkView);
    } catch (e) {
        document.getElementById('wkPanel-bloodwork').innerHTML = '<div class="empty-state"><p>Failed to load.</p></div>';
    }
}

// --- Exercise Library Dropdown ---
function buildExerciseSelect(selectedName) {
    const muscles = [...new Set(EXERCISE_LIBRARY.map(e => e.muscle))];
    let html = '<option value="">Select exercise...</option>';
    for (const m of muscles) {
        html += `<optgroup label="${m}">`;
        for (const ex of EXERCISE_LIBRARY.filter(e => e.muscle === m)) {
            const sel = ex.name === selectedName ? ' selected' : '';
            html += `<option value="${escapeHtml(ex.name)}"${sel}>${escapeHtml(ex.name)}</option>`;
        }
        html += '</optgroup>';
    }
    html += '<optgroup label="Custom"><option value="__custom__">Other (custom)...</option></optgroup>';
    return html;
}

// --- Draft persistence ---
function saveWkDraft() {
    if (!wkForm) return;
    try { localStorage.setItem(WK_DRAFT_KEY, JSON.stringify(wkForm)); } catch (e) { /* quota */ }
}

function loadWkDraft() {
    try {
        const raw = localStorage.getItem(WK_DRAFT_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
}

function clearWkDraft() {
    try { localStorage.removeItem(WK_DRAFT_KEY); } catch (e) { /* */ }
}

function resumeWkDraft() {
    const draft = loadWkDraft();
    if (!draft) return;
    wkForm = draft;
    showToast('Draft restored', 'success');
    renderWkForm();
    switchWkView('log');
}

// --- Start / Repeat ---
function startBlankWorkout() {
    wkForm = {
        id: null,
        date: new Date().toISOString().split('T')[0],
        notes: '',
        durationMinutes: 0,
        bodyweightKg: 0,
        exercises: [],
    };
    renderWkForm();
    switchWkView('log');
}

function repeatWorkout(id) {
    const source = wkAllWorkouts.find(w => w.id === id);
    if (!source) return;
    const exercises = (typeof source.exercises === 'string' ? JSON.parse(source.exercises) : source.exercises) || [];
    wkForm = {
        id: null,
        date: new Date().toISOString().split('T')[0],
        notes: '',
        durationMinutes: 0,
        bodyweightKg: source.bodyweightKg || 0,
        exercises: JSON.parse(JSON.stringify(exercises)),
    };
    showToast('Workout template loaded', 'success');
    renderWkForm();
    switchWkView('log');
}

function editWorkout(id) {
    const source = wkAllWorkouts.find(w => w.id === id);
    if (!source) return;
    const exercises = (typeof source.exercises === 'string' ? JSON.parse(source.exercises) : source.exercises) || [];
    wkForm = {
        id: source.id,
        date: source.date,
        notes: source.notes || '',
        durationMinutes: source.durationMinutes || 0,
        bodyweightKg: source.bodyweightKg || 0,
        exercises: JSON.parse(JSON.stringify(exercises)),
    };
    renderWkForm();
    switchWkView('log');
}

// --- Form Rendering ---
function renderWkForm() {
    const f = wkForm;
    if (!f) {
        const draft = loadWkDraft();
        document.getElementById('wkPanel-log').innerHTML = `<div style="text-align:center;padding:40px;">
            <p style="color:var(--gray-500);margin-bottom:16px;">Start a new workout</p>
            <button class="btn btn-primary" onclick="startBlankWorkout()">New Workout</button>
            ${draft ? `<button class="btn btn-secondary" style="margin-left:8px;" onclick="resumeWkDraft()">Resume Draft</button>` : ''}
        </div>`;
        return;
    }

    let html = '<div class="wk-form">';

    // Header
    html += '<div class="wk-form-header">';
    html += `<div class="form-row" style="gap:8px;margin-bottom:8px;">
        <div class="form-group" style="flex:1;"><label>Date</label><input type="date" id="wkDate" value="${f.date}" onchange="wkForm.date=this.value"></div>
        <div class="form-group" style="flex:1;"><label>Bodyweight</label><div style="display:flex;align-items:center;gap:6px;"><input type="number" id="wkBodyweight" value="${f.bodyweightKg || ''}" step="0.5" placeholder="kg" onchange="wkForm.bodyweightKg=parseFloat(this.value)||0" style="flex:1;"><span style="font-size:12px;color:var(--gray-400);min-width:50px;">${f.bodyweightKg ? kgToLb(f.bodyweightKg) + ' lb' : ''}</span></div></div>
        <div class="form-group" style="flex:1;"><label>Duration (min)</label><input type="number" id="wkDuration" value="${f.durationMinutes || ''}" placeholder="minutes" onchange="wkForm.durationMinutes=parseInt(this.value)||0"></div>
    </div>`;
    html += `<div class="form-group" style="margin-bottom:8px;"><label>Notes</label><input type="text" id="wkNotes" value="${escapeHtml(f.notes)}" placeholder="Optional workout notes" onchange="wkForm.notes=this.value"></div>`;
    html += '</div>';

    // Exercises
    html += '<div class="wk-exercises">';
    f.exercises.forEach((ex, ei) => {
        const libEntry = EXERCISE_LIBRARY.find(l => l.name === ex.name);
        const isCustom = ex.name && !libEntry;
        html += `<div class="wk-exercise-block">`;
        html += `<div class="wk-exercise-header">
            <span class="wk-exercise-num">${ei + 1}</span>
            <select onchange="wkSetExerciseName(${ei}, this.value)" style="flex:1;">${buildExerciseSelect(isCustom ? '__custom__' : ex.name)}</select>
            ${isCustom ? `<input type="text" value="${escapeHtml(ex.name)}" placeholder="Exercise name" onchange="wkForm.exercises[${ei}].name=this.value" style="flex:1;">` : ''}
            <label style="font-size:12px;display:flex;align-items:center;gap:4px;white-space:nowrap;"><input type="checkbox" ${ex.unilateral ? 'checked' : ''} onchange="wkForm.exercises[${ei}].unilateral=this.checked;renderWkForm()"> per arm/leg</label>
            <button class="btn btn-sm" style="background:#ef4444;color:#fff;border:none;" onclick="wkRemoveExercise(${ei})">&#10005;</button>
        </div>`;
        html += `<div style="padding:0 8px 4px;display:flex;gap:8px;align-items:center;">
            <input type="text" value="${escapeHtml(ex.notes || '')}" placeholder="Notes (e.g. back squat, superset)" onchange="wkForm.exercises[${ei}].notes=this.value" style="font-size:12px;padding:4px 8px;flex:1;border:1px solid var(--gray-200);border-radius:4px;">
            <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
                <span style="font-size:11px;color:var(--gray-400);">&#9201;</span>
                <input type="number" value="${ex.durationSec || ''}" placeholder="sec" min="0" onchange="wkForm.exercises[${ei}].durationSec=parseInt(this.value)||0" style="width:60px;font-size:12px;padding:4px 6px;border:1px solid var(--gray-200);border-radius:4px;">
                <span style="font-size:11px;color:var(--gray-400);">${ex.durationSec ? wkFmtDuration(ex.durationSec) : 'time'}</span>
            </div>
        </div>`;

        // Quick-fill buttons
        html += `<div style="padding:4px 8px;display:flex;gap:4px;">
            <button class="btn btn-sm" style="font-size:10px;padding:2px 8px;" onclick="wkQuickFill(${ei},'5x5')">5×5</button>
            <button class="btn btn-sm" style="font-size:10px;padding:2px 8px;" onclick="wkQuickFill(${ei},'3x10')">3×10</button>
            <button class="btn btn-sm" style="font-size:10px;padding:2px 8px;" onclick="wkQuickFill(${ei},'3x8')">3×8</button>
            <button class="btn btn-sm" style="font-size:10px;padding:2px 8px;" onclick="wkQuickFill(${ei},'pyramid')">Pyramid</button>
        </div>`;

        // Sets
        html += '<div class="wk-sets">';
        html += '<div class="wk-set-header"><span>#</span><span>Reps</span><span>Weight (kg)</span><span>lb</span><span></span></div>';
        (ex.sets || []).forEach((s, si) => {
            html += `<div class="wk-set-row">
                <span class="wk-set-num">${si + 1}</span>
                <input type="number" value="${s.reps || ''}" min="1" placeholder="reps" onchange="wkForm.exercises[${ei}].sets[${si}].reps=parseInt(this.value)||0">
                <input type="number" value="${s.weightKg || ''}" min="0" step="0.5" placeholder="kg" onchange="wkForm.exercises[${ei}].sets[${si}].weightKg=parseFloat(this.value)||0;wkUpdateLb(this)">
                <span class="wk-lb">${s.weightKg ? kgToLb(s.weightKg) : ''}</span>
                <button onclick="wkRemoveSet(${ei},${si})" style="background:none;border:none;color:var(--gray-400);cursor:pointer;font-size:14px;">&#10005;</button>
            </div>`;
        });
        html += '</div>';

        html += `<div style="padding:4px 8px;">
            <button class="btn btn-sm" style="font-size:11px;" onclick="wkAddSet(${ei})">+ Add Set</button>
        </div>`;
        html += '</div>';
    });
    html += '</div>';

    // Add exercise + save
    html += `<div style="margin-top:12px;">
        <button class="btn btn-secondary btn-sm" onclick="wkAddExercise()">+ Add Exercise</button>
    </div>`;

    html += `<div class="btn-group" style="margin-top:16px;flex-wrap:wrap;gap:8px;">
        <button class="btn btn-secondary" onclick="saveWkProgress()">Save Progress</button>
        <button class="btn btn-primary" onclick="saveWorkout()">Save &amp; Complete</button>
        <button class="btn btn-secondary" onclick="cancelWorkout()">Cancel</button>
    </div>`;

    html += '</div>';
    document.getElementById('wkPanel-log').innerHTML = html;
}

function wkSetExerciseName(ei, value) {
    if (value === '__custom__') {
        wkForm.exercises[ei].name = '';
    } else {
        wkForm.exercises[ei].name = value;
        const lib = EXERCISE_LIBRARY.find(e => e.name === value);
        if (lib && lib.defaultUnilateral) wkForm.exercises[ei].unilateral = true;
    }
    renderWkForm();
}

function wkAddExercise() {
    if (!wkForm) return;
    wkForm.exercises.push({ name: '', muscle: '', notes: '', unilateral: false, sets: [{ reps: 0, weightKg: 0 }] });
    renderWkForm();
}

function wkRemoveExercise(ei) {
    if (!wkForm) return;
    wkForm.exercises.splice(ei, 1);
    renderWkForm();
}

function wkAddSet(ei) {
    if (!wkForm) return;
    const sets = wkForm.exercises[ei].sets;
    const lastSet = sets[sets.length - 1];
    sets.push({ reps: lastSet?.reps || 0, weightKg: lastSet?.weightKg || 0 });
    renderWkForm();
}

function wkRemoveSet(ei, si) {
    if (!wkForm) return;
    wkForm.exercises[ei].sets.splice(si, 1);
    renderWkForm();
}

function wkQuickFill(ei, scheme) {
    if (!wkForm) return;
    const ex = wkForm.exercises[ei];
    const lastWeight = ex.sets[0]?.weightKg || 0;
    if (scheme === '5x5') ex.sets = Array.from({ length: 5 }, () => ({ reps: 5, weightKg: lastWeight }));
    else if (scheme === '3x10') ex.sets = Array.from({ length: 3 }, () => ({ reps: 10, weightKg: lastWeight }));
    else if (scheme === '3x8') ex.sets = Array.from({ length: 3 }, () => ({ reps: 8, weightKg: lastWeight }));
    else if (scheme === 'pyramid') ex.sets = [10, 8, 6, 4, 2].map(r => ({ reps: r, weightKg: lastWeight }));
    renderWkForm();
}

function wkUpdateLb(input) {
    const val = parseFloat(input.value) || 0;
    const lbSpan = input.parentElement.querySelector('.wk-lb');
    if (lbSpan) lbSpan.textContent = val ? kgToLb(val) : '';
}

function saveWkProgress() {
    if (!wkForm) return;
    saveWkDraft();
    showToast('Progress saved locally', 'success');
}

function cancelWorkout() {
    const hasDraft = !!loadWkDraft();
    if (!hasDraft) {
        wkForm = null;
        renderWkForm();
        return;
    }
    openModal('Cancel Workout', 'Discard your saved progress?', 'Discard', 'btn-danger', () => {
        clearWkDraft();
        wkForm = null;
        renderWkForm();
    });
}

async function saveWorkout() {
    if (!wkForm) return;
    if (!wkForm.exercises.length) { showToast('Add at least one exercise', 'error'); return; }

    try {
        await apiFetch('/api/workouts', {
            method: 'POST',
            body: JSON.stringify({
                id: wkForm.id,
                date: wkForm.date,
                name: '',
                type: 'custom',
                notes: wkForm.notes,
                durationMinutes: wkForm.durationMinutes,
                bodyweightKg: wkForm.bodyweightKg,
                exercises: wkForm.exercises,
                totalVolumeKg: 0,
            })
        });
        clearWkDraft();
        // Auto-save bodyweight as a measurement if provided
        if (wkForm.bodyweightKg > 0) {
            try {
                const existing = wkAllMeasurements.find(m => m.date === wkForm.date);
                const payload = existing
                    ? { ...existing, weightKg: wkForm.bodyweightKg }
                    : { date: wkForm.date, weightKg: wkForm.bodyweightKg, notes: 'From workout log' };
                await apiFetch('/api/measurements', { method: 'POST', body: JSON.stringify(payload) });
            } catch (_e) { /* non-critical */ }
        }
        showToast('Workout saved!', 'success');
        wkForm = null;
        await loadWorkouts();
        // Auto-complete Physical Training habit
        checkPhysicalTrainingHabit();
        switchWkView('history');
    } catch (e) { /* error shown by apiFetch */ }
}

function checkPhysicalTrainingHabit() {
    if (typeof habits === 'undefined' || !habits.length) return;
    const h = habits.find(h => {
        if (h.status !== 'active' || !h.name || isHabitDone(h)) return false;
        const n = h.name.toLowerCase();
        return n.includes('physical') && n.includes('training');
    });
    if (h) toggleHabit(h.id, false);
}

function deleteWorkout(id) {
    openModal('Delete Workout', 'Delete this workout? This cannot be undone.', 'Delete', 'btn-danger', async () => {
        try {
            await apiFetch('/api/workouts', { method: 'DELETE', body: JSON.stringify({ id }) });
            showToast('Workout deleted', 'success');
            await loadWorkouts();
        } catch (e) {}
    });
}

// --- History ---
function renderWkHistory() {
    const container = document.getElementById('wkPanel-history');
    if (!wkAllWorkouts.length) {
        container.innerHTML = '<div class="empty-state"><div class="empty-icon">&#127947;</div><p>No workouts logged yet. Start your first workout!</p></div>';
        return;
    }

    container.innerHTML = wkAllWorkouts.map((w, idx) => {
        const exercises = (typeof w.exercises === 'string' ? JSON.parse(w.exercises) : w.exercises) || [];
        const date = new Date(w.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

        const detailHtml = exercises.map(e => {
            const setsStr = (e.sets || []).map(s => `${s.reps}${s.weightKg ? '×' + s.weightKg + 'kg' : ' reps'}`).join(', ');
            const durStr = e.durationSec ? ' <span style="font-size:11px;color:var(--primary);font-weight:600;">&#9201; ' + wkFmtDuration(e.durationSec) + '</span>' : '';
            return `<div style="margin-bottom:6px;"><strong>${escapeHtml(e.name)}</strong>${e.unilateral ? ' <span style="font-size:10px;color:var(--gray-400);">(per arm/leg)</span>' : ''}${e.notes ? ' <span style="font-size:11px;color:var(--gray-400);">' + escapeHtml(e.notes) + '</span>' : ''}${durStr}<br><span style="font-size:12px;color:var(--gray-500);">${setsStr}</span></div>`;
        }).join('');

        return `<div class="wk-history-card" id="wk-hist-${idx}">
            <div class="wk-history-header" onclick="document.getElementById('wk-hist-${idx}').classList.toggle('open')">
                <div>
                    <div style="font-weight:600;font-size:14px;">${date}</div>
                    <div style="font-size:12px;color:var(--gray-500);">${exercises.length} exercise${exercises.length !== 1 ? 's' : ''}${w.durationMinutes ? ' &middot; ' + w.durationMinutes + ' min' : ''}</div>
                </div>
                <span style="font-size:12px;color:var(--gray-400);">&#9660;</span>
            </div>
            <div class="wk-history-body">
                ${detailHtml}
                ${w.notes ? `<div style="font-size:12px;color:var(--gray-500);margin-top:8px;">Notes: ${escapeHtml(w.notes)}</div>` : ''}
                <div style="display:flex;gap:8px;margin-top:12px;">
                    <button class="btn btn-sm btn-secondary" onclick="event.stopPropagation();repeatWorkout('${w.id}')">Repeat</button>
                    <button class="btn btn-sm btn-secondary" onclick="event.stopPropagation();editWorkout('${w.id}')">Edit</button>
                    <button class="btn btn-sm" style="background:#ef4444;color:#fff;border:none;" onclick="event.stopPropagation();deleteWorkout('${w.id}')">Delete</button>
                </div>
            </div>
        </div>`;
    }).join('');
}

// --- Progression (SVG Charts) ---
function renderWkProgression() {
    const container = document.getElementById('wkPanel-progression');

    // Collect all exercise data across workouts
    const exerciseHistory = {};
    for (const w of wkAllWorkouts) {
        const exercises = (typeof w.exercises === 'string' ? JSON.parse(w.exercises) : w.exercises) || [];
        for (const e of exercises) {
            if (!e.name || !e.sets || !e.sets.length) continue;
            if (!exerciseHistory[e.name]) exerciseHistory[e.name] = [];
            const bestWeight = Math.max(...e.sets.map(s => s.weightKg || 0));
            const bestReps = Math.max(...e.sets.map(s => s.reps || 0));
            exerciseHistory[e.name].push({ date: w.date, bestWeight, bestReps, durationSec: e.durationSec || 0 });
        }
    }

    const exerciseNames = Object.keys(exerciseHistory).sort();
    if (!exerciseNames.length) {
        container.innerHTML = '<div class="empty-state"><p>Log some workouts to see progression charts.</p></div>';
        return;
    }

    // Render a chart for each exercise
    let html = '';
    for (const name of exerciseNames) {
        const sessions = exerciseHistory[name].reverse(); // chronological
        if (sessions.length < 1) continue;

        // Determine if this is a timed exercise (has duration data)
        const isTimed = sessions.some(s => s.durationSec > 0);

        if (isTimed) {
            // For timed exercises, PR = fastest time (lower is better)
            let bestSoFar = Infinity;
            for (const s of sessions) {
                if (s.durationSec > 0 && s.durationSec < bestSoFar) { s.isPR = true; bestSoFar = s.durationSec; }
            }
        } else {
            // For weighted exercises, PR = heaviest weight
            let maxSoFar = 0;
            for (const s of sessions) {
                if (s.bestWeight > maxSoFar) { s.isPR = true; maxSoFar = s.bestWeight; }
            }
        }

        html += `<div class="wk-chart-block">
            <h3 style="font-size:14px;margin-bottom:4px;">${escapeHtml(name)}</h3>
            <div style="font-size:11px;color:var(--gray-400);margin-bottom:8px;">${isTimed ? 'Time (lower is better)' : 'Best weight per session'}</div>
            ${isTimed ? wkBuildTimeChart(sessions) : wkBuildSvgChart(sessions)}
        </div>`;
    }

    container.innerHTML = html;
}

function wkBuildSvgChart(sessions) {
    const W = 500, H = 140, PAD_L = 10, PAD_R = 10, PAD_T = 20, PAD_B = 30;
    const plotW = W - PAD_L - PAD_R;
    const plotH = H - PAD_T - PAD_B;

    const weights = sessions.map(s => s.bestWeight);
    const maxW = Math.max(...weights, 1);
    const minW = Math.min(...weights);
    const range = maxW - minW || 1;

    const xStep = sessions.length > 1 ? plotW / (sessions.length - 1) : plotW / 2;

    // Build points
    const points = sessions.map((s, i) => {
        const x = PAD_L + (sessions.length > 1 ? i * xStep : plotW / 2);
        const y = PAD_T + plotH - ((s.bestWeight - minW) / range) * plotH;
        return { x, y, ...s };
    });

    // SVG line path
    const linePath = points.map((p, i) => (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ');

    // Area fill path
    const areaPath = linePath + ` L${points[points.length - 1].x.toFixed(1)},${PAD_T + plotH} L${points[0].x.toFixed(1)},${PAD_T + plotH} Z`;

    let svg = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;max-height:160px;" preserveAspectRatio="xMidYMid meet">`;

    // Grid lines
    for (let i = 0; i <= 3; i++) {
        const y = PAD_T + (plotH / 3) * i;
        const val = (maxW - (range / 3) * i).toFixed(0);
        svg += `<line x1="${PAD_L}" y1="${y}" x2="${W - PAD_R}" y2="${y}" stroke="var(--gray-200)" stroke-width="0.5"/>`;
        svg += `<text x="${W - PAD_R + 2}" y="${y + 3}" font-size="9" fill="var(--gray-400)">${val}</text>`;
    }

    // Area + Line
    svg += `<path d="${areaPath}" fill="rgba(16,185,129,0.1)" stroke="none"/>`;
    svg += `<path d="${linePath}" fill="none" stroke="#10b981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;

    // Points + Labels
    for (const p of points) {
        const color = p.isPR ? '#f59e0b' : '#10b981';
        const r = p.isPR ? 5 : 3.5;
        svg += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r}" fill="${color}" stroke="#fff" stroke-width="1.5"/>`;
        if (p.isPR) {
            svg += `<text x="${p.x.toFixed(1)}" y="${p.y.toFixed(1) - 8}" text-anchor="middle" font-size="9" font-weight="700" fill="#f59e0b">PR</text>`;
        }
        // Date label on x-axis
        const dateLabel = new Date(p.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        svg += `<text x="${p.x.toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="8" fill="var(--gray-400)">${dateLabel}</text>`;
        // Weight label
        svg += `<text x="${p.x.toFixed(1)}" y="${p.y.toFixed(1) - (p.isPR ? 18 : 8)}" text-anchor="middle" font-size="9" font-weight="600" fill="var(--gray-600)">${p.bestWeight}</text>`;
    }

    svg += '</svg>';
    return svg;
}

function wkBuildTimeChart(sessions) {
    const timedSessions = sessions.filter(s => s.durationSec > 0);
    if (!timedSessions.length) return '<div style="font-size:12px;color:var(--gray-400);">No time data yet.</div>';

    const W = 500, H = 140, PAD_L = 10, PAD_R = 10, PAD_T = 20, PAD_B = 30;
    const plotW = W - PAD_L - PAD_R;
    const plotH = H - PAD_T - PAD_B;

    const times = timedSessions.map(s => s.durationSec);
    const maxT = Math.max(...times);
    const minT = Math.min(...times);
    const range = maxT - minT || 1;

    const xStep = timedSessions.length > 1 ? plotW / (timedSessions.length - 1) : plotW / 2;

    // Y axis inverted: lower time = higher on chart (better)
    const points = timedSessions.map((s, i) => {
        const x = PAD_L + (timedSessions.length > 1 ? i * xStep : plotW / 2);
        const y = PAD_T + ((s.durationSec - minT) / range) * plotH;
        return { x, y, ...s };
    });

    const linePath = points.map((p, i) => (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ');
    const areaPath = linePath + ` L${points[points.length - 1].x.toFixed(1)},${PAD_T + plotH} L${points[0].x.toFixed(1)},${PAD_T + plotH} Z`;

    let svg = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;max-height:160px;" preserveAspectRatio="xMidYMid meet">`;

    // Grid lines
    for (let i = 0; i <= 3; i++) {
        const y = PAD_T + (plotH / 3) * i;
        const val = minT + (range / 3) * i;
        svg += `<line x1="${PAD_L}" y1="${y}" x2="${W - PAD_R}" y2="${y}" stroke="var(--gray-200)" stroke-width="0.5"/>`;
        svg += `<text x="${W - PAD_R + 2}" y="${y + 3}" font-size="9" fill="var(--gray-400)">${wkFmtDuration(Math.round(val))}</text>`;
    }

    // Area + Line (blue theme for time)
    svg += `<path d="${areaPath}" fill="rgba(59,130,246,0.1)" stroke="none"/>`;
    svg += `<path d="${linePath}" fill="none" stroke="#3b82f6" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;

    // Points + Labels
    for (const p of points) {
        const color = p.isPR ? '#f59e0b' : '#3b82f6';
        const r = p.isPR ? 5 : 3.5;
        svg += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r}" fill="${color}" stroke="#fff" stroke-width="1.5"/>`;
        if (p.isPR) {
            svg += `<text x="${p.x.toFixed(1)}" y="${p.y.toFixed(1) - 8}" text-anchor="middle" font-size="9" font-weight="700" fill="#f59e0b">PR</text>`;
        }
        const dateLabel = new Date(p.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        svg += `<text x="${p.x.toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="8" fill="var(--gray-400)">${dateLabel}</text>`;
        svg += `<text x="${p.x.toFixed(1)}" y="${p.y.toFixed(1) - (p.isPR ? 18 : 8)}" text-anchor="middle" font-size="9" font-weight="600" fill="var(--gray-600)">${wkFmtDuration(p.durationSec)}</text>`;
    }

    svg += '</svg>';
    return svg;
}

// --- Measurements ---
function renderWkMeasurements() {
    const container = document.getElementById('wkPanel-measurements');

    let html = '<h3 style="margin-bottom:12px;">Log Measurement</h3>';
    html += '<div class="wk-meas-form">';
    html += `<div class="form-row" style="gap:8px;">
        <div class="form-group" style="flex:1;"><label>Date</label><input type="date" id="measDate" value="${new Date().toISOString().split('T')[0]}"></div>
        <div class="form-group" style="flex:1;"><label>Weight</label>
            <div style="display:flex;gap:4px;align-items:center;">
                <input type="number" id="measWeightKg" step="0.1" placeholder="kg" style="flex:1;" oninput="document.getElementById('measWeightLb').value=this.value?(this.value*2.20462).toFixed(1):''">
                <span style="font-size:12px;color:var(--gray-400);">kg</span>
                <input type="number" id="measWeightLb" step="0.1" placeholder="lb" style="flex:1;" oninput="document.getElementById('measWeightKg').value=this.value?(this.value/2.20462).toFixed(1):''">
                <span style="font-size:12px;color:var(--gray-400);">lb</span>
            </div>
        </div>
        <div class="form-group" style="flex:1;"><label>Body Fat %</label><input type="number" id="measBF" step="0.1" placeholder="%"></div>
        <div class="form-group" style="flex:1;"><label>Muscle Mass (kg)</label><input type="number" id="measMuscle" step="0.1" placeholder="kg"></div>
    </div>`;
    html += `<div class="form-group"><label>Notes</label><input type="text" id="measNotes" placeholder="Optional notes"></div>`;
    html += '<button class="btn btn-primary btn-sm" id="measSaveBtn" data-edit-id="" onclick="saveMeasurement()" style="margin-top:8px;">Save Measurement</button>';
    html += '</div>';

    // History
    if (wkAllMeasurements.length) {
        html += '<h3 style="margin-top:24px;margin-bottom:12px;">History</h3>';
        html += '<div style="overflow-x:auto;"><table style="width:100%;font-size:13px;border-collapse:collapse;">';
        html += '<thead><tr style="border-bottom:2px solid var(--gray-200);text-align:left;"><th style="padding:6px;">Date</th><th>Weight (kg)</th><th>Weight (lb)</th><th>BF%</th><th>Muscle (kg)</th><th>Notes</th><th></th></tr></thead><tbody>';
        for (let i = 0; i < wkAllMeasurements.length; i++) {
            const m = wkAllMeasurements[i];
            const prev = wkAllMeasurements[i + 1];
            const mkDelta = (field, goodDir) => {
                if (!prev || !m[field] || !prev[field]) return '';
                const d = m[field] - prev[field];
                if (Math.abs(d) < 0.05) return '';
                const good = goodDir === 'up' ? d > 0 : d < 0;
                return ` <span style="font-size:10px;color:${good ? '#10b981' : '#ef4444'};">${d > 0 ? '+' : ''}${d.toFixed(1)}</span>`;
            };
            const date = new Date(m.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
            html += `<tr style="border-bottom:1px solid var(--gray-100);">
                <td style="padding:6px;">${date}</td>
                <td>${m.weightKg || '--'}${mkDelta('weightKg', 'down')}</td>
                <td>${m.weightKg ? kgToLb(m.weightKg) : '--'}</td>
                <td>${m.bodyFatPct || '--'}%${mkDelta('bodyFatPct', 'down')}</td>
                <td>${m.chest || '--'}${mkDelta('chest', 'up')}</td>
                <td style="color:var(--gray-500);">${escapeHtml(m.notes || '')}</td>
                <td style="white-space:nowrap;">
                    <button style="background:none;border:none;color:var(--primary);cursor:pointer;font-size:12px;" onclick="editMeasurement('${m.id}')" title="Edit">&#9998;</button>
                    <button style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:12px;" onclick="deleteMeasurement('${m.id}')" title="Delete">&#10005;</button>
                </td>
            </tr>`;
        }
        html += '</tbody></table></div>';
    }

    // Measurement charts — merge workout bodyweights into weight trend
    const chartData = wkAllMeasurements.slice().reverse(); // chronological
    const measDates = new Set(chartData.map(m => m.date));
    const wkWeightPoints = wkAllWorkouts
        .filter(w => w.bodyweightKg > 0 && !measDates.has(w.date))
        .map(w => ({ date: w.date, weightKg: w.bodyweightKg }));
    const allWeightData = [...chartData.filter(m => m.weightKg > 0), ...wkWeightPoints]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map(m => ({ date: m.date, value: m.weightKg }));

    const hasCharts = chartData.length >= 2 || allWeightData.length >= 2;
    if (hasCharts) {
        html += '<h3 style="margin-top:24px;margin-bottom:12px;">Trends</h3>';

        // Weight chart uses merged data (measurements + workout bodyweights)
        if (allWeightData.length >= 2) {
            html += `<div class="wk-chart-block">
                <h3 style="font-size:14px;margin-bottom:8px;">Weight (kg)</h3>
                ${wkBuildMeasChart(allWeightData, '#3b82f6', true)}
            </div>`;
        }

        const otherCharts = [
            { label: 'Body Fat %', field: 'bodyFatPct', color: '#ef4444', lowerBetter: true },
            { label: 'Muscle Mass (kg)', field: 'chest', color: '#10b981', lowerBetter: false },
        ];
        for (const chart of otherCharts) {
            const points = chartData.filter(m => m[chart.field] > 0).map(m => ({ date: m.date, value: m[chart.field] }));
            if (points.length < 2) continue;
            html += `<div class="wk-chart-block">
                <h3 style="font-size:14px;margin-bottom:8px;">${chart.label}</h3>
                ${wkBuildMeasChart(points, chart.color, chart.lowerBetter)}
            </div>`;
        }
    }

    container.innerHTML = html;
}

function wkBuildMeasChart(points, color, lowerBetter) {
    const W = 500, H = 130, PAD_L = 10, PAD_R = 10, PAD_T = 20, PAD_B = 30;
    const plotW = W - PAD_L - PAD_R;
    const plotH = H - PAD_T - PAD_B;

    const vals = points.map(p => p.value);
    const maxV = Math.max(...vals);
    const minV = Math.min(...vals);
    const range = maxV - minV || 1;
    const xStep = points.length > 1 ? plotW / (points.length - 1) : plotW / 2;

    const svgPoints = points.map((p, i) => {
        const x = PAD_L + (points.length > 1 ? i * xStep : plotW / 2);
        const y = PAD_T + plotH - ((p.value - minV) / range) * plotH;
        return { x, y, ...p };
    });

    const linePath = svgPoints.map((p, i) => (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ');
    const areaPath = linePath + ` L${svgPoints[svgPoints.length - 1].x.toFixed(1)},${PAD_T + plotH} L${svgPoints[0].x.toFixed(1)},${PAD_T + plotH} Z`;

    let svg = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;max-height:150px;" preserveAspectRatio="xMidYMid meet">`;

    // Grid
    for (let i = 0; i <= 3; i++) {
        const y = PAD_T + (plotH / 3) * i;
        const val = (maxV - (range / 3) * i).toFixed(1);
        svg += `<line x1="${PAD_L}" y1="${y}" x2="${W - PAD_R}" y2="${y}" stroke="var(--gray-200)" stroke-width="0.5"/>`;
        svg += `<text x="${W - PAD_R + 2}" y="${y + 3}" font-size="9" fill="var(--gray-400)">${val}</text>`;
    }

    svg += `<path d="${areaPath}" fill="${color}15" stroke="none"/>`;
    svg += `<path d="${linePath}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;

    for (const p of svgPoints) {
        svg += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.5" fill="${color}" stroke="#fff" stroke-width="1.5"/>`;
        const dateLabel = new Date(p.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        svg += `<text x="${p.x.toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="8" fill="var(--gray-400)">${dateLabel}</text>`;
        svg += `<text x="${p.x.toFixed(1)}" y="${p.y.toFixed(1) - 8}" text-anchor="middle" font-size="9" font-weight="600" fill="var(--gray-600)">${p.value}</text>`;
    }

    svg += '</svg>';
    return svg;
}

async function saveMeasurement() {
    const editId = document.getElementById('measSaveBtn').dataset.editId;
    const data = {
        date: document.getElementById('measDate').value,
        weightKg: parseFloat(document.getElementById('measWeightKg').value) || 0,
        bodyFatPct: parseFloat(document.getElementById('measBF').value) || 0,
        chest: parseFloat(document.getElementById('measMuscle').value) || 0,
        notes: document.getElementById('measNotes').value.trim(),
    };
    if (editId) data.id = editId;
    try {
        await apiFetch('/api/measurements', { method: 'POST', body: JSON.stringify(data) });
        showToast(editId ? 'Measurement updated!' : 'Measurement saved!', 'success');
        const mData = await apiFetch('/api/measurements');
        wkAllMeasurements = mData.measurements || [];
        renderWkMeasurements();
    } catch (e) {}
}

function editMeasurement(id) {
    const m = wkAllMeasurements.find(x => x.id === id);
    if (!m) return;
    // Scroll to form and pre-fill
    document.getElementById('measDate').value = m.date || '';
    document.getElementById('measWeightKg').value = m.weightKg || '';
    document.getElementById('measWeightLb').value = m.weightKg ? kgToLb(m.weightKg) : '';
    document.getElementById('measBF').value = m.bodyFatPct || '';
    document.getElementById('measMuscle').value = m.chest || '';
    document.getElementById('measNotes').value = m.notes || '';
    // Store editing ID on the save button
    document.getElementById('measSaveBtn').dataset.editId = id;
    document.getElementById('measSaveBtn').textContent = 'Update Measurement';
    document.getElementById('measDate').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function deleteMeasurement(id) {
    openModal('Delete Measurement', 'Delete this measurement?', 'Delete', 'btn-danger', async () => {
        try {
            await apiFetch('/api/measurements', { method: 'DELETE', body: JSON.stringify({ id }) });
            showToast('Deleted', 'success');
            const mData = await apiFetch('/api/measurements');
            wkAllMeasurements = mData.measurements || [];
            renderWkMeasurements();
        } catch (e) {}
    });
}

// ==================== BLOODWORK ====================

function getBloodRange(marker) {
    const custom = wkBloodRanges[marker];
    const def = BLOOD_MARKER_DEFS[marker];
    if (custom && custom.length === 2) return custom;
    return def ? def.defaultRange : [0, 100];
}

function bmIsText(key) { return BLOOD_MARKER_DEFS[key]?.type === 'text'; }

// 'ok' | 'low' | 'high' | 'flag' (abnormal text) | 'info' (no normal defined)
function bmStatus(row) {
    const def = BLOOD_MARKER_DEFS[row.marker];
    if (!def) return 'info';
    if (def.type === 'text') {
        if (!def.normal) return 'info';
        const v = (row.textValue || '').trim().toLowerCase();
        return def.normal.some(n => n.toLowerCase() === v) ? 'ok' : 'flag';
    }
    const [lo, hi] = getBloodRange(row.marker);
    if (row.value < lo) return 'low';
    if (row.value > hi) return 'high';
    return 'ok';
}

function bmDisplayValue(row) {
    return bmIsText(row.marker) ? (row.textValue || '') : String(row.value);
}

function renderWkBloodwork() {
    const container = document.getElementById('wkPanel-bloodwork');
    const today = new Date().toISOString().split('T')[0];
    let html = '';

    // ── Latest panel, grouped, with flags ──
    const dates = [...new Set(wkAllBloodMarkers.map(r => r.date))].sort().reverse();
    if (dates.length > 0) {
        for (const date of dates) {
            const rows = wkAllBloodMarkers.filter(r => r.date === date);
            const notes = rows.find(r => r.notes)?.notes || '';
            const dateLabel = new Date(date + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
            const order = Object.keys(BLOOD_MARKER_DEFS);
            const flagged = rows.filter(r => ['low', 'high', 'flag'].includes(bmStatus(r)))
                .sort((a, b) => order.indexOf(a.marker) - order.indexOf(b.marker));

            html += '<div style="border:1px solid var(--gray-200);border-radius:12px;padding:16px 18px;margin-bottom:16px;background:var(--white);">';
            html += '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;margin-bottom:6px;">';
            html += `<div><h3 style="margin:0;">${dateLabel}</h3>`;
            if (notes) html += `<div style="font-size:12px;color:var(--gray-500);margin-top:2px;">${escapeHtml(notes)}</div>`;
            html += '</div>';
            html += `<div style="display:flex;gap:4px;"><button class="btn btn-secondary btn-sm" onclick="editBloodPanel('${date}')">Edit</button><button class="btn btn-sm" style="background:var(--red);color:#fff;border-color:var(--red);" onclick="deleteBloodPanel('${date}')">Delete</button></div>`;
            html += '</div>';

            if (flagged.length) {
                html += '<div style="background:#fdf2f2;border:1px solid #f5d5d1;border-radius:10px;padding:10px 12px;margin:10px 0 4px;font-size:13px;">';
                html += `<div style="font-weight:600;color:#9b3b32;margin-bottom:4px;">${flagged.length} outside the normal range</div>`;
                html += flagged.map(r => {
                    const def = BLOOD_MARKER_DEFS[r.marker];
                    const st = bmStatus(r);
                    const word = st === 'high' ? 'high' : st === 'low' ? 'low' : 'abnormal';
                    const unit = def.unit ? ' ' + def.unit : '';
                    return `<div>${escapeHtml(def.label)}: <strong>${escapeHtml(bmDisplayValue(r))}${escapeHtml(unit)}</strong> <span style="color:#9b3b32;">(${word})</span></div>`;
                }).join('');
                html += '</div>';
            } else {
                html += '<div style="font-size:13px;color:#3f7d5c;margin:8px 0 4px;">Everything within the normal range.</div>';
            }

            for (const g of BLOOD_MARKER_GROUPS) {
                const gRows = rows.filter(r => BLOOD_MARKER_DEFS[r.marker]?.group === g.id)
                    .sort((a, b) => Object.keys(BLOOD_MARKER_DEFS).indexOf(a.marker) - Object.keys(BLOOD_MARKER_DEFS).indexOf(b.marker));
                if (!gRows.length) continue;
                html += `<details style="margin-top:10px;" ${dates[0] === date ? 'open' : ''}><summary style="cursor:pointer;font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:var(--gray-500);padding:4px 0;">${escapeHtml(g.label)} · ${gRows.length}</summary>`;
                html += '<div style="display:grid;grid-template-columns:1fr auto;gap:2px 16px;font-size:13px;margin-top:6px;">';
                for (const r of gRows) {
                    const def = BLOOD_MARKER_DEFS[r.marker];
                    const st = bmStatus(r);
                    const color = st === 'ok' ? 'var(--gray-800)' : st === 'info' ? 'var(--gray-800)' : '#b4443a';
                    const mark = st === 'high' ? ' ↑' : st === 'low' ? ' ↓' : st === 'flag' ? ' !' : '';
                    const range = def.type === 'text'
                        ? (def.normal ? def.normal.join(' / ') : '')
                        : getBloodRange(r.marker).join('–');
                    html += `<div style="padding:5px 0;border-bottom:1px solid var(--gray-100);">${escapeHtml(def.label)}<div style="font-size:11px;color:var(--gray-400);">${range ? 'Normal: ' + escapeHtml(range) + (def.unit ? ' ' + escapeHtml(def.unit) : '') : ''}</div></div>`;
                    html += `<div style="padding:5px 0;border-bottom:1px solid var(--gray-100);text-align:right;font-weight:600;color:${color};white-space:nowrap;">${escapeHtml(bmDisplayValue(r))}${mark}${def.unit && def.type !== 'text' ? ` <span style="font-weight:400;font-size:11px;color:var(--gray-400);">${escapeHtml(def.unit)}</span>` : ''}</div>`;
                }
                html += '</div></details>';
            }
            html += '</div>';
        }
    } else {
        html += '<div class="empty-state" style="text-align:center;padding:24px;">No lab results yet.</div>';
    }

    // ── Trends: numeric markers with 2+ readings ──
    const byMarker = {};
    for (const row of wkAllBloodMarkers) (byMarker[row.marker] = byMarker[row.marker] || []).push(row);
    const trendKeys = Object.keys(BLOOD_MARKER_DEFS).filter(k => !bmIsText(k) && (byMarker[k] || []).length >= 2);
    if (trendKeys.length) {
        html += '<h3 style="margin:24px 0 4px;">Trends</h3>';
        html += '<p style="font-size:12px;color:var(--gray-400);margin-bottom:12px;">Green band = normal range. Click a range to change it.</p>';
        for (const key of trendKeys) {
            const def = BLOOD_MARKER_DEFS[key];
            const range = getBloodRange(key);
            const points = byMarker[key].slice().sort((a, b) => a.date.localeCompare(b.date)).map(r => ({ date: r.date, value: r.value }));
            html += '<div class="wk-chart-block">';
            html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">';
            html += `<h3 style="font-size:14px;margin:0;">${escapeHtml(def.label)} <span style="font-weight:400;color:var(--gray-400);font-size:12px;">${escapeHtml(def.unit)}</span></h3>`;
            html += `<span style="font-size:11px;color:var(--gray-400);cursor:pointer;" onclick="editBloodRange('${key}')" title="Click to edit range">Range: <span style="color:#10b981;font-weight:600;">${range[0]}–${range[1]}</span></span>`;
            html += '</div>';
            html += wkBuildBloodChart(points, '#5B82B0', range);
            html += '</div>';
        }
    }

    // ── Add / edit form ──
    html += '<details id="bmFormWrap" style="margin-top:24px;"><summary style="cursor:pointer;font-weight:600;">Add or edit a lab report</summary>';
    html += '<div style="background:var(--gray-50);border:1px solid var(--gray-200);border-radius:10px;padding:16px;margin-top:10px;">';
    html += `<div class="form-row" style="gap:8px;margin-bottom:8px;"><div class="form-group" style="flex:1;max-width:180px;"><label>Date</label><input type="date" id="bmDate" value="${today}"></div></div>`;
    for (const g of BLOOD_MARKER_GROUPS) {
        html += `<div style="font-size:11px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:var(--gray-500);margin:14px 0 6px;">${escapeHtml(g.label)}</div>`;
        html += '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px;">';
        for (const [key, def] of Object.entries(BLOOD_MARKER_DEFS)) {
            if (def.group !== g.id) continue;
            const label = `${escapeHtml(def.label)}${def.unit ? ` <span style="color:var(--gray-400);">(${escapeHtml(def.unit)})</span>` : ''}`;
            if (def.type === 'text') {
                html += `<div class="form-group" style="margin:0;"><label style="font-size:11px;">${label}</label><input type="text" id="bm-${key}" list="bmOpts-${key}" placeholder="${escapeHtml((def.normal || def.options)[0])}" style="padding:6px 8px;font-size:13px;"><datalist id="bmOpts-${key}">${def.options.map(o => `<option value="${escapeHtml(o)}">`).join('')}</datalist></div>`;
            } else {
                html += `<div class="form-group" style="margin:0;"><label style="font-size:11px;">${label}</label><input type="number" step="any" id="bm-${key}" placeholder="${def.defaultRange[0]}–${def.defaultRange[1]}" style="padding:6px 8px;font-size:13px;"></div>`;
            }
        }
        html += '</div>';
    }
    html += '<div class="form-group" style="margin-top:12px;"><label style="font-size:11px;">Notes</label><input type="text" id="bmNotes" placeholder="Lab, doctor, fasting…" style="padding:6px 8px;font-size:13px;"></div>';
    html += '<div style="display:flex;gap:8px;margin-top:8px;"><button class="btn btn-primary btn-sm" onclick="saveBloodPanel()">Save report</button><button class="btn btn-secondary btn-sm" onclick="clearBloodForm()">Clear</button></div>';
    html += '</div></details>';

    container.innerHTML = html;
}

function wkBuildBloodChart(points, color, range) {
    const W = 500, H = 150, PAD_L = 10, PAD_R = 40, PAD_T = 20, PAD_B = 30;
    const plotW = W - PAD_L - PAD_R;
    const plotH = H - PAD_T - PAD_B;

    const vals = points.map(p => p.value);
    // Include range in min/max so the band is always visible
    const allVals = [...vals, range[0], range[1]];
    const maxV = Math.max(...allVals);
    const minV = Math.min(...allVals);
    const dataRange = maxV - minV || 1;
    // Add 10% padding
    const padded = dataRange * 0.1;
    const chartMin = minV - padded;
    const chartMax = maxV + padded;
    const chartRange = chartMax - chartMin;

    const xStep = points.length > 1 ? plotW / (points.length - 1) : plotW / 2;

    const toY = (v) => PAD_T + plotH - ((v - chartMin) / chartRange) * plotH;

    const svgPoints = points.map((p, i) => {
        const x = PAD_L + (points.length > 1 ? i * xStep : plotW / 2);
        return { x, y: toY(p.value), ...p };
    });

    const linePath = svgPoints.map((p, i) => (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ');

    let svg = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;max-height:170px;" preserveAspectRatio="xMidYMid meet">`;

    // Healthy range band
    const bandTop = toY(range[1]);
    const bandBottom = toY(range[0]);
    svg += `<rect x="${PAD_L}" y="${bandTop.toFixed(1)}" width="${plotW}" height="${(bandBottom - bandTop).toFixed(1)}" fill="#10b981" opacity="0.1" rx="2"/>`;
    // Range boundary lines
    svg += `<line x1="${PAD_L}" y1="${bandTop.toFixed(1)}" x2="${PAD_L + plotW}" y2="${bandTop.toFixed(1)}" stroke="#10b981" stroke-width="0.5" stroke-dasharray="4,3"/>`;
    svg += `<line x1="${PAD_L}" y1="${bandBottom.toFixed(1)}" x2="${PAD_L + plotW}" y2="${bandBottom.toFixed(1)}" stroke="#10b981" stroke-width="0.5" stroke-dasharray="4,3"/>`;
    // Range labels
    svg += `<text x="${PAD_L + plotW + 3}" y="${bandTop.toFixed(1) + 3}" font-size="8" fill="#10b981">${range[1]}</text>`;
    svg += `<text x="${PAD_L + plotW + 3}" y="${bandBottom.toFixed(1) + 3}" font-size="8" fill="#10b981">${range[0]}</text>`;

    // Grid lines
    for (let i = 0; i <= 3; i++) {
        const y = PAD_T + (plotH / 3) * i;
        const val = (chartMax - (chartRange / 3) * i).toFixed(1);
        svg += `<line x1="${PAD_L}" y1="${y}" x2="${PAD_L + plotW}" y2="${y}" stroke="var(--gray-200)" stroke-width="0.5"/>`;
        svg += `<text x="${PAD_L + plotW + 3}" y="${y + 3}" font-size="9" fill="var(--gray-400)">${val}</text>`;
    }

    // Line
    svg += `<path d="${linePath}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;

    // Points
    for (const p of svgPoints) {
        const inRange = p.value >= range[0] && p.value <= range[1];
        const ptColor = inRange ? color : '#ef4444';
        svg += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="${ptColor}" stroke="#fff" stroke-width="1.5"/>`;
        const dateLabel = new Date(p.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
        svg += `<text x="${p.x.toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="8" fill="var(--gray-400)">${dateLabel}</text>`;
        svg += `<text x="${p.x.toFixed(1)}" y="${p.y.toFixed(1) - 8}" text-anchor="middle" font-size="9" font-weight="600" fill="var(--gray-600)">${p.value}</text>`;
    }

    svg += '</svg>';
    return svg;
}

async function saveBloodPanel() {
    const date = document.getElementById('bmDate').value;
    if (!date) { showToast('Date is required', 'error'); return; }

    const entries = [];
    for (const key of Object.keys(BLOOD_MARKER_DEFS)) {
        const el = document.getElementById('bm-' + key);
        if (!el || !el.value.trim()) continue;
        if (bmIsText(key)) entries.push({ marker: key, text: el.value.trim() });
        else entries.push({ marker: key, value: parseFloat(el.value) });
    }
    if (entries.length === 0) { showToast('Enter at least one result', 'error'); return; }
    const notes = document.getElementById('bmNotes').value.trim();

    try {
        await apiFetch('/api/blood-markers', { method: 'POST', body: JSON.stringify({ date, entries, notes }) });
        showToast('Lab report saved', 'success');
        const bmData = await apiFetch('/api/blood-markers');
        wkAllBloodMarkers = bmData.markers || [];
        renderWkBloodwork();
    } catch (e) {}
}

function deleteBloodPanel(date) {
    const dateLabel = new Date(date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    openModal('Delete Lab Report', `Delete all results for ${dateLabel}?`, 'Delete', 'btn-danger', async () => {
        try {
            await apiFetch('/api/blood-markers', { method: 'DELETE', body: JSON.stringify({ date }) });
            showToast('Report deleted', 'success');
            const bmData = await apiFetch('/api/blood-markers');
            wkAllBloodMarkers = bmData.markers || [];
            renderWkBloodwork();
        } catch (e) {}
    });
}

function editBloodPanel(date) {
    const rows = wkAllBloodMarkers.filter(r => r.date === date);
    if (!rows.length) return;
    const wrap = document.getElementById('bmFormWrap');
    if (wrap) wrap.open = true;
    for (const key of Object.keys(BLOOD_MARKER_DEFS)) {
        const el = document.getElementById('bm-' + key);
        if (el) el.value = '';
    }
    document.getElementById('bmDate').value = date;
    for (const r of rows) {
        const el = document.getElementById('bm-' + r.marker);
        if (el) el.value = bmDisplayValue(r);
    }
    document.getElementById('bmNotes').value = rows.find(r => r.notes)?.notes || '';
    document.getElementById('bmDate').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function clearBloodForm() {
    document.getElementById('bmDate').value = new Date().toISOString().split('T')[0];
    for (const key of Object.keys(BLOOD_MARKER_DEFS)) {
        const el = document.getElementById('bm-' + key);
        if (el) el.value = '';
    }
    document.getElementById('bmNotes').value = '';
}

// ==================== SEX LOG ====================

// ── Intimacy log ──
// Each entry is either one intimate time on a day (period 'day', count 1+)
// or a backfilled monthly total (period 'month', date = YYYY-MM-01, count N).
// Older rows also carry selfOrgasms / partnerOrgasms; those are kept in the
// database but no longer shown.

// Local-date midnight for "YYYY-MM-DD" — avoids the UTC drift that bites if
// you new Date(dateStr) directly near midnight in a non-UTC zone.
function wkSexParseDate(s) { return new Date(s + 'T00:00:00'); }

function wkSexCount(e) {
    const n = parseInt(e.count, 10);
    return Number.isFinite(n) && n > 0 ? n : 1;
}

function wkSexIsMonthly(e) { return e.period === 'month'; }

function wkSexLocalDateStr(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function wkSexMonthKey(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

function wkSexMonthLabel(key, opts) {
    return new Date(key + '-01T00:00:00').toLocaleDateString('en-US', opts || { month: 'long', year: 'numeric' });
}

// Totals per "YYYY-MM", summing single entries and monthly totals.
function wkSexMonthTotals() {
    const totals = new Map();
    for (const e of wkAllSex) {
        const key = e.date.slice(0, 7);
        totals.set(key, (totals.get(key) || 0) + wkSexCount(e));
    }
    return totals;
}

// The last N month keys ending with the current month, oldest → newest.
function wkSexLastMonthKeys(n) {
    const keys = [];
    const now = new Date();
    for (let i = n - 1; i >= 0; i--) {
        keys.push(wkSexMonthKey(new Date(now.getFullYear(), now.getMonth() - i, 1)));
    }
    return keys;
}

function wkSexComputeStats(months) {
    const totals = wkSexMonthTotals();
    const keys = wkSexLastMonthKeys(months);
    const curKey = keys[keys.length - 1];

    // Average over the full months before this one, starting from the first
    // month that has anything logged, so empty months before you started
    // tracking don't drag the average down.
    const past = keys.slice(0, -1);
    const firstIdx = past.findIndex(k => totals.has(k));
    const counted = firstIdx === -1 ? [] : past.slice(firstIdx);
    const avgPerMonth = counted.length
        ? counted.reduce((s, k) => s + (totals.get(k) || 0), 0) / counted.length
        : null;

    let best = null;
    for (const k of keys) {
        const v = totals.get(k) || 0;
        if (v > 0 && (!best || v > best.count)) best = { key: k, count: v };
    }

    // Days since last single entry (monthly totals have no exact day).
    const todayMid = new Date(); todayMid.setHours(0, 0, 0, 0);
    const lastDay = wkAllSex.filter(e => !wkSexIsMonthly(e)).map(e => e.date).sort().pop();
    const daysSinceLast = lastDay ? Math.round((todayMid - wkSexParseDate(lastDay)) / 86400000) : null;

    return {
        avgPerMonth,
        avgMonths: counted.length,
        best,
        daysSinceLast,
        thisMonth: totals.get(curKey) || 0,
        inWindowTotal: keys.reduce((s, k) => s + (totals.get(k) || 0), 0),
        totals,
        keys,
    };
}

// ── Year view ──
// Jan–Dec bars for one calendar year, with the monthly average drawn as a
// dashed line. The average covers months from the first one with anything
// logged through the last finished month (the current month is still in
// progress, so it doesn't drag the average down).
let wkSexYear = new Date().getFullYear();

function wkSexSetYear(y) {
    wkSexYear = y;
    renderWkSex();
}

function wkSexYearStats(year) {
    const totals = wkSexMonthTotals();
    const now = new Date();
    const months = [];
    for (let m = 0; m < 12; m++) {
        const key = year + '-' + String(m + 1).padStart(2, '0');
        months.push({ key, m, count: totals.get(key) || 0 });
    }
    const total = months.reduce((s, x) => s + x.count, 0);

    // Last month that counts toward the average: December for past years,
    // last month for this year (or this month if it's January).
    let endIdx = 11;
    if (year === now.getFullYear()) endIdx = Math.max(0, now.getMonth() - 1);
    if (year > now.getFullYear()) endIdx = -1;
    const startIdx = months.findIndex(x => x.count > 0);
    let avg = null, avgFrom = null, avgTo = null;
    if (startIdx !== -1 && startIdx <= endIdx) {
        const span = months.slice(startIdx, endIdx + 1);
        avg = span.reduce((s, x) => s + x.count, 0) / span.length;
        avgFrom = months[startIdx].key;
        avgTo = months[endIdx].key;
    }
    let best = null;
    for (const x of months) if (x.count > 0 && (!best || x.count > best.count)) best = x;
    return { months, total, avg, avgFrom, avgTo, best };
}

function wkSexYearsWithData() {
    const years = new Set(wkAllSex.map(e => parseInt(e.date.slice(0, 4), 10)));
    years.add(new Date().getFullYear());
    return [...years].filter(Number.isFinite).sort((a, b) => a - b);
}

function wkSexBuildYearChart(year, st) {
    const now = new Date();
    // Narrow screens get a narrower canvas so the text renders larger.
    const narrow = window.innerWidth < 600;
    const W = narrow ? 360 : 640, H = narrow ? 230 : 240, PAD_L = narrow ? 24 : 34, PAD_R = narrow ? 4 : 12, PAD_T = 26, PAD_B = 30;
    const plotW = W - PAD_L - PAD_R;
    const plotH = H - PAD_T - PAD_B;
    const maxVal = Math.max(1, ...st.months.map(x => x.count), st.avg || 0);
    const step = maxVal <= 5 ? 1 : maxVal <= 10 ? 2 : maxVal <= 25 ? 5 : 10;
    const top = Math.ceil(maxVal / step) * step;
    const yFor = v => PAD_T + plotH - (v / top) * plotH;
    const slot = plotW / 12;
    const barW = Math.min(34, slot * (narrow ? 0.7 : 0.62));

    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Intimate times per month in ${year}" preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto;display:block;font-family:var(--font-ui, Inter, sans-serif);">`;

    for (let t = 0; t <= top; t += step) {
        const y = yFor(t);
        svg += `<line x1="${PAD_L}" y1="${y}" x2="${PAD_L + plotW}" y2="${y}" stroke="var(--gray-200)" stroke-width="1"/>`;
        svg += `<text x="${PAD_L - 8}" y="${y + 4}" font-size="11" text-anchor="end" fill="var(--gray-400)">${t}</text>`;
    }

    st.months.forEach(x => {
        const cx = PAD_L + slot * x.m + slot / 2;
        const isFuture = year > now.getFullYear() || (year === now.getFullYear() && x.m > now.getMonth());
        const isCurrent = year === now.getFullYear() && x.m === now.getMonth();
        const h = (x.count / top) * plotH;
        const y = PAD_T + plotH - h;
        const fill = x.count === 0 ? 'none' : (isCurrent ? '#db2777' : '#ec8fb8');
        if (x.count > 0) {
            svg += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}" rx="5"><title>${wkSexMonthLabel(x.key)}: ${x.count}</title></rect>`;
            svg += `<text x="${cx.toFixed(1)}" y="${(y - 7).toFixed(1)}" font-size="13" font-weight="600" text-anchor="middle" fill="var(--gray-800)">${x.count}</text>`;
        } else if (!isFuture) {
            svg += `<text x="${cx.toFixed(1)}" y="${(PAD_T + plotH - 7).toFixed(1)}" font-size="12" text-anchor="middle" fill="var(--gray-300)">0</text>`;
        }
        const label = new Date(year, x.m, 1).toLocaleDateString('en-US', { month: 'short' });
        svg += `<text x="${cx.toFixed(1)}" y="${H - 9}" font-size="12" text-anchor="middle" fill="${isFuture ? 'var(--gray-300)' : 'var(--gray-500)'}" font-weight="${isCurrent ? 700 : 500}">${label}</text>`;
    });

    if (st.avg !== null) {
        const y = yFor(st.avg);
        svg += `<line x1="${PAD_L}" y1="${y.toFixed(1)}" x2="${PAD_L + plotW}" y2="${y.toFixed(1)}" stroke="#9d174d" stroke-width="1.5" stroke-dasharray="5 4" opacity="0.75"/>`;
    }

    svg += '</svg>';
    return svg;
}

function wkSexYearPanel() {
    const year = wkSexYear;
    const st = wkSexYearStats(year);
    const years = wkSexYearsWithData();
    const avgTxt = st.avg === null ? '—' : (st.avg >= 10 ? Math.round(st.avg) : st.avg.toFixed(1));
    const rangeTxt = st.avg === null ? 'not enough months yet'
        : (st.avgFrom === st.avgTo
            ? wkSexMonthLabel(st.avgFrom, { month: 'short' })
            : `${wkSexMonthLabel(st.avgFrom, { month: 'short' })}–${wkSexMonthLabel(st.avgTo, { month: 'short' })}`);
    const bestTxt = st.best ? `${new Date(year, st.best.m, 1).toLocaleDateString('en-US', { month: 'long' })} · ${st.best.count}` : '—';

    let html = '<div style="background:#fff;border:1px solid #f5d0e1;border-radius:14px;padding:18px 20px 12px;margin-bottom:16px;">';
    html += '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">';
    html += `<h3 style="margin:0;">Intimate time in ${year}</h3>`;
    if (years.length > 1) {
        html += '<div style="display:flex;gap:4px;">';
        for (const y of years) {
            html += `<button type="button" class="btn btn-sm ${y === year ? 'btn-primary' : 'btn-secondary'}" onclick="wkSexSetYear(${y})">${y}</button>`;
        }
        html += '</div>';
    }
    html += '</div>';

    html += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:16px;">';
    html += `<div style="background:#fdf2f8;border-radius:10px;padding:10px 14px;"><div style="font-size:10.5px;letter-spacing:0.12em;text-transform:uppercase;color:#9d174d;font-weight:600;">Avg per month</div><div style="font-size:30px;line-height:1.15;font-family:var(--font-display, Georgia, serif);color:var(--gray-900);">${avgTxt}</div><div style="font-size:11px;color:var(--gray-500);">${rangeTxt}</div></div>`;
    html += `<div style="background:var(--gray-50);border-radius:10px;padding:10px 14px;"><div style="font-size:10.5px;letter-spacing:0.12em;text-transform:uppercase;color:var(--gray-500);font-weight:600;">Total in ${year}</div><div style="font-size:30px;line-height:1.15;font-family:var(--font-display, Georgia, serif);color:var(--gray-900);">${st.total}</div><div style="font-size:11px;color:var(--gray-500);">so far</div></div>`;
    html += `<div style="background:var(--gray-50);border-radius:10px;padding:10px 14px;"><div style="font-size:10.5px;letter-spacing:0.12em;text-transform:uppercase;color:var(--gray-500);font-weight:600;">Best month</div><div style="font-size:20px;line-height:1.5;font-family:var(--font-display, Georgia, serif);color:var(--gray-900);">${bestTxt}</div></div>`;
    html += '</div>';

    html += wkSexBuildYearChart(year, st);
    if (st.avg !== null) {
        html += `<div style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--gray-500);margin:6px 0 4px;"><svg width="26" height="6" aria-hidden="true"><line x1="0" y1="3" x2="26" y2="3" stroke="#9d174d" stroke-width="1.5" stroke-dasharray="5 4"/></svg>Average, ${avgTxt} a month (${rangeTxt})</div>`;
    }
    html += '</div>';
    return html;
}

let wkSexMode = 'day';

function wkSexSetMode(mode) {
    wkSexMode = mode === 'month' ? 'month' : 'day';
    renderWkSex();
}

function renderWkSex() {
    const container = document.getElementById('wkPanel-sex');
    const editing = wkSexEditId ? wkAllSex.find(e => e.id === wkSexEditId) : null;
    if (editing) wkSexMode = wkSexIsMonthly(editing) ? 'month' : 'day';
    const isMonth = wkSexMode === 'month';

    const now = new Date();
    const today = wkSexLocalDateStr(now);
    const lastMonthKey = wkSexMonthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
    const date = editing && !isMonth ? editing.date : today;
    const monthVal = editing && isMonth ? editing.date.slice(0, 7) : lastMonthKey;
    const countVal = editing ? wkSexCount(editing) : (isMonth ? '' : 1);
    const notes = editing?.notes || '';

    // Stat tiles
    const s = wkSexComputeStats(12);
    const weekStart = new Date(now); weekStart.setDate(now.getDate() - now.getDay());
    const weekStr = wkSexLocalDateStr(weekStart);
    const thisWeek = wkAllSex.filter(e => !wkSexIsMonthly(e) && e.date >= weekStr).reduce((t, e) => t + wkSexCount(e), 0);
    const lastMonth = s.totals.get(lastMonthKey) || 0;
    const avgFmt = s.avgPerMonth === null ? '—' : (s.avgPerMonth >= 10 ? Math.round(s.avgPerMonth) : s.avgPerMonth.toFixed(1));

    let html = '';
    html += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:12px;margin-bottom:16px;">';
    html += `<div class="stat-card"><div class="label">This Week</div><div class="value">${thisWeek}</div></div>`;
    html += `<div class="stat-card"><div class="label">This Month</div><div class="value">${s.thisMonth}</div></div>`;
    html += `<div class="stat-card"><div class="label">Last Month</div><div class="value">${lastMonth}</div></div>`;
    html += `<div class="stat-card"><div class="label">Avg / Month</div><div class="value">${avgFmt}</div></div>`;
    html += '</div>';

    // Form
    html += `<h3 style="margin-bottom:12px;">${editing ? 'Edit Entry' : 'Log Intimate Time'}</h3>`;
    html += '<div style="background:var(--gray-50);border:1px solid var(--gray-200);border-radius:8px;padding:16px;margin-bottom:20px;">';

    if (!editing) {
        html += '<div style="display:flex;gap:4px;margin-bottom:14px;">';
        html += `<button type="button" class="btn ${!isMonth ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="wkSexSetMode('day')">One time</button>`;
        html += `<button type="button" class="btn ${isMonth ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="wkSexSetMode('month')">Monthly total</button>`;
        html += '</div>';
    }

    html += '<div class="form-row" style="gap:12px;margin-bottom:12px;flex-wrap:wrap;">';
    if (isMonth) {
        html += `<div class="form-group" style="flex:1;max-width:200px;margin:0;"><label>Month</label><input type="month" id="sxMonth" value="${monthVal}" max="${today.slice(0, 7)}"></div>`;
        html += `<div class="form-group" style="flex:1;max-width:140px;margin:0;"><label>Times that month</label><input type="number" id="sxCount" min="1" max="99" inputmode="numeric" value="${countVal}" placeholder="e.g. 8"></div>`;
    } else {
        html += `<div class="form-group" style="flex:1;max-width:200px;margin:0;"><label>Date</label><input type="date" id="sxDate" value="${date}"></div>`;
    }
    html += '</div>';

    if (isMonth && !editing) {
        html += '<p style="font-size:12px;color:var(--gray-500);margin:0 0 12px;">For catching up on past months. If you also log single times in that month, they add on top of this total.</p>';
    }

    html += `<div class="form-group" style="margin:0 0 12px;"><label style="font-size:11px;">Notes (optional)</label><textarea id="sxNotes" placeholder="Mood, context, anything worth remembering..." style="width:100%;min-height:60px;padding:8px;font-size:13px;border:1px solid var(--gray-200);border-radius:6px;font-family:inherit;resize:vertical;">${escapeHtml(notes)}</textarea></div>`;

    html += '<div style="display:flex;gap:8px;">';
    html += `<button class="btn btn-primary btn-sm" onclick="saveSexEntry()">${editing ? 'Update Entry' : 'Save Entry'}</button>`;
    if (editing) {
        html += `<button class="btn btn-secondary btn-sm" onclick="cancelSexEdit()">Cancel</button>`;
    } else {
        html += `<button class="btn btn-secondary btn-sm" onclick="clearSexForm()">Clear</button>`;
    }
    html += '</div>';
    html += '</div>';

    // Year chart
    if (wkAllSex.length > 0) html += wkSexYearPanel();

    // History
    if (wkAllSex.length === 0) {
        html += '<div class="empty-state" style="text-align:center;padding:32px;color:var(--gray-400);"><p>No entries yet.</p></div>';
    } else {
        html += '<h3 style="margin-bottom:12px;">History</h3>';
        for (const e of wkAllSex) {
            const n = wkSexCount(e);
            const monthly = wkSexIsMonthly(e);
            const dateLabel = monthly
                ? wkSexMonthLabel(e.date.slice(0, 7))
                : wkSexParseDate(e.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
            const detail = monthly
                ? `Monthly total · <strong>${n}</strong> ${n === 1 ? 'time' : 'times'}`
                : (n > 1 ? `Intimate time · <strong>${n}</strong> times` : 'Intimate time');
            html += '<div style="background:var(--gray-50);border:1px solid var(--gray-200);border-radius:8px;padding:12px;margin-bottom:8px;">';
            html += '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">';
            html += `<div><strong style="font-size:14px;">${dateLabel}</strong><div style="font-size:13px;color:var(--gray-600);margin-top:2px;">${detail}</div></div>`;
            html += `<div style="display:flex;gap:4px;flex-shrink:0;"><button class="btn btn-secondary" style="padding:3px 8px;font-size:11px;" onclick="editSexEntry('${e.id}')">Edit</button><button class="btn" style="padding:3px 8px;font-size:11px;background:var(--red);color:#fff;border:none;border-radius:4px;cursor:pointer;" onclick="deleteSexEntry('${e.id}')">Delete</button></div>`;
            html += '</div>';
            if (e.notes) html += `<div style="font-size:12px;color:var(--gray-500);margin-top:6px;white-space:pre-wrap;">${escapeHtml(e.notes)}</div>`;
            html += '</div>';
        }
    }

    container.innerHTML = html;
}

async function saveSexEntry() {
    const editing = wkSexEditId ? wkAllSex.find(e => e.id === wkSexEditId) : null;
    const notes = document.getElementById('sxNotes').value.trim();
    let payload;

    if (wkSexMode === 'month') {
        const month = document.getElementById('sxMonth').value;
        const count = parseInt(document.getElementById('sxCount').value, 10);
        if (!month) { showToast('Pick a month', 'error'); return; }
        if (!Number.isFinite(count) || count < 1) { showToast('Enter how many times', 'error'); return; }
        payload = { period: 'month', date: month + '-01', count, notes };
    } else {
        const date = document.getElementById('sxDate').value;
        if (!date) { showToast('Date is required', 'error'); return; }
        payload = { period: 'day', date, count: editing ? wkSexCount(editing) : 1, notes };
    }
    if (wkSexEditId) payload.id = wkSexEditId;

    try {
        await apiFetch('/api/sex', { method: 'POST', body: JSON.stringify(payload) });
        showToast(wkSexEditId ? 'Entry updated' : 'Entry saved', 'success');
        wkSexEditId = null;
        const sxData = await apiFetch('/api/sex');
        wkAllSex = sxData.entries || [];
        renderWkSex();
    } catch (e) {}
}

function clearSexForm() {
    wkSexEditId = null;
    renderWkSex();
}

function cancelSexEdit() {
    wkSexEditId = null;
    renderWkSex();
}

function editSexEntry(id) {
    wkSexEditId = id;
    renderWkSex();
    (document.getElementById('sxDate') || document.getElementById('sxMonth'))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function deleteSexEntry(id) {
    const entry = wkAllSex.find(e => e.id === id);
    if (!entry) return;
    const dateLabel = wkSexIsMonthly(entry)
        ? wkSexMonthLabel(entry.date.slice(0, 7)) + ' monthly total'
        : wkSexParseDate(entry.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    openModal('Delete Entry', `Delete the entry for ${dateLabel}?`, 'Delete', 'btn-danger', async () => {
        try {
            await apiFetch('/api/sex', { method: 'DELETE', body: JSON.stringify({ id }) });
            showToast('Entry deleted', 'success');
            const sxData = await apiFetch('/api/sex');
            wkAllSex = sxData.entries || [];
            if (wkSexEditId === id) wkSexEditId = null;
            renderWkSex();
        } catch (e) {}
    });
}

function editBloodRange(marker) {
    const def = BLOOD_MARKER_DEFS[marker];
    const current = getBloodRange(marker);
    const input = prompt(`${def.label} healthy range (low–high):`, `${current[0]}–${current[1]}`);
    if (!input) return;
    const parts = input.split(/[–\-,\s]+/).map(Number).filter(n => !isNaN(n));
    if (parts.length !== 2 || parts[0] >= parts[1]) { showToast('Enter two numbers: low–high', 'error'); return; }
    wkBloodRanges[marker] = parts;
    // Save to settings
    apiFetch('/api/settings', {
        method: 'POST',
        body: JSON.stringify({ bloodMarkerRanges: wkBloodRanges }),
    }).catch(() => {});
    renderWkBloodwork();
}
