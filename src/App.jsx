import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Leaf,
  Sparkles,
  FilePlus2,
  Printer,
  FileText,
  History,
  Plus,
  Trash2,
  Save,
  Search,
  IndianRupee,
  Wallet,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  X,
  Edit3,
  Loader2,
  BookOpen,
  Brain,
  Activity,
  User,
  ClipboardList,
  HeartPulse,
  Calendar,
  Phone,
  Check,
  Receipt,
  Stethoscope,
  Lock,
  Mail,
  LogOut,
  Cloud,
  CloudOff,
  RefreshCw,
  Eye,
  EyeOff,
  ShieldCheck
} from 'lucide-react';

// ============================================================================
// CONSTANTS & CONFIGURATION
// ============================================================================

const STORAGE_KEY = 'yukta_homoeocare_visits_v5';
const AUTH_SESSION_KEY = 'yukta_homoeocare_supabase_session_v1';
const MANUAL_SB_KEY = 'yukta_homoeocare_manual_sb_config_v1';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const POTENCY_OPTIONS = ['Q', '3X', '6X', '12X', '30C', '200C', '1M', '10M', '50M', 'CM', 'LM1'];
const FORM_OPTIONS = [
  'Globules / Pills',
  'Drops',
  'Mother Tincture',
  'Trituration / Powder',
  'Biochemic Tablets'
];
const PAYMENT_MODES = ['Cash', 'UPI', 'Card', 'Bank Transfer'];

const BOTTLE_OPTIONS = [
  { id: 'Red Cap', label: 'Red Cap', displayName: 'Red Cap Bottle', shortLabel: 'Red', hex: '#DC2626', type: 'vial' },
  { id: 'Blue Cap', label: 'Blue Cap', displayName: 'Blue Cap Bottle', shortLabel: 'Blue', hex: '#2563EB', type: 'vial' },
  { id: 'Green Cap', label: 'Green Cap', displayName: 'Green Cap Bottle', shortLabel: 'Green', hex: '#16A34A', type: 'vial' },
  { id: 'Yellow Cap', label: 'Yellow Cap', displayName: 'Yellow Cap Bottle', shortLabel: 'Yellow', hex: '#EAB308', type: 'vial' },
  { id: 'White Cap', label: 'White Cap', displayName: 'White Cap Bottle', shortLabel: 'White', hex: '#F8FAFC', borderHex: '#94A3B8', type: 'vial' },
  { id: 'Orange Cap', label: 'Orange Cap', displayName: 'Orange Cap Bottle', shortLabel: 'Orange', hex: '#EA580C', type: 'vial' },
  { id: 'Pink Cap', label: 'Pink Cap', displayName: 'Pink Cap Bottle', shortLabel: 'Pink', hex: '#DB2777', type: 'vial' },
  { id: 'Purple Cap', label: 'Purple Cap', displayName: 'Purple Cap Bottle', shortLabel: 'Purple', hex: '#7C3AED', type: 'vial' },
  { id: 'Black Cap', label: 'Black Cap', displayName: 'Black Cap Bottle', shortLabel: 'Black', hex: '#1F2937', type: 'vial' },
  { id: 'Dropper Bottle', label: 'Dropper Bottle', displayName: 'Dropper Bottle', shortLabel: 'Dropper', hex: '#0284C7', type: 'dropper' },
  { id: 'Powder Packet', label: 'Powder Packet', displayName: 'Powder Packet', shortLabel: 'Packet', hex: '#D97706', type: 'packet' }
];

function getBottleMeta(bottleId) {
  return BOTTLE_OPTIONS.find((b) => b.id === bottleId) || BOTTLE_OPTIONS[0];
}

function getNextUnusedBottleColor(existingRows = []) {
  const used = new Set(existingRows.map((r) => r.bottleColor));
  const nextAvailable = BOTTLE_OPTIONS.find((b) => b.type === 'vial' && !used.has(b.id));
  if (nextAvailable) return nextAvailable.id;
  return BOTTLE_OPTIONS[existingRows.length % 9].id;
}

const DEFAULT_REGIMEN_ADVICE = `Dietary Management:
• Light, freshly cooked meals on time.
• Avoid oily, spicy, processed foods.
• Drink adequate plain water daily.

Auxiliary Management:
• Sleep 7–8 hours regularly.
• Walk/stretch 20 mins daily.
• Practice deep breathing; avoid triggers.`;

// Static Vite env reader — Vite requires literal dot notation (import.meta.env.VITE_*)
// so production builds on Vercel statically inject the environment variables.
function getSupabaseConfig() {
  let envUrl = '';
  let envKey = '';
  try {
    envUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
    envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  } catch {
    // Fallback for non-Vite preview sandboxes
  }
  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey, source: 'env' };
  }
  try {
    const saved = JSON.parse(localStorage.getItem(MANUAL_SB_KEY) || 'null');
    if (saved?.url && saved?.anonKey) {
      return {
        url: String(saved.url).trim().replace(/\/+$/, ''),
        anonKey: String(saved.anonKey).trim(),
        source: 'manual'
      };
    }
  } catch {
    // Ignore parse errors
  }
  return { url: '', anonKey: '', source: 'none' };
}

// ============================================================================
// LIGHTWEIGHT SUPABASE AUTH & CLOUD SYNC CLIENT (ZERO EXTRA DEPENDENCIES)
// ============================================================================

async function supabaseSignIn(config, email, password) {
  const res = await fetch(`${config.url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: config.anonKey
    },
    body: JSON.stringify({ email: email.trim(), password })
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error_description || data?.msg || data?.message || 'Invalid email or password.');
  }
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
    user: data.user
  };
}

async function supabaseRefreshSession(config, refreshToken) {
  const res = await fetch(`${config.url}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: config.anonKey
    },
    body: JSON.stringify({ refresh_token: refreshToken })
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error('Session expired. Please sign in again.');
  }
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
    user: data.user
  };
}

async function supabaseSignOut(config, accessToken) {
  if (!config?.url || !accessToken) return;
  try {
    await fetch(`${config.url}/auth/v1/logout`, {
      method: 'POST',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${accessToken}`
      }
    });
  } catch {
    // Best-effort remote sign-out
  }
}

function mapVisitToDbPayload(visit, doctorId) {
  let visitIso = new Date().toISOString();
  if (visit.preliminary?.dateTime) {
    const parsed = new Date(visit.preliminary.dateTime);
    if (!Number.isNaN(parsed.getTime())) {
      visitIso = parsed.toISOString();
    }
  }
  return {
    doctor_id: doctorId,
    patient_name: (visit.preliminary?.name || 'Unnamed Patient').trim(),
    phone: visit.preliminary?.phone?.trim() || null,
    dob: visit.preliminary?.dob || null,
    visit_datetime: visitIso,
    final_diagnosis: visit.finalDiagnosis?.trim() || null,
    preliminary: visit.preliminary || {},
    case_fields: visit.caseFields || {},
    ai_analysis: visit.aiAnalysis || null,
    prescriptions: visit.prescriptions || [],
    regimen_advice: visit.regimenAdvice || '',
    fees: visit.fees || {},
    updated_at: new Date().toISOString()
  };
}

function mapDbRowToVisit(row) {
  const emptyPrelim = createEmptyPreliminary();
  const emptyCase = createEmptyCaseFields();
  return {
    id: row.id,
    savedAt: row.updated_at || row.created_at || row.visit_datetime || new Date().toISOString(),
    preliminary: {
      ...emptyPrelim,
      ...(row.preliminary || {}),
      name: row.preliminary?.name || row.patient_name || '',
      phone: row.preliminary?.phone || row.phone || '',
      dob: row.preliminary?.dob || row.dob || ''
    },
    caseFields: {
      ...emptyCase,
      ...(row.case_fields || {}),
      thermals: {
        ...emptyCase.thermals,
        ...(row.case_fields?.thermals || {})
      },
      vitalData: {
        ...emptyCase.vitalData,
        ...(row.case_fields?.vitalData || {})
      }
    },
    finalDiagnosis: row.final_diagnosis || '',
    aiAnalysis: row.ai_analysis || null,
    prescriptions: Array.isArray(row.prescriptions) ? row.prescriptions : [],
    regimenAdvice: row.regimen_advice || DEFAULT_REGIMEN_ADVICE,
    fees: row.fees || {}
  };
}

async function supabaseFetchVisits(config, accessToken) {
  const res = await fetch(
    `${config.url}/rest/v1/clinic_visits?select=*&order=visit_datetime.desc`,
    {
      method: 'GET',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${accessToken}`
      }
    }
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.message || data?.hint || 'Failed to load clinic visits from Supabase.');
  }
  return Array.isArray(data) ? data.map(mapDbRowToVisit) : [];
}

async function supabaseSaveVisit(config, accessToken, doctorId, visit, existingId = null) {
  const payload = mapVisitToDbPayload(visit, doctorId);
  const isExistingUuid = existingId && UUID_REGEX.test(existingId);

  const url = isExistingUuid
    ? `${config.url}/rest/v1/clinic_visits?id=eq.${encodeURIComponent(existingId)}`
    : `${config.url}/rest/v1/clinic_visits`;

  const res = await fetch(url, {
    method: isExistingUuid ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: config.anonKey,
      Authorization: `Bearer ${accessToken}`,
      Prefer: 'return=representation'
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.message || data?.details || 'Failed to save visit to Supabase.');
  }
  const savedRow = Array.isArray(data) ? data[0] : data;
  return savedRow ? mapDbRowToVisit(savedRow) : visit;
}

async function supabaseDeleteVisit(config, accessToken, visitId) {
  if (!UUID_REGEX.test(visitId)) return;
  const res = await fetch(
    `${config.url}/rest/v1/clinic_visits?id=eq.${encodeURIComponent(visitId)}`,
    {
      method: 'DELETE',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${accessToken}`
      }
    }
  );
  if (!res.ok) {
    let errMsg = 'Failed to delete visit from Supabase.';
    try {
      const data = await res.json();
      errMsg = data?.message || errMsg;
    } catch {
      // Ignore empty body
    }
    throw new Error(errMsg);
  }
}

// Helper: current local date-time string for <input type="datetime-local">
function getCurrentDateTimeLocal() {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

// Helper: date string YYYY-MM-DD offset by N days
function getDateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

// Helper: unique row ID
function makeId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

// ============================================================================
// EMPTY STATE FACTORIES
// ============================================================================

function createEmptyPreliminary() {
  return {
    name: '',
    ageSex: '',
    dob: '',
    maritalStatus: '',
    occupation: '',
    religion: '',
    address: '',
    phone: '',
    dateTime: getCurrentDateTimeLocal()
  };
}

function createEmptyCaseFields() {
  return {
    // Section B: Complaints & Medical History
    chiefComplaint: '',
    investigations: '',
    associatedComplaint: '',
    previousTreatment: '',
    pastHistory: '',
    familyHistory: '',

    // Section C: Personal History
    appetite: '',
    dailyDiet: '',
    thirst: '',
    desire: '',
    aversion: '',
    aggravation: '',
    urine: '',
    bowel: '',
    perspiration: '',
    thermals: {
      season: '',
      covering: '',
      fanning: '',
      bathing: '',
      food: '',
      openAirClosedRoom: '',
      chillyHotScore: ''
    },
    thermalState: '',
    sleep: '',
    sleepPosition: '',
    habits: '',
    sexualHabits: '',
    menstrualHistory: '',
    lmp: '',
    obstetricHistory: '',

    // Section D: Examination & Mentals
    mentals: '',
    generalExamination: '',
    tongue: '',
    weight: '',
    vitalData: {
      bp: '',
      pulse: '',
      rr: ''
    },
    localExamination: '',
    systemicExamination: '',
    constitutionalFeatures: ''
  };
}

function createEmptyPrescriptionRow(bottleColor = 'Red Cap') {
  return {
    id: makeId('rx'),
    bottleColor,
    remedyName: '',
    potency: '30C',
    form: 'Globules / Pills',
    dosage: '3 pills, 2 times (Morning & Evening)',
    duration: '7 days',
    instructions: 'Empty stomach'
  };
}

function createEmptyFees() {
  return {
    consultationFee: '500',
    medicineFee: '250',
    amountPaid: '750',
    paymentMode: 'UPI',
    nextFollowUp: getDateOffset(7)
  };
}

// ============================================================================
// SAMPLE CASE & PRE-SEEDED LEDGER VISITS (FOR LOCAL PREVIEW MODE)
// ============================================================================

function getSampleCaseData() {
  return {
    preliminary: {
      name: 'Priya Deshmukh',
      ageSex: '34 yrs / Female',
      dob: '1992-05-14',
      maritalStatus: 'Married',
      occupation: 'Senior Graphic Designer',
      religion: 'Hindu',
      address: 'Flat 402, Wakad Residency, Pimpri-Chinchwad, Maharashtra',
      phone: '+91 98234 51209',
      dateTime: getCurrentDateTimeLocal()
    },
    finalDiagnosis: 'Migraine without Aura with Acid Peptic Disease (Hyperacidity)',
    caseFields: {
      chiefComplaint:
        'Severe right-sided throbbing migraine headaches for 3 years; begins around 10 AM, peaks at midday in sun heat, and eases toward sunset. Accompanied by sour eructations, epigastric burning, and nausea.',
      investigations:
        'CBC & Thyroid Profile (Jan 2026) — WNL; Hb 11.8 g/dL; Vitamin D mildly low (22 ng/mL).',
      associatedComplaint:
        'Hyperacidity with bloating after skipped meals; occasional mouth ulcers before menses.',
      previousTreatment: 'Frequent OTC NSAIDs and Pantoprazole 40mg with only temporary relief.',
      pastHistory: 'Typhoid at age 19; recurrent urticaria during college exams.',
      familyHistory:
        'Mother has migraine & hypothyroidism; Father has Type 2 Diabetes & hypertension.',

      appetite: 'Good, but feels sinking emptiness in stomach around 11 AM if meals are delayed.',
      dailyDiet: 'Vegetarian; tea twice daily, prefers warm home-cooked meals.',
      thirst: 'Increased thirst for large quantities of cold water at long intervals.',
      desire: 'Strong craving for salty snacks, pickles, and sour foods.',
      aversion: 'Aversion to fatty/oily food and warm milk.',
      aggravation:
        'Direct sunlight, 10 AM to 3 PM, emotional stress, consolation, and skipped meals.',
      urine: 'Clear, 5–6 times/day, no burning.',
      bowel: 'Tendency to dry, hard stools once in 2 days with unsatisfactory feeling.',
      perspiration: 'Moderate on face and upper lip during headaches; non-offensive.',
      thermals: {
        season: 'Hot patient; distinctly worse in summer heat',
        covering: 'Prefers light cotton sheet only',
        fanning: 'Needs fan at medium/high speed continuously',
        bathing: 'Prefers cool to lukewarm water',
        food: 'Likes cool drinks and room-temperature food',
        openAirClosedRoom: 'Much better in open airy spaces; suffocated in closed warm rooms',
        chillyHotScore: 'C1H5'
      },
      thermalState: 'Hot',
      sleep: 'Light, unrefreshing sleep; wakes around 3 AM thinking about past hurts.',
      sleepPosition: 'Usually sleeps on left side.',
      habits: '2 cups of strong milk tea daily; no alcohol or smoking.',
      sexualHabits: 'Married, regular.',
      menstrualHistory:
        'Regular 29-day cycle, 4 days flow, mild lower abdominal cramps on Day 1; irritable premenstrually.',
      lmp: getDateOffset(-14),
      obstetricHistory: 'G1P1A0 — 1 healthy child (LSCS, 5 years ago).',

      mentals:
        'Reserved, conscientious, dwells deeply on past emotional disappointments. Prefers to cry alone; consolation markedly aggravates her irritability and headache. Fastidious about work deadlines.',
      generalExamination:
        'Alert, cooperative, mildly pale conjunctiva, no icterus/cyanosis/edema.',
      tongue: 'Moist, slightly mapped at margins with thin white coating posteriorly.',
      weight: '58 kg',
      vitalData: {
        bp: '118/76',
        pulse: '76',
        rr: '16'
      },
      localExamination:
        'Mild tenderness over right supraorbital ridge; mild epigastric tenderness on deep palpation.',
      systemicExamination:
        'CVS: S1 S2 normal. RS: Clear bilateral air entry. CNS: Cranial nerves intact.',
      constitutionalFeatures:
        'Lean build, dark circles under eyes, slightly oily facial skin, marked sensitivity to sun heat and emotional stress.'
    },
    prescriptions: [
      {
        id: makeId('rx'),
        bottleColor: 'Red Cap',
        remedyName: 'Natrum Muriaticum',
        potency: '200C',
        form: 'Globules / Pills',
        dosage: '3 pills, 2 times (Morning & Evening)',
        duration: '7 days',
        instructions: 'Empty stomach, pour pills into cap'
      },
      {
        id: makeId('rx'),
        bottleColor: 'Blue Cap',
        remedyName: 'Nux Vomica',
        potency: '30C',
        form: 'Globules / Pills',
        dosage: '3 pills, 1 time (Bedtime)',
        duration: '7 days',
        instructions: '30 mins after dinner'
      }
    ],
    regimenAdvice: `Dietary Management:
• Small, regular meals; never skip.
• Avoid tea/coffee, spicy, sour, oily foods.
• Light dinner 2 hrs before sleep.
• Drink room-temperature water adequately.

Auxiliary Management:
• Avoid direct midday sun; wear sunglasses.
• Rest in cool, dark room during headache.
• Fixed sleep schedule; regular screen breaks.
• 10 mins daily deep breathing.`,
    fees: {
      consultationFee: '600',
      medicineFee: '300',
      amountPaid: '900',
      paymentMode: 'UPI',
      nextFollowUp: getDateOffset(10)
    }
  };
}

function getPreSeededVisits() {
  const fields1 = createEmptyCaseFields();
  fields1.chiefComplaint =
    'Recurrent right-sided migraine headaches triggered by sun heat and stress, accompanied by hyperacidity and sour eructations after late meals.';
  fields1.mentals =
    'Reserved, conscientious, prefers solitude when upset; consolation aggravates irritability.';
  fields1.vitalData = { bp: '120/78', pulse: '74', rr: '16' };

  const fields2 = createEmptyCaseFields();
  fields2.chiefComplaint =
    'Allergic rhinitis with bland watery coryza worse in warm closed rooms and better in cool open air; accompanied by mental fatigue and mild insomnia.';
  fields2.mentals =
    'Mild, affectionate, yielding disposition; seeks reassurance and feels comforted in company.';
  fields2.vitalData = { bp: '116/74', pulse: '76', rr: '16' };

  return [
    {
      id: 'seed_visit_1',
      savedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      preliminary: {
        name: 'Aarav Kulkarni',
        ageSex: '28 yrs / Male',
        dob: '1998-03-12',
        occupation: 'Software Architect',
        address: 'Baner Road, Pune, Maharashtra',
        phone: '+91 98221 67410',
        dateTime: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16)
      },
      finalDiagnosis: 'Migraine without Aura',
      caseFields: fields1,
      aiAnalysis: null,
      prescriptions: [
        {
          id: 'seed_rx_1',
          bottleColor: 'Red Cap',
          remedyName: 'Natrum Muriaticum',
          potency: '200C',
          form: 'Globules / Pills',
          dosage: '3 pills, 2 times (Morning & Evening)',
          duration: '7 days',
          instructions: 'Empty stomach'
        },
        {
          id: 'seed_rx_1b',
          bottleColor: 'Blue Cap',
          remedyName: 'Nux Vomica',
          potency: '30C',
          form: 'Globules / Pills',
          dosage: '3 pills, 1 time (Bedtime)',
          duration: '7 days',
          instructions: '30 mins after dinner'
        }
      ],
      regimenAdvice: DEFAULT_REGIMEN_ADVICE,
      fees: {
        consultationFee: '500',
        medicineFee: '250',
        total: 750,
        amountPaid: 750,
        balanceDue: 0,
        paymentMode: 'UPI',
        nextFollowUp: getDateOffset(10)
      }
    },
    {
      id: 'seed_visit_2',
      savedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
      preliminary: {
        name: 'Meena Joshi',
        ageSex: '52 yrs / Female',
        dob: '1974-09-21',
        occupation: 'School Principal',
        address: 'Aundh, Pune, Maharashtra',
        phone: '+91 97654 31892',
        dateTime: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16)
      },
      finalDiagnosis: 'Allergic Rhinitis',
      caseFields: fields2,
      aiAnalysis: null,
      prescriptions: [
        {
          id: 'seed_rx_2',
          bottleColor: 'Green Cap',
          remedyName: 'Pulsatilla Nigricans',
          potency: '200C',
          form: 'Globules / Pills',
          dosage: '4 pills, 2 times (Morning & Evening)',
          duration: '14 days',
          instructions: '30 mins before food'
        },
        {
          id: 'seed_rx_3',
          bottleColor: 'Yellow Cap',
          remedyName: 'Kali Phos',
          potency: '6X',
          form: 'Biochemic Tablets',
          dosage: '4 tablets, 2 times (Afternoon & Bedtime)',
          duration: '14 days',
          instructions: 'Dissolve gently under tongue'
        }
      ],
      regimenAdvice: DEFAULT_REGIMEN_ADVICE,
      fees: {
        consultationFee: '500',
        medicineFee: '400',
        total: 900,
        amountPaid: 600,
        balanceDue: 300,
        paymentMode: 'Cash',
        nextFollowUp: getDateOffset(9)
      }
    }
  ];
}

// ============================================================================
// GEMINI API SERVICE (CALLS SECURE /api/analyze ON VERCEL WITH FALLBACK)
// ============================================================================

async function fetchGeminiWithBackoff(_endpoint, payload, maxRetries = 2) {
  let delay = 1000;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (response.ok) return response.json();
    if (attempt === maxRetries || (response.status !== 429 && response.status < 500)) {
      throw new Error(`API returned status ${response.status}`);
    }
    await new Promise((resolve) => setTimeout(resolve, delay));
    delay *= 2;
  }
}

async function analyzeCaseTotalityWithGemini(preliminary, caseFields, currentFinalDiagnosis = '') {
  const prompt = `You are a senior classical homeopathic physician and Homoeopathic Materia Medica (HMM) expert (Boericke, Kent, Allen's Keynotes, Clarke).
Analyze the following complete patient case taking record and return ONLY valid JSON with:
1. "totality": an object with three string arrays:
   - "mentalGenerals": 2 to 4 concise bullet points summarizing mental generals
   - "physicalGenerals": 2 to 4 concise bullet points summarizing thermals, thirst, cravings, aversions, sleep, bowel, etc.
   - "particularsAndModalities": 2 to 4 concise bullet points summarizing chief complaints, concomitants, and modalities
2. "differentialDiagnosis": an array of 3 to 4 clinical differential diagnoses based on the patient's presenting symptoms, associated complaints, investigations, and examination, each with:
   - "condition": clinical condition name (e.g., "Migraine without Aura")
   - "likelihood": "High", "Moderate", or "Low"
   - "rationale": 1 concise sentence explaining which symptoms support or differentiate this diagnosis
3. "suggestedFinalDiagnosis": a concise string for the most probable clinical diagnosis combining primary and key associated condition if relevant.
4. "dietaryAndRegimenAdvice": a string formatted strictly as ultra-short, precise bullet points under two headings ("Dietary Management:" and "Auxiliary Management:") tailored specifically to this diagnosis. Use "• " for each bullet, 3 to 4 points per heading, strictly 4 to 8 words per point (no long sentences, no markdown bolding, and no generic homeopathic pill precautions like onion/garlic/camphor/touching pills).
5. "topRemedies": an array of exactly 5 ranked remedies from Homoeopathic Materia Medica, each with:
   - "rank": number (1 to 5)
   - "name": full classical remedy name (e.g., "Natrum Muriaticum")
   - "potency": suggested starting potency (one of: "Q", "6X", "12X", "30C", "200C", "1M")
   - "matchScore": integer between 60 and 98
   - "hmmReference": brief classical HMM reference (e.g., "Allen's Keynotes & Kent's Lectures")
   - "reasoning": 2-3 concise clinical sentences explaining why this remedy matches the case totality.

PATIENT PRELIMINARY DATA:
${JSON.stringify(preliminary, null, 2)}

EXISTING FINAL DIAGNOSIS (if entered by doctor):
${currentFinalDiagnosis || 'Not yet finalized'}

CASE TAKING RECORD:
${JSON.stringify(caseFields, null, 2)}`;

  try {
    const data = await fetchGeminiWithBackoff('/api/analyze', {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.35
      }
    });

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error('Empty response from Gemini API');
    }

    const cleaned = rawText.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
    const parsed = JSON.parse(cleaned);
    if (!parsed?.totality || !Array.isArray(parsed?.topRemedies)) {
      throw new Error('Unexpected response format from HMM analysis');
    }
    return parsed;
  } catch {
    // Graceful local classical HMM & clinical synthesis fallback when API/network is unavailable
    const combinedText = JSON.stringify(caseFields).toLowerCase();
    const isHot =
      combinedText.includes('hot') ||
      combinedText.includes('summer') ||
      combinedText.includes('fan') ||
      combinedText.includes('open air');
    const hasSaltOrSun =
      combinedText.includes('salt') ||
      combinedText.includes('sun') ||
      combinedText.includes('consolation') ||
      combinedText.includes('migraine');
    const hasAcidity =
      combinedText.includes('acidity') ||
      combinedText.includes('eructation') ||
      combinedText.includes('epigastric') ||
      combinedText.includes('gastr');
    const hasRespiratory =
      combinedText.includes('rhinitis') ||
      combinedText.includes('coryza') ||
      combinedText.includes('asthma') ||
      combinedText.includes('cough');

    const fallbackDDx = hasSaltOrSun
      ? [
          {
            condition: 'Migraine without Aura',
            likelihood: 'High',
            rationale:
              'Supported by recurrent unilateral throbbing headaches triggered by sun heat, stress, and skipped meals with nausea.'
          },
          {
            condition: 'Acid Peptic Disease / GERD',
            likelihood: hasAcidity ? 'High' : 'Moderate',
            rationale:
              'Epigastric burning, sour eructations, and bloating after delayed meals point to concurrent gastric hyperacidity.'
          },
          {
            condition: 'Tension-Type Headache',
            likelihood: 'Moderate',
            rationale:
              'Work-deadline stress and sleep disturbance can mimic or overlap with migraine, though throbbing unilateral pain favors migraine.'
          },
          {
            condition: 'Sinusitis-Related Headache',
            likelihood: 'Low',
            rationale:
              'Supraorbital tenderness warrants ruling out frontal sinus congestion, though absence of purulent nasal discharge makes it less likely.'
          }
        ]
      : hasRespiratory
        ? [
            {
              condition: 'Allergic Rhinitis',
              likelihood: 'High',
              rationale:
                'Bland watery coryza aggravated in warm closed rooms and relieved in cool open air strongly suggests allergic rhinitis.'
            },
            {
              condition: 'Vasomotor Rhinitis',
              likelihood: 'Moderate',
              rationale:
                'Temperature and room-air sensitivity can cause non-allergic nasal mucosal reactivity.'
            },
            {
              condition: 'Chronic Rhinosinusitis',
              likelihood: 'Low',
              rationale:
                'Consider if persistent nasal blockage, facial heaviness, or post-nasal drip continues beyond 12 weeks.'
            }
          ]
        : [
            {
              condition: currentFinalDiagnosis || 'Constitutional Functional Disorder',
              likelihood: 'High',
              rationale:
                'Primary presenting symptoms and modalities align with a chronic functional constitutional imbalance.'
            },
            {
              condition: 'Stress-Induced Psychosomatic Syndrome',
              likelihood: 'Moderate',
              rationale:
                'Emotional stressors and sleep disturbances appear to trigger or intensify physical complaints.'
            },
            {
              condition: 'Nutritional / Metabolic Deficiency State',
              likelihood: 'Low',
              rationale:
                'Baseline CBC, Vitamin D, B12, and thyroid screening help exclude underlying metabolic contributors.'
            }
          ];

    const fallbackFinalDx =
      currentFinalDiagnosis ||
      (hasSaltOrSun && hasAcidity
        ? 'Migraine without Aura with Acid Peptic Disease (Hyperacidity)'
        : hasSaltOrSun
          ? 'Migraine without Aura'
          : hasRespiratory
            ? 'Allergic Rhinitis'
            : fallbackDDx[0].condition);

    const fallbackAdvice = hasSaltOrSun
      ? `Dietary Management:
• Small, regular meals; never skip.
• Avoid tea/coffee, spicy, sour, oily foods.
• Light dinner 2 hrs before sleep.
• Stay hydrated with plain water.

Auxiliary Management:
• Avoid midday sun; use sunglasses.
• Rest in cool, dark room during attack.
• Fixed sleep routine; short screen breaks.
• 10 mins daily deep breathing.`
      : hasRespiratory
        ? `Dietary Management:
• Warm water, soups, light fresh meals.
• Avoid cold drinks, ice, night curd.
• Limit fried snacks and heavy dairy.

Auxiliary Management:
• Keep rooms dust-free and ventilated.
• Wash bedding weekly in warm water.
• Avoid smoke, perfumes, cold drafts.
• Steam inhalation / saline rinse as needed.`
        : `Dietary Management:
• Light, fresh meals at fixed times.
• Avoid fried, spicy, trigger foods.
• Maintain adequate daily water intake.

Auxiliary Management:
• 7–8 hours consistent nightly sleep.
• 20 mins daily walking or stretching.
• Daily breathing exercises for stress.
• Avoid known triggers.`;

    return {
      totality: {
        mentalGenerals: [
          caseFields.mentals?.trim()
            ? caseFields.mentals.trim().slice(0, 140)
            : 'Emotional sensitivity and stress-linked symptom aggravation noted.',
          'Constitutional disposition considered alongside emotional triggers.'
        ],
        physicalGenerals: [
          caseFields.thermalState ||
          caseFields.thermals?.chillyHotScore ||
          caseFields.thermals?.season ||
          caseFields.thermals?.openAirClosedRoom
            ? `Thermals: ${[
                caseFields.thermalState,
                caseFields.thermals?.chillyHotScore ? `(${caseFields.thermals.chillyHotScore})` : '',
                caseFields.thermals?.season,
                caseFields.thermals?.openAirClosedRoom
              ]
                .filter(Boolean)
                .join(' — ')}`
            : isHot
              ? 'Predominantly hot thermal reaction; prefers open airy surroundings.'
              : 'Thermal state and general modalities evaluated from personal history.',
          [
            caseFields.desire ? `Desires: ${caseFields.desire}` : '',
            caseFields.thirst ? `Thirst: ${caseFields.thirst}` : ''
          ]
            .filter(Boolean)
            .join(' | ') || 'Appetite, thirst, and sleep generals integrated into totality.'
        ],
        particularsAndModalities: [
          caseFields.chiefComplaint?.trim()
            ? caseFields.chiefComplaint.trim().slice(0, 150)
            : 'Primary presenting complaint and ODP recorded.',
          caseFields.aggravation?.trim()
            ? `Aggravation: ${caseFields.aggravation.trim().slice(0, 120)}`
            : 'Associated complaints and modalities factored into remedy ranking.'
        ]
      },
      differentialDiagnosis: fallbackDDx,
      suggestedFinalDiagnosis: fallbackFinalDx,
      dietaryAndRegimenAdvice: fallbackAdvice,
      topRemedies: hasSaltOrSun
        ? [
            {
              rank: 1,
              name: 'Natrum Muriaticum',
              potency: '200C',
              matchScore: 94,
              hmmReference: "Allen's Keynotes & Kent's Lectures",
              reasoning:
                'Strongly covers sun-aggravated periodic headaches (10 AM–3 PM), reserved grief with marked aggravation from consolation, hot thermals, craving for salt, and dry constipation.'
            },
            {
              rank: 2,
              name: 'Pulsatilla Nigricans',
              potency: '200C',
              matchScore: 84,
              hmmReference: "Boericke's Materia Medica",
              reasoning:
                'Matches hot thermal state, marked relief in cool open air, aversion to rich/fatty food, and hormonal/premenstrual fluctuations.'
            },
            {
              rank: 3,
              name: 'Nux Vomica',
              potency: '30C',
              matchScore: 79,
              hmmReference: "Clarke's Dictionary & Boericke",
              reasoning:
                'Covers hyperacidity, sour eructations, irritability under work deadlines, 3 AM waking, and unsatisfactory bowel habits with history of frequent OTC medication.'
            },
            {
              rank: 4,
              name: 'Sulphur',
              potency: '200C',
              matchScore: 74,
              hmmReference: "Kent's Materia Medica",
              reasoning:
                'Indicated for 11 AM empty/sinking sensation in stomach, hot constitution needing cool air, and periodic relapsing complaints.'
            },
            {
              rank: 5,
              name: 'Sepia Officinalis',
              potency: '200C',
              matchScore: 70,
              hmmReference: "Allen's Keynotes",
              reasoning:
                'Considered for hormonal/premenstrual headaches, irritability, desire for sour/pickles, and gastric emptiness.'
            }
          ]
        : [
            {
              rank: 1,
              name: 'Pulsatilla Nigricans',
              potency: '200C',
              matchScore: 89,
              hmmReference: "Boericke's Materia Medica",
              reasoning:
                'Matches constitutional generals, thermal sensitivity to warm closed rooms with amelioration in open air, and changeable symptomatology.'
            },
            {
              rank: 2,
              name: 'Natrum Muriaticum',
              potency: '200C',
              matchScore: 83,
              hmmReference: "Allen's Keynotes & Kent's Lectures",
              reasoning:
                'Covers deep-seated constitutional tendencies, stress-triggered complaints, and marked sensitivity to heat and emotional strain.'
            },
            {
              rank: 3,
              name: 'Nux Vomica',
              potency: '30C',
              matchScore: 78,
              hmmReference: "Boericke's Materia Medica",
              reasoning:
                'Well-indicated for digestive concomitants, disturbed sleep, oversensitivity to stress, and cases with prior conventional medication.'
            },
            {
              rank: 4,
              name: 'Lycopodium Clavatum',
              potency: '200C',
              matchScore: 73,
              hmmReference: "Kent's Materia Medica",
              reasoning:
                'Covers right-sided complaints, gastric bloating, afternoon aggravation, and conscientious temperament.'
            },
            {
              rank: 5,
              name: 'Sulphur',
              potency: '30C',
              matchScore: 69,
              hmmReference: "Clarke's Materia Medica",
              reasoning:
                'Broad constitutional polychrest addressing chronic relapsing tendencies, heat intolerance, and sluggish metabolic response.'
            }
          ]
    };
  }
}

async function generateDiagnosisRegimenAdvice(finalDiagnosis, chiefComplaint = '') {
  const prompt = `You are a clinical physician. Write ultra-short, precise, point-wise patient instructions containing ONLY Dietary Management and Auxiliary Management specifically tailored for:
Final Diagnosis: ${finalDiagnosis}
Chief Complaint context: ${chiefComplaint || 'N/A'}

Rules:
- Plain text only (no markdown bolding **).
- Exactly two headings: "Dietary Management:" and "Auxiliary Management:".
- 3 to 4 bullets under each heading using "• ".
- Keep EVERY bullet extremely short and crisp (strictly 4 to 8 words per point).
- Do NOT include generic homeopathic pill/medicine precautions (no onion, garlic, camphor, coffee gap, or touching pills).`;

  try {
    const data = await fetchGeminiWithBackoff('/api/analyze', {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3 }
    });
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) throw new Error('Empty advice response');
    return text;
  } catch {
    const dx = finalDiagnosis.trim() || 'condition';
    return `Dietary Management:
• Light, fresh meals at fixed times.
• Avoid spicy, fried, trigger foods.
• Light dinner 2 hrs before sleep.
• Adequate lukewarm/plain water daily.

Auxiliary Management:
• 7–8 hours regular, restful sleep.
• 20 mins gentle walking or stretching.
• Daily deep breathing for stress.
• Avoid known triggers of ${dx}.`;
  }
}

// ============================================================================
// INLINE SVG: COLOR-CODED TRANSPARENT HOMEOPATHIC BOTTLE / DROPPER / PACKET
// ============================================================================

function BottleCapIcon({ color = 'Red Cap', size = 34 }) {
  const meta = getBottleMeta(color);
  const capFill = meta.hex;
  const capStroke = meta.borderHex || meta.hex;

  if (meta.type === 'dropper') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-label={meta.displayName}
      >
        <path d="M15.5 3.5C15.5 2.4 16.6 1.5 18 1.5C19.4 1.5 20.5 2.4 20.5 3.5V7H15.5V3.5Z" fill="#334155" />
        <rect x="13" y="7" width="10" height="3.5" rx="1" fill="#0284C7" stroke="#0369A1" strokeWidth="0.8" />
        <path
          d="M14 10.5H22L24.5 14V31C24.5 32.65 23.15 34 21.5 34H14.5C12.85 34 11.5 32.65 11.5 31V14L14 10.5Z"
          fill="#E0F2FE"
          fillOpacity="0.6"
          stroke="#64748B"
          strokeWidth="1.2"
        />
        <path
          d="M12.3 20H23.7V30.8C23.7 32.1 22.7 33.1 21.4 33.1H14.6C13.3 33.1 12.3 32.1 12.3 30.8V20Z"
          fill="#BAE6FD"
          fillOpacity="0.85"
        />
        <line x1="18" y1="11" x2="18" y2="28" stroke="#0369A1" strokeWidth="1" strokeDasharray="1.5 1" />
        <line x1="14" y1="15" x2="14" y2="30" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
      </svg>
    );
  }

  if (meta.type === 'packet') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-label={meta.displayName}
      >
        <rect x="5" y="9" width="26" height="19" rx="2.5" fill="#FFFBEB" stroke="#D97706" strokeWidth="1.3" />
        <path d="M5.5 10.5L18 19L30.5 10.5" stroke="#D97706" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 24.5C14 21.5 22 21.5 24 24.5" fill="#FDE68A" opacity="0.7" />
        <line x1="6" y1="27" x2="13.5" y2="20" stroke="#F59E0B" strokeWidth="0.9" opacity="0.7" />
        <line x1="30" y1="27" x2="22.5" y2="20" stroke="#F59E0B" strokeWidth="0.9" opacity="0.7" />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-label={meta.displayName}
    >
      <rect x="11" y="2.5" width="14" height="7.5" rx="2" fill={capFill} stroke={capStroke} strokeWidth="1.2" />
      <line x1="14.5" y1="4" x2="14.5" y2="8.5" stroke={meta.id === 'White Cap' ? '#CBD5E1' : '#FFFFFF'} strokeWidth="0.8" opacity="0.55" />
      <line x1="18" y1="4" x2="18" y2="8.5" stroke={meta.id === 'White Cap' ? '#CBD5E1' : '#FFFFFF'} strokeWidth="0.8" opacity="0.55" />
      <line x1="21.5" y1="4" x2="21.5" y2="8.5" stroke={meta.id === 'White Cap' ? '#CBD5E1' : '#FFFFFF'} strokeWidth="0.8" opacity="0.55" />
      <rect x="13" y="10" width="10" height="2.2" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="1" />
      <rect x="9.5" y="12" width="17" height="21.5" rx="3.5" fill="#F8FAFC" fillOpacity="0.88" stroke="#94A3B8" strokeWidth="1.25" />
      <circle cx="13.5" cy="29.5" r="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.8" />
      <circle cx="18" cy="30" r="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.8" />
      <circle cx="22.5" cy="29.5" r="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.8" />
      <circle cx="15.5" cy="26" r="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.8" />
      <circle cx="20.5" cy="26" r="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.8" />
      <circle cx="13.5" cy="22.5" r="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.8" />
      <circle cx="18" cy="22.8" r="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.8" />
      <circle cx="22.5" cy="22.5" r="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.8" />
      <circle cx="15.8" cy="19.2" r="1.9" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.8" />
      <circle cx="20.2" cy="19.2" r="1.9" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.8" />
      <line x1="12" y1="14.5" x2="12" y2="31" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity="0.9" />
    </svg>
  );
}

// ============================================================================
// REUSABLE 2-COLUMN CLINICAL FORM ROW & COLLAPSIBLE CARD
// ============================================================================

function FormRow({ label, hint, children }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-5 items-start py-3 border-b border-[#F4EAF7] last:border-b-0">
      <label className="md:col-span-3 text-xs sm:text-[13px] font-medium text-[#3D314A] pt-1.5 leading-snug">
        {label}
        {hint && (
          <span className="block text-[11px] font-normal text-[#8E7D9E] mt-0.5">{hint}</span>
        )}
      </label>
      <div className="md:col-span-9">{children}</div>
    </div>
  );
}

function SectionCard({ title, subtitle, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className="clinic-card overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-left bg-[#FCF9FD]/85 hover:bg-[#F9F2FB] transition-colors border-b border-[#EFE3F2] cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-8 h-8 rounded-lg ig-gradient-bg text-white flex items-center justify-center shrink-0 shadow-xs">
            <Icon className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold font-serif-clinic text-[#231D2B] truncate">
              {title}
            </h2>
            {subtitle && <p className="text-[11px] sm:text-xs text-[#7A6B89] truncate">{subtitle}</p>}
          </div>
        </div>
        <span className="text-[#8E7D9E] shrink-0">
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>
      {isOpen && <div className="px-5 sm:px-6 py-3">{children}</div>}
    </section>
  );
}

// ============================================================================
// DOCTOR LOGIN SCREEN (SUPABASE AUTH + OPTIONAL LOCAL PREVIEW FALLBACK)
// ============================================================================

function DoctorLoginScreen({
  supabaseConfig,
  onLoginSuccess,
  onEnterLocalMode,
  onSaveManualConfig
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');

  // Optional manual Supabase config drawer (only shown if VITE_ env vars aren't set)
  const [showManualSetup, setShowManualSetup] = useState(false);
  const [manualUrl, setManualUrl] = useState(supabaseConfig.url || '');
  const [manualKey, setManualKey] = useState(supabaseConfig.anonKey || '');

  const isSupabaseReady = Boolean(supabaseConfig.url && supabaseConfig.anonKey);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');

    let activeConfig = supabaseConfig;
    if (!isSupabaseReady) {
      if (manualUrl.trim() && manualKey.trim()) {
        activeConfig = {
          url: manualUrl.trim().replace(/\/+$/, ''),
          anonKey: manualKey.trim(),
          source: 'manual'
        };
        onSaveManualConfig(activeConfig);
      } else {
        setAuthError(
          'Supabase environment variables (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY) are not configured yet. Add them in Vercel or use Local Preview Mode below.'
        );
        return;
      }
    }

    if (!email.trim() || !password) {
      setAuthError('Please enter your clinic email and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const session = await supabaseSignIn(activeConfig, email, password);
      onLoginSuccess(session, activeConfig);
    } catch (err) {
      setAuthError(err?.message || 'Sign-in failed. Please verify your credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen font-sans-clinic antialiased text-[#231D2B] flex flex-col"
      style={{
        backgroundColor: '#FCF9FD',
        backgroundImage:
          'radial-gradient(ellipse 78% 40% at 12% -6%, rgba(131, 58, 180, 0.09), transparent 60%), radial-gradient(ellipse 72% 38% at 88% -8%, rgba(247, 119, 55, 0.08), transparent 60%)'
      }}
    >
      <div className="h-1.5 w-full ig-gradient-strip" />

      <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md clinic-card overflow-hidden shadow-lg">
          {/* Clinic Header Banner */}
          <div className="px-6 pt-7 pb-5 text-center border-b border-[#EFE3F2] bg-[#FCF9FD]/80">
            <div className="w-14 h-14 rounded-2xl ig-gradient-bg text-white flex items-center justify-center mx-auto shadow-md mb-3.5">
              <Leaf className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-semibold font-serif-clinic text-[#231D2B] tracking-tight">
              Yukta HomoeoCare
            </h1>
            <p className="text-xs sm:text-sm text-[#6E5E7E] mt-1">
              Dr. Tejal Gopal Mahajan · BHMS MD Hom.(Sch)
            </p>
            <span className="inline-flex items-center mt-2.5 px-3 py-0.5 rounded-full text-[11px] font-medium bg-[#FBF3FC] text-[#A2328B] border border-[#E5CDE9]">
              Timings: Evening 6:00 PM – 9:00 PM
            </span>
          </div>

          {/* Login Form Body */}
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#C13584]" />
                <h2 className="text-sm font-semibold font-serif-clinic text-[#231D2B]">
                  Doctor Portal Sign In
                </h2>
              </div>
              {isSupabaseReady ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EEF7F2] text-[#2E7D5B] border border-[#C4E4D5]">
                  <Cloud className="w-3 h-3" />
                  Cloud Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FFF8EB] text-[#B4690E] border border-[#F6DFB5]">
                  <CloudOff className="w-3 h-3" />
                  Setup Pending
                </span>
              )}
            </div>

            {authError && (
              <div className="p-3 rounded-lg bg-[#FEF2F4] border border-[#F6CCD4] text-xs text-[#B4384E] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#3D314A] mb-1">
                Doctor Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#9A8BA8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="dr.tejal@yuktahomoeocare.in"
                  className="clinic-input pl-9 pr-3 py-2.5"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D314A] mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#9A8BA8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your clinic password"
                  className="clinic-input pl-9 pr-10 py-2.5"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#8E7D9E] hover:text-[#231D2B] cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="ig-gradient-btn w-full py-2.5 px-4 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing In &amp; Syncing Clinic...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>Sign In to Clinic Cloud</span>
                </>
              )}
            </button>

            {/* Only shown when VITE_SUPABASE_URL / ANON_KEY are not yet configured (e.g., Canvas preview) */}
            {!isSupabaseReady && (
              <div className="pt-3 border-t border-[#F4EAF7] space-y-2.5">
                <button
                  type="button"
                  onClick={onEnterLocalMode}
                  className="w-full py-2 px-3 rounded-lg text-xs font-medium border border-[#E5CDE9] bg-[#FBF3FC] text-[#A2328B] hover:bg-[#F3E2F7] transition-colors cursor-pointer"
                >
                  Continue in Local Preview Mode (No Login Required)
                </button>

                <button
                  type="button"
                  onClick={() => setShowManualSetup((prev) => !prev)}
                  className="w-full text-[11px] text-[#7A6B89] hover:text-[#231D2B] underline cursor-pointer"
                >
                  {showManualSetup
                    ? 'Hide manual Supabase credentials'
                    : 'Or paste Supabase Project URL & Anon Key here'}
                </button>

                {showManualSetup && (
                  <div className="p-3 rounded-lg bg-[#FCF9FD] border border-[#EFE3F2] space-y-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                        Supabase Project URL
                      </label>
                      <input
                        type="url"
                        value={manualUrl}
                        onChange={(e) => setManualUrl(e.target.value)}
                        placeholder="https://xxxxx.supabase.co"
                        className="clinic-input px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                        Supabase Anon Public Key
                      </label>
                      <input
                        type="password"
                        value={manualKey}
                        onChange={(e) => setManualKey(e.target.value)}
                        placeholder="eyJhbGciOiJIUzI1NiIs..."
                        className="clinic-input px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <p className="text-[11px] text-center text-[#8E7D9E] pt-1">
              Protected by Supabase Auth &amp; Row-Level Security (RLS). Patient records are
              private to Dr. Tejal&apos;s account.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================

export default function App() {
  // Supabase Auth & Cloud Sync State
  const [supabaseConfig, setSupabaseConfig] = useState(getSupabaseConfig);
  const [authSession, setAuthSession] = useState(() => {
    try {
      const raw = localStorage.getItem(AUTH_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [isLocalMode, setIsLocalMode] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [isSavingVisit, setIsSavingVisit] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const isCloudAuthenticated = Boolean(
    supabaseConfig.url && supabaseConfig.anonKey && authSession?.access_token && authSession?.user?.id
  );

  // Navigation Tab: 'new-case' | 'history'
  const [activeTab, setActiveTab] = useState('new-case');

  // Active Visit Form State
  const [editingVisitId, setEditingVisitId] = useState(null);
  const [preliminary, setPreliminary] = useState(createEmptyPreliminary);
  const [caseFields, setCaseFields] = useState(createEmptyCaseFields);
  const [finalDiagnosis, setFinalDiagnosis] = useState('');
  const [prescriptions, setPrescriptions] = useState([createEmptyPrescriptionRow()]);
  const [regimenAdvice, setRegimenAdvice] = useState(DEFAULT_REGIMEN_ADVICE);
  const [fees, setFees] = useState(createEmptyFees);

  // Collapsible Section Toggles (Sections A-D)
  const [openSections, setOpenSections] = useState({
    A: true,
    B: true,
    C: true,
    D: true
  });

  // Gemini AI Case Totality & Top 5 HMM State
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGeneratingAdvice, setIsGeneratingAdvice] = useState(false);
  const [aiError, setAiError] = useState('');
  const [recentlyAddedRemedy, setRecentlyAddedRemedy] = useState(null);

  // Saved Visits Ledger
  const [savedVisits, setSavedVisits] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
      return getPreSeededVisits();
    } catch {
      return getPreSeededVisits();
    }
  });

  // Ledger Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [ledgerFilter, setLedgerFilter] = useState('all'); // 'all' | 'pending'

  // Modals & Toast Notification State
  const [showClearModal, setShowClearModal] = useState(false);
  const [visitPendingDelete, setVisitPendingDelete] = useState(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewVisitData, setPreviewVisitData] = useState(null);
  const [printCopyMode, setPrintCopyMode] = useState('patient'); // 'patient' | 'doctor' | 'both'
  const [includeFeeReceipt, setIncludeFeeReceipt] = useState(true);
  const [toast, setToast] = useState(null);

  // Toast helper
  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    window.clearTimeout(window.__homeocareToastTimer);
    window.__homeocareToastTimer = window.setTimeout(() => {
      setToast(null);
    }, 3400);
  }, []);

  // Helper: ensure valid (non-expired) Supabase access token
  const getValidAccessToken = useCallback(async () => {
    if (!supabaseConfig.url || !supabaseConfig.anonKey || !authSession) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (authSession.expires_at && authSession.expires_at - 60 > nowSec) {
      return authSession.access_token;
    }
    if (!authSession.refresh_token) {
      throw new Error('Session expired. Please sign in again.');
    }
    const refreshed = await supabaseRefreshSession(supabaseConfig, authSession.refresh_token);
    setAuthSession(refreshed);
    try {
      localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(refreshed));
    } catch {
      // Ignore storage errors
    }
    return refreshed.access_token;
  }, [supabaseConfig, authSession]);

  // Sync visits from Supabase cloud
  const syncVisitsFromCloud = useCallback(
    async (sessionOverride = null, configOverride = null, silent = false) => {
      const cfg = configOverride || supabaseConfig;
      if (!cfg?.url || !cfg?.anonKey) return;

      setIsSyncingCloud(true);
      try {
        const token = sessionOverride?.access_token || (await getValidAccessToken());
        if (!token) return;
        const cloudVisits = await supabaseFetchVisits(cfg, token);
        setSavedVisits(cloudVisits);
        setLastSyncedAt(new Date());
        if (!silent) {
          showToast(`Synced ${cloudVisits.length} patient visit(s) from Supabase Cloud`);
        }
      } catch (err) {
        if (!silent) {
          showToast(err?.message || 'Cloud sync failed. Please check your connection.', 'error');
        }
      } finally {
        setIsSyncingCloud(false);
      }
    },
    [supabaseConfig, getValidAccessToken, showToast]
  );

  // Restore & validate existing Supabase session on mount
  useEffect(() => {
    let cancelled = false;
    async function verifySessionOnMount() {
      if (!supabaseConfig.url || !supabaseConfig.anonKey) {
        setIsCheckingSession(false);
        return;
      }
      if (!authSession?.access_token) {
        setIsCheckingSession(false);
        return;
      }
      try {
        const nowSec = Math.floor(Date.now() / 1000);
        let activeSession = authSession;
        if (authSession.expires_at && authSession.expires_at - 60 <= nowSec && authSession.refresh_token) {
          activeSession = await supabaseRefreshSession(supabaseConfig, authSession.refresh_token);
          if (!cancelled) {
            setAuthSession(activeSession);
            localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(activeSession));
          }
        }
        if (!cancelled) {
          await syncVisitsFromCloud(activeSession, supabaseConfig, true);
        }
      } catch {
        if (!cancelled) {
          setAuthSession(null);
          localStorage.removeItem(AUTH_SESSION_KEY);
        }
      } finally {
        if (!cancelled) {
          setIsCheckingSession(false);
        }
      }
    }
    verifySessionOnMount();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist visits to localStorage as local backup
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedVisits));
    } catch {
      // Ignore storage quota errors safely
    }
  }, [savedVisits]);

  const handleLoginSuccess = async (session, activeConfig) => {
    setSupabaseConfig(activeConfig);
    setAuthSession(session);
    setIsLocalMode(false);
    try {
      localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
    } catch {
      // Ignore
    }
    await syncVisitsFromCloud(session, activeConfig, true);
    showToast(`Welcome back, Dr. Tejal! Cloud sync active.`);
  };

  const handleSaveManualConfig = (cfg) => {
    setSupabaseConfig(cfg);
    try {
      localStorage.setItem(MANUAL_SB_KEY, JSON.stringify({ url: cfg.url, anonKey: cfg.anonKey }));
    } catch {
      // Ignore
    }
  };

  const handleSignOut = async () => {
    if (isCloudAuthenticated) {
      await supabaseSignOut(supabaseConfig, authSession?.access_token);
    }
    setAuthSession(null);
    setIsLocalMode(false);
    setLastSyncedAt(null);
    try {
      localStorage.removeItem(AUTH_SESSION_KEY);
    } catch {
      // Ignore
    }
  };

  // Auto-calculated Fee Totals
  const computedFees = useMemo(() => {
    const consultation = Math.max(0, parseFloat(fees.consultationFee) || 0);
    const medicine = Math.max(0, parseFloat(fees.medicineFee) || 0);
    const total = consultation + medicine;
    const paid = Math.max(0, parseFloat(fees.amountPaid) || 0);
    const balanceDue = Math.max(0, total - paid);
    return { consultation, medicine, total, paid, balanceDue };
  }, [fees]);

  // Ledger KPI Summary (4 Metrics)
  const ledgerSummary = useMemo(() => {
    return savedVisits.reduce(
      (acc, v) => {
        const total = Number(v?.fees?.total) || 0;
        const paid = Number(v?.fees?.amountPaid) || 0;
        const balance = Math.max(0, Number(v?.fees?.balanceDue ?? total - paid));
        acc.totalBilled += total;
        acc.totalCollected += paid;
        acc.totalPending += balance;
        return acc;
      },
      { totalBilled: 0, totalCollected: 0, totalPending: 0 }
    );
  }, [savedVisits]);

  // Filtered Visits for History Table
  const filteredVisits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return savedVisits.filter((visit) => {
      const balance = Number(visit?.fees?.balanceDue) || 0;
      if (ledgerFilter === 'pending' && balance <= 0) return false;
      if (!q) return true;
      const name = (visit?.preliminary?.name || '').toLowerCase();
      const phone = (visit?.preliminary?.phone || '').toLowerCase();
      const complaint = (visit?.caseFields?.chiefComplaint || '').toLowerCase();
      const remediesText = (visit?.prescriptions || [])
        .map((rx) => `${rx.bottleColor || ''} ${rx.remedyName || ''} ${rx.potency || ''}`)
        .join(' ')
        .toLowerCase();
      return (
        name.includes(q) ||
        phone.includes(q) ||
        complaint.includes(q) ||
        remediesText.includes(q)
      );
    });
  }, [savedVisits, searchQuery, ledgerFilter]);

  // --------------------------------------------------------------------------
  // FIELD UPDATE HANDLERS
  // --------------------------------------------------------------------------

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const updatePreliminary = (field, value) => {
    setPreliminary((prev) => ({ ...prev, [field]: value }));
  };

  const updateCaseField = (field, value) => {
    setCaseFields((prev) => ({ ...prev, [field]: value }));
  };

  const updateThermalField = (field, value) => {
    setCaseFields((prev) => ({
      ...prev,
      thermals: { ...prev.thermals, [field]: value }
    }));
  };

  const updateVitalField = (field, value) => {
    setCaseFields((prev) => ({
      ...prev,
      vitalData: { ...prev.vitalData, [field]: value }
    }));
  };

  const updatePrescriptionRow = (id, field, value) => {
    setPrescriptions((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const addPrescriptionRow = () => {
    setPrescriptions((prev) => [
      ...prev,
      createEmptyPrescriptionRow(getNextUnusedBottleColor(prev))
    ]);
  };

  const removePrescriptionRow = (id) => {
    setPrescriptions((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const addSuggestedRemedyToRx = (remedy, idx) => {
    const normalizedPotency = POTENCY_OPTIONS.includes(remedy.potency) ? remedy.potency : '30C';
    let assignedBottle = 'Red Cap';

    setPrescriptions((prev) => {
      if (prev.length === 1 && !prev[0].remedyName.trim()) {
        assignedBottle = prev[0].bottleColor || 'Red Cap';
        return [
          {
            ...prev[0],
            bottleColor: assignedBottle,
            remedyName: remedy.name,
            potency: normalizedPotency,
            form: 'Globules / Pills',
            dosage: '3 pills, 2 times (Morning & Evening)',
            duration: '7 days',
            instructions: 'Empty stomach'
          }
        ];
      }
      assignedBottle = getNextUnusedBottleColor(prev);
      return [
        ...prev,
        {
          id: makeId('rx'),
          bottleColor: assignedBottle,
          remedyName: remedy.name,
          potency: normalizedPotency,
          form: 'Globules / Pills',
          dosage: '3 pills, 2 times (Morning & Evening)',
          duration: '7 days',
          instructions: 'Empty stomach'
        }
      ];
    });

    setRecentlyAddedRemedy(`${remedy.name}_${idx}`);
    window.setTimeout(() => {
      setRecentlyAddedRemedy((curr) => (curr === `${remedy.name}_${idx}` ? null : curr));
    }, 1800);

    showToast(`Added ${remedy.name} (${normalizedPotency}) to ${assignedBottle}`);
  };

  // --------------------------------------------------------------------------
  // WORKFLOW ACTIONS (LOAD SAMPLE, CLEAR, ANALYZE, SAVE, EDIT, DELETE, PRINT)
  // --------------------------------------------------------------------------

  const handleLoadSampleCase = () => {
    const sample = getSampleCaseData();
    setEditingVisitId(null);
    setPreliminary(sample.preliminary);
    setCaseFields(sample.caseFields);
    setFinalDiagnosis(sample.finalDiagnosis || '');
    setPrescriptions(sample.prescriptions);
    setRegimenAdvice(sample.regimenAdvice);
    setFees(sample.fees);
    setAiAnalysis(null);
    setAiError('');
    setOpenSections({ A: true, B: true, C: true, D: true });
    setActiveTab('new-case');
    showToast('Loaded sample migraine & acidity case. Scroll past Systemic Examination to analyze!');
  };

  const handleConfirmClearForm = () => {
    setEditingVisitId(null);
    setPreliminary(createEmptyPreliminary());
    setCaseFields(createEmptyCaseFields());
    setFinalDiagnosis('');
    setPrescriptions([createEmptyPrescriptionRow()]);
    setRegimenAdvice(DEFAULT_REGIMEN_ADVICE);
    setFees(createEmptyFees());
    setAiAnalysis(null);
    setAiError('');
    setShowClearModal(false);
    setActiveTab('new-case');
    showToast('Started a fresh blank case sheet');
  };

  const handleAnalyzeCase = async () => {
    const hasClinicalData =
      caseFields.chiefComplaint.trim() ||
      caseFields.mentals.trim() ||
      caseFields.associatedComplaint.trim() ||
      caseFields.aggravation.trim();

    if (!hasClinicalData) {
      setAiError(
        'Please enter at least Chief Complaint, Mentals, or Modalities (or click "Load Sample Case") before running HMM Totality Analysis.'
      );
      return;
    }

    setIsAnalyzing(true);
    setAiError('');
    try {
      const result = await analyzeCaseTotalityWithGemini(preliminary, caseFields, finalDiagnosis);
      setAiAnalysis(result);
      if (!finalDiagnosis.trim() && result.suggestedFinalDiagnosis) {
        setFinalDiagnosis(result.suggestedFinalDiagnosis);
      }
      if (result.dietaryAndRegimenAdvice) {
        setRegimenAdvice(result.dietaryAndRegimenAdvice);
      }
      showToast('Case Totality, Differential Diagnosis, Top 5 HMM Remedies & Dietary/Auxiliary Management generated');
    } catch (err) {
      setAiError(err?.message || 'Unable to analyze case right now. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleTailorRegimenAdvice = async (diagnosisOverride = null) => {
    const targetDx = (diagnosisOverride ?? finalDiagnosis).trim();
    if (!targetDx) {
      showToast('Please enter or select a Final Diagnosis first.', 'error');
      return;
    }
    setIsGeneratingAdvice(true);
    try {
      const tailored = await generateDiagnosisRegimenAdvice(targetDx, caseFields.chiefComplaint);
      setRegimenAdvice(tailored);
      showToast(`Updated Dietary & Auxiliary Management for ${targetDx}`);
    } finally {
      setIsGeneratingAdvice(false);
    }
  };

  const buildCurrentVisitPayload = () => ({
    id: editingVisitId || makeId('visit'),
    savedAt: new Date().toISOString(),
    preliminary: { ...preliminary },
    caseFields: JSON.parse(JSON.stringify(caseFields)),
    finalDiagnosis: finalDiagnosis.trim(),
    aiAnalysis,
    prescriptions: prescriptions.filter((r) => r.remedyName.trim() !== ''),
    regimenAdvice,
    fees: {
      consultationFee: String(computedFees.consultation),
      medicineFee: String(computedFees.medicine),
      total: computedFees.total,
      amountPaid: computedFees.paid,
      balanceDue: computedFees.balanceDue,
      paymentMode: fees.paymentMode,
      nextFollowUp: fees.nextFollowUp
    }
  });

  const handleSaveVisit = async () => {
    if (!preliminary.name.trim()) {
      showToast('Please enter the Patient Name in Section A before saving.', 'error');
      setOpenSections((prev) => ({ ...prev, A: true }));
      return;
    }

    const visitRecord = buildCurrentVisitPayload();

    // If signed into Supabase Cloud, save directly to PostgreSQL
    if (isCloudAuthenticated) {
      setIsSavingVisit(true);
      try {
        const token = await getValidAccessToken();
        const savedCloudVisit = await supabaseSaveVisit(
          supabaseConfig,
          token,
          authSession.user.id,
          visitRecord,
          editingVisitId
        );
        if (editingVisitId && UUID_REGEX.test(editingVisitId)) {
          setSavedVisits((prev) =>
            prev.map((v) => (v.id === editingVisitId ? savedCloudVisit : v))
          );
          showToast(`Updated ${savedCloudVisit.preliminary.name} in Supabase Cloud`);
        } else {
          setSavedVisits((prev) => [
            savedCloudVisit,
            ...prev.filter((v) => v.id !== editingVisitId)
          ]);
          setEditingVisitId(savedCloudVisit.id);
          showToast(`Saved ${savedCloudVisit.preliminary.name} to Supabase Cloud`);
        }
        setLastSyncedAt(new Date());
      } catch (err) {
        showToast(err?.message || 'Cloud save failed. Please try again.', 'error');
      } finally {
        setIsSavingVisit(false);
      }
      return;
    }

    // Local Preview Mode save
    if (editingVisitId) {
      setSavedVisits((prev) => prev.map((v) => (v.id === editingVisitId ? visitRecord : v)));
      showToast(`Updated visit record for ${visitRecord.preliminary.name} (Local)`);
    } else {
      setSavedVisits((prev) => [visitRecord, ...prev]);
      setEditingVisitId(visitRecord.id);
      showToast(`Saved visit for ${visitRecord.preliminary.name} (Local)`);
    }
  };

  const handleEditVisit = (visit) => {
    setEditingVisitId(visit.id);
    setPreliminary({ ...createEmptyPreliminary(), ...(visit.preliminary || {}) });
    setCaseFields({
      ...createEmptyCaseFields(),
      ...(visit.caseFields || {}),
      thermals: {
        ...createEmptyCaseFields().thermals,
        ...(visit.caseFields?.thermals || {})
      },
      vitalData: {
        ...createEmptyCaseFields().vitalData,
        ...(visit.caseFields?.vitalData || {})
      }
    });
    setFinalDiagnosis(visit.finalDiagnosis || '');
    setPrescriptions(
      visit.prescriptions && visit.prescriptions.length > 0
        ? visit.prescriptions.map((r, i) => ({
            ...r,
            bottleColor: r.bottleColor || BOTTLE_OPTIONS[i % BOTTLE_OPTIONS.length].id
          }))
        : [createEmptyPrescriptionRow()]
    );
    setRegimenAdvice(visit.regimenAdvice || DEFAULT_REGIMEN_ADVICE);
    setFees({
      consultationFee: String(visit.fees?.consultationFee ?? 500),
      medicineFee: String(visit.fees?.medicineFee ?? 0),
      amountPaid: String(visit.fees?.amountPaid ?? 0),
      paymentMode: visit.fees?.paymentMode || 'UPI',
      nextFollowUp: visit.fees?.nextFollowUp || getDateOffset(7)
    });
    setAiAnalysis(visit.aiAnalysis || null);
    setAiError('');
    setActiveTab('new-case');
    showToast(`Loaded ${visit.preliminary?.name}'s case for editing`);
  };

  const handleConfirmDeleteVisit = async () => {
    if (!visitPendingDelete) return;
    const deletedId = visitPendingDelete.id;
    const deletedName = visitPendingDelete.preliminary?.name || 'patient';

    if (isCloudAuthenticated && UUID_REGEX.test(deletedId)) {
      try {
        const token = await getValidAccessToken();
        await supabaseDeleteVisit(supabaseConfig, token, deletedId);
        setLastSyncedAt(new Date());
      } catch (err) {
        showToast(err?.message || 'Failed to delete record from Supabase Cloud.', 'error');
        return;
      }
    }

    setSavedVisits((prev) => prev.filter((v) => v.id !== deletedId));
    if (editingVisitId === deletedId) {
      setEditingVisitId(null);
    }
    setVisitPendingDelete(null);
    showToast(`Removed visit record for ${deletedName}`);
  };

  const handleOpenPreview = (visitOverride = null) => {
    const data = visitOverride || buildCurrentVisitPayload();
    setPreviewVisitData(data);
    setPrintCopyMode('patient');
    setShowPreviewModal(true);
  };

  const handlePrint = () => {
    window.print();
  };

  const activePrintData = previewVisitData || buildCurrentVisitPayload();

  // ==========================================================================
  // SHARED THEME STYLES (USED ON BOTH LOGIN SCREEN & MAIN APP)
  // ==========================================================================

  const sharedStyles = (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Lora:ital,wght@0,500;0,600;0,700;1,500&display=swap');

      .font-serif-clinic {
        font-family: 'Lora', Georgia, Cambria, serif;
      }
      .font-sans-clinic {
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      }
      .ig-gradient-strip {
        background: linear-gradient(135deg, #833AB4 0%, #C13584 35%, #E1306C 60%, #F77737 85%, #FCAF45 100%);
      }
      .ig-gradient-bg {
        background: linear-gradient(135deg, #833AB4 0%, #C13584 35%, #E1306C 60%, #F77737 85%, #FCAF45 100%);
      }
      .ig-gradient-btn {
        background: linear-gradient(135deg, #833AB4 0%, #C13584 35%, #E1306C 60%, #F77737 85%, #FCAF45 100%);
        color: #FFFFFF;
        box-shadow: 0 2px 10px -2px rgba(193, 53, 132, 0.34);
        transition: filter 0.16s ease, transform 0.14s ease, box-shadow 0.16s ease;
      }
      .ig-gradient-btn:hover:not(:disabled) {
        filter: brightness(1.06);
        box-shadow: 0 4px 14px -2px rgba(193, 53, 132, 0.44);
      }
      .ig-gradient-btn:active:not(:disabled) {
        transform: translateY(0.5px);
      }
      .clinic-card {
        background-color: #FFFFFF;
        border: 1px solid #EFE3F2;
        border-radius: 0.75rem;
        box-shadow: 0 2px 12px -4px rgba(131, 58, 180, 0.06);
      }
      .clinic-input {
        width: 100%;
        background-color: #FFFFFF;
        border: 1px solid #E7D9EC;
        color: #231D2B;
        border-radius: 0.5rem;
        font-size: 0.875rem;
        line-height: 1.45;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;
      }
      .clinic-input::placeholder {
        color: #9A8BA8;
      }
      .clinic-input:focus {
        outline: none;
        border-color: #C13584;
        box-shadow: 0 0 0 3px rgba(193, 53, 132, 0.17);
      }

      @media print {
        body * {
          visibility: hidden;
        }
        #printable-prescription-sheet,
        #printable-prescription-sheet * {
          visibility: visible;
        }
        #printable-prescription-sheet {
          position: absolute;
          left: 0;
          top: 0;
          width: 100% !important;
          max-width: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
          box-shadow: none !important;
          border: none !important;
          background: #FFFFFF !important;
          color: #231D2B !important;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        .no-print {
          display: none !important;
        }
        .print-page-break {
          break-before: page !important;
          page-break-before: always !important;
        }
      }
    `}</style>
  );

  // Initial session check splash
  if (isCheckingSession) {
    return (
      <div className="min-h-screen bg-[#FCF9FD] flex flex-col items-center justify-center gap-3 text-[#6E5E7E]">
        {sharedStyles}
        <div className="w-12 h-12 rounded-2xl ig-gradient-bg text-white flex items-center justify-center shadow-md">
          <Leaf className="w-6 h-6" />
        </div>
        <div className="flex items-center gap-2 text-sm font-medium">
          <Loader2 className="w-4 h-4 animate-spin text-[#C13584]" />
          <span>Connecting to Yukta HomoeoCare Cloud...</span>
        </div>
      </div>
    );
  }

  // Gate app behind Doctor Login Screen unless authenticated or explicitly in Local Preview Mode
  if (!isCloudAuthenticated && !isLocalMode) {
    return (
      <>
        {sharedStyles}
        <DoctorLoginScreen
          supabaseConfig={supabaseConfig}
          onLoginSuccess={handleLoginSuccess}
          onEnterLocalMode={() => setIsLocalMode(true)}
          onSaveManualConfig={handleSaveManualConfig}
        />
      </>
    );
  }

  // ==========================================================================
  // RENDER MAIN CLINIC WORKSPACE
  // ==========================================================================

  return (
    <div
      className="min-h-screen font-sans-clinic antialiased text-[#231D2B]"
      style={{
        backgroundColor: '#FCF9FD',
        backgroundImage:
          'radial-gradient(ellipse 78% 40% at 12% -6%, rgba(131, 58, 180, 0.07), transparent 60%), radial-gradient(ellipse 72% 38% at 88% -8%, rgba(247, 119, 55, 0.065), transparent 60%)'
      }}
    >
      {sharedStyles}

      {/* ====================================================================
          TOAST FEEDBACK BANNER
         ==================================================================== */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 no-print max-w-sm">
          <div
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-xs sm:text-sm font-medium"
            style={
              toast.type === 'error'
                ? { backgroundColor: '#FEF2F4', borderColor: '#F5C6CE', color: '#B4384E' }
                : { backgroundColor: '#FFFFFF', borderColor: '#E5CDE9', color: '#231D2B' }
            }
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-[#D6455D]" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#C13584]" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* ====================================================================
          STICKY TOP NAVIGATION BAR (Unified Instagram-Shaded Clinical Theme)
         ==================================================================== */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#EFE3F2] no-print">
        <div className="h-1 w-full ig-gradient-strip" />

        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Clinic Emblem & Branding */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl ig-gradient-bg flex items-center justify-center shrink-0 text-white shadow-sm">
              <Leaf className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-semibold font-serif-clinic tracking-tight text-[#231D2B] leading-tight">
                  Yukta HomoeoCare
                </h1>
                {isCloudAuthenticated ? (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#EEF7F2] text-[#2E7D5B] border border-[#C4E4D5]"
                    title={
                      lastSyncedAt
                        ? `Last synced at ${lastSyncedAt.toLocaleTimeString('en-IN')}`
                        : 'Synced with Supabase Cloud'
                    }
                  >
                    <Cloud className="w-3 h-3" />
                    <span>Cloud Synced</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FFF8EB] text-[#B4690E] border border-[#F6DFB5]">
                    <CloudOff className="w-3 h-3" />
                    <span>Local Mode</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-[#6E5E7E]">
                Dr. Tejal Gopal Mahajan · BHMS MD Hom.(Sch)
              </p>
              <span className="inline-flex items-center mt-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-medium bg-[#FBF3FC] text-[#A2328B] border border-[#E5CDE9]">
                Timings: Evening 6:00 PM – 9:00 PM
              </span>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {isCloudAuthenticated && (
              <button
                type="button"
                onClick={() => syncVisitsFromCloud(null, null, false)}
                disabled={isSyncingCloud}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border border-[#C4E4D5] bg-[#EEF7F2] text-[#2E7D5B] hover:bg-[#E1F2E9] transition-colors cursor-pointer disabled:opacity-60"
                title="Refresh patient records from Supabase Cloud"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCloud ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Sync</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleLoadSampleCase}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E5CDE9] bg-[#FBF3FC] text-[#A2328B] hover:bg-[#F5E6F8] transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Load Sample Case</span>
            </button>

            <button
              type="button"
              onClick={() => setShowClearModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#EFE3F2] bg-white text-[#5D4E6B] hover:bg-[#FCF9FD] transition-colors cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>New Patient / Reset</span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenPreview(null)}
              className="ig-gradient-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Preview / Print Prescription</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium rounded-lg border border-[#EFE3F2] bg-white text-[#7A6B89] hover:text-[#C23B52] hover:border-[#F5C6CE] hover:bg-[#FEF2F4] transition-colors cursor-pointer"
              title={isCloudAuthenticated ? `Sign out (${authSession?.user?.email})` : 'Return to Doctor Login'}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isCloudAuthenticated ? 'Sign Out' : 'Login'}</span>
            </button>
          </div>
        </div>

        {/* Main Navigation Tabs */}
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 border-t border-[#F4EAF7]">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('new-case')}
              className={`relative py-2.5 text-xs sm:text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                activeTab === 'new-case' ? 'text-[#A53693]' : 'text-[#6E5E7E] hover:text-[#231D2B]'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Case Taking &amp; Rx</span>
              {editingVisitId && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#FEF2F4] text-[#D6455D] border border-[#F6CCD4]">
                  Editing
                </span>
              )}
              {activeTab === 'new-case' && (
                <span className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full ig-gradient-strip" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`relative py-2.5 text-xs sm:text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                activeTab === 'history' ? 'text-[#A53693]' : 'text-[#6E5E7E] hover:text-[#231D2B]'
              }`}
            >
              <History className="w-4 h-4" />
              <span>Patient History &amp; Fees</span>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                  activeTab === 'history'
                    ? 'ig-gradient-bg text-white'
                    : 'bg-[#F8EFF9] text-[#A2328B]'
                }`}
              >
                {savedVisits.length}
              </span>
              {activeTab === 'history' && (
                <span className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full ig-gradient-strip" />
              )}
            </button>
          </div>

          {isCloudAuthenticated && authSession?.user?.email && (
            <span className="hidden md:inline-block text-[11px] text-[#8E7D9E] truncate max-w-[220px]">
              Signed in: <strong className="text-[#4F425C]">{authSession.user.email}</strong>
            </span>
          )}
        </div>
      </header>

      {/* ====================================================================
          TAB 1: CASE TAKING & RX (SPACIOUS CENTERED VERTICAL FLOW)
         ==================================================================== */}
      {activeTab === 'new-case' && (
        <main className="max-w-5xl mx-auto px-4 sm:px-6 py-7 space-y-6 no-print">
          {/* 1. SECTION A: PRELIMINARY DATA */}
          <SectionCard
            title="Section A — Preliminary Data"
            subtitle="Patient demographics, contact details, and consultation timestamp"
            icon={User}
            isOpen={openSections.A}
            onToggle={() => toggleSection('A')}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
              <div className="py-2.5 border-b border-[#F4EAF7]">
                <label className="block text-xs font-medium text-[#3D314A] mb-1">Name</label>
                <input
                  type="text"
                  value={preliminary.name}
                  onChange={(e) => updatePreliminary('name', e.target.value)}
                  placeholder="Full patient name"
                  className="clinic-input px-3 py-2"
                />
              </div>

              <div className="py-2.5 border-b border-[#F4EAF7]">
                <label className="block text-xs font-medium text-[#3D314A] mb-1">
                  Age &amp; Sex
                </label>
                <input
                  type="text"
                  value={preliminary.ageSex}
                  onChange={(e) => updatePreliminary('ageSex', e.target.value)}
                  placeholder="e.g., 34 yrs / Female"
                  className="clinic-input px-3 py-2"
                />
              </div>

              <div className="py-2.5 border-b border-[#F4EAF7]">
                <label className="block text-xs font-medium text-[#3D314A] mb-1">
                  Date of Birth (DOB)
                </label>
                <input
                  type="date"
                  value={preliminary.dob || ''}
                  onChange={(e) => updatePreliminary('dob', e.target.value)}
                  className="clinic-input px-3 py-2"
                />
              </div>

              <div className="py-2.5 border-b border-[#F4EAF7]">
                <label className="block text-xs font-medium text-[#3D314A] mb-1">
                  Marital Status
                </label>
                <input
                  type="text"
                  value={preliminary.maritalStatus}
                  onChange={(e) => updatePreliminary('maritalStatus', e.target.value)}
                  placeholder="e.g., Married / Unmarried"
                  className="clinic-input px-3 py-2"
                />
              </div>

              <div className="py-2.5 border-b border-[#F4EAF7]">
                <label className="block text-xs font-medium text-[#3D314A] mb-1">Occupation</label>
                <input
                  type="text"
                  value={preliminary.occupation}
                  onChange={(e) => updatePreliminary('occupation', e.target.value)}
                  placeholder="Profession / daily work routine"
                  className="clinic-input px-3 py-2"
                />
              </div>

              <div className="py-2.5 border-b border-[#F4EAF7]">
                <label className="block text-xs font-medium text-[#3D314A] mb-1">Religion</label>
                <input
                  type="text"
                  value={preliminary.religion}
                  onChange={(e) => updatePreliminary('religion', e.target.value)}
                  placeholder="Optional"
                  className="clinic-input px-3 py-2"
                />
              </div>

              <div className="py-2.5 border-b border-[#F4EAF7]">
                <label className="block text-xs font-medium text-[#3D314A] mb-1">Phone No</label>
                <input
                  type="tel"
                  value={preliminary.phone}
                  onChange={(e) => updatePreliminary('phone', e.target.value)}
                  placeholder="+91 98XXX XXXXX"
                  className="clinic-input px-3 py-2"
                />
              </div>

              <div className="py-2.5 border-b border-[#F4EAF7] md:border-b-0">
                <label className="block text-xs font-medium text-[#3D314A] mb-1">
                  Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={preliminary.dateTime}
                  onChange={(e) => updatePreliminary('dateTime', e.target.value)}
                  className="clinic-input px-3 py-2"
                />
              </div>

              <div className="py-2.5">
                <label className="block text-xs font-medium text-[#3D314A] mb-1">Address</label>
                <textarea
                  rows={2}
                  value={preliminary.address}
                  onChange={(e) => updatePreliminary('address', e.target.value)}
                  placeholder="Residential address"
                  className="clinic-input px-3 py-2 resize-y"
                />
              </div>
            </div>
          </SectionCard>

          {/* 2. SECTION B: COMPLAINTS & MEDICAL HISTORY */}
          <SectionCard
            title="Section B — Complaints & Medical History"
            subtitle="Chief complaint & ODP, investigations, past & family history"
            icon={ClipboardList}
            isOpen={openSections.B}
            onToggle={() => toggleSection('B')}
          >
            <FormRow
              label="Chief Complaint & ODP"
              hint="Location, sensation, modalities, onset, duration, progress"
            >
              <textarea
                rows={3}
                value={caseFields.chiefComplaint}
                onChange={(e) => updateCaseField('chiefComplaint', e.target.value)}
                placeholder="Describe presenting complaints, onset, duration, progression..."
                className="clinic-input px-3 py-2 resize-y"
              />
            </FormRow>
            <FormRow label="Investigations if any">
              <textarea
                rows={2}
                value={caseFields.investigations}
                onChange={(e) => updateCaseField('investigations', e.target.value)}
                placeholder="Lab reports, imaging, Hb, TSH, Vitamin D/B12..."
                className="clinic-input px-3 py-2 resize-y"
              />
            </FormRow>
            <FormRow label="Associated Complaint">
              <textarea
                rows={2}
                value={caseFields.associatedComplaint}
                onChange={(e) => updateCaseField('associatedComplaint', e.target.value)}
                placeholder="Concomitant symptoms or secondary complaints..."
                className="clinic-input px-3 py-2 resize-y"
              />
            </FormRow>
            <FormRow label="Previous Treatment">
              <textarea
                rows={2}
                value={caseFields.previousTreatment}
                onChange={(e) => updateCaseField('previousTreatment', e.target.value)}
                placeholder="Allopathic, homeopathic, or ayurvedic medications taken..."
                className="clinic-input px-3 py-2 resize-y"
              />
            </FormRow>
            <FormRow label="Past History">
              <textarea
                rows={2}
                value={caseFields.pastHistory}
                onChange={(e) => updateCaseField('pastHistory', e.target.value)}
                placeholder="Major illnesses, surgeries, skin suppressions, allergies..."
                className="clinic-input px-3 py-2 resize-y"
              />
            </FormRow>
            <FormRow label="Family History">
              <textarea
                rows={2}
                value={caseFields.familyHistory}
                onChange={(e) => updateCaseField('familyHistory', e.target.value)}
                placeholder="Maternal / paternal hereditary tendencies..."
                className="clinic-input px-3 py-2 resize-y"
              />
            </FormRow>
          </SectionCard>

          {/* 3. SECTION C: PERSONAL HISTORY */}
          <SectionCard
            title="Section C — Personal History"
            subtitle="Physical generals, thermals sub-grid, sleep, habits & OB/GYN"
            icon={HeartPulse}
            isOpen={openSections.C}
            onToggle={() => toggleSection('C')}
          >
            <FormRow label="Appetite">
              <input
                type="text"
                value={caseFields.appetite}
                onChange={(e) => updateCaseField('appetite', e.target.value)}
                placeholder="Good / diminished / ravenous / empty sensation..."
                className="clinic-input px-3 py-2"
              />
            </FormRow>
            <FormRow label="Daily Diet">
              <input
                type="text"
                value={caseFields.dailyDiet}
                onChange={(e) => updateCaseField('dailyDiet', e.target.value)}
                placeholder="Veg / Non-veg, meal timings, tea/coffee..."
                className="clinic-input px-3 py-2"
              />
            </FormRow>
            <FormRow label="Thirst">
              <input
                type="text"
                value={caseFields.thirst}
                onChange={(e) => updateCaseField('thirst', e.target.value)}
                placeholder="Thirstless / small sips / large quantities / cold or warm..."
                className="clinic-input px-3 py-2"
              />
            </FormRow>
            <FormRow label="Desire">
              <input
                type="text"
                value={caseFields.desire}
                onChange={(e) => updateCaseField('desire', e.target.value)}
                placeholder="Cravings (salty, sweet, sour, spicy, cold drinks...)"
                className="clinic-input px-3 py-2"
              />
            </FormRow>
            <FormRow label="Aversion">
              <input
                type="text"
                value={caseFields.aversion}
                onChange={(e) => updateCaseField('aversion', e.target.value)}
                placeholder="Dislikes (fatty food, milk, sweets, warm food...)"
                className="clinic-input px-3 py-2"
              />
            </FormRow>
            <FormRow label="Aggravation">
              <input
                type="text"
                value={caseFields.aggravation}
                onChange={(e) => updateCaseField('aggravation', e.target.value)}
                placeholder="Worse from (sun, cold air, time of day, stress, food...)"
                className="clinic-input px-3 py-2"
              />
            </FormRow>
            <FormRow label="Urine">
              <input
                type="text"
                value={caseFields.urine}
                onChange={(e) => updateCaseField('urine', e.target.value)}
                placeholder="Frequency, color, burning, nocturia..."
                className="clinic-input px-3 py-2"
              />
            </FormRow>
            <FormRow label="Bowel">
              <input
                type="text"
                value={caseFields.bowel}
                onChange={(e) => updateCaseField('bowel', e.target.value)}
                placeholder="Frequency, consistency, constipation, urgency..."
                className="clinic-input px-3 py-2"
              />
            </FormRow>
            <FormRow label="Perspiration">
              <input
                type="text"
                value={caseFields.perspiration}
                onChange={(e) => updateCaseField('perspiration', e.target.value)}
                placeholder="Scanty / profuse, site, odor, staining..."
                className="clinic-input px-3 py-2"
              />
            </FormRow>

            {/* THERMALS STRUCTURED 6-FIELD SUB-GRID + CHILLY/HOT SCORE */}
            <FormRow label="Thermals" hint="Structured thermal reaction profile">
              <div className="p-3.5 rounded-lg bg-[#FCF9FD] border border-[#EFE3F2] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                      Season
                    </label>
                    <input
                      type="text"
                      value={caseFields.thermals.season}
                      onChange={(e) => updateThermalField('season', e.target.value)}
                      placeholder="Summer / Winter / Rainy"
                      className="clinic-input px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                      Covering
                    </label>
                    <input
                      type="text"
                      value={caseFields.thermals.covering}
                      onChange={(e) => updateThermalField('covering', e.target.value)}
                      placeholder="Heavy / Light / Uncovers feet"
                      className="clinic-input px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                      Fanning
                    </label>
                    <input
                      type="text"
                      value={caseFields.thermals.fanning}
                      onChange={(e) => updateThermalField('fanning', e.target.value)}
                      placeholder="Needs fan / Averse to fan"
                      className="clinic-input px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                      Bathing
                    </label>
                    <input
                      type="text"
                      value={caseFields.thermals.bathing}
                      onChange={(e) => updateThermalField('bathing', e.target.value)}
                      placeholder="Cold / Lukewarm / Hot water"
                      className="clinic-input px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                      Food
                    </label>
                    <input
                      type="text"
                      value={caseFields.thermals.food}
                      onChange={(e) => updateThermalField('food', e.target.value)}
                      placeholder="Warm / Cold preference"
                      className="clinic-input px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                      Open air / Closed room
                    </label>
                    <input
                      type="text"
                      value={caseFields.thermals.openAirClosedRoom}
                      onChange={(e) => updateThermalField('openAirClosedRoom', e.target.value)}
                      placeholder="Better in open air / closed room"
                      className="clinic-input px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                {/* Chilly / Hot Score Column (e.g., C4H2) */}
                <div className="pt-2.5 border-t border-[#EFE3F2] grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#A2328B] mb-1">
                      Thermal Score (Chilly / Hot)
                    </label>
                    <input
                      type="text"
                      value={caseFields.thermals.chillyHotScore || ''}
                      onChange={(e) => updateThermalField('chillyHotScore', e.target.value)}
                      placeholder="e.g., C4H2 (Chilly 4, Hot 2)"
                      className="clinic-input px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <p className="text-[11px] text-[#7A6B89] leading-snug sm:pt-4">
                    Record Chilly vs. Hot tally across the 6 parameters (e.g.,{' '}
                    <strong className="text-[#231D2B]">C4H2</strong>,{' '}
                    <strong className="text-[#231D2B]">C1H5</strong>,{' '}
                    <strong className="text-[#231D2B]">C3H3</strong>).
                  </p>
                </div>
              </div>
            </FormRow>

            {/* OVERALL THERMAL STATE DROPDOWN BELOW THERMALS */}
            <FormRow label="Thermal State" hint="Hot / Chilly / Ambithermal">
              <select
                value={caseFields.thermalState || ''}
                onChange={(e) => updateCaseField('thermalState', e.target.value)}
                className="clinic-input px-3 py-2 max-w-xs"
              >
                <option value="">Select Thermal State</option>
                <option value="Hot">Hot</option>
                <option value="Chilly">Chilly</option>
                <option value="Ambithermal">Ambithermal</option>
              </select>
            </FormRow>

            <FormRow label="Sleep">
              <input
                type="text"
                value={caseFields.sleep}
                onChange={(e) => updateCaseField('sleep', e.target.value)}
                placeholder="Sound / disturbed / waking hours / dreams..."
                className="clinic-input px-3 py-2"
              />
            </FormRow>
            <FormRow label="Sleep Position">
              <input
                type="text"
                value={caseFields.sleepPosition}
                onChange={(e) => updateCaseField('sleepPosition', e.target.value)}
                placeholder="Left side / right side / supine / prone..."
                className="clinic-input px-3 py-2"
              />
            </FormRow>
            <FormRow label="Habits">
              <input
                type="text"
                value={caseFields.habits}
                onChange={(e) => updateCaseField('habits', e.target.value)}
                placeholder="Tea, coffee, tobacco, alcohol, screen habits..."
                className="clinic-input px-3 py-2"
              />
            </FormRow>
            <FormRow label="Sexual Habits">
              <input
                type="text"
                value={caseFields.sexualHabits}
                onChange={(e) => updateCaseField('sexualHabits', e.target.value)}
                placeholder="Optional clinical notes"
                className="clinic-input px-3 py-2"
              />
            </FormRow>
            <FormRow label="Menstrual History">
              <textarea
                rows={2}
                value={caseFields.menstrualHistory}
                onChange={(e) => updateCaseField('menstrualHistory', e.target.value)}
                placeholder="Cycle regularity, duration, flow, dysmenorrhea, PMS..."
                className="clinic-input px-3 py-2 resize-y"
              />
            </FormRow>
            <FormRow label="LMP">
              <input
                type="date"
                value={caseFields.lmp}
                onChange={(e) => updateCaseField('lmp', e.target.value)}
                className="clinic-input px-3 py-2 max-w-xs"
              />
            </FormRow>
            <FormRow label="Obstetric History">
              <input
                type="text"
                value={caseFields.obstetricHistory}
                onChange={(e) => updateCaseField('obstetricHistory', e.target.value)}
                placeholder="Gravida / Para / Abortions / delivery notes"
                className="clinic-input px-3 py-2"
              />
            </FormRow>
          </SectionCard>

          {/* 4. SECTION D: EXAMINATION & MENTALS */}
          <SectionCard
            title="Section D — Mentals & Examination"
            subtitle="Mental generals, general exam, tongue, weight, vitals & constitutional observations"
            icon={Activity}
            isOpen={openSections.D}
            onToggle={() => toggleSection('D')}
          >
            <FormRow
              label="Mentals"
              hint="Disposition, fears, anger, grief, consolation, company, intellect"
            >
              <textarea
                rows={3}
                value={caseFields.mentals}
                onChange={(e) => updateCaseField('mentals', e.target.value)}
                placeholder="Emotional state, temperament, sensitivities, stressors..."
                className="clinic-input px-3 py-2 resize-y"
              />
            </FormRow>
            <FormRow label="General Examination">
              <textarea
                rows={2}
                value={caseFields.generalExamination}
                onChange={(e) => updateCaseField('generalExamination', e.target.value)}
                placeholder="Built, pallor, icterus, cyanosis, clubbing, edema..."
                className="clinic-input px-3 py-2 resize-y"
              />
            </FormRow>
            <FormRow label="Tongue">
              <input
                type="text"
                value={caseFields.tongue}
                onChange={(e) => updateCaseField('tongue', e.target.value)}
                placeholder="Clean / coated / mapped / flabby / indented / dry / moist..."
                className="clinic-input px-3 py-2"
              />
            </FormRow>
            <FormRow label="Weight">
              <input
                type="text"
                value={caseFields.weight}
                onChange={(e) => updateCaseField('weight', e.target.value)}
                placeholder="e.g., 58 kg"
                className="clinic-input px-3 py-2 max-w-xs"
              />
            </FormRow>

            {/* VITAL DATA INLINE INPUTS */}
            <FormRow label="Vital Data" hint="BP / Pulse / RR">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                    BP (mmHg)
                  </label>
                  <input
                    type="text"
                    value={caseFields.vitalData.bp}
                    onChange={(e) => updateVitalField('bp', e.target.value)}
                    placeholder="120/80"
                    className="clinic-input px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                    Pulse (/min)
                  </label>
                  <input
                    type="text"
                    value={caseFields.vitalData.pulse}
                    onChange={(e) => updateVitalField('pulse', e.target.value)}
                    placeholder="74"
                    className="clinic-input px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                    RR (/min)
                  </label>
                  <input
                    type="text"
                    value={caseFields.vitalData.rr}
                    onChange={(e) => updateVitalField('rr', e.target.value)}
                    placeholder="16"
                    className="clinic-input px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </FormRow>

            <FormRow label="Local Examination">
              <textarea
                rows={2}
                value={caseFields.localExamination}
                onChange={(e) => updateCaseField('localExamination', e.target.value)}
                placeholder="Site-specific inspection, palpation, tenderness..."
                className="clinic-input px-3 py-2 resize-y"
              />
            </FormRow>
            <FormRow label="Systemic Examination">
              <textarea
                rows={2}
                value={caseFields.systemicExamination}
                onChange={(e) => updateCaseField('systemicExamination', e.target.value)}
                placeholder="CVS, RS, GI, CNS, musculoskeletal findings..."
                className="clinic-input px-3 py-2 resize-y"
              />
            </FormRow>
            <FormRow
              label="Constitutional Features / Other Observations"
              hint="Physical makeup, complexion, gait, expressions, additional notes"
            >
              <textarea
                rows={2}
                value={caseFields.constitutionalFeatures}
                onChange={(e) => updateCaseField('constitutionalFeatures', e.target.value)}
                placeholder="Built, complexion, facial expression, constitutional traits, other observations..."
                className="clinic-input px-3 py-2 resize-y"
              />
            </FormRow>
          </SectionCard>

          {/* ================================================================
              5. SECTION E: CASE TOTALITY, DIAGNOSIS & TOP 5 HMM REMEDIES
             ================================================================ */}
          <section className="clinic-card overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-[#EFE3F2] bg-[#FCF9FD]/90 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl ig-gradient-bg text-white flex items-center justify-center shrink-0 shadow-xs">
                  <BookOpen className="w-4.5 h-4.5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-semibold font-serif-clinic text-[#231D2B]">
                    Section E — Case Totality, Diagnosis &amp; Top 5 HMM Remedies
                  </h2>
                  <p className="text-xs text-[#7A6B89]">
                    Synthesizes Sections A–D into Case Totality, Differential &amp; Final Diagnosis,
                    and Homoeopathic Materia Medica (HMM) remedies
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAnalyzeCase}
                disabled={isAnalyzing}
                className="ig-gradient-btn inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium shrink-0 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Analyzing Case Totality...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Analyze Case Totality (HMM)</span>
                  </>
                )}
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              {aiError && (
                <div className="p-3.5 rounded-lg bg-[#FEF2F4] border border-[#F6CCD4] text-xs sm:text-sm text-[#B4384E] flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{aiError}</span>
                </div>
              )}

              {/* CLINICAL DIAGNOSIS: 2 SEPARATE COLUMNS */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                {/* Left Column: Differential Diagnosis */}
                <div className="md:col-span-7 p-4 rounded-xl bg-[#FCF9FD] border border-[#EFE3F2] flex flex-col justify-between space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Stethoscope className="w-4 h-4 text-[#C13584]" />
                      <h3 className="text-xs sm:text-sm font-semibold font-serif-clinic text-[#231D2B]">
                        Differential Diagnosis (Based on Symptoms)
                      </h3>
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#F8EFF9] text-[#A2328B] border border-[#E5CDE9]">
                      Auto-Generated
                    </span>
                  </div>

                  {aiAnalysis?.differentialDiagnosis &&
                  aiAnalysis.differentialDiagnosis.length > 0 ? (
                    <div className="space-y-2.5">
                      {aiAnalysis.differentialDiagnosis.map((ddx, idx) => {
                        const likelihood = (ddx.likelihood || 'Moderate').toLowerCase();
                        const badgeStyle =
                          likelihood === 'high'
                            ? 'bg-[#EEF7F2] text-[#2E7D5B] border-[#C4E4D5]'
                            : likelihood === 'low'
                              ? 'bg-[#F5F3F7] text-[#6E5E7E] border-[#E3DCEB]'
                              : 'bg-[#FFF8EB] text-[#B4690E] border-[#F6DFB5]';
                        return (
                          <div
                            key={`${ddx.condition}_${idx}`}
                            className="p-3 rounded-lg bg-white border border-[#EFE3F2] flex flex-col sm:flex-row sm:items-start justify-between gap-2.5"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs sm:text-[13px] font-semibold text-[#231D2B]">
                                  {idx + 1}. {ddx.condition}
                                </span>
                                <span
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${badgeStyle}`}
                                >
                                  {ddx.likelihood || 'Moderate'}
                                </span>
                              </div>
                              <p className="text-[11px] sm:text-xs text-[#5D4E6B] leading-relaxed">
                                {ddx.rationale}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setFinalDiagnosis(ddx.condition);
                                handleTailorRegimenAdvice(ddx.condition);
                              }}
                              className="shrink-0 self-start inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border border-[#E5CDE9] bg-[#FBF3FC] text-[#A2328B] hover:bg-[#F2DEF6] transition-colors cursor-pointer"
                            >
                              <Check className="w-3 h-3" />
                              <span>Set Final</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-[#7A6B89] leading-relaxed py-2">
                      Click <strong className="text-[#231D2B]">Analyze Case Totality (HMM)</strong>{' '}
                      to generate Differential Diagnoses based on the patient&apos;s symptoms,
                      investigations, and examination findings.
                    </p>
                  )}
                </div>

                {/* Right Separate Column: Final Diagnosis */}
                <div className="md:col-span-5 p-4 rounded-xl bg-white border-2 border-[#E5CDE9] flex flex-col justify-between space-y-3 shadow-2xs">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="final-diagnosis-input"
                        className="text-xs sm:text-sm font-semibold font-serif-clinic text-[#231D2B]"
                      >
                        Final Diagnosis
                      </label>
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#FEF2F4] text-[#C23B52] border border-[#F5C6CE]">
                        Doctor&apos;s Column
                      </span>
                    </div>
                    <p className="text-[11px] text-[#7A6B89]">
                      Confirm or type the final clinical diagnosis. Dietary &amp; Auxiliary
                      Management in Section F adapts to this diagnosis.
                    </p>
                    <textarea
                      id="final-diagnosis-input"
                      rows={4}
                      value={finalDiagnosis}
                      onChange={(e) => setFinalDiagnosis(e.target.value)}
                      placeholder="e.g., Migraine without Aura with Acid Peptic Disease..."
                      className="clinic-input px-3 py-2 text-xs sm:text-sm resize-y"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => handleTailorRegimenAdvice()}
                    disabled={isGeneratingAdvice || !finalDiagnosis.trim()}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#E5CDE9] bg-[#FBF3FC] text-[#A2328B] hover:bg-[#F2DEF6] transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
                  >
                    {isGeneratingAdvice ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Updating Dietary &amp; Auxiliary Management...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Tailor Dietary &amp; Auxiliary Management</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {!aiAnalysis && !isAnalyzing && (
                <div className="py-7 px-4 rounded-xl border border-dashed border-[#E6D1EC] bg-[#FCF9FD]/60 text-center space-y-2.5">
                  <div className="w-11 h-11 rounded-xl ig-gradient-bg text-white flex items-center justify-center mx-auto shadow-xs">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-semibold font-serif-clinic text-[#231D2B]">
                    Ready for Case Totality &amp; HMM Analysis
                  </h3>
                  <p className="text-xs text-[#7A6B89] max-w-lg mx-auto leading-relaxed">
                    Once you finish recording Sections A–D, click{' '}
                    <strong className="text-[#231D2B]">Analyze Case Totality (HMM)</strong> above
                    to synthesize Mental Generals, Physical Generals, Particulars &amp; Modalities,
                    Differential Diagnosis, and the Top 5 indicated Homoeopathic Materia Medica
                    remedies.
                  </p>
                </div>
              )}

              {isAnalyzing && (
                <div className="py-10 px-4 rounded-xl bg-[#FCF9FD] border border-[#EFE3F2] flex flex-col items-center justify-center gap-3 text-center">
                  <Loader2 className="w-7 h-7 text-[#C13584] animate-spin" />
                  <div>
                    <p className="text-sm font-semibold font-serif-clinic text-[#231D2B]">
                      Synthesizing Case Totality &amp; Referring to HMM...
                    </p>
                    <p className="text-xs text-[#7A6B89] mt-0.5">
                      Evaluating mental generals, thermals, modalities, and differential diagnoses
                    </p>
                  </div>
                </div>
              )}

              {aiAnalysis && !isAnalyzing && (
                <>
                  {/* 3-Column Case Totality Grid */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Brain className="w-4 h-4 text-[#C13584]" />
                      <h3 className="text-sm sm:text-base font-semibold font-serif-clinic text-[#231D2B]">
                        Synthesized Case Totality
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="p-4 rounded-xl bg-[#FCF9FD] border border-[#EFE3F2] space-y-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#A2328B]">
                          <Brain className="w-3.5 h-3.5" />
                          Mental Generals
                        </span>
                        <ul className="space-y-1.5 text-xs text-[#4F425C] list-disc pl-4 leading-relaxed">
                          {(aiAnalysis.totality?.mentalGenerals || []).map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="p-4 rounded-xl bg-[#FCF9FD] border border-[#EFE3F2] space-y-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#A2328B]">
                          <HeartPulse className="w-3.5 h-3.5" />
                          Physical Generals
                        </span>
                        <ul className="space-y-1.5 text-xs text-[#4F425C] list-disc pl-4 leading-relaxed">
                          {(aiAnalysis.totality?.physicalGenerals || []).map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="p-4 rounded-xl bg-[#FCF9FD] border border-[#EFE3F2] space-y-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#A2328B]">
                          <Activity className="w-3.5 h-3.5" />
                          Particulars &amp; Modalities
                        </span>
                        <ul className="space-y-1.5 text-xs text-[#4F425C] list-disc pl-4 leading-relaxed">
                          {(aiAnalysis.totality?.particularsAndModalities || []).map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Top 5 Ranked HMM Remedy Cards */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-[#C13584]" />
                        <h3 className="text-sm sm:text-base font-semibold font-serif-clinic text-[#231D2B]">
                          Top 5 Indicated Remedies (Homoeopathic Materia Medica)
                        </h3>
                      </div>
                      <span className="text-[11px] text-[#7A6B89]">
                        Click &ldquo;+ Add to Rx&rdquo; to assign a color-coded bottle in Section F
                      </span>
                    </div>

                    <div className="space-y-3">
                      {(aiAnalysis.topRemedies || []).map((rem, idx) => {
                        const isAdded = recentlyAddedRemedy === `${rem.name}_${idx}`;
                        const score = Math.min(100, Math.max(0, Number(rem.matchScore) || 75));

                        return (
                          <div
                            key={`${rem.name}_${idx}`}
                            className="p-4 rounded-xl bg-white border border-[#EFE3F2] hover:border-[#DFC4E6] transition-colors flex items-start gap-3.5 shadow-2xs"
                          >
                            <div className="w-9 h-9 rounded-xl ig-gradient-bg text-white font-semibold font-serif-clinic text-sm flex items-center justify-center shrink-0 shadow-xs">
                              #{rem.rank || idx + 1}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h4 className="text-sm sm:text-base font-semibold font-serif-clinic text-[#231D2B]">
                                      {rem.name}
                                    </h4>
                                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#FBF3FC] text-[#A2328B] border border-[#E5CDE9]">
                                      Suggested: {rem.potency || '30C'}
                                    </span>
                                  </div>
                                  {rem.hmmReference && (
                                    <p className="text-[11px] text-[#8E7D9E] mt-0.5 italic">
                                      Ref: {rem.hmmReference}
                                    </p>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => addSuggestedRemedyToRx(rem, idx)}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                                    isAdded
                                      ? 'bg-[#EEF7F2] text-[#2E7D5B] border border-[#C4E4D5]'
                                      : 'ig-gradient-btn'
                                  }`}
                                >
                                  {isAdded ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" />
                                      <span>Added</span>
                                    </>
                                  ) : (
                                    <>
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>Add to Rx</span>
                                    </>
                                  )}
                                </button>
                              </div>

                              <div className="mt-3">
                                <div className="flex items-center justify-between text-[11px] text-[#7A6B89] mb-1">
                                  <span>Totality Match Score</span>
                                  <span className="font-semibold text-[#231D2B]">{score}%</span>
                                </div>
                                <div className="w-full h-2 rounded-full bg-[#F5EDF7] overflow-hidden">
                                  <div
                                    className="h-full rounded-full ig-gradient-strip"
                                    style={{ width: `${score}%` }}
                                  />
                                </div>
                              </div>

                              <p className="mt-3 text-xs sm:text-[13px] text-[#4F425C] leading-relaxed">
                                {rem.reasoning}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>

          {/* ================================================================
              6. SECTION F: PRESCRIPTION & FEES
             ================================================================ */}
          <section className="clinic-card overflow-hidden">
            <div className="px-5 sm:px-6 py-4 ig-gradient-bg text-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <FileText className="w-4.5 h-4.5" />
                <h2 className="text-base sm:text-lg font-semibold font-serif-clinic tracking-wide">
                  Section F — Prescription (Rx) &amp; Fees
                </h2>
              </div>
              <button
                type="button"
                onClick={addPrescriptionRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white/18 hover:bg-white/28 text-white transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Remedy Row</span>
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              <div className="p-3.5 rounded-xl bg-[#FBF3FC] border border-[#E5CDE9] text-xs text-[#5D426E] flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-[#A2328B] shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong className="text-[#231D2B]">Dual-Copy Bottle Dispensing:</strong>{' '}
                  <strong>Patient Copy</strong> shows only <strong>Bottle Color + Dosage</strong>{' '}
                  (strictly hides Remedy Name &amp; Potency). <strong>Doctor&apos;s Copy</strong>{' '}
                  records the exact Remedy &amp; Potency inside each colored bottle.
                </p>
              </div>

              {/* Dynamic Color-Coded Bottle Rx Rows */}
              <div className="space-y-3.5">
                {prescriptions.map((row, idx) => {
                  const bottleMeta = getBottleMeta(row.bottleColor);
                  return (
                    <div
                      key={row.id}
                      className="p-4 rounded-xl bg-[#FCF9FD] border border-[#EFE3F2] space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <BottleCapIcon color={row.bottleColor} size={30} />
                          <div>
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A2328B]">
                              Rx #{idx + 1} · {bottleMeta.displayName}
                            </span>
                            <span className="block text-[11px] text-[#7A6B89]">
                              Patient sees bottle color &amp; dosage; remedy stays on Doctor&apos;s
                              Copy
                            </span>
                          </div>
                        </div>
                        {prescriptions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removePrescriptionRow(row.id)}
                            className="inline-flex items-center gap-1 text-xs text-[#9A8BA8] hover:text-[#D6455D] transition-colors cursor-pointer"
                            title="Delete remedy row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                            Bottle Cap Color
                          </label>
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3.5 h-3.5 rounded-full shrink-0 border"
                              style={{
                                backgroundColor: bottleMeta.hex,
                                borderColor: bottleMeta.borderHex || bottleMeta.hex
                              }}
                            />
                            <select
                              value={row.bottleColor || 'Red Cap'}
                              onChange={(e) =>
                                updatePrescriptionRow(row.id, 'bottleColor', e.target.value)
                              }
                              className="clinic-input px-2.5 py-2 text-xs"
                            >
                              {BOTTLE_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="sm:col-span-4">
                          <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                            Remedy Name{' '}
                            <span className="text-[10px] text-[#A2328B]">(Doctor&apos;s Copy)</span>
                          </label>
                          <input
                            type="text"
                            value={row.remedyName}
                            onChange={(e) =>
                              updatePrescriptionRow(row.id, 'remedyName', e.target.value)
                            }
                            placeholder="e.g., Natrum Muriaticum"
                            className="clinic-input px-2.5 py-2 text-xs"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                            Potency
                          </label>
                          <select
                            value={row.potency}
                            onChange={(e) =>
                              updatePrescriptionRow(row.id, 'potency', e.target.value)
                            }
                            className="clinic-input px-2.5 py-2 text-xs"
                          >
                            {POTENCY_OPTIONS.map((p) => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                            Form
                          </label>
                          <select
                            value={row.form}
                            onChange={(e) => updatePrescriptionRow(row.id, 'form', e.target.value)}
                            className="clinic-input px-2.5 py-2 text-xs"
                          >
                            {FORM_OPTIONS.map((f) => (
                              <option key={f} value={f}>
                                {f}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-5">
                          <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                            Dosage &amp; Timing
                          </label>
                          <input
                            type="text"
                            value={row.dosage}
                            onChange={(e) =>
                              updatePrescriptionRow(row.id, 'dosage', e.target.value)
                            }
                            placeholder="e.g., 3 pills, 2 times (Morning & Evening)"
                            className="clinic-input px-2.5 py-2 text-xs"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                            Duration
                          </label>
                          <input
                            type="text"
                            value={row.duration}
                            onChange={(e) =>
                              updatePrescriptionRow(row.id, 'duration', e.target.value)
                            }
                            placeholder="7 days"
                            className="clinic-input px-2.5 py-2 text-xs"
                          />
                        </div>

                        <div className="sm:col-span-5">
                          <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                            Patient Note / Timing Hint
                          </label>
                          <input
                            type="text"
                            value={row.instructions}
                            onChange={(e) =>
                              updatePrescriptionRow(row.id, 'instructions', e.target.value)
                            }
                            placeholder="e.g., Empty stomach / After meals"
                            className="clinic-input px-2.5 py-2 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={addPrescriptionRow}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-dashed border-[#DFC4E6] text-[#A2328B] hover:bg-[#FBF3FC] transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Add Bottle / Remedy Row</span>
                </button>
              </div>

              {/* Dietary & Auxiliary Management & Next Follow-up */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-4 border-t border-[#EFE3F2]">
                <div className="md:col-span-8">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <label className="text-xs font-semibold text-[#3D314A]">
                      Dietary &amp; Auxiliary Management
                      {finalDiagnosis.trim() && (
                        <span className="ml-2 font-normal text-[11px] px-2 py-0.5 rounded-full bg-[#FBF3FC] text-[#A2328B] border border-[#E5CDE9]">
                          For: {finalDiagnosis.trim()}
                        </span>
                      )}
                    </label>
                    <button
                      type="button"
                      onClick={() => handleTailorRegimenAdvice()}
                      disabled={isGeneratingAdvice || !finalDiagnosis.trim()}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A2328B] hover:text-[#833AB4] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isGeneratingAdvice ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Sparkles className="w-3 h-3" />
                      )}
                      <span>Refresh for Diagnosis</span>
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={regimenAdvice}
                    onChange={(e) => setRegimenAdvice(e.target.value)}
                    placeholder="Diagnosis-specific dietary guidelines and auxiliary management..."
                    className="clinic-input px-3 py-2 text-xs sm:text-sm resize-y"
                  />
                </div>
                <div className="md:col-span-4">
                  <label className="block text-xs font-semibold text-[#3D314A] mb-1.5">
                    Next Follow-up Date
                  </label>
                  <input
                    type="date"
                    value={fees.nextFollowUp}
                    onChange={(e) =>
                      setFees((prev) => ({ ...prev, nextFollowUp: e.target.value }))
                    }
                    className="clinic-input px-3 py-2"
                  />
                </div>
              </div>

              {/* Fees & Payment Block */}
              <div className="pt-4 border-t border-[#EFE3F2] space-y-4">
                <div className="flex items-center gap-2">
                  <IndianRupee className="w-4 h-4 text-[#C13584]" />
                  <h3 className="text-sm sm:text-base font-semibold font-serif-clinic text-[#231D2B]">
                    Fees &amp; Payment
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#6E5E7E] mb-1">
                      Consultation Fee (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={fees.consultationFee}
                      onChange={(e) =>
                        setFees((prev) => ({ ...prev, consultationFee: e.target.value }))
                      }
                      className="clinic-input px-3 py-2"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#6E5E7E] mb-1">
                      Medicine Fee (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={fees.medicineFee}
                      onChange={(e) =>
                        setFees((prev) => ({ ...prev, medicineFee: e.target.value }))
                      }
                      className="clinic-input px-3 py-2"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#6E5E7E] mb-1">
                      Total Amount (₹)
                    </label>
                    <div className="px-3 py-2 rounded-lg bg-[#F8EFF9] border border-[#E5CDE9] text-sm font-semibold text-[#231D2B]">
                      ₹ {computedFees.total.toLocaleString('en-IN')}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#6E5E7E] mb-1">
                      Amount Paid (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={fees.amountPaid}
                      onChange={(e) =>
                        setFees((prev) => ({ ...prev, amountPaid: e.target.value }))
                      }
                      className="clinic-input px-3 py-2"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#6E5E7E] mb-1">
                      Balance Due (₹)
                    </label>
                    <div
                      className={`px-3 py-2 rounded-lg border text-sm font-semibold ${
                        computedFees.balanceDue > 0
                          ? 'bg-[#FEF2F4] border-[#F6CCD4] text-[#C23B52]'
                          : 'bg-[#EEF8F3] border-[#C4E4D5] text-[#2E7D5B]'
                      }`}
                    >
                      ₹ {computedFees.balanceDue.toLocaleString('en-IN')}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#6E5E7E] mb-1">
                      Payment Mode
                    </label>
                    <select
                      value={fees.paymentMode}
                      onChange={(e) =>
                        setFees((prev) => ({ ...prev, paymentMode: e.target.value }))
                      }
                      className="clinic-input px-3 py-2"
                    >
                      {PAYMENT_MODES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Footer Primary Actions */}
              <div className="pt-4 flex flex-wrap items-center justify-end gap-3 border-t border-[#F4EAF7]">
                <button
                  type="button"
                  onClick={handleSaveVisit}
                  disabled={isSavingVisit}
                  className="ig-gradient-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg cursor-pointer disabled:opacity-65"
                >
                  {isSavingVisit ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving to Cloud...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>
                        {editingVisitId
                          ? isCloudAuthenticated
                            ? 'Update Visit in Cloud'
                            : 'Update Visit in History'
                          : isCloudAuthenticated
                            ? 'Save Visit to Cloud'
                            : 'Save Visit to History'}
                      </span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenPreview(null)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-[#E5CDE9] bg-[#FBF3FC] text-[#A2328B] hover:bg-[#F4E4F8] transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Preview &amp; Print Prescription</span>
                </button>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* ====================================================================
          TAB 2: PATIENT HISTORY & FEES LEDGER
         ==================================================================== */}
      {activeTab === 'history' && (
        <main className="max-w-5xl mx-auto px-4 sm:px-6 py-7 space-y-6 no-print">
          {/* 4 Top KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="clinic-card p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#6E5E7E]">
                <span>Total Visits</span>
                <span className="w-9 h-9 rounded-xl ig-gradient-bg text-white flex items-center justify-center shadow-xs">
                  <History className="w-4 h-4" />
                </span>
              </div>
              <p className="text-2xl font-semibold font-serif-clinic text-[#231D2B] mt-2">
                {savedVisits.length}
              </p>
            </div>

            <div className="clinic-card p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#6E5E7E]">
                <span>Total Billed (₹)</span>
                <span className="w-9 h-9 rounded-xl ig-gradient-bg text-white flex items-center justify-center shadow-xs">
                  <Receipt className="w-4 h-4" />
                </span>
              </div>
              <p className="text-2xl font-semibold font-serif-clinic text-[#231D2B] mt-2">
                ₹ {ledgerSummary.totalBilled.toLocaleString('en-IN')}
              </p>
            </div>

            <div className="clinic-card p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#2E7D5B]">
                <span>Total Collected (₹)</span>
                <span className="w-9 h-9 rounded-xl ig-gradient-bg text-white flex items-center justify-center shadow-xs">
                  <Wallet className="w-4 h-4" />
                </span>
              </div>
              <p className="text-2xl font-semibold font-serif-clinic text-[#2E7D5B] mt-2">
                ₹ {ledgerSummary.totalCollected.toLocaleString('en-IN')}
              </p>
            </div>

            <div className="clinic-card p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#C23B52]">
                <span>Pending Balance (₹)</span>
                <span className="w-9 h-9 rounded-xl ig-gradient-bg text-white flex items-center justify-center shadow-xs">
                  <AlertCircle className="w-4 h-4" />
                </span>
              </div>
              <p className="text-2xl font-semibold font-serif-clinic text-[#C23B52] mt-2">
                ₹ {ledgerSummary.totalPending.toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          {/* Search Bar & Filter Pills */}
          <div className="clinic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#9A8BA8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by patient name, phone, complaint, or remedy..."
                className="clinic-input pl-9 pr-3 py-2"
              />
            </div>

            <div className="inline-flex items-center gap-1.5 p-1 rounded-lg bg-[#FCF9FD] border border-[#EFE3F2] self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setLedgerFilter('all')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  ledgerFilter === 'all'
                    ? 'ig-gradient-bg text-white shadow-2xs'
                    : 'text-[#6E5E7E] hover:text-[#231D2B]'
                }`}
              >
                All Visits ({savedVisits.length})
              </button>
              <button
                type="button"
                onClick={() => setLedgerFilter('pending')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  ledgerFilter === 'pending'
                    ? 'ig-gradient-bg text-white shadow-2xs'
                    : 'text-[#6E5E7E] hover:text-[#231D2B]'
                }`}
              >
                Balance Pending (
                {savedVisits.filter((v) => (Number(v?.fees?.balanceDue) || 0) > 0).length})
              </button>
            </div>
          </div>

          {/* Structured History & Fees Table */}
          <div className="clinic-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[820px]">
                <thead>
                  <tr className="bg-[#FCF9FD] border-b border-[#EFE3F2] text-[11px] font-semibold uppercase tracking-wider text-[#6E5E7E]">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Patient Name &amp; Phone</th>
                    <th className="py-3 px-4">Chief Complaint</th>
                    <th className="py-3 px-4">Medicines Dispensed</th>
                    <th className="py-3 px-4">Fees / Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4EAF7] text-xs sm:text-sm">
                  {filteredVisits.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-[#7A6B89]">
                        {savedVisits.length === 0
                          ? 'No patient visits saved yet. Create your first case in "Case Taking & Rx".'
                          : 'No patient visits match your search or filter.'}
                      </td>
                    </tr>
                  ) : (
                    filteredVisits.map((visit) => {
                      const total = Number(visit?.fees?.total) || 0;
                      const paid = Number(visit?.fees?.amountPaid) || 0;
                      const balance = Math.max(0, Number(visit?.fees?.balanceDue ?? total - paid));
                      const dateObj = new Date(visit.preliminary?.dateTime || visit.savedAt);

                      return (
                        <tr
                          key={visit.id}
                          className="hover:bg-[#FCF9FD]/80 transition-colors align-top"
                        >
                          <td className="py-3.5 px-4 whitespace-nowrap text-xs text-[#6E5E7E]">
                            <div className="font-medium text-[#231D2B]">
                              {dateObj.toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric'
                              })}
                            </div>
                            <div className="text-[11px] text-[#9A8BA8]">
                              {visit.fees?.paymentMode || 'Cash'}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-[#231D2B]">
                              {visit.preliminary?.name || 'Unnamed Patient'}
                            </div>
                            <div className="text-xs text-[#6E5E7E] flex items-center gap-1 mt-0.5">
                              <Phone className="w-3 h-3 text-[#9A8BA8]" />
                              <span>{visit.preliminary?.phone || '—'}</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 max-w-xs">
                            {visit.finalDiagnosis && (
                              <span className="inline-block mb-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-[#FBF3FC] text-[#A2328B] border border-[#E5CDE9]">
                                Dx: {visit.finalDiagnosis}
                              </span>
                            )}
                            <p className="text-xs text-[#4F425C] line-clamp-2 leading-relaxed">
                              {visit.caseFields?.chiefComplaint || '—'}
                            </p>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="flex flex-wrap gap-1.5">
                              {(visit.prescriptions || []).length > 0 ? (
                                visit.prescriptions.map((rx, i) => {
                                  const meta = getBottleMeta(rx.bottleColor);
                                  return (
                                    <span
                                      key={i}
                                      className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-md bg-[#FCF9FD] text-[#3D314A] border border-[#EBD6F0]"
                                    >
                                      <span
                                        className="w-2.5 h-2.5 rounded-full shrink-0 border"
                                        style={{
                                          backgroundColor: meta.hex,
                                          borderColor: meta.borderHex || meta.hex
                                        }}
                                      />
                                      <span>
                                        <strong className="text-[#231D2B]">{meta.shortLabel}:</strong>{' '}
                                        {rx.remedyName} {rx.potency}
                                      </span>
                                    </span>
                                  );
                                })
                              ) : (
                                <span className="text-xs text-[#9A8BA8]">No Rx added</span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="text-xs font-medium text-[#231D2B]">
                              Total: ₹{total.toLocaleString('en-IN')} · Paid: ₹
                              {paid.toLocaleString('en-IN')}
                            </div>
                            <div className="mt-1">
                              {balance > 0 ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#FEF2F4] text-[#B84156] border border-[#F5C9D1]">
                                  Balance Pending ₹{balance.toLocaleString('en-IN')}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#EEF7F2] text-[#356B55] border border-[#C6E2D5]">
                                  <Check className="w-3 h-3" />
                                  Settled
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleEditVisit(visit)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#EFE3F2] bg-white text-[#4F425C] hover:bg-[#FCF9FD] transition-colors cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Load / Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenPreview(visit)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#E5CDE9] bg-[#FBF3FC] text-[#A2328B] hover:bg-[#F3E2F7] transition-colors cursor-pointer"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>Print Rx</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setVisitPendingDelete(visit)}
                                className="p-1.5 text-[#9A8BA8] hover:text-[#D6455D] hover:bg-[#FEF2F4] rounded-lg transition-colors cursor-pointer"
                                title="Delete visit record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      )}

      {/* ====================================================================
          CUSTOM CONFIRMATION MODAL: NEW / CLEAR FORM
         ==================================================================== */}
      {showClearModal && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-xl max-w-md w-full border border-[#EFE3F2] shadow-xl p-6 space-y-4">
            <h3 className="text-base font-semibold font-serif-clinic text-[#231D2B]">
              Start a New Blank Case?
            </h3>
            <p className="text-xs sm:text-sm text-[#6E5E7E] leading-relaxed">
              This will clear all unsaved entries in the active case form and reset the prescription
              sheet. Saved visits in Patient History will remain untouched.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowClearModal(false)}
                className="px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-[#EFE3F2] text-[#5D4E6B] hover:bg-[#FCF9FD] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmClearForm}
                className="ig-gradient-btn px-4 py-2 text-xs sm:text-sm font-medium rounded-lg cursor-pointer"
              >
                Yes, Clear Form
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          CUSTOM CONFIRMATION MODAL: DELETE SAVED VISIT
         ==================================================================== */}
      {visitPendingDelete && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-xl max-w-md w-full border border-[#EFE3F2] shadow-xl p-6 space-y-4">
            <h3 className="text-base font-semibold font-serif-clinic text-[#231D2B]">
              Delete Visit Record?
            </h3>
            <p className="text-xs sm:text-sm text-[#6E5E7E] leading-relaxed">
              Are you sure you want to permanently remove the saved visit for{' '}
              <strong className="text-[#231D2B]">
                {visitPendingDelete.preliminary?.name || 'this patient'}
              </strong>{' '}
              {isCloudAuthenticated
                ? 'from your Supabase Cloud clinic database?'
                : 'from the Patient History & Fees Ledger?'}
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setVisitPendingDelete(null)}
                className="px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-[#EFE3F2] text-[#5D4E6B] hover:bg-[#FCF9FD] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteVisit}
                className="px-4 py-2 text-xs sm:text-sm font-medium rounded-lg bg-[#D6455D] hover:bg-[#BD364D] text-white transition-colors cursor-pointer"
              >
                Delete Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          DUAL-COPY PRINT-READY PRESCRIPTION & FEE RECEIPT MODAL
         ==================================================================== */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-4xl w-full shadow-2xl border border-[#EFE3F2] overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <div className="px-5 py-3 ig-gradient-bg text-white flex flex-wrap items-center justify-between gap-3 shrink-0 no-print">
              <div className="inline-flex items-center p-1 rounded-lg bg-black/20 gap-1">
                <button
                  type="button"
                  onClick={() => setPrintCopyMode('patient')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    printCopyMode === 'patient'
                      ? 'bg-white text-[#231D2B] shadow-xs'
                      : 'text-white/90 hover:bg-white/15'
                  }`}
                >
                  Patient Copy
                </button>
                <button
                  type="button"
                  onClick={() => setPrintCopyMode('doctor')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    printCopyMode === 'doctor'
                      ? 'bg-white text-[#231D2B] shadow-xs'
                      : 'text-white/90 hover:bg-white/15'
                  }`}
                >
                  Doctor&apos;s Copy
                </button>
                <button
                  type="button"
                  onClick={() => setPrintCopyMode('both')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    printCopyMode === 'both'
                      ? 'bg-white text-[#231D2B] shadow-xs'
                      : 'text-white/90 hover:bg-white/15'
                  }`}
                >
                  Both Copies (Print Together)
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex items-center gap-2 text-xs bg-white/15 px-2.5 py-1.5 rounded-md cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeFeeReceipt}
                    onChange={(e) => setIncludeFeeReceipt(e.target.checked)}
                    className="rounded cursor-pointer accent-white"
                  />
                  <span>Include Fee Receipt</span>
                </label>

                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-white text-[#231D2B] hover:bg-[#FCF9FD] transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPreviewModal(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md bg-white/15 hover:bg-white/25 transition-colors cursor-pointer"
                  aria-label="Close preview"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              </div>
            </div>

            <div
              id="printable-prescription-sheet"
              className="overflow-y-auto bg-white text-[#231D2B]"
            >
              {/* 1. PATIENT COPY */}
              {(printCopyMode === 'patient' || printCopyMode === 'both') && (
                <div>
                  <div className="h-1.5 w-full ig-gradient-strip" />
                  <div className="p-6 sm:p-9 space-y-6">
                    <div className="pb-4 border-b border-[#EFE3F2] flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-lg ig-gradient-bg text-white inline-flex items-center justify-center">
                            <Leaf className="w-4 h-4" />
                          </span>
                          <h1 className="text-2xl font-semibold font-serif-clinic text-[#833AB4] tracking-tight">
                            Yukta HomoeoCare
                          </h1>
                        </div>
                        <p className="text-xs text-[#6E5E7E] mt-1.5">
                          Classical Homeopathy &amp; Holistic Constitutional Care
                        </p>
                        <p className="text-xs font-medium text-[#A2328B] mt-1">
                          Timings: Evening 6:00 PM – 9:00 PM
                        </p>
                      </div>

                      <div className="text-left sm:text-right text-xs text-[#6E5E7E]">
                        <span className="inline-block mb-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-[#FBF3FC] text-[#A2328B] border border-[#E5CDE9]">
                          Patient Medicine Schedule
                        </span>
                        <p className="text-sm font-semibold font-serif-clinic text-[#231D2B]">
                          Dr. Tejal Gopal Mahajan
                        </p>
                        <p className="font-medium text-[#4F425C]">BHMS MD Hom.(Sch)</p>
                        <p className="mt-1.5 font-medium text-[#231D2B]">
                          Date:{' '}
                          {activePrintData.preliminary?.dateTime
                            ? new Date(activePrintData.preliminary.dateTime).toLocaleDateString(
                                'en-IN',
                                { day: '2-digit', month: 'short', year: 'numeric' }
                              )
                            : new Date().toLocaleDateString('en-IN')}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 p-3.5 rounded-lg bg-[#FCF9FD] border border-[#EFE3F2] text-xs">
                      <div>
                        <span className="text-[#7A6B89]">Patient Name: </span>
                        <strong className="text-[#231D2B]">
                          {activePrintData.preliminary?.name || '—'}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#7A6B89]">Age / Sex: </span>
                        <strong className="text-[#231D2B]">
                          {activePrintData.preliminary?.ageSex || '—'}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#7A6B89]">DOB: </span>
                        <strong className="text-[#231D2B]">
                          {activePrintData.preliminary?.dob
                            ? new Date(activePrintData.preliminary.dob).toLocaleDateString(
                                'en-IN',
                                { day: '2-digit', month: 'short', year: 'numeric' }
                              )
                            : '—'}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#7A6B89]">Phone: </span>
                        <strong className="text-[#231D2B]">
                          {activePrintData.preliminary?.phone || '—'}
                        </strong>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 mb-2.5">
                        <span className="text-xl font-serif-clinic font-bold text-[#A53693]">
                          Rx
                        </span>
                        <span className="text-xs uppercase tracking-wider font-semibold text-[#7A6B89]">
                          Your Medicine Schedule (Follow Bottle Cap Colors)
                        </span>
                      </div>

                      <table className="w-full text-left border-collapse border border-[#EFE3F2] text-xs">
                        <thead>
                          <tr className="bg-[#FCF9FD] text-[#6E5E7E] border-b border-[#EFE3F2]">
                            <th className="py-2.5 px-3 font-semibold">#</th>
                            <th className="py-2.5 px-3 font-semibold">Medicine Bottle</th>
                            <th className="py-2.5 px-3 font-semibold">Dosage &amp; Timing</th>
                            <th className="py-2.5 px-3 font-semibold">Duration</th>
                            <th className="py-2.5 px-3 font-semibold">Instructions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F4EAF7]">
                          {(activePrintData.prescriptions || []).length > 0 ? (
                            activePrintData.prescriptions.map((rx, idx) => {
                              const meta = getBottleMeta(rx.bottleColor);
                              return (
                                <tr key={rx.id || idx}>
                                  <td className="py-3 px-3 text-[#7A6B89] font-medium">
                                    {idx + 1}
                                  </td>
                                  <td className="py-3 px-3">
                                    <div className="flex items-center gap-2.5">
                                      <BottleCapIcon color={rx.bottleColor} size={32} />
                                      <div>
                                        <span className="font-semibold text-[#231D2B] block text-xs sm:text-[13px]">
                                          {meta.displayName}
                                        </span>
                                        <span className="text-[11px] text-[#7A6B89]">
                                          {rx.form || 'Globules / Pills'}
                                        </span>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-3 px-3 font-medium text-[#231D2B]">
                                    {rx.dosage || '—'}
                                  </td>
                                  <td className="py-3 px-3 font-medium text-[#231D2B] whitespace-nowrap">
                                    {rx.duration || '—'}
                                  </td>
                                  <td className="py-3 px-3 text-[#4F425C]">
                                    {rx.instructions || '—'}
                                  </td>
                                </tr>
                              );
                            })
                          ) : (
                            <tr>
                              <td colSpan={5} className="py-4 px-3 text-center text-[#9A8BA8]">
                                No medicine bottles listed on this prescription.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="p-3.5 rounded-lg bg-[#FCF9FD] border border-[#EFE3F2] space-y-2 text-xs">
                      <p className="font-semibold text-[#231D2B]">
                        Dietary &amp; Auxiliary Management:
                      </p>
                      <p className="text-[#4F425C] leading-relaxed whitespace-pre-line">
                        {activePrintData.regimenAdvice || DEFAULT_REGIMEN_ADVICE}
                      </p>
                      {activePrintData.fees?.nextFollowUp && (
                        <p className="pt-1 font-medium text-[#A53693] flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>
                            Next Follow-up Date:{' '}
                            {new Date(activePrintData.fees.nextFollowUp).toLocaleDateString(
                              'en-IN',
                              { day: '2-digit', month: 'short', year: 'numeric' }
                            )}
                          </span>
                        </p>
                      )}
                    </div>

                    {includeFeeReceipt && (
                      <div className="p-4 rounded-lg border border-[#E5CDE9] bg-[#FCF9FD]/60 space-y-2 text-xs">
                        <div className="flex items-center justify-between border-b border-[#EFE3F2] pb-2">
                          <span className="font-semibold font-serif-clinic text-sm text-[#231D2B]">
                            Fee Receipt
                          </span>
                          <span className="text-[#6E5E7E]">
                            Payment Mode:{' '}
                            <strong>{activePrintData.fees?.paymentMode || 'Cash'}</strong>
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                          <div>
                            <span className="block text-[#7A6B89]">Consultation</span>
                            <strong className="text-[#231D2B]">
                              ₹{' '}
                              {Number(activePrintData.fees?.consultationFee || 0).toLocaleString(
                                'en-IN'
                              )}
                            </strong>
                          </div>
                          <div>
                            <span className="block text-[#7A6B89]">Medicine</span>
                            <strong className="text-[#231D2B]">
                              ₹{' '}
                              {Number(activePrintData.fees?.medicineFee || 0).toLocaleString(
                                'en-IN'
                              )}
                            </strong>
                          </div>
                          <div>
                            <span className="block text-[#7A6B89]">Total / Paid</span>
                            <strong className="text-[#2E7D5B]">
                              ₹ {Number(activePrintData.fees?.total || 0).toLocaleString('en-IN')} /
                              ₹{' '}
                              {Number(activePrintData.fees?.amountPaid || 0).toLocaleString(
                                'en-IN'
                              )}
                            </strong>
                          </div>
                          <div>
                            <span className="block text-[#7A6B89]">Balance Due</span>
                            <strong
                              className={
                                Number(activePrintData.fees?.balanceDue || 0) > 0
                                  ? 'text-[#C23B52]'
                                  : 'text-[#2E7D5B]'
                              }
                            >
                              ₹{' '}
                              {Number(activePrintData.fees?.balanceDue || 0).toLocaleString(
                                'en-IN'
                              )}
                            </strong>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="pt-6 flex justify-end">
                      <div className="text-center min-w-[210px]">
                        <div className="border-b border-[#9A8BA8] h-10 mb-1.5" />
                        <p className="text-xs font-semibold font-serif-clinic text-[#231D2B]">
                          Dr. Tejal Gopal Mahajan
                        </p>
                        <p className="text-[11px] font-medium text-[#6E5E7E]">BHMS MD Hom.(Sch)</p>
                        <p className="text-[10px] text-[#9A8BA8] mt-0.5">Yukta HomoeoCare</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {printCopyMode === 'both' && (
                <div className="px-6 sm:px-9 py-3 no-print">
                  <div className="border-t-2 border-dashed border-[#D8BDE0] relative flex items-center justify-center">
                    <span className="bg-white px-3 text-[11px] font-semibold uppercase tracking-wider text-[#8E7D9E] -mt-0.5">
                      ✂ Tear / Page Break — Doctor&apos;s Copy Below
                    </span>
                  </div>
                </div>
              )}

              {/* 2. DOCTOR'S COPY */}
              {(printCopyMode === 'doctor' || printCopyMode === 'both') && (
                <div className={printCopyMode === 'both' ? 'print-page-break' : ''}>
                  <div className="h-1.5 w-full ig-gradient-strip" />
                  <div className="p-6 sm:p-9 space-y-6">
                    <div className="pb-4 border-b border-[#EFE3F2] flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <span className="inline-block mb-2 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#FEF2F4] text-[#C23B52] border border-[#F5C6CE]">
                          DOCTOR&apos;S COPY — CONFIDENTIAL CLINIC RECORD
                        </span>
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-lg ig-gradient-bg text-white inline-flex items-center justify-center">
                            <Leaf className="w-4 h-4" />
                          </span>
                          <h1 className="text-2xl font-semibold font-serif-clinic text-[#833AB4] tracking-tight">
                            Yukta HomoeoCare
                          </h1>
                        </div>
                        <p className="text-xs font-medium text-[#A2328B] mt-1">
                          Timings: Evening 6:00 PM – 9:00 PM
                        </p>
                      </div>

                      <div className="text-left sm:text-right text-xs text-[#6E5E7E]">
                        <p className="text-sm font-semibold font-serif-clinic text-[#231D2B]">
                          Dr. Tejal Gopal Mahajan
                        </p>
                        <p className="font-medium text-[#4F425C]">BHMS MD Hom.(Sch)</p>
                        <p className="mt-1.5 font-medium text-[#231D2B]">
                          Date:{' '}
                          {activePrintData.preliminary?.dateTime
                            ? new Date(activePrintData.preliminary.dateTime).toLocaleDateString(
                                'en-IN',
                                { day: '2-digit', month: 'short', year: 'numeric' }
                              )
                            : new Date().toLocaleDateString('en-IN')}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3.5 rounded-lg bg-[#FCF9FD] border border-[#EFE3F2] text-xs">
                      <div>
                        <span className="text-[#7A6B89]">Patient Name: </span>
                        <strong className="text-[#231D2B]">
                          {activePrintData.preliminary?.name || '—'}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#7A6B89]">Age / Sex: </span>
                        <strong className="text-[#231D2B]">
                          {activePrintData.preliminary?.ageSex || '—'}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#7A6B89]">Date of Birth (DOB): </span>
                        <strong className="text-[#231D2B]">
                          {activePrintData.preliminary?.dob
                            ? new Date(activePrintData.preliminary.dob).toLocaleDateString(
                                'en-IN',
                                { day: '2-digit', month: 'short', year: 'numeric' }
                              )
                            : '—'}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#7A6B89]">Phone: </span>
                        <strong className="text-[#231D2B]">
                          {activePrintData.preliminary?.phone || '—'}
                        </strong>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="text-[#7A6B89]">Vitals: </span>
                        <strong className="text-[#231D2B]">
                          BP: {activePrintData.caseFields?.vitalData?.bp || '—'} | Pulse:{' '}
                          {activePrintData.caseFields?.vitalData?.pulse || '—'} | RR:{' '}
                          {activePrintData.caseFields?.vitalData?.rr || '—'}
                        </strong>
                      </div>
                    </div>

                    {(activePrintData.finalDiagnosis?.trim() ||
                      activePrintData.caseFields?.chiefComplaint?.trim()) && (
                      <div className="text-xs px-3.5 py-2.5 rounded-lg border border-[#EFE3F2] bg-white space-y-1.5">
                        {activePrintData.finalDiagnosis?.trim() && (
                          <div>
                            <span className="font-semibold text-[#A2328B]">Final Diagnosis: </span>
                            <strong className="text-[#231D2B]">
                              {activePrintData.finalDiagnosis}
                            </strong>
                          </div>
                        )}
                        {activePrintData.caseFields?.chiefComplaint?.trim() && (
                          <div>
                            <span className="font-semibold text-[#6E5E7E]">Chief Complaint: </span>
                            <span className="text-[#231D2B] leading-relaxed">
                              {activePrintData.caseFields.chiefComplaint}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    <div>
                      <div className="flex items-center gap-2 mb-2.5">
                        <span className="text-xl font-serif-clinic font-bold text-[#A53693]">
                          Rx
                        </span>
                        <span className="text-xs uppercase tracking-wider font-semibold text-[#7A6B89]">
                          Bottle-to-Medicine Dispensing Record
                        </span>
                      </div>

                      <table className="w-full text-left border-collapse border border-[#EFE3F2] text-xs">
                        <thead>
                          <tr className="bg-[#FCF9FD] text-[#6E5E7E] border-b border-[#EFE3F2]">
                            <th className="py-2.5 px-3 font-semibold">#</th>
                            <th className="py-2.5 px-3 font-semibold">Bottle</th>
                            <th className="py-2.5 px-3 font-semibold">Medicine Dispensed</th>
                            <th className="py-2.5 px-3 font-semibold">Dosage &amp; Duration</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F4EAF7]">
                          {(activePrintData.prescriptions || []).length > 0 ? (
                            activePrintData.prescriptions.map((rx, idx) => {
                              const meta = getBottleMeta(rx.bottleColor);
                              return (
                                <tr key={rx.id || idx}>
                                  <td className="py-3 px-3 text-[#7A6B89] font-medium">
                                    {idx + 1}
                                  </td>
                                  <td className="py-3 px-3 whitespace-nowrap">
                                    <div className="flex items-center gap-2">
                                      <BottleCapIcon color={rx.bottleColor} size={30} />
                                      <span className="font-semibold text-[#231D2B]">
                                        {meta.displayName}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="py-3 px-3">
                                    <div className="font-semibold text-[#231D2B]">
                                      {rx.remedyName || '—'}{' '}
                                      <span className="text-[#A53693]">{rx.potency}</span>
                                    </div>
                                    <div className="text-[11px] text-[#7A6B89]">
                                      {rx.form || 'Globules / Pills'}
                                    </div>
                                  </td>
                                  <td className="py-3 px-3 text-[#4F425C]">
                                    <div className="font-medium text-[#231D2B]">
                                      {rx.dosage || '—'} · {rx.duration || '—'}
                                    </div>
                                    {rx.instructions && (
                                      <div className="text-[11px] text-[#7A6B89] mt-0.5">
                                        Note: {rx.instructions}
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          ) : (
                            <tr>
                              <td colSpan={4} className="py-4 px-3 text-center text-[#9A8BA8]">
                                No remedies recorded for this visit.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="p-4 rounded-lg border border-[#E5CDE9] bg-[#FCF9FD]/70 space-y-2 text-xs">
                      <div className="flex items-center justify-between border-b border-[#EFE3F2] pb-2">
                        <span className="font-semibold font-serif-clinic text-sm text-[#231D2B]">
                          Billing &amp; Follow-up Record
                        </span>
                        <span className="text-[#6E5E7E]">
                          Mode: <strong>{activePrintData.fees?.paymentMode || 'Cash'}</strong>
                          {activePrintData.fees?.nextFollowUp && (
                            <>
                              {' '}
                              · Follow-up:{' '}
                              <strong>
                                {new Date(activePrintData.fees.nextFollowUp).toLocaleDateString(
                                  'en-IN',
                                  { day: '2-digit', month: 'short', year: 'numeric' }
                                )}
                              </strong>
                            </>
                          )}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                        <div>
                          <span className="block text-[#7A6B89]">Consultation</span>
                          <strong className="text-[#231D2B]">
                            ₹{' '}
                            {Number(activePrintData.fees?.consultationFee || 0).toLocaleString(
                              'en-IN'
                            )}
                          </strong>
                        </div>
                        <div>
                          <span className="block text-[#7A6B89]">Medicine</span>
                          <strong className="text-[#231D2B]">
                            ₹{' '}
                            {Number(activePrintData.fees?.medicineFee || 0).toLocaleString('en-IN')}
                          </strong>
                        </div>
                        <div>
                          <span className="block text-[#7A6B89]">Total / Paid</span>
                          <strong className="text-[#2E7D5B]">
                            ₹ {Number(activePrintData.fees?.total || 0).toLocaleString('en-IN')} / ₹{' '}
                            {Number(activePrintData.fees?.amountPaid || 0).toLocaleString('en-IN')}
                          </strong>
                        </div>
                        <div>
                          <span className="block text-[#7A6B89]">Balance Due</span>
                          <strong
                            className={
                              Number(activePrintData.fees?.balanceDue || 0) > 0
                                ? 'text-[#C23B52]'
                                : 'text-[#2E7D5B]'
                            }
                          >
                            ₹{' '}
                            {Number(activePrintData.fees?.balanceDue || 0).toLocaleString('en-IN')}
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}