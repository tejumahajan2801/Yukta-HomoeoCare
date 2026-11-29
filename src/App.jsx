import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Activity,
  AlertCircle,
  BookOpen,
  Brain,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  ClipboardList,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  FileText,
  GitBranch,
  History,
  IndianRupee,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trash2,
  User,
  X,
  Zap
} from 'lucide-react';

// ============================================================================
// CONSTANTS & CONFIGURATION
// ============================================================================

const CLINIC_INFO = {
  name: 'Yukta HomoeoCare',
  doctor: 'Dr. Tejal Gopal Mahajan',
  qualification: 'BHMS MD Hom.(Sch)',
  timings: 'Evening 6:00 PM – 9:00 PM'
};

const STORAGE_KEYS = {
  VISITS: 'yukta_homoeocare_visits_v2',
  AUTH: 'yukta_homoeocare_supabase_session_v1'
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const POTENCY_OPTIONS = ['Q (Mother Tincture)', '3X', '6X', '12X', '6C', '30C', '200C', '1M', '10M', 'LM1', 'LM2', 'SL (Placebo)'];
const FORM_OPTIONS = ['Globules / Pills', 'Liquid Drops', 'Trituration / Powder', 'Biochemic Tablets', 'Ointment / External'];
const PAYMENT_MODES = ['UPI', 'Cash', 'Card', 'Bank Transfer', 'Pending'];
const THERMAL_STATES = ['', 'Chilly', 'Hot', 'Ambithermal'];

const BOTTLE_OPTIONS = [
  { id: 'Red Cap', label: 'Red Cap Bottle', displayName: 'Red Cap Bottle', hex: '#E11D48', border: '#BE123C', type: 'bottle' },
  { id: 'Blue Cap', label: 'Blue Cap Bottle', displayName: 'Blue Cap Bottle', hex: '#2563EB', border: '#1D4ED8', type: 'bottle' },
  { id: 'Green Cap', label: 'Green Cap Bottle', displayName: 'Green Cap Bottle', hex: '#16A34A', border: '#15803D', type: 'bottle' },
  { id: 'Yellow Cap', label: 'Yellow Cap Bottle', displayName: 'Yellow Cap Bottle', hex: '#EAB308', border: '#CA8A04', type: 'bottle' },
  { id: 'White Cap', label: 'White Cap Bottle', displayName: 'White Cap Bottle', hex: '#F8FAFC', border: '#94A3B8', type: 'bottle' },
  { id: 'Orange Cap', label: 'Orange Cap Bottle', displayName: 'Orange Cap Bottle', hex: '#EA580C', border: '#C2410C', type: 'bottle' },
  { id: 'Pink Cap', label: 'Pink Cap Bottle', displayName: 'Pink Cap Bottle', hex: '#EC4899', border: '#DB2777', type: 'bottle' },
  { id: 'Purple Cap', label: 'Purple Cap Bottle', displayName: 'Purple Cap Bottle', hex: '#9333EA', border: '#7E22CE', type: 'bottle' },
  { id: 'Black Cap', label: 'Black Cap Bottle', displayName: 'Black Cap Bottle', hex: '#1E293B', border: '#0F172A', type: 'bottle' },
  { id: 'Dropper Bottle', label: 'Dropper Bottle', displayName: 'Dropper Bottle', hex: '#0284C7', border: '#0369A1', type: 'dropper' },
  { id: 'Powder Packet', label: 'Powder Packet', displayName: 'Powder Packet', hex: '#D97706', border: '#B45309', type: 'packet' }
];

const DEFAULT_REGIMEN_ADVICE = `Dietary Management:
• Light, freshly cooked meals on time.
• Avoid oily, spicy, processed foods.
• Drink adequate plain water daily.

Auxiliary Management:
• Sleep 7–8 hours regularly.
• Walk/stretch 20 mins daily.
• Practice deep breathing; avoid triggers.`;

const BOTTLE_EMOJI_MAP = {
  'Red Cap': '🔴',
  'Blue Cap': '🔵',
  'Green Cap': '🟢',
  'Yellow Cap': '🟡',
  'White Cap': '⚪',
  'Orange Cap': '🟠',
  'Pink Cap': '🩷',
  'Purple Cap': '🟣',
  'Black Cap': '⚫',
  'Dropper Bottle': '💧',
  'Powder Packet': '✉️'
};

// ============================================================================
// UTILITY HELPERS
// ============================================================================

function makeId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function getCurrentDateTimeLocal() {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
}

function getDateOffset(days = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const offsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offsetMs).toISOString().slice(0, 10);
}

function getBottleMeta(colorId) {
  return BOTTLE_OPTIONS.find((b) => b.id === colorId) || BOTTLE_OPTIONS[0];
}

function getNextUnusedBottleColor(existingRows = []) {
  const used = new Set(existingRows.map((r) => r.bottleColor));
  const next = BOTTLE_OPTIONS.find((b) => b.type === 'bottle' && !used.has(b.id));
  return next ? next.id : BOTTLE_OPTIONS[existingRows.length % BOTTLE_OPTIONS.length].id;
}

function formatDisplayDate(dateStr) {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function formatDisplayDateTime(dateStr) {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// ============================================================================
// WHATSAPP PATIENT COPY GENERATOR (STRICTLY HIDES REMEDY NAMES & POTENCIES)
// ============================================================================

function buildWhatsAppPatientMessage(visitData, includeFees = true) {
  const name = visitData?.preliminary?.name || 'Patient';
  const dateStr = formatDisplayDate(visitData?.preliminary?.dateTime || new Date().toISOString());

  const rxList = (visitData?.prescriptions || []).filter(
    (r) => (r.remedyName && r.remedyName.trim()) || (r.dosage && r.dosage.trim())
  );

  const lines = [
    `*${CLINIC_INFO.name}*`,
    `${CLINIC_INFO.doctor} · ${CLINIC_INFO.qualification}`,
    `Timings: ${CLINIC_INFO.timings}`,
    '────────────────────',
    `*Patient:* ${name}`,
    `*Date:* ${dateStr}`,
    '',
    '*Your Medicine Schedule (Follow Bottle Cap Colors):*'
  ];

  if (rxList.length > 0) {
    rxList.forEach((rx, idx) => {
      const meta = getBottleMeta(rx.bottleColor);
      const emoji = BOTTLE_EMOJI_MAP[meta.id] || '💊';
      lines.push(`${idx + 1}. ${emoji} *${meta.displayName}* (${rx.form || 'Globules / Pills'})`);
      lines.push(`   • Dosage: ${rx.dosage || 'As directed'}`);
      if (rx.duration) lines.push(`   • Duration: ${rx.duration}`);
      if (rx.instructions) lines.push(`   • Note: ${rx.instructions}`);
    });
  } else {
    lines.push('• Follow physician instructions.');
  }

  const advice = (visitData?.regimenAdvice || DEFAULT_REGIMEN_ADVICE).trim();
  if (advice) {
    lines.push('', '*Dietary & Auxiliary Management:*', advice);
  }

  if (visitData?.fees?.nextFollowUp) {
    lines.push('', `*Next Follow-up:* ${formatDisplayDate(visitData.fees.nextFollowUp)}`);
  }

  if (includeFees && visitData?.fees) {
    const total = Number(visitData.fees.total || 0);
    const paid = Number(visitData.fees.amountPaid || 0);
    const balance = Math.max(0, Number(visitData.fees.balanceDue ?? total - paid));
    if (total > 0 || paid > 0) {
      lines.push(
        '',
        `*Fee Receipt (${visitData.fees.paymentMode || 'Cash'}):* Total ₹${total.toLocaleString('en-IN')} | Paid ₹${paid.toLocaleString('en-IN')} | Balance ₹${balance.toLocaleString('en-IN')}`
      );
    }
  }

  lines.push('', `Wishing you a speedy recovery! — *${CLINIC_INFO.name}*`);
  return lines.join('\n');
}

function openWhatsAppPatientCopy(visitData, includeFees = true, showToast = null) {
  const rawPhone = String(visitData?.preliminary?.phone || '').replace(/[^\d]/g, '');
  let waPhone = '';
  if (rawPhone.length === 10) {
    waPhone = `91${rawPhone}`;
  } else if (rawPhone.length > 10) {
    waPhone = rawPhone;
  }
  const text = buildWhatsAppPatientMessage(visitData, includeFees);
  const url = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;

  window.open(url, '_blank', 'noopener,noreferrer');
  if (showToast) {
    showToast(
      waPhone
        ? `Opened WhatsApp Patient Copy for ${visitData?.preliminary?.name || 'patient'}`
        : 'Opened WhatsApp — select patient contact to send Patient Copy'
    );
  }
}

// ============================================================================
// THEORY OF ACUTES — COMPLETE FLOW CHART DATA (EXACT CHART MAPPING)
// ============================================================================

const THEORY_OF_ACUTES_CHART = {
  DECREASED: {
    label: 'Decreased Activity',
    branches: {
      SLEEP_OVERPOWERING: {
        label: 'Sleep Overpowering',
        remedies: [
          { num: 1, name: 'Opium', abbr: 'OPIUM' },
          { num: 2, name: 'Antimonium Tartaricum', abbr: 'ANT. TART' },
          { num: 3, name: 'Nux Moschata', abbr: 'NUX MOS' }
        ]
      },
      DULLNESS: {
        label: 'Dullness',
        thermals: {
          CHILLY: {
            THIRSTLESS: [
              { num: 4, name: 'Sepia', abbr: 'SEPIA' },
              { num: 5, name: 'Gelsemium', abbr: 'GELS' },
              { num: 6, name: 'Acidum Phosphoricum', abbr: 'AC PHO' },
              { num: 7, name: 'Ignatia Amara', abbr: 'IGN' },
              { num: 8, name: 'Staphysagria', abbr: 'STAPH' },
              { num: 9, name: 'Ipecacuanha', abbr: 'IPEC' },
              { num: 10, name: 'Natrum Carbonicum', abbr: 'NAT C' },
              { num: 11, name: 'China Officinalis', abbr: 'CHINA' }
            ],
            THIRSTY: [
              { num: 12, name: 'Nux Vomica', abbr: 'NUX' },
              { num: 13, name: 'Eupatorium Perfoliatum', abbr: 'EUP' },
              { num: 14, name: 'Phosphorus', abbr: 'PHOS' },
              { num: 15, name: 'Calcarea Carbonica', abbr: 'CALC' },
              { num: 16, name: 'Belladonna', abbr: 'BELL' },
              { num: 17, name: 'China Officinalis', abbr: 'CHINA' },
              { num: 18, name: 'Silicea', abbr: 'SIL' },
              { num: 19, name: 'Hyoscyamus', abbr: 'HYOS' }
            ]
          },
          HOT: {
            THIRSTLESS: [
              { num: 20, name: 'Pulsatilla', abbr: 'PULS' },
              { num: 21, name: 'Bryonia Alba', abbr: 'BRY' },
              { num: 22, name: 'Apis Mellifica', abbr: 'APIS' },
              { num: 23, name: 'Lachesis', abbr: 'LACH' },
              { num: 24, name: 'Sulphur', abbr: 'SULPH' },
              { num: 25, name: 'Lycopodium', abbr: 'LYCO' },
              { num: 26, name: 'Thuja Occidentalis', abbr: 'THUJA' },
              { num: 27, name: 'Opium', abbr: 'OPIUM' },
              { num: 28, name: 'Carbo Vegetabilis', abbr: 'CARB V' }
            ],
            THIRSTY: [
              { num: 29, name: 'Bryonia Alba', abbr: 'BRY' },
              { num: 30, name: 'Natrum Muriaticum', abbr: 'NAT M' },
              { num: 31, name: 'Sulphur', abbr: 'SULPH' },
              { num: 32, name: 'Lycopodium', abbr: 'LYCO' },
              { num: 33, name: 'Apis Mellifica', abbr: 'APIS' },
              { num: 34, name: 'Mercurius Solubilis', abbr: 'MER SOL' }
            ]
          }
        }
      }
    }
  },
  INCREASED: {
    label: 'Increased Activity',
    branches: {
      PHYSICAL_RESTLESSNESS: {
        label: 'Physical (Restlessness)',
        thermals: {
          CHILLY: [
            { num: 35, name: 'Rhus Toxicodendron', abbr: 'RHUS TOX' },
            { num: 35, name: 'Tarentula Hispanica', abbr: 'TARENTULA' }
          ],
          HOT: [
            { num: 36, name: 'Kali Sulphuricum', abbr: 'KAL SULP' },
            { num: 37, name: 'Mercurius Solubilis', abbr: 'MERC SOL' },
            { num: 38, name: 'Tarentula Hispanica', abbr: 'TARENTUL' }
          ]
        }
      },
      MENTAL_ANXIETY: {
        label: 'Mental (Anxiety)',
        thermals: {
          CHILLY: {
            THIRSTLESS: [
              { num: 39, name: 'Arsenicum Album', abbr: 'ARS' },
              { num: 40, name: 'Cina', abbr: 'CINA' },
              { num: 41, name: 'China Officinalis', abbr: 'CHINA' }
            ],
            THIRSTY: [
              { num: 42, name: 'Nux Vomica', abbr: 'NUX' },
              { num: 43, name: 'Chamomilla', abbr: 'CHAM' },
              { num: 44, name: 'Baryta Carbonica', abbr: 'BAR C' },
              { num: 45, name: 'Ferrum Metallicum', abbr: 'FER M' },
              { num: 46, name: 'Ferrum Phosphoricum', abbr: 'FER P' },
              { num: 47, name: 'China Officinalis', abbr: 'CHINA' }
            ]
          },
          HOT: {
            THIRSTLESS: [
              { num: 48, name: 'Pulsatilla', abbr: 'PULS' },
              { num: 49, name: 'Sulphur', abbr: 'SULP' },
              { num: 50, name: 'Apis Mellifica', abbr: 'APIS' }
            ],
            THIRSTY: [
              { num: 51, name: 'Tuberculinum', abbr: 'TUB' },
              { num: 52, name: 'Mercurius Solubilis', abbr: 'MERSOL' },
              { num: 53, name: 'Opium', abbr: 'OPIUM' }
            ]
          }
        }
      },
      VERBAL: {
        label: 'Verbal',
        subtypes: {
          SING: {
            label: 'Singing',
            remedies: [
              { num: 54, name: 'Belladonna', abbr: 'BELL' },
              { num: 55, name: 'Stramonium', abbr: 'STRAM' },
              { num: 56, name: 'Opium', abbr: 'OPIUM' },
              { num: 57, name: 'Veratrum Album', abbr: 'VER ALB' }
            ]
          },
          VERSES_MAKES: {
            label: 'Makes Verses',
            remedies: [
              { num: 58, name: 'Cannabis Indica', abbr: 'CAN I' },
              { num: 59, name: 'Lachesis', abbr: 'LACH' },
              { num: 60, name: 'Coffea Cruda', abbr: 'COFF' },
              { num: 61, name: 'Antimonium Crudum', abbr: 'ANT C' },
              { num: 62, name: 'Natrum Muriaticum', abbr: 'NAT M' }
            ]
          },
          LOQUACITY_FAST: {
            label: 'Loquacity — Fast',
            remedies: [
              { num: null, name: 'Lachesis', abbr: 'LACH' },
              { num: null, name: 'Pyrogenium', abbr: 'PYROGEN' }
            ]
          },
          LOQUACITY_IRRATIONAL: {
            label: 'Loquacity — Irrational',
            remedies: [
              { num: null, name: 'Lachesis', abbr: 'LACH' },
              { num: null, name: 'Coffea Cruda', abbr: 'COFFEA' }
            ]
          },
          LOQUACITY_BUSINESS: {
            label: 'Loquacity — Business',
            remedies: [{ num: null, name: 'Bryonia Alba', abbr: 'BRY' }]
          },
          LOQUACITY_NONSENSE: {
            label: 'Loquacity — Nonsense',
            remedies: [{ num: null, name: 'Argentum Metallicum', abbr: 'ARG MET' }]
          },
          LOQUACITY_ONE_SUBJECT: {
            label: 'Loquacity — One Subject',
            remedies: [
              { num: null, name: 'Argentum Nitricum', abbr: 'ARG NIT' },
              { num: null, name: 'Cannabis Indica', abbr: 'CAN I' },
              { num: null, name: 'Stramonium', abbr: 'STRAM' }
            ]
          },
          LOQUACITY_CURSES: {
            label: 'Loquacity — Curses',
            remedies: [
              { num: null, name: 'Anacardium Orientale', abbr: 'ANAC' },
              { num: null, name: 'Sanicula', abbr: 'SANIC' },
              { num: null, name: 'Hepar Sulphuris', abbr: 'HEP' },
              { num: null, name: 'Nux Vomica', abbr: 'NUX V' },
              { num: null, name: 'Tarentula Hispanica', abbr: 'TARENT' }
            ]
          }
        }
      }
    }
  },
  NO_CHANGE: {
    label: 'No Change in Activity',
    remedies: [
      { num: null, name: 'Opium', abbr: 'OPIUM' },
      { num: null, name: 'Natrum Muriaticum', abbr: 'NAT MUR' },
      { num: null, name: 'Silicea', abbr: 'SILECIA' }
    ]
  }
};

function resolveAcuteChartSelection(chartSelection) {
  const { activity, subBranch, thermal, thirst, verbalType } = chartSelection || {};
  if (!activity) return { pathLabel: '', remedies: [] };

  if (activity === 'NO_CHANGE') {
    return {
      pathLabel: 'Activity: No Change',
      remedies: THEORY_OF_ACUTES_CHART.NO_CHANGE.remedies
    };
  }

  if (activity === 'DECREASED') {
    if (subBranch === 'SLEEP_OVERPOWERING') {
      return {
        pathLabel: 'Activity: Decreased → Sleep Overpowering',
        remedies: THEORY_OF_ACUTES_CHART.DECREASED.branches.SLEEP_OVERPOWERING.remedies
      };
    }
    if (subBranch === 'DULLNESS' && thermal && thirst) {
      return {
        pathLabel: `Activity: Decreased → Dullness → ${thermal === 'CHILLY' ? 'Chilly' : 'Hot'} → ${
          thirst === 'THIRSTLESS' ? 'Thirstless' : 'Thirsty'
        }`,
        remedies:
          THEORY_OF_ACUTES_CHART.DECREASED.branches.DULLNESS.thermals[thermal]?.[thirst] || []
      };
    }
    return { pathLabel: 'Activity: Decreased', remedies: [] };
  }

  if (activity === 'INCREASED') {
    if (subBranch === 'PHYSICAL_RESTLESSNESS' && thermal) {
      return {
        pathLabel: `Activity: Increased → Physical Restlessness → ${
          thermal === 'CHILLY' ? 'Chilly' : 'Hot'
        }`,
        remedies:
          THEORY_OF_ACUTES_CHART.INCREASED.branches.PHYSICAL_RESTLESSNESS.thermals[thermal] || []
      };
    }
    if (subBranch === 'MENTAL_ANXIETY' && thermal && thirst) {
      return {
        pathLabel: `Activity: Increased → Mental Anxiety → ${
          thermal === 'CHILLY' ? 'Chilly' : 'Hot'
        } → ${thirst === 'THIRSTLESS' ? 'Thirstless' : 'Thirsty'}`,
        remedies:
          THEORY_OF_ACUTES_CHART.INCREASED.branches.MENTAL_ANXIETY.thermals[thermal]?.[thirst] || []
      };
    }
    if (subBranch === 'VERBAL' && verbalType) {
      const sub = THEORY_OF_ACUTES_CHART.INCREASED.branches.VERBAL.subtypes[verbalType];
      return {
        pathLabel: `Activity: Increased → Verbal → ${sub?.label || verbalType}`,
        remedies: sub?.remedies || []
      };
    }
    return { pathLabel: 'Activity: Increased', remedies: [] };
  }

  return { pathLabel: '', remedies: [] };
}

// ============================================================================
// SUPABASE CLOUD CONFIG & REST HELPERS (ZERO EXTRA NPM PACKAGES)
// ============================================================================

function getSupabaseConfig() {
  let url = '';
  let anonKey = '';
  try {
    url = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
    anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  } catch {
    url = '';
    anonKey = '';
  }
  return {
    url,
    anonKey,
    isConfigured: Boolean(url && anonKey)
  };
}

function loadStoredAuthSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.AUTH);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.access_token && parsed?.user?.id ? parsed : null;
  } catch {
    return null;
  }
}

function saveStoredAuthSession(session) {
  try {
    if (!session) {
      localStorage.removeItem(STORAGE_KEYS.AUTH);
    } else {
      localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota errors
  }
}

async function supabaseSignIn(config, email, password) {
  const res = await fetch(`${config.url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: config.anonKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email: email.trim(), password })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error_description || data?.msg || 'Invalid doctor email or password.');
  }
  const expiresAt = Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600);
  return { ...data, expires_at: expiresAt };
}

async function supabaseRefreshToken(config, refreshToken) {
  const res = await fetch(`${config.url}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: {
      apikey: config.anonKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ refresh_token: refreshToken })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error('Session expired. Please sign in again.');
  const expiresAt = Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600);
  return { ...data, expires_at: expiresAt };
}

function mapCloudRowToVisit(row) {
  return {
    id: row.id,
    savedAt: row.updated_at || row.created_at || new Date().toISOString(),
    preliminary: row.preliminary || {},
    caseFields: row.case_fields || {},
    finalDiagnosis: row.final_diagnosis || '',
    aiAnalysis: row.ai_analysis || null,
    prescriptions: Array.isArray(row.prescriptions) ? row.prescriptions : [],
    regimenAdvice: row.regimen_advice || DEFAULT_REGIMEN_ADVICE,
    fees: row.fees || {}
  };
}

async function supabaseFetchVisits(config, accessToken) {
  const res = await fetch(
    `${config.url}/rest/v1/clinic_visits?select=*&order=updated_at.desc`,
    {
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${accessToken}`
      }
    }
  );
  const data = await res.json().catch(() => []);
  if (!res.ok) {
    throw new Error(data?.message || 'Unable to load clinic visits from Supabase.');
  }
  return Array.isArray(data) ? data.map(mapCloudRowToVisit) : [];
}

async function supabaseSaveVisit(config, accessToken, doctorId, visitRecord, existingId = null) {
  const payload = {
    doctor_id: doctorId,
    patient_name: visitRecord.preliminary?.name || 'Unnamed Patient',
    phone: visitRecord.preliminary?.phone || null,
    dob: visitRecord.preliminary?.dob || null,
    visit_datetime: visitRecord.preliminary?.dateTime
      ? new Date(visitRecord.preliminary.dateTime).toISOString()
      : new Date().toISOString(),
    final_diagnosis: visitRecord.finalDiagnosis || null,
    preliminary: visitRecord.preliminary || {},
    case_fields: visitRecord.caseFields || {},
    ai_analysis: visitRecord.aiAnalysis || null,
    prescriptions: visitRecord.prescriptions || [],
    regimen_advice: visitRecord.regimenAdvice || '',
    fees: visitRecord.fees || {},
    updated_at: new Date().toISOString()
  };

  const isUpdate = Boolean(existingId && UUID_REGEX.test(existingId));
  const endpoint = isUpdate
    ? `${config.url}/rest/v1/clinic_visits?id=eq.${existingId}`
    : `${config.url}/rest/v1/clinic_visits`;

  const res = await fetch(endpoint, {
    method: isUpdate ? 'PATCH' : 'POST',
    headers: {
      apikey: config.anonKey,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json().catch(() => []);
  if (!res.ok) {
    throw new Error(data?.message || 'Failed to save patient record to Supabase Cloud.');
  }
  const savedRow = Array.isArray(data) ? data[0] : data;
  return mapCloudRowToVisit(savedRow);
}

async function supabaseDeleteVisit(config, accessToken, visitId) {
  const res = await fetch(`${config.url}/rest/v1/clinic_visits?id=eq.${visitId}`, {
    method: 'DELETE',
    headers: {
      apikey: config.anonKey,
      Authorization: `Bearer ${accessToken}`
    }
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.message || 'Failed to delete visit from Supabase Cloud.');
  }
}

// ============================================================================
// DEFAULT / EMPTY DATA FACTORIES & SAMPLE CASES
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
    chiefComplaint: '',
    investigations: '',
    associatedComplaint: '',
    previousTreatment: '',
    pastHistory: '',
    familyHistory: '',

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
      thermalScore: ''
    },
    thermalState: '',
    sleep: '',
    sleepPosition: '',
    habits: '',
    sexualHabits: '',
    menstrualHistory: '',
    lmp: '',
    obstetricHistory: '',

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
    constitutionalFeatures: '',

    followUps: []
  };
}

function createEmptyFollowUpRow() {
  return {
    id: makeId('fu'),
    date: getDateOffset(0),
    status: 'Better',
    complaintsProgress: '',
    clinicalNotes: '',
    medicineGiven: '',
    nextFollowUp: getDateOffset(7)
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
    medicineFee: '200',
    amountPaid: '700',
    paymentMode: 'UPI',
    nextFollowUp: getDateOffset(7)
  };
}

function getSampleCaseData() {
  return {
    preliminary: {
      name: 'Sneha Deshmukh',
      ageSex: '32 yrs / Female',
      dob: '1994-05-14',
      maritalStatus: 'Married',
      occupation: 'IT Analyst',
      religion: 'Hindu',
      address: 'Wakad, Pimpri-Chinchwad',
      phone: '+91 98220 55410',
      dateTime: getCurrentDateTimeLocal()
    },
    caseFields: {
      chiefComplaint:
        'Recurrent throbbing right-sided & frontal migraine headaches for 3 years; begins around 10 AM, peaks at noon, eases after sunset. Associated with blurring of vision and nausea.',
      investigations: 'CBC & Thyroid profile normal (6 months ago). Vitamin D mildly low.',
      associatedComplaint: 'Occasional hyperacidity and hair fall since 1 year.',
      previousTreatment: 'Occasional NSAIDs during severe episodes.',
      pastHistory: 'Typhoid at age 18; recurrent sinusitis in college.',
      familyHistory: 'Mother has migraine & hypothyroidism; father has hypertension.',
      appetite: 'Good, feels weak if meals are delayed.',
      dailyDiet: 'Vegetarian; tea twice daily, prefers home-cooked food.',
      thirst: 'Thirsty for large quantities of cold water.',
      desire: 'Strong craving for salty snacks, pickles, and sour foods.',
      aversion: 'Aversion to rich oily food and bread.',
      aggravation: 'Sun heat, 10 AM – 3 PM, mental stress, consolation, skipped meals.',
      urine: 'Normal frequency, clear.',
      bowel: 'Slightly constipated, hard stools every alternate day.',
      perspiration: 'Moderate on face and upper lip.',
      thermals: {
        season: 'Worse in summer heat',
        covering: 'Thin sheet only',
        fanning: 'Needs fan continuously',
        bathing: 'Prefers cool/lukewarm water',
        food: 'Prefers cool drinks',
        openAirClosedRoom: 'Feels suffocated in closed rooms; prefers open air',
        thermalScore: 'C1H5'
      },
      thermalState: 'Hot',
      sleep: 'Light, unrefreshing; wakes thinking about past unpleasant events.',
      sleepPosition: 'Right side or abdomen.',
      habits: 'No tobacco/alcohol; 2 cups tea daily.',
      sexualHabits: 'Normal.',
      menstrualHistory: 'Regular 28–30 days, 4 days flow, mild cramps day 1.',
      lmp: getDateOffset(-14),
      obstetricHistory: 'G1P1L1 (Full-term normal delivery, 5 yrs ago).',
      mentals:
        'Reserved, sensitive, bottles up grief; dislikes consolation and prefers to cry alone. Dwells on past slights; perfectionist at work.',
      generalExamination: 'Conscious, oriented, lean build, mild pallor absent.',
      tongue: 'Mapped appearance with slight white coating at center.',
      weight: '56 kg',
      vitalData: { bp: '116/76 mmHg', pulse: '74 /min', rr: '16 /min' },
      localExamination: 'Mild tenderness over right supraorbital ridge during episodes.',
      systemicExamination: 'RS, CVS, P/A, CNS clinically normal.',
      constitutionalFeatures: 'Lean build, slightly oily facial skin, vertical crack in center of lower lip.',
      followUps: []
    },
    finalDiagnosis: 'Migraine without Aura (Sun-Triggered)',
    prescriptions: [
      {
        id: makeId('rx'),
        bottleColor: 'Red Cap',
        remedyName: 'Natrum Muriaticum',
        potency: '200C',
        form: 'Globules / Pills',
        dosage: '3 pills, 2 times (Morning & Evening)',
        duration: '7 days',
        instructions: 'Dissolve under tongue; empty stomach'
      },
      {
        id: makeId('rx'),
        bottleColor: 'Blue Cap',
        remedyName: 'Nux Vomica',
        potency: '30C',
        form: 'Globules / Pills',
        dosage: '3 pills, once at bedtime',
        duration: '7 days',
        instructions: 'After dinner (gap of 30 mins)'
      }
    ],
    regimenAdvice: `Dietary Management:
• Eat regular meals; never skip breakfast.
• Hydrate well with plain/coconut water.
• Limit excess salt, aged cheese, caffeine.

Auxiliary Management:
• Wear sunglasses/hat in midday sun.
• Maintain fixed sleep-wake routine.
• Practice 10-min daily pranayama.`,
    fees: {
      consultationFee: '500',
      medicineFee: '200',
      amountPaid: '700',
      paymentMode: 'UPI',
      nextFollowUp: getDateOffset(14)
    }
  };
}

function createEmptyAcuteCase() {
  return {
    preliminary: createEmptyPreliminary(),
    acuteComplaint: '',
    onsetDuration: '',
    causation: '',
    feverVitals: '',
    modalities: '',
    concomitants: '',
    thirstDetails: '',
    thermalDetails: '',
    mentalState: '',
    examinationNotes: '',
    chartSelection: {
      activity: '',
      subBranch: '',
      thermal: '',
      thirst: '',
      verbalType: ''
    },
    followUps: []
  };
}

function getSampleAcuteCaseData() {
  return {
    acuteCase: {
      preliminary: {
        name: 'Rohan Patil',
        ageSex: '9 yrs / Male',
        dob: '2017-08-19',
        maritalStatus: 'Unmarried',
        occupation: 'Student',
        religion: 'Hindu',
        address: 'Pimple Saudagar, Pimpri-Chinchwad',
        phone: '+91 98230 44120',
        dateTime: getCurrentDateTimeLocal()
      },
      acuteComplaint:
        'High-grade fever (102.4°F) since yesterday evening with severe body ache, frontal heaviness, shivering chills, and marked drowsiness.',
      onsetDuration: 'Sudden onset 18 hours ago after getting wet in evening rain.',
      causation: 'Exposure to cold rain and damp weather.',
      feverVitals: 'Temp 102.4°F, Pulse 108/min, RR 22/min, Throat mildly congested.',
      modalities: 'Worse from slightest movement and cold air; better lying quietly covered.',
      concomitants: 'Heavy drooping eyelids, trembling weakness, mild watery nasal discharge.',
      thirstDetails: 'Completely thirstless even during high fever.',
      thermalDetails: 'Chilly — wants warm blanket and dislikes fan.',
      mentalState: 'Dull, drowsy, wants to be left alone undisturbed; answers slowly.',
      examinationNotes: 'Flushed dull face, tongue moist with thin white coat, chest clear.',
      chartSelection: {
        activity: 'DECREASED',
        subBranch: 'DULLNESS',
        thermal: 'CHILLY',
        thirst: 'THIRSTLESS',
        verbalType: ''
      },
      followUps: []
    },
    finalDiagnosis: 'Acute Viral Febrile Illness (URI)',
    prescriptions: [
      {
        id: makeId('rx'),
        bottleColor: 'Red Cap',
        remedyName: 'Gelsemium',
        potency: '30C',
        form: 'Globules / Pills',
        dosage: '3 pills, every 3 hours (4 times/day)',
        duration: '3 days',
        instructions: 'Dissolve on tongue; reduce frequency as fever subsides'
      }
    ],
    regimenAdvice: `Dietary Management:
• Warm soups, dal water, khichdi.
• Sip warm water / ORS frequently.
• Avoid cold drinks, ice, heavy foods.

Auxiliary Management:
• Complete bed rest in ventilated room.
• Lukewarm sponging if temp > 101°F.
• Monitor temperature every 4 hours.`,
    fees: {
      consultationFee: '400',
      medicineFee: '150',
      amountPaid: '550',
      paymentMode: 'UPI',
      nextFollowUp: getDateOffset(3)
    }
  };
}

// ============================================================================
// AI / HMM ANALYSIS SERVICES (VERCEL /api/analyze + SMART CLASSICAL FALLBACK)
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
  const prompt = `You are a senior classical homeopathic physician expert in Homoeopathic Materia Medica (Kent, Boericke, Allen's Keynotes, Boger, Clarke).
Analyze this full homeopathic case according to CASE TOTALITY. Return ONLY valid JSON with:
1. "totality": object with 3 string arrays:
   - "mentalGenerals": 2 to 4 concise bullets
   - "physicalGenerals": 2 to 4 concise bullets (include thermal state/score, cravings/aversions, thirst, sleep, modalities)
   - "characteristicParticulars": 2 to 4 concise bullets (chief complaint, concomitants, tongue/constitutional signs)
2. "differentialDiagnosis": array of 3 to 4 clinical differential diagnoses, each with "condition", "likelihood" ("High"|"Moderate"|"Low"), and "rationale".
3. "suggestedFinalDiagnosis": single concise probable clinical diagnosis.
4. "dietaryAndRegimenAdvice": ultra-short point-wise "Dietary Management:" and "Auxiliary Management:" tailored to the diagnosis (3–4 bullets each, 4–8 words per bullet, no markdown bold, no generic homeopathic pill rules).
5. "topRemedies": array of exactly 5 ranked classical homeopathic remedies, each with:
   - "rank": 1 to 5
   - "name": full classical remedy name
   - "potency": suggested potency ("30C", "200C", "1M", "6X", etc.)
   - "matchScore": integer 65 to 98
   - "hmmReference": brief classical reference (e.g., "Allen's Keynotes & Kent's Lectures")
   - "reasoning": 2 concise clinical sentences linking the remedy to the case totality.

EXISTING FINAL DIAGNOSIS: ${currentFinalDiagnosis || 'Not yet finalized'}
PATIENT PRELIMINARY: ${JSON.stringify(preliminary, null, 2)}
CASE RECORD: ${JSON.stringify(caseFields, null, 2)}`;

  try {
    const data = await fetchGeminiWithBackoff('/api/analyze', {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.3
      }
    });
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error('Empty AI response');
    const cleaned = rawText.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
    const parsed = JSON.parse(cleaned);
    if (!parsed?.totality || !Array.isArray(parsed?.topRemedies)) {
      throw new Error('Malformed analysis structure');
    }
    return parsed;
  } catch {
    const blob = JSON.stringify({ preliminary, caseFields }).toLowerCase();
    const hasSaltOrSun =
      blob.includes('salt') || blob.includes('sun') || blob.includes('consolation') || blob.includes('migraine');

    return {
      totality: {
        mentalGenerals: [
          caseFields.mentals?.trim()
            ? caseFields.mentals.trim().slice(0, 140)
            : 'Emotional sensitivity and stress reactivity noted in totality.',
          'Mental state integrated at top of Kentian hierarchy.'
        ],
        physicalGenerals: [
          `Thermal State: ${caseFields.thermalState || 'Evaluated from modalities'}${
            caseFields.thermals?.thermalScore ? ` (${caseFields.thermals.thermalScore})` : ''
          }`,
          caseFields.desire?.trim()
            ? `Desires: ${caseFields.desire.trim()}`
            : 'Cravings, aversions, and thirst evaluated.',
          caseFields.aggravation?.trim()
            ? `Aggravation: ${caseFields.aggravation.trim().slice(0, 110)}`
            : 'General modalities factored into remedy selection.'
        ],
        characteristicParticulars: [
          caseFields.chiefComplaint?.trim()
            ? caseFields.chiefComplaint.trim().slice(0, 150)
            : 'Primary presenting complaint and ODP noted.',
          caseFields.tongue?.trim()
            ? `Tongue: ${caseFields.tongue.trim()}`
            : 'Physical examination & constitutional signs assessed.'
        ]
      },
      differentialDiagnosis: hasSaltOrSun
        ? [
            {
              condition: 'Migraine without Aura (Sun-Triggered)',
              likelihood: 'High',
              rationale: 'Recurrent unilateral/frontal throbbing headache peaking midday with nausea strongly matches migraine.'
            },
            {
              condition: 'Tension-Type Headache',
              likelihood: 'Moderate',
              rationale: 'Work stress and unrefreshing sleep can trigger recurrent bilateral or frontal headaches.'
            },
            {
              condition: 'Chronic Frontal Sinusitis',
              likelihood: 'Low',
              rationale: 'Past history of sinusitis warrants ruling out sinus congestion if nasal symptoms recur.'
            }
          ]
        : [
            {
              condition: currentFinalDiagnosis || 'Chronic Functional / Constitutional Disorder',
              likelihood: 'High',
              rationale: 'Chronicity, modalities, and general symptom totality align with a primary constitutional pattern.'
            },
            {
              condition: 'Stress-Induced Psychosomatic Flare',
              likelihood: 'Moderate',
              rationale: 'Mental stress and sleep disturbance frequently amplify physical complaints.'
            },
            {
              condition: 'Metabolic / Nutritional Deficiency',
              likelihood: 'Low',
              rationale: 'Consider routine baseline bloodwork if fatigue or systemic symptoms persist.'
            }
          ],
      suggestedFinalDiagnosis:
        currentFinalDiagnosis || (hasSaltOrSun ? 'Migraine without Aura' : 'Constitutional Chronic Case'),
      dietaryAndRegimenAdvice: hasSaltOrSun
        ? `Dietary Management:
• Eat meals on time; avoid fasting.
• Drink plenty of plain/coconut water.
• Limit excess salt, caffeine, processed foods.

Auxiliary Management:
• Protect eyes/head from midday sun.
• Maintain fixed sleep-wake hours.
• Practice 10-min daily deep breathing.`
        : DEFAULT_REGIMEN_ADVICE,
      topRemedies: hasSaltOrSun
        ? [
            {
              rank: 1,
              name: 'Natrum Muriaticum',
              potency: '200C',
              matchScore: 95,
              hmmReference: "Allen's Keynotes & Kent's Lectures",
              reasoning:
                'Classic match for sunrise-to-sunset hammering migraine, hot thermal state, strong craving for salt, mapped tongue, and aversion to consolation.'
            },
            {
              rank: 2,
              name: 'Sepia',
              potency: '200C',
              matchScore: 84,
              hmmReference: "Boericke's Materia Medica",
              reasoning:
                'Covers hormonal/stress-triggered headaches, irritability, desire for sour foods, and constipation, though typically more chilly.'
            },
            {
              rank: 3,
              name: 'Glonoinum',
              potency: '30C',
              matchScore: 79,
              hmmReference: "Boericke's Materia Medica",
              reasoning:
                'Strong acute/intercurrent affinity for sun-induced throbbing congestive headaches aggravated by heat.'
            },
            {
              rank: 4,
              name: 'Sanguinaria Canadensis',
              potency: '30C',
              matchScore: 75,
              hmmReference: "Allen's Keynotes",
              reasoning:
                'Right-sided periodical sick headaches rising and falling with the sun, accompanied by nausea and acidity.'
            },
            {
              rank: 5,
              name: 'Sulphur',
              potency: '30C',
              matchScore: 70,
              hmmReference: "Clarke's Materia Medica",
              reasoning:
                'Hot constitutional polychrest covering heat intolerance, relapsing complaints, and sluggish digestive rhythm.'
            }
          ]
        : [
            {
              rank: 1,
              name: 'Lycopodium',
              potency: '200C',
              matchScore: 88,
              hmmReference: "Kent's Lectures on HMM",
              reasoning:
                'Strong constitutional coverage for chronic digestive, metabolic, and stress-related complaints with afternoon aggravation.'
            },
            {
              rank: 2,
              name: 'Pulsatilla',
              potency: '30C',
              matchScore: 82,
              hmmReference: "Boericke's Materia Medica",
              reasoning:
                'Covers hot thermal tendency, desire for open air, changeable symptoms, and gentle emotional disposition.'
            },
            {
              rank: 3,
              name: 'Nux Vomica',
              potency: '30C',
              matchScore: 78,
              hmmReference: "Allen's Keynotes",
              reasoning:
                'Indicated for modern sedentary stress, irritability, acidity, constipation, and unrefreshing sleep.'
            },
            {
              rank: 4,
              name: 'Calcarea Carbonica',
              potency: '200C',
              matchScore: 74,
              hmmReference: "Kent's Lectures",
              reasoning:
                'Deep constitutional remedy for chilly patients with fatigue, anxiety about health, and slow recovery.'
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

async function analyzeAcuteCaseWithGemini(acuteCase, chartMatch, currentFinalDiagnosis = '') {
  const chartRemedyList = (chartMatch?.remedies || [])
    .map((r) => `${r.num ? `#${r.num} ` : ''}${r.name} (${r.abbr})`)
    .join(', ');

  const prompt = `You are a senior classical homeopathic physician expert in Dr. Prafull Vijayakar's Theory of Acutes (Flow Chart of Acutes) AND classical Homoeopathic Materia Medica (Boericke, Kent, Allen's Keynotes).
Analyze this ACUTE CASE strictly according to the FULL CASE TOTALITY integrated with the Theory of Acutes Flow Chart. Return ONLY valid JSON with:
1. "totality": object with 3 string arrays:
   - "activityAndMentals": 2 to 3 concise bullets on acute activity change, mental state, and Theory of Acutes branch
   - "thermalAndThirstGenerals": 2 to 3 concise bullets on acute thermal reaction, thirst, causation, and general state
   - "acuteParticularsAndModalities": 2 to 4 concise bullets on presenting symptoms, onset, concomitants, and modalities
2. "differentialDiagnosis": array of 3 clinical acute differential diagnoses (condition, likelihood: High/Moderate/Low, rationale).
3. "suggestedFinalDiagnosis": concise probable acute clinical diagnosis.
4. "dietaryAndRegimenAdvice": ultra-short bullet-point "Dietary Management:" and "Auxiliary Management:" (3-4 crisp bullets each, 4-8 words per bullet, no markdown bolding, no generic homeopathic pill rules).
5. "topRemedies": array of exactly 5 ranked remedies matching BOTH the Acute Case Totality and the Theory of Acutes chart, each with:
   - "rank": 1 to 5
   - "name": full classical remedy name
   - "potency": suggested acute potency ("6X", "30C", "200C", "1M")
   - "matchScore": integer 65 to 98
   - "inAcuteChart": boolean (true if present in the selected Theory of Acutes branch)
   - "hmmReference": brief reference (e.g., "Theory of Acutes Chart + Allen's Keynotes")
   - "reasoning": 2 concise clinical sentences linking the remedy to both the case totality and the acute chart branch.

THEORY OF ACUTES SELECTED PATH:
${chartMatch?.pathLabel || 'Not selected yet — infer from case activity, thermals, and thirst'}
CHART SHORTLISTED REMEDIES:
${chartRemedyList || 'None selected'}

EXISTING FINAL DIAGNOSIS:
${currentFinalDiagnosis || 'Not yet finalized'}

ACUTE CASE RECORD:
${JSON.stringify(acuteCase, null, 2)}`;

  try {
    const data = await fetchGeminiWithBackoff('/api/analyze', {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.3
      }
    });
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error('Empty response');
    const cleaned = rawText.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
    const parsed = JSON.parse(cleaned);
    if (!parsed?.totality || !Array.isArray(parsed?.topRemedies)) {
      throw new Error('Invalid acute analysis structure');
    }
    return parsed;
  } catch {
    const chartRemedies = chartMatch?.remedies || [];
    const textBlob = JSON.stringify(acuteCase).toLowerCase();
    const isFever = textBlob.includes('fever') || textBlob.includes('10') || textBlob.includes('chill');
    const isCough = textBlob.includes('cough') || textBlob.includes('cold') || textBlob.includes('throat');

    const fallbackPool =
      chartRemedies.length > 0
        ? chartRemedies.slice(0, 5).map((r, idx) => ({
            rank: idx + 1,
            name: r.name,
            potency: idx === 0 ? '30C' : '200C',
            matchScore: Math.max(70, 94 - idx * 5),
            inAcuteChart: true,
            hmmReference: `Theory of Acutes (${chartMatch.pathLabel}) & Boericke`,
            reasoning: `Directly indicated in the ${chartMatch.pathLabel} branch of the Theory of Acutes chart and correlates with the patient's acute totality, onset, and modalities.`
          }))
        : [
            {
              rank: 1,
              name: 'Gelsemium',
              potency: '30C',
              matchScore: 91,
              inAcuteChart: true,
              hmmReference: "Theory of Acutes (Decreased → Dullness → Chilly → Thirstless) & Allen's Keynotes",
              reasoning:
                'Covers acute dullness, drowsiness, trembling weakness, chills along spine, and marked thirstlessness.'
            },
            {
              rank: 2,
              name: 'Bryonia Alba',
              potency: '30C',
              matchScore: 85,
              inAcuteChart: true,
              hmmReference: "Theory of Acutes & Boericke's Materia Medica",
              reasoning:
                'Strongly indicated where acute complaints are aggravated by slightest motion and relieved by absolute rest.'
            },
            {
              rank: 3,
              name: 'Belladonna',
              potency: '200C',
              matchScore: 80,
              inAcuteChart: true,
              hmmReference: "Theory of Acutes & Kent's Lectures",
              reasoning: 'Sudden violent onset with heat, redness, throbbing pains, and congestion.'
            },
            {
              rank: 4,
              name: 'Rhus Toxicodendron',
              potency: '30C',
              matchScore: 76,
              inAcuteChart: true,
              hmmReference: 'Theory of Acutes (Increased → Physical Restlessness → Chilly)',
              reasoning:
                'Indicated in acute ailments after getting wet in rain with body ache and physical restlessness.'
            },
            {
              rank: 5,
              name: 'Arsenicum Album',
              potency: '30C',
              matchScore: 72,
              inAcuteChart: true,
              hmmReference: 'Theory of Acutes (Increased → Mental Anxiety → Chilly)',
              reasoning:
                'Covers acute anxiety, prostration, chilliness, and burning pains relieved by warmth.'
            }
          ];

    const defaultExtras = [
      { name: 'Belladonna', potency: '200C' },
      { name: 'Bryonia Alba', potency: '30C' },
      { name: 'Rhus Toxicodendron', potency: '30C' },
      { name: 'Arsenicum Album', potency: '30C' },
      { name: 'Pulsatilla', potency: '30C' }
    ];
    while (fallbackPool.length < 5) {
      const nextExtra = defaultExtras.find(
        (ex) => !fallbackPool.some((p) => p.name.toLowerCase() === ex.name.toLowerCase())
      );
      if (!nextExtra) break;
      fallbackPool.push({
        rank: fallbackPool.length + 1,
        name: nextExtra.name,
        potency: nextExtra.potency,
        matchScore: Math.max(66, 90 - fallbackPool.length * 5),
        inAcuteChart: false,
        hmmReference: 'Classical HMM Differential (Boericke)',
        reasoning: `Differential acute remedy considered alongside the ${
          chartMatch?.pathLabel || 'acute totality'
        } based on presenting modalities and concomitants.`
      });
    }

    return {
      totality: {
        activityAndMentals: [
          chartMatch?.pathLabel
            ? `Chart Path: ${chartMatch.pathLabel}`
            : 'Acute activity & mental shift evaluated from case presentation.',
          acuteCase.mentalState?.trim()
            ? acuteCase.mentalState.trim().slice(0, 140)
            : 'Acute disposition and responsiveness factored into totality.'
        ],
        thermalAndThirstGenerals: [
          acuteCase.thermalDetails?.trim()
            ? `Thermals: ${acuteCase.thermalDetails.trim()}`
            : 'Acute thermal sensitivity evaluated.',
          acuteCase.thirstDetails?.trim()
            ? `Thirst: ${acuteCase.thirstDetails.trim()}`
            : 'Acute thirst state integrated with chart branch.',
          acuteCase.causation?.trim() ? `Causation: ${acuteCase.causation.trim()}` : 'Acute trigger noted.'
        ],
        acuteParticularsAndModalities: [
          acuteCase.acuteComplaint?.trim()
            ? acuteCase.acuteComplaint.trim().slice(0, 150)
            : 'Primary acute presenting complaint recorded.',
          acuteCase.modalities?.trim()
            ? `Modalities: ${acuteCase.modalities.trim().slice(0, 130)}`
            : 'Aggravations and ameliorations assessed.'
        ]
      },
      differentialDiagnosis: isFever
        ? [
            {
              condition: 'Acute Viral Febrile Illness',
              likelihood: 'High',
              rationale:
                'Sudden-onset fever with body ache, chills, and constitutional malaise strongly favors acute viral fever.'
            },
            {
              condition: 'Acute Upper Respiratory Tract Infection (URI)',
              likelihood: 'Moderate',
              rationale:
                'Associated nasal/throat congestion or rain exposure supports acute viral URI.'
            },
            {
              condition: 'Dengue / Enteric Fever (Rule Out if Persistent)',
              likelihood: 'Low',
              rationale:
                'Consider CBC/NS1/Widal if high fever persists beyond 48–72 hours or red-flag signs develop.'
            }
          ]
        : isCough
          ? [
              {
                condition: 'Acute Upper Respiratory Infection',
                likelihood: 'High',
                rationale: 'Acute onset of upper airway symptoms matches viral or allergic URI.'
              },
              {
                condition: 'Acute Bronchitis',
                likelihood: 'Moderate',
                rationale: 'Evaluate chest auscultation if productive cough or wheezing develops.'
              },
              {
                condition: 'Acute Pharyngitis / Tonsillitis',
                likelihood: 'Low',
                rationale: 'Check throat congestion and cervical lymph nodes.'
              }
            ]
          : [
              {
                condition: currentFinalDiagnosis || 'Acute Self-Limiting Inflammatory Episode',
                likelihood: 'High',
                rationale: 'Sudden onset and characteristic acute modalities match an acute miasmatic flare.'
              },
              {
                condition: 'Acute Infective Etiology',
                likelihood: 'Moderate',
                rationale: 'Monitor vitals and systemic markers if symptoms do not ease within 48 hours.'
              },
              {
                condition: 'Acute Exacerbation of Chronic Tendency',
                likelihood: 'Low',
                rationale: 'Review constitutional history once acute episode settles.'
              }
            ],
      suggestedFinalDiagnosis:
        currentFinalDiagnosis ||
        (isFever
          ? 'Acute Viral Febrile Illness'
          : isCough
            ? 'Acute Upper Respiratory Infection'
            : 'Acute Clinical Episode'),
      dietaryAndRegimenAdvice: `Dietary Management:
• Warm, light, easily digestible food.
• Frequent sips of warm water / ORS.
• Avoid cold drinks, fried, heavy foods.

Auxiliary Management:
• Adequate physical and mental rest.
• Monitor temperature and vitals regularly.
• Avoid cold drafts and sudden exposure.
• Report promptly if symptoms worsen.`,
      topRemedies: fallbackPool
    };
  }
}

async function generateDiagnosisRegimenAdvice(finalDiagnosis, chiefComplaint = '') {
  const prompt = `Provide ONLY ultra-short, precise, point-wise "Dietary Management:" and "Auxiliary Management:" tailored to this clinical diagnosis.
Rules:
- Strictly 3 to 4 crisp bullet points under "Dietary Management:" and 3 to 4 under "Auxiliary Management:".
- Use "• " bullets, 4 to 8 words per bullet.
- No markdown bolding, no extra intro/outro, and NO generic homeopathic pill/onion/garlic/coffee precautions.

Final Diagnosis: ${finalDiagnosis}
Chief Complaint context: ${chiefComplaint || 'N/A'}`;

  try {
    const data = await fetchGeminiWithBackoff('/api/analyze', {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.25 }
    });
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) throw new Error('Empty advice');
    return text.replace(/\*\*/g, '');
  } catch {
    const dx = (finalDiagnosis || '').toLowerCase();
    if (dx.includes('migraine') || dx.includes('headache')) {
      return `Dietary Management:
• Eat regular meals; avoid skipping breakfast.
• Drink 2.5–3L plain water daily.
• Limit excess salt, caffeine, processed foods.

Auxiliary Management:
• Avoid midday sun; wear sunglasses outdoors.
• Keep fixed sleep-wake timing daily.
• Practice 10-min daily deep breathing.`;
    }
    if (dx.includes('fever') || dx.includes('uri') || dx.includes('viral') || dx.includes('cough')) {
      return `Dietary Management:
• Warm soups, dal water, soft khichdi.
• Frequent sips of warm water / ORS.
• Avoid cold drinks, ice, fried foods.

Auxiliary Management:
• Complete rest in ventilated room.
• Lukewarm sponging if temp > 101°F.
• Monitor temperature every 4 hours.`;
    }
    if (dx.includes('acid') || dx.includes('gastr') || dx.includes('gerd')) {
      return `Dietary Management:
• Small, frequent, bland warm meals.
• Avoid spicy, oily, sour, late dinners.
• Limit tea, coffee, carbonated drinks.

Auxiliary Management:
• Walk 15 mins after meals.
• Avoid lying down for 2 hours post-dinner.
• Elevate head end of bed slightly.`;
    }
    return DEFAULT_REGIMEN_ADVICE;
  }
}

// ============================================================================
// UI SUB-COMPONENTS: BOTTLE CAP SVG ICON & COLLAPSIBLE CARD
// ============================================================================

function BottleCapIcon({ color = 'Red Cap', size = 28 }) {
  const meta = getBottleMeta(color);
  if (meta.type === 'dropper') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className="shrink-0">
        <rect x="13" y="2" width="6" height="6" rx="3" fill={meta.hex} />
        <rect x="11" y="7" width="10" height="3" rx="1" fill="#334155" />
        <rect
          x="8"
          y="10"
          width="16"
          height="19"
          rx="3"
          fill="#E0F2FE"
          stroke="#64748B"
          strokeWidth="1.5"
        />
        <rect x="9.5" y="18" width="13" height="9.5" rx="2" fill="#7DD3FC" fillOpacity="0.6" />
        <line x1="16" y1="10" x2="16" y2="21" stroke="#0284C7" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (meta.type === 'packet') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className="shrink-0">
        <rect
          x="4"
          y="7"
          width="24"
          height="18"
          rx="2.5"
          fill="#FFFBEB"
          stroke={meta.border}
          strokeWidth="1.5"
        />
        <path d="M4 9L16 17L28 9" stroke={meta.hex} strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className="shrink-0">
      {/* Colored plastic cap */}
      <rect
        x="9"
        y="2.5"
        width="14"
        height="6.5"
        rx="2"
        fill={meta.hex}
        stroke={meta.border}
        strokeWidth="1.3"
      />
      {/* Transparent plastic vial body */}
      <rect
        x="7.5"
        y="9"
        width="17"
        height="20.5"
        rx="3.5"
        fill="#F8FAFC"
        fillOpacity="0.88"
        stroke="#94A3B8"
        strokeWidth="1.4"
      />
      {/* Tiny white homeopathic globules inside */}
      <circle cx="12" cy="25" r="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.9" />
      <circle cx="16" cy="25.5" r="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.9" />
      <circle cx="20" cy="25" r="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.9" />
      <circle cx="13.8" cy="21.5" r="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.9" />
      <circle cx="18.2" cy="21.5" r="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.9" />
      <circle cx="16" cy="18" r="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.9" />
      {/* Subtle glass highlight */}
      <line x1="10.2" y1="11.5" x2="10.2" y2="26" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function CollapsibleSection({ title, subtitle, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className="clinic-card overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full px-5 sm:px-6 py-4 border-b border-[#EFE3F2] bg-[#FCF9FD]/90 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#F8EFFB]/70 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl ig-gradient-bg text-white flex items-center justify-center shrink-0 shadow-xs">
            <Icon className="w-4.5 h-4.5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-semibold font-serif-clinic text-[#231D2B] truncate">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-[#7A6B89] truncate">{subtitle}</p>}
          </div>
        </div>
        <span className="text-[#8E7D9E] shrink-0">
          {isOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
        </span>
      </button>
      {isOpen && <div className="px-5 sm:px-6 py-4">{children}</div>}
    </section>
  );
}

// ============================================================================
// INTERACTIVE THEORY OF ACUTES — FLOW CHART OF ACUTES COMPONENT
// ============================================================================

function TheoryOfAcutesChartView({
  selection,
  onChangeSelection,
  onAddChartRemedy,
  showFullChart,
  onToggleFullChart
}) {
  const resolved = useMemo(() => resolveAcuteChartSelection(selection), [selection]);

  const setActivity = (activity) => {
    onChangeSelection({
      activity,
      subBranch: '',
      thermal: '',
      thirst: '',
      verbalType: ''
    });
  };

  const setSubBranch = (subBranch) => {
    onChangeSelection({
      ...selection,
      subBranch,
      thermal: '',
      thirst: '',
      verbalType: ''
    });
  };

  const setThermal = (thermal) => {
    onChangeSelection({
      ...selection,
      thermal,
      thirst: ''
    });
  };

  const setThirst = (thirst) => {
    onChangeSelection({
      ...selection,
      thirst
    });
  };

  const setVerbalType = (verbalType) => {
    onChangeSelection({
      ...selection,
      verbalType
    });
  };

  return (
    <section className="clinic-card overflow-hidden">
      <div className="px-5 sm:px-6 py-4 border-b border-[#EFE3F2] bg-[#FCF9FD]/90 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl ig-gradient-bg text-white flex items-center justify-center shrink-0 shadow-xs">
            <GitBranch className="w-4.5 h-4.5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-semibold font-serif-clinic text-[#231D2B]">
              2. Theory of Acutes — Flow Chart of Acutes
            </h2>
            <p className="text-xs text-[#7A6B89]">
              Select Activity → Mental/Physical State → Thermal → Thirst to shortlist exact chart
              remedies for totality analysis
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleFullChart}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E5CDE9] bg-[#FBF3FC] text-[#A2328B] hover:bg-[#F3E2F7] transition-colors cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>{showFullChart ? 'Hide Full Flow Chart' : 'View Full Flow Chart'}</span>
        </button>
      </div>

      <div className="p-5 sm:p-6 space-y-5">
        {/* STEP 1: ACTIVITY */}
        <div>
          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#A2328B] mb-2">
            Step 1 · Activity Level
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {[
              { id: 'DECREASED', title: 'DECREASED', sub: 'Sleep Overpowering / Dullness' },
              { id: 'INCREASED', title: 'INCREASED', sub: 'Physical / Mental / Verbal' },
              { id: 'NO_CHANGE', title: 'NO CHANGE', sub: 'Opium · Nat Mur · Silicea' }
            ].map((item) => {
              const active = selection.activity === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivity(item.id)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'ig-gradient-bg text-white border-transparent shadow-sm'
                      : 'bg-[#FCF9FD] border-[#EFE3F2] text-[#231D2B] hover:border-[#D8B4E2]'
                  }`}
                >
                  <div className="text-xs font-bold tracking-wide">{item.title}</div>
                  <div className={`text-[11px] mt-0.5 ${active ? 'text-white/90' : 'text-[#7A6B89]'}`}>
                    {item.sub}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* STEP 2: SUB-BRANCH */}
        {selection.activity === 'DECREASED' && (
          <div>
            <span className="block text-[11px] font-bold uppercase tracking-wider text-[#A2328B] mb-2">
              Step 2 · Decreased Activity Type
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                {
                  id: 'SLEEP_OVERPOWERING',
                  title: 'SLEEP OVERPOWERING',
                  sub: '1. Opium · 2. Ant. Tart · 3. Nux Mos'
                },
                { id: 'DULLNESS', title: 'DULLNESS', sub: 'Proceed to Chilly / Hot & Thirst' }
              ].map((b) => {
                const active = selection.subBranch === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSubBranch(b.id)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-[#FBF3FC] border-[#C13584] text-[#231D2B] ring-2 ring-[#C13584]/20'
                        : 'bg-white border-[#EFE3F2] text-[#4F425C] hover:bg-[#FCF9FD]'
                    }`}
                  >
                    <div className="text-xs font-bold text-[#231D2B]">{b.title}</div>
                    <div className="text-[11px] text-[#7A6B89] mt-0.5">{b.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {selection.activity === 'INCREASED' && (
          <div>
            <span className="block text-[11px] font-bold uppercase tracking-wider text-[#A2328B] mb-2">
              Step 2 · Increased Activity Domain
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { id: 'PHYSICAL_RESTLESSNESS', title: 'PHYSICAL (RESTLESSNESS)', sub: 'Chilly / Hot' },
                { id: 'MENTAL_ANXIETY', title: 'MENTAL (ANXIETY)', sub: 'Chilly / Hot → Thirst' },
                { id: 'VERBAL', title: 'VERBAL', sub: 'Sing · Verses · Loquacity' }
              ].map((b) => {
                const active = selection.subBranch === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSubBranch(b.id)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-[#FBF3FC] border-[#C13584] text-[#231D2B] ring-2 ring-[#C13584]/20'
                        : 'bg-white border-[#EFE3F2] text-[#4F425C] hover:bg-[#FCF9FD]'
                    }`}
                  >
                    <div className="text-xs font-bold text-[#231D2B]">{b.title}</div>
                    <div className="text-[11px] text-[#7A6B89] mt-0.5">{b.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 3: THERMAL */}
        {(selection.subBranch === 'DULLNESS' ||
          selection.subBranch === 'PHYSICAL_RESTLESSNESS' ||
          selection.subBranch === 'MENTAL_ANXIETY') && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#A2328B] mb-2">
                Step 3 · Thermal State
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: 'CHILLY', label: '🌙 CHILLY' },
                  { id: 'HOT', label: '☀️ HOT' }
                ].map((t) => {
                  const active = selection.thermal === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setThermal(t.id)}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? 'bg-[#FBF3FC] border-[#C13584] text-[#A2328B] ring-2 ring-[#C13584]/20'
                          : 'bg-white border-[#EFE3F2] text-[#4F425C] hover:bg-[#FCF9FD]'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {(selection.subBranch === 'DULLNESS' || selection.subBranch === 'MENTAL_ANXIETY') &&
              selection.thermal && (
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-[#A2328B] mb-2">
                    Step 4 · Thirst
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { id: 'THIRSTLESS', label: 'THIRSTLESS' },
                      { id: 'THIRSTY', label: 'THIRSTY' }
                    ].map((th) => {
                      const active = selection.thirst === th.id;
                      return (
                        <button
                          key={th.id}
                          type="button"
                          onClick={() => setThirst(th.id)}
                          className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                            active
                              ? 'bg-[#FBF3FC] border-[#C13584] text-[#A2328B] ring-2 ring-[#C13584]/20'
                              : 'bg-white border-[#EFE3F2] text-[#4F425C] hover:bg-[#FCF9FD]'
                          }`}
                        >
                          {th.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
          </div>
        )}

        {/* STEP 3 (VERBAL) */}
        {selection.subBranch === 'VERBAL' && (
          <div>
            <span className="block text-[11px] font-bold uppercase tracking-wider text-[#A2328B] mb-2">
              Step 3 · Verbal Expression / Loquacity Type
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {Object.entries(THEORY_OF_ACUTES_CHART.INCREASED.branches.VERBAL.subtypes).map(
                ([key, info]) => {
                  const active = selection.verbalType === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setVerbalType(key)}
                      className={`p-2.5 rounded-lg border text-xs font-semibold text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-[#FBF3FC] border-[#C13584] text-[#A2328B] ring-2 ring-[#C13584]/20'
                          : 'bg-white border-[#EFE3F2] text-[#4F425C] hover:bg-[#FCF9FD]'
                      }`}
                    >
                      {info.label}
                    </button>
                  );
                }
              )}
            </div>
          </div>
        )}

        {/* SHORTLISTED CHART REMEDIES */}
        {resolved.remedies.length > 0 && (
          <div className="p-4 rounded-xl bg-[#FBF3FC] border border-[#E5CDE9] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#A2328B]">
                  Chart Shortlist · {resolved.pathLabel}
                </span>
                <p className="text-[11px] text-[#6E5E7E]">
                  Click any remedy below to add directly to Acute Rx, or run Full Totality Analysis
                  below to rank them by totality.
                </p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white text-[#A2328B] border border-[#E5CDE9]">
                {resolved.remedies.length} Remedies
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {resolved.remedies.map((rem, idx) => (
                <button
                  key={`${rem.abbr}_${idx}`}
                  type="button"
                  onClick={() => onAddChartRemedy(rem)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#DFC4E6] hover:border-[#C13584] hover:bg-[#FFF8FE] text-xs font-semibold text-[#231D2B] transition-colors cursor-pointer shadow-2xs"
                  title={`Add ${rem.name} to Acute Rx`}
                >
                  {rem.num && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#F5E6F8] text-[#A2328B]">
                      {rem.num}
                    </span>
                  )}
                  <span>{rem.name}</span>
                  <span className="text-[10px] text-[#8E7D9E]">({rem.abbr})</span>
                  <Plus className="w-3 h-3 text-[#C13584]" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* FULL FLOW CHART REFERENCE */}
        {showFullChart && (
          <div className="p-4 sm:p-5 rounded-xl bg-white border-2 border-[#E5CDE9] space-y-4 overflow-x-auto">
            <div className="text-center border-b border-[#EFE3F2] pb-3">
              <span className="inline-block px-4 py-1 rounded-md bg-[#231D2B] text-white text-xs font-bold tracking-widest uppercase">
                FLOW CHART OF ACUTES — ACTIVITY
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-[11px]">
              <div className="p-3 rounded-lg bg-[#FCF9FD] border border-[#EFE3F2] space-y-3">
                <div className="text-center font-bold bg-[#231D2B] text-white py-1 rounded">
                  DECREASED
                </div>
                <div className="p-2.5 rounded bg-white border border-[#EFE3F2]">
                  <div className="font-bold text-[#A2328B] mb-1">SLEEP OVERPOWERING</div>
                  <div>1. OPIUM · 2. ANT. TART · 3. NUX MOS</div>
                </div>
                <div className="p-2.5 rounded bg-white border border-[#EFE3F2] space-y-2">
                  <div className="font-bold text-[#A2328B]">DULLNESS — 🌙 CHILLY</div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="font-semibold text-[#6E5E7E] border-b mb-1">THIRSTLESS</div>
                      <div>4. SEPIA</div>
                      <div>5. GELS</div>
                      <div>6. AC PHO</div>
                      <div>7. IGN</div>
                      <div>8. STAPH</div>
                      <div>9. IPEC</div>
                      <div>10. NAT C</div>
                      <div>11. CHINA</div>
                    </div>
                    <div>
                      <div className="font-semibold text-[#6E5E7E] border-b mb-1">THIRSTY</div>
                      <div>12. NUX</div>
                      <div>13. EUP</div>
                      <div>14. PHOS</div>
                      <div>15. CALC</div>
                      <div>16. BELL</div>
                      <div>17. CHINA</div>
                      <div>18. SIL</div>
                      <div>19. HYOS</div>
                    </div>
                  </div>
                </div>
                <div className="p-2.5 rounded bg-white border border-[#EFE3F2] space-y-2">
                  <div className="font-bold text-[#A2328B]">DULLNESS — ☀️ HOT</div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="font-semibold text-[#6E5E7E] border-b mb-1">THIRSTLESS</div>
                      <div>20. PULS</div>
                      <div>21. BRY</div>
                      <div>22. APIS</div>
                      <div>23. LACH</div>
                      <div>24. SULPH</div>
                      <div>25. LYCO</div>
                      <div>26. THUJA</div>
                      <div>27. OPIUM</div>
                      <div>28. CARB V</div>
                    </div>
                    <div>
                      <div className="font-semibold text-[#6E5E7E] border-b mb-1">THIRSTY</div>
                      <div>29. BRY</div>
                      <div>30. NAT M</div>
                      <div>31. SULPH</div>
                      <div>32. LYCO</div>
                      <div>33. APIS</div>
                      <div>34. MER SOL</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#FCF9FD] border border-[#EFE3F2] space-y-3">
                <div className="text-center font-bold bg-[#231D2B] text-white py-1 rounded">
                  INCREASED (PHYSICAL &amp; MENTAL)
                </div>
                <div className="p-2.5 rounded bg-white border border-[#EFE3F2] space-y-2">
                  <div className="font-bold text-[#A2328B]">PHYSICAL RESTLESSNESS</div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="font-semibold text-[#6E5E7E] border-b mb-1">🌙 CHILLY</div>
                      <div>35. RHUS TOX, TARENTULA</div>
                    </div>
                    <div>
                      <div className="font-semibold text-[#6E5E7E] border-b mb-1">☀️ HOT</div>
                      <div>36. KAL SULP</div>
                      <div>37. MERC SOL</div>
                      <div>38. TARENTUL</div>
                    </div>
                  </div>
                </div>
                <div className="p-2.5 rounded bg-white border border-[#EFE3F2] space-y-2">
                  <div className="font-bold text-[#A2328B]">MENTAL ANXIETY — 🌙 CHILLY</div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="font-semibold text-[#6E5E7E] border-b mb-1">THIRSTLESS</div>
                      <div>39. ARS</div>
                      <div>40. CINA</div>
                      <div>41. CHINA</div>
                    </div>
                    <div>
                      <div className="font-semibold text-[#6E5E7E] border-b mb-1">THIRSTY</div>
                      <div>42. NUX</div>
                      <div>43. CHAM</div>
                      <div>44. BAR C</div>
                      <div>45. FER M</div>
                      <div>46. FER P</div>
                      <div>47. CHINA</div>
                    </div>
                  </div>
                </div>
                <div className="p-2.5 rounded bg-white border border-[#EFE3F2] space-y-2">
                  <div className="font-bold text-[#A2328B]">MENTAL ANXIETY — ☀️ HOT</div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="font-semibold text-[#6E5E7E] border-b mb-1">THIRSTLESS</div>
                      <div>48. PULS</div>
                      <div>49. SULP</div>
                      <div>50. APIS</div>
                    </div>
                    <div>
                      <div className="font-semibold text-[#6E5E7E] border-b mb-1">THIRSTY</div>
                      <div>51. TUB</div>
                      <div>52. MERSOL</div>
                      <div>53. OPIUM</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#FCF9FD] border border-[#EFE3F2] space-y-3">
                <div className="text-center font-bold bg-[#231D2B] text-white py-1 rounded">
                  VERBAL &amp; NO CHANGE
                </div>
                <div className="p-2.5 rounded bg-white border border-[#EFE3F2] space-y-1">
                  <div className="font-bold text-[#A2328B]">NO CHANGE</div>
                  <div>OPIUM · NAT MUR · SILECIA</div>
                </div>
                <div className="p-2.5 rounded bg-white border border-[#EFE3F2] space-y-2">
                  <div className="font-bold text-[#A2328B]">VERBAL — SING &amp; VERSES</div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="font-semibold text-[#6E5E7E] border-b mb-1">SING</div>
                      <div>54. BELL</div>
                      <div>55. STRAM</div>
                      <div>56. OPIUM</div>
                      <div>57. VER ALB</div>
                    </div>
                    <div>
                      <div className="font-semibold text-[#6E5E7E] border-b mb-1">VERSES MAKES</div>
                      <div>58. CAN I</div>
                      <div>59. LACH</div>
                      <div>60. COFF</div>
                      <div>61. ANT C</div>
                      <div>62. NAT M</div>
                    </div>
                  </div>
                </div>
                <div className="p-2.5 rounded bg-white border border-[#EFE3F2] space-y-1">
                  <div className="font-bold text-[#A2328B] mb-1">LOQUACITY</div>
                  <div><strong>FAST:</strong> LACH, PYROGEN</div>
                  <div><strong>IRRATIONAL:</strong> LACH, COFFEA</div>
                  <div><strong>BUSINESS:</strong> BRY</div>
                  <div><strong>NONSENSE:</strong> ARG MET</div>
                  <div><strong>ONE SUBJECT:</strong> ARG NIT, CAN I, STRAM</div>
                  <div><strong>CURSES:</strong> ANAC, SANIC, HEP, NUX V, TARENT</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

// ============================================================================
// DOCTOR LOGIN SCREEN (SUPABASE AUTH + LOCAL PREVIEW FALLBACK)
// ============================================================================

function DoctorLoginScreen({ supabaseConfig, onSignInSuccess, onEnterLocalMode }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!supabaseConfig.isConfigured) {
      setError(
        'Supabase environment variables (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY) are not configured yet. Add them in Vercel or use Local Preview Mode below.'
      );
      return;
    }
    if (!email.trim() || !password) {
      setError('Please enter your Doctor Email and Password.');
      return;
    }
    setLoading(true);
    try {
      const session = await supabaseSignIn(supabaseConfig, email, password);
      onSignInSuccess(session);
    } catch (err) {
      setError(err?.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF6FB] flex items-center justify-center p-4">
      <div className="w-full max-w-md clinic-card overflow-hidden shadow-lg">
        <div className="h-1.5 w-full ig-gradient-strip" />
        <div className="p-6 sm:p-8 text-center border-b border-[#EFE3F2] bg-white">
          <div className="w-14 h-14 mx-auto rounded-2xl ig-gradient-bg text-white flex items-center justify-center shadow-md mb-4">
            <Stethoscope className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold font-serif-clinic text-[#231D2B]">
            {CLINIC_INFO.name}
          </h1>
          <p className="text-xs sm:text-sm text-[#6E5E7E] mt-1">
            {CLINIC_INFO.doctor} · {CLINIC_INFO.qualification}
          </p>
          <span className="inline-block mt-3 px-3 py-1 rounded-full text-[11px] font-medium bg-[#FBF3FC] text-[#A2328B] border border-[#E5CDE9]">
            Timings: {CLINIC_INFO.timings}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4 bg-white">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-sm font-semibold font-serif-clinic text-[#231D2B]">
              <ShieldCheck className="w-4 h-4 text-[#C13584]" />
              <span>Doctor Portal Sign In</span>
            </div>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                supabaseConfig.isConfigured
                  ? 'bg-[#EEF7F2] text-[#2E7D5B] border-[#C4E4D5]'
                  : 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
              }`}
            >
              {supabaseConfig.isConfigured ? (
                <>
                  <Cloud className="w-3 h-3" />
                  <span>Cloud Connected</span>
                </>
              ) : (
                <>
                  <CloudOff className="w-3 h-3" />
                  <span>Setup Pending</span>
                </>
              )}
            </span>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-[#FEF2F4] border border-[#F6CCD4] text-xs text-[#B4384E] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#3D314A] mb-1">Doctor Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#9A8BA8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="doctor@yuktahomoeocare.in"
                className="clinic-input pl-9 pr-3 py-2.5 text-sm"
                autoComplete="email"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D314A] mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#9A8BA8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="clinic-input pl-9 pr-10 py-2.5 text-sm"
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9A8BA8] hover:text-[#4F425C] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full ig-gradient-btn py-2.5 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Signing In...</span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                <span>Sign In to Clinic Cloud</span>
              </>
            )}
          </button>

          {!supabaseConfig.isConfigured && (
            <div className="pt-2 border-t border-[#F4EAF7] text-center">
              <button
                type="button"
                onClick={onEnterLocalMode}
                className="w-full py-2 px-4 rounded-xl text-xs font-medium border border-[#E5CDE9] bg-[#FBF3FC] text-[#A2328B] hover:bg-[#F3E2F7] transition-colors cursor-pointer"
              >
                Continue in Local Preview Mode (Browser Storage)
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// PRINTABLE PRESCRIPTION SHEET (PATIENT COPY & DOCTOR'S COPY)
// ============================================================================

function PrescriptionCopySheet({ visitData, copyType = 'patient', includeFeeReceipt = true }) {
  const isDoctor = copyType === 'doctor';
  const rxList = (visitData?.prescriptions || []).filter(
    (r) => (r.remedyName && r.remedyName.trim()) || (r.dosage && r.dosage.trim())
  );

  return (
    <div className="bg-white border border-[#E5CDE9] rounded-xl overflow-hidden shadow-xs text-[#231D2B]">
      {/* Letterhead */}
      <div className="h-1.5 w-full ig-gradient-strip" />
      <div className="px-6 py-4 border-b border-[#EFE3F2] flex flex-wrap items-start justify-between gap-3 bg-[#FCF9FD]">
        <div>
          <h2 className="text-xl font-bold font-serif-clinic text-[#231D2B]">
            {CLINIC_INFO.name}
          </h2>
          <p className="text-xs font-medium text-[#5D4E6B]">
            {CLINIC_INFO.doctor} · {CLINIC_INFO.qualification}
          </p>
          <p className="text-[11px] text-[#7A6B89] mt-0.5">Timings: {CLINIC_INFO.timings}</p>
        </div>
        <div className="text-right">
          <span
            className={`inline-block px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
              isDoctor
                ? 'bg-[#231D2B] text-white border-[#231D2B]'
                : 'bg-[#FBF3FC] text-[#A2328B] border-[#E5CDE9]'
            }`}
          >
            {isDoctor ? "Doctor's Copy (Confidential)" : 'Patient Copy'}
          </span>
          <p className="text-[11px] text-[#6E5E7E] mt-1">
            Date: {formatDisplayDate(visitData?.preliminary?.dateTime || new Date().toISOString())}
          </p>
        </div>
      </div>

      {/* Patient Info Strip */}
      <div className="px-6 py-3 border-b border-[#F4EAF7] grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-white">
        <div>
          <span className="text-[#8E7D9E] block text-[10px] uppercase">Patient Name</span>
          <span className="font-semibold">{visitData?.preliminary?.name || '—'}</span>
        </div>
        <div>
          <span className="text-[#8E7D9E] block text-[10px] uppercase">Age &amp; Sex</span>
          <span className="font-medium">{visitData?.preliminary?.ageSex || '—'}</span>
        </div>
        <div>
          <span className="text-[#8E7D9E] block text-[10px] uppercase">DOB</span>
          <span className="font-medium">
            {visitData?.preliminary?.dob ? formatDisplayDate(visitData.preliminary.dob) : '—'}
          </span>
        </div>
        <div>
          <span className="text-[#8E7D9E] block text-[10px] uppercase">Phone</span>
          <span className="font-medium">{visitData?.preliminary?.phone || '—'}</span>
        </div>
      </div>

      {/* Doctor-Only Clinical Summary */}
      {isDoctor && (
        <div className="px-6 py-3 bg-[#FFF8FE] border-b border-[#EFE3F2] text-xs space-y-1">
          {visitData?.finalDiagnosis && (
            <div>
              <strong className="text-[#A2328B]">Final Diagnosis:</strong> {visitData.finalDiagnosis}
            </div>
          )}
          {visitData?.caseFields?.chiefComplaint && (
            <div>
              <strong className="text-[#A2328B]">Chief Complaint:</strong>{' '}
              {visitData.caseFields.chiefComplaint}
            </div>
          )}
        </div>
      )}

      {/* Rx Medicine Schedule */}
      <div className="px-6 py-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold font-serif-clinic text-[#231D2B]">
            {isDoctor ? 'Rx — Dispensed Bottle-to-Remedy Mapping' : 'Rx — Medicine Bottle Schedule'}
          </h3>
          {!isDoctor && (
            <span className="text-[11px] text-[#7A6B89]">Match each bottle cap color carefully</span>
          )}
        </div>

        {rxList.length === 0 ? (
          <p className="text-xs text-[#7A6B89] italic">No medicines added.</p>
        ) : (
          <div className="space-y-2.5">
            {rxList.map((rx, idx) => {
              const meta = getBottleMeta(rx.bottleColor);
              return (
                <div
                  key={rx.id || idx}
                  className="p-3 rounded-lg border border-[#EFE3F2] bg-[#FCF9FD] flex items-start gap-3"
                >
                  <BottleCapIcon color={rx.bottleColor} size={32} />
                  <div className="flex-1 min-w-0 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#231D2B]">
                        {idx + 1}. {meta.displayName}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-white border border-[#E5CDE9] text-[#6E5E7E]">
                        {rx.form || 'Globules / Pills'}
                      </span>
                      {isDoctor && rx.remedyName && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#231D2B] text-white">
                          {rx.remedyName} · {rx.potency || '30C'}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-[#3D314A]">
                      <strong>Dosage:</strong> {rx.dosage || 'As directed'}
                      {rx.duration ? `  |  Duration: ${rx.duration}` : ''}
                    </div>
                    {rx.instructions && (
                      <div className="mt-0.5 text-[#6E5E7E]">
                        <strong>Note:</strong> {rx.instructions}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Dietary & Auxiliary Management */}
        {!isDoctor && visitData?.regimenAdvice && (
          <div className="mt-4 p-3.5 rounded-lg bg-[#FCF9FD] border border-[#EFE3F2]">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#A2328B] mb-1.5">
              Dietary &amp; Auxiliary Management
            </h4>
            <p className="text-xs text-[#3D314A] whitespace-pre-line leading-relaxed">
              {visitData.regimenAdvice}
            </p>
          </div>
        )}

        {/* Follow-up & Fee Receipt */}
        <div className="pt-3 border-t border-[#F4EAF7] flex flex-wrap items-end justify-between gap-4 text-xs">
          <div className="space-y-1">
            {visitData?.fees?.nextFollowUp && (
              <div>
                <span className="text-[#7A6B89]">Next Follow-up:</span>{' '}
                <strong className="text-[#231D2B]">
                  {formatDisplayDate(visitData.fees.nextFollowUp)}
                </strong>
              </div>
            )}
            {includeFeeReceipt && visitData?.fees && (
              <div className="p-2.5 rounded-lg bg-[#FCF9FD] border border-[#EFE3F2] text-[11px] space-y-0.5">
                <div className="font-semibold text-[#A2328B]">
                  Fee Receipt ({visitData.fees.paymentMode || 'Cash'})
                </div>
                <div>
                  Total: <strong>₹{Number(visitData.fees.total || 0).toLocaleString('en-IN')}</strong> ·
                  Paid: <strong>₹{Number(visitData.fees.amountPaid || 0).toLocaleString('en-IN')}</strong> ·
                  Balance:{' '}
                  <strong>₹{Number(visitData.fees.balanceDue || 0).toLocaleString('en-IN')}</strong>
                </div>
              </div>
            )}
          </div>

          <div className="text-right">
            <div className="w-36 border-b border-[#C9B3D1] mb-1 ml-auto" />
            <div className="font-semibold text-[#231D2B]">{CLINIC_INFO.doctor}</div>
            <div className="text-[10px] text-[#7A6B89]">
              {CLINIC_INFO.qualification} · {CLINIC_INFO.name}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================

export default function App() {
  const supabaseConfig = useMemo(() => getSupabaseConfig(), []);

  // Auth & Sync State
  const [authSession, setAuthSession] = useState(() => loadStoredAuthSession());
  const [localPreviewMode, setLocalPreviewMode] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSavingVisit, setIsSavingVisit] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const isCloudAuthenticated = Boolean(supabaseConfig.isConfigured && authSession?.access_token);
  const isAuthorized = isCloudAuthenticated || localPreviewMode;

  // Navigation Tab: 'new-case' | 'acute-case' | 'history'
  const [activeTab, setActiveTab] = useState('new-case');

  // Chronic Case Sheet State
  const [editingVisitId, setEditingVisitId] = useState(null);
  const [preliminary, setPreliminary] = useState(createEmptyPreliminary);
  const [caseFields, setCaseFields] = useState(createEmptyCaseFields);
  const [finalDiagnosis, setFinalDiagnosis] = useState('');
  const [prescriptions, setPrescriptions] = useState([createEmptyPrescriptionRow()]);
  const [regimenAdvice, setRegimenAdvice] = useState(DEFAULT_REGIMEN_ADVICE);
  const [fees, setFees] = useState(createEmptyFees);

  // Acute Case Sheet State
  const [editingAcuteVisitId, setEditingAcuteVisitId] = useState(null);
  const [acuteCase, setAcuteCase] = useState(createEmptyAcuteCase);
  const [acuteFinalDiagnosis, setAcuteFinalDiagnosis] = useState('');
  const [acutePrescriptions, setAcutePrescriptions] = useState([createEmptyPrescriptionRow()]);
  const [acuteRegimenAdvice, setAcuteRegimenAdvice] = useState(DEFAULT_REGIMEN_ADVICE);
  const [acuteFees, setAcuteFees] = useState(createEmptyFees);
  const [acuteAiAnalysis, setAcuteAiAnalysis] = useState(null);
  const [isAnalyzingAcute, setIsAnalyzingAcute] = useState(false);
  const [acuteAiError, setAcuteAiError] = useState('');
  const [showFullAcuteChart, setShowFullAcuteChart] = useState(false);

  // Collapsible Sections (A–D)
  const [openSections, setOpenSections] = useState({
    A: true,
    B: true,
    C: true,
    D: true
  });

  // Chronic AI Analysis State
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isTailoringAdvice, setIsTailoringAdvice] = useState(false);
  const [aiError, setAiError] = useState('');

  // History Ledger State
  const [savedVisits, setSavedVisits] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.VISITS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & Toast State
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewVisitData, setPreviewVisitData] = useState(null);
  const [printCopyMode, setPrintCopyMode] = useState('patient');
  const [includeFeeReceipt, setIncludeFeeReceipt] = useState(true);
  const [showClearModal, setShowClearModal] = useState(false);
  const [visitPendingDelete, setVisitPendingDelete] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist local visits when not in cloud mode
  useEffect(() => {
    if (!isCloudAuthenticated) {
      try {
        localStorage.setItem(STORAGE_KEYS.VISITS, JSON.stringify(savedVisits));
      } catch {
        // Ignore storage errors
      }
    }
  }, [savedVisits, isCloudAuthenticated]);

  const getValidAccessToken = useCallback(async () => {
    if (!authSession?.access_token) throw new Error('Not signed in.');
    const nowSec = Math.floor(Date.now() / 1000);
    if (authSession.expires_at && authSession.expires_at - nowSec < 90 && authSession.refresh_token) {
      const refreshed = await supabaseRefreshToken(supabaseConfig, authSession.refresh_token);
      setAuthSession(refreshed);
      saveStoredAuthSession(refreshed);
      return refreshed.access_token;
    }
    return authSession.access_token;
  }, [authSession, supabaseConfig]);

  const syncCloudVisits = useCallback(
    async (silent = false) => {
      if (!isCloudAuthenticated) return;
      setIsSyncing(true);
      try {
        const token = await getValidAccessToken();
        const cloudVisits = await supabaseFetchVisits(supabaseConfig, token);
        setSavedVisits(cloudVisits);
        setLastSyncedAt(new Date());
        if (!silent) showToast(`Synced ${cloudVisits.length} patient records from Supabase Cloud`);
      } catch (err) {
        if (!silent) showToast(err?.message || 'Cloud sync failed.', 'error');
      } finally {
        setIsSyncing(false);
      }
    },
    [isCloudAuthenticated, getValidAccessToken, supabaseConfig, showToast]
  );

  useEffect(() => {
    if (isCloudAuthenticated) {
      syncCloudVisits(true);
    }
  }, [isCloudAuthenticated, syncCloudVisits]);

  // Auto-calculated Fee Totals
  const computedFees = useMemo(() => {
    const consultation = Math.max(0, parseFloat(fees.consultationFee) || 0);
    const medicine = Math.max(0, parseFloat(fees.medicineFee) || 0);
    const total = consultation + medicine;
    const paid = Math.max(0, parseFloat(fees.amountPaid) || 0);
    const balanceDue = Math.max(0, total - paid);
    return { consultation, medicine, total, paid, balanceDue };
  }, [fees]);

  const computedAcuteFees = useMemo(() => {
    const consultation = Math.max(0, parseFloat(acuteFees.consultationFee) || 0);
    const medicine = Math.max(0, parseFloat(acuteFees.medicineFee) || 0);
    const total = consultation + medicine;
    const paid = Math.max(0, parseFloat(acuteFees.amountPaid) || 0);
    const balanceDue = Math.max(0, total - paid);
    return { consultation, medicine, total, paid, balanceDue };
  }, [acuteFees]);

  const resolvedAcuteChart = useMemo(
    () => resolveAcuteChartSelection(acuteCase.chartSelection),
    [acuteCase.chartSelection]
  );

  // Ledger KPI Summary
  const ledgerKpis = useMemo(() => {
    return savedVisits.reduce(
      (acc, v) => {
        const total = Number(v.fees?.total || 0);
        const paid = Number(v.fees?.amountPaid || 0);
        const due = Math.max(0, Number(v.fees?.balanceDue ?? total - paid));
        acc.visits += 1;
        acc.totalBilled += total;
        acc.totalCollected += paid;
        acc.totalPending += due;
        return acc;
      },
      { visits: 0, totalBilled: 0, totalCollected: 0, totalPending: 0 }
    );
  }, [savedVisits]);

  const filteredVisits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return savedVisits;
    return savedVisits.filter((v) => {
      const name = (v.preliminary?.name || '').toLowerCase();
      const phone = (v.preliminary?.phone || '').toLowerCase();
      const dx = (v.finalDiagnosis || '').toLowerCase();
      const remedies = (v.prescriptions || [])
        .map((r) => `${r.remedyName || ''} ${r.bottleColor || ''}`)
        .join(' ')
        .toLowerCase();
      return name.includes(q) || phone.includes(q) || dx.includes(q) || remedies.includes(q);
    });
  }, [savedVisits, searchQuery]);

  // ==========================================================================
  // FORM HANDLERS — CHRONIC CASE
  // ==========================================================================

  const updatePreliminary = (field, value) => {
    setPreliminary((prev) => ({ ...prev, [field]: value }));
  };

  const updateCaseField = (field, value) => {
    setCaseFields((prev) => ({ ...prev, [field]: value }));
  };

  const updateThermal = (field, value) => {
    setCaseFields((prev) => ({
      ...prev,
      thermals: { ...prev.thermals, [field]: value }
    }));
  };

  const updateVital = (field, value) => {
    setCaseFields((prev) => ({
      ...prev,
      vitalData: { ...prev.vitalData, [field]: value }
    }));
  };

  const addPrescriptionRow = () => {
    setPrescriptions((prev) => [...prev, createEmptyPrescriptionRow(getNextUnusedBottleColor(prev))]);
  };

  const updatePrescriptionRow = (id, field, value) => {
    setPrescriptions((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const removePrescriptionRow = (id) => {
    setPrescriptions((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const addSuggestedRemedyToRx = (remedy) => {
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
            potency: normalizedPotency
          }
        ];
      }
      assignedBottle = getNextUnusedBottleColor(prev);
      return [
        ...prev,
        {
          ...createEmptyPrescriptionRow(assignedBottle),
          remedyName: remedy.name,
          potency: normalizedPotency
        }
      ];
    });
    showToast(`Added ${remedy.name} (${normalizedPotency}) to ${assignedBottle}`);
  };

  // Follow-Up Record Table Handlers
  const addFollowUpRow = () => {
    setCaseFields((prev) => ({
      ...prev,
      followUps: [...(prev.followUps || []), createEmptyFollowUpRow()]
    }));
  };

  const updateFollowUpRow = (rowId, field, value) => {
    setCaseFields((prev) => ({
      ...prev,
      followUps: (prev.followUps || []).map((row) =>
        row.id === rowId ? { ...row, [field]: value } : row
      )
    }));
  };

  const removeFollowUpRow = (rowId) => {
    setCaseFields((prev) => ({
      ...prev,
      followUps: (prev.followUps || []).filter((row) => row.id !== rowId)
    }));
  };

  // ==========================================================================
  // FORM HANDLERS — ACUTE CASE
  // ==========================================================================

  const updateAcutePreliminary = (field, value) => {
    setAcuteCase((prev) => ({
      ...prev,
      preliminary: { ...prev.preliminary, [field]: value }
    }));
  };

  const updateAcuteField = (field, value) => {
    setAcuteCase((prev) => ({ ...prev, [field]: value }));
  };

  const addAcutePrescriptionRow = () => {
    setAcutePrescriptions((prev) => [
      ...prev,
      createEmptyPrescriptionRow(getNextUnusedBottleColor(prev))
    ]);
  };

  const updateAcutePrescriptionRow = (id, field, value) => {
    setAcutePrescriptions((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const removeAcutePrescriptionRow = (id) => {
    setAcutePrescriptions((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const addRemedyToAcuteRx = (remedyName, potency = '30C') => {
    const normalizedPotency = POTENCY_OPTIONS.includes(potency) ? potency : '30C';
    let assignedBottle = 'Red Cap';
    setAcutePrescriptions((prev) => {
      if (prev.length === 1 && !prev[0].remedyName.trim()) {
        assignedBottle = prev[0].bottleColor || 'Red Cap';
        return [
          {
            ...prev[0],
            bottleColor: assignedBottle,
            remedyName,
            potency: normalizedPotency,
            form: 'Globules / Pills',
            dosage: '3 pills, 3 times (Morning, Afternoon, Night)',
            duration: '3 days',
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
          remedyName,
          potency: normalizedPotency,
          form: 'Globules / Pills',
          dosage: '3 pills, 3 times (Morning, Afternoon, Night)',
          duration: '3 days',
          instructions: 'Empty stomach'
        }
      ];
    });
    showToast(`Added ${remedyName} (${normalizedPotency}) to ${assignedBottle} in Acute Rx`);
  };

  // ==========================================================================
  // WORKFLOW ACTIONS (SAMPLE, CLEAR, ANALYZE, SAVE, EDIT, DELETE, PRINT)
  // ==========================================================================

  const handleLoadSampleCase = () => {
    const sample = getSampleCaseData();
    setEditingVisitId(null);
    setPreliminary(sample.preliminary);
    setCaseFields(sample.caseFields);
    setFinalDiagnosis(sample.finalDiagnosis);
    setPrescriptions(sample.prescriptions);
    setRegimenAdvice(sample.regimenAdvice);
    setFees(sample.fees);
    setAiAnalysis(null);
    setAiError('');
    setActiveTab('new-case');
    showToast('Loaded sample case (Sneha Deshmukh — Migraine)');
  };

  const handleLoadSampleAcuteCase = () => {
    const sample = getSampleAcuteCaseData();
    setEditingAcuteVisitId(null);
    setAcuteCase(sample.acuteCase);
    setAcuteFinalDiagnosis(sample.finalDiagnosis);
    setAcutePrescriptions(sample.prescriptions);
    setAcuteRegimenAdvice(sample.regimenAdvice);
    setAcuteFees(sample.fees);
    setAcuteAiAnalysis(null);
    setAcuteAiError('');
    setActiveTab('acute-case');
    showToast('Loaded sample Acute Fever case with Theory of Acutes chart path selected!');
  };

  const handleConfirmClearForm = () => {
    if (activeTab === 'acute-case') {
      setEditingAcuteVisitId(null);
      setAcuteCase(createEmptyAcuteCase());
      setAcuteFinalDiagnosis('');
      setAcutePrescriptions([createEmptyPrescriptionRow()]);
      setAcuteRegimenAdvice(DEFAULT_REGIMEN_ADVICE);
      setAcuteFees(createEmptyFees());
      setAcuteAiAnalysis(null);
      setAcuteAiError('');
      setShowClearModal(false);
      showToast('Started a fresh blank Acute Case sheet');
      return;
    }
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
    if (!caseFields.chiefComplaint.trim() && !caseFields.mentals.trim()) {
      setAiError('Please enter at least the Chief Complaint or Mentals before analyzing.');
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
      showToast('Case Totality & Top 5 HMM Remedies generated');
    } catch (err) {
      setAiError(err?.message || 'Unable to analyze case right now.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleTailorAdviceToDiagnosis = async () => {
    if (!finalDiagnosis.trim()) {
      showToast('Please enter or select a Final Diagnosis first.', 'error');
      return;
    }
    setIsTailoringAdvice(true);
    try {
      const tailored = await generateDiagnosisRegimenAdvice(
        finalDiagnosis,
        caseFields.chiefComplaint
      );
      setRegimenAdvice(tailored);
      showToast(`Tailored Dietary & Auxiliary Management for "${finalDiagnosis}"`);
    } finally {
      setIsTailoringAdvice(false);
    }
  };

  const handleAnalyzeAcuteCase = async () => {
    if (!acuteCase.acuteComplaint.trim() && !acuteCase.chartSelection.activity) {
      setAcuteAiError(
        'Please enter the Acute Chief Complaint or select an Activity path on the Theory of Acutes chart first.'
      );
      return;
    }
    setIsAnalyzingAcute(true);
    setAcuteAiError('');
    try {
      const result = await analyzeAcuteCaseWithGemini(
        acuteCase,
        resolvedAcuteChart,
        acuteFinalDiagnosis
      );
      setAcuteAiAnalysis(result);
      if (!acuteFinalDiagnosis.trim() && result.suggestedFinalDiagnosis) {
        setAcuteFinalDiagnosis(result.suggestedFinalDiagnosis);
      }
      if (result.dietaryAndRegimenAdvice) {
        setAcuteRegimenAdvice(result.dietaryAndRegimenAdvice);
      }
      showToast('Acute Case Totality & Theory of Acutes Analysis completed');
    } catch (err) {
      setAcuteAiError(err?.message || 'Unable to analyze acute case right now.');
    } finally {
      setIsAnalyzingAcute(false);
    }
  };

  const buildCurrentVisitPayload = () => ({
    id: editingVisitId || makeId('visit'),
    savedAt: new Date().toISOString(),
    preliminary: { ...preliminary },
    caseFields: JSON.parse(JSON.stringify(caseFields)),
    finalDiagnosis: finalDiagnosis.trim(),
    aiAnalysis,
    prescriptions: prescriptions.filter((r) => r.remedyName.trim() !== '' || r.dosage.trim() !== ''),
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

  const buildCurrentAcuteVisitPayload = () => ({
    id: editingAcuteVisitId || makeId('acute'),
    savedAt: new Date().toISOString(),
    preliminary: { ...acuteCase.preliminary },
    caseFields: {
      ...createEmptyCaseFields(),
      caseType: 'acute',
      chiefComplaint: acuteCase.acuteComplaint,
      aggravation: acuteCase.modalities,
      thirst: acuteCase.thirstDetails,
      mentals: acuteCase.mentalState,
      acuteData: JSON.parse(JSON.stringify(acuteCase)),
      followUps: acuteCase.followUps || []
    },
    finalDiagnosis: acuteFinalDiagnosis.trim(),
    aiAnalysis: acuteAiAnalysis,
    prescriptions: acutePrescriptions.filter(
      (r) => r.remedyName.trim() !== '' || r.dosage.trim() !== ''
    ),
    regimenAdvice: acuteRegimenAdvice,
    fees: {
      consultationFee: String(computedAcuteFees.consultation),
      medicineFee: String(computedAcuteFees.medicine),
      total: computedAcuteFees.total,
      amountPaid: computedAcuteFees.paid,
      balanceDue: computedAcuteFees.balanceDue,
      paymentMode: acuteFees.paymentMode,
      nextFollowUp: acuteFees.nextFollowUp
    }
  });

  const handleSaveVisit = async () => {
    if (!preliminary.name.trim()) {
      showToast('Please enter the Patient Name in Section A before saving.', 'error');
      return;
    }
    const visitRecord = buildCurrentVisitPayload();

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
          showToast(`Updated visit for ${savedCloudVisit.preliminary.name} in Supabase Cloud`);
        } else {
          setSavedVisits((prev) => [
            savedCloudVisit,
            ...prev.filter((v) => v.id !== editingVisitId)
          ]);
          setEditingVisitId(savedCloudVisit.id);
          showToast(`Saved visit for ${savedCloudVisit.preliminary.name} to Supabase Cloud`);
        }
        setLastSyncedAt(new Date());
      } catch (err) {
        showToast(err?.message || 'Cloud save failed.', 'error');
      } finally {
        setIsSavingVisit(false);
      }
      return;
    }

    if (editingVisitId) {
      setSavedVisits((prev) => prev.map((v) => (v.id === editingVisitId ? visitRecord : v)));
      showToast(`Updated visit for ${visitRecord.preliminary.name} (Local)`);
    } else {
      setSavedVisits((prev) => [visitRecord, ...prev]);
      setEditingVisitId(visitRecord.id);
      showToast(`Saved visit for ${visitRecord.preliminary.name} (Local)`);
    }
  };

  const handleSaveAcuteVisit = async () => {
    if (!acuteCase.preliminary.name.trim()) {
      showToast('Please enter the Patient Name in the Acute Case Sheet before saving.', 'error');
      return;
    }
    const visitRecord = buildCurrentAcuteVisitPayload();

    if (isCloudAuthenticated) {
      setIsSavingVisit(true);
      try {
        const token = await getValidAccessToken();
        const savedCloudVisit = await supabaseSaveVisit(
          supabaseConfig,
          token,
          authSession.user.id,
          visitRecord,
          editingAcuteVisitId
        );
        if (editingAcuteVisitId && UUID_REGEX.test(editingAcuteVisitId)) {
          setSavedVisits((prev) =>
            prev.map((v) => (v.id === editingAcuteVisitId ? savedCloudVisit : v))
          );
          showToast(`Updated Acute Case for ${savedCloudVisit.preliminary.name} in Supabase Cloud`);
        } else {
          setSavedVisits((prev) => [
            savedCloudVisit,
            ...prev.filter((v) => v.id !== editingAcuteVisitId)
          ]);
          setEditingAcuteVisitId(savedCloudVisit.id);
          showToast(`Saved Acute Case for ${savedCloudVisit.preliminary.name} to Supabase Cloud`);
        }
        setLastSyncedAt(new Date());
      } catch (err) {
        showToast(err?.message || 'Cloud save failed.', 'error');
      } finally {
        setIsSavingVisit(false);
      }
      return;
    }

    if (editingAcuteVisitId) {
      setSavedVisits((prev) => prev.map((v) => (v.id === editingAcuteVisitId ? visitRecord : v)));
      showToast(`Updated Acute Case for ${visitRecord.preliminary.name} (Local)`);
    } else {
      setSavedVisits((prev) => [visitRecord, ...prev]);
      setEditingAcuteVisitId(visitRecord.id);
      showToast(`Saved Acute Case for ${visitRecord.preliminary.name} (Local)`);
    }
  };

  const handleEditVisit = (visit) => {
    if (visit?.caseFields?.caseType === 'acute' && visit?.caseFields?.acuteData) {
      setEditingAcuteVisitId(visit.id);
      setAcuteCase({
        ...createEmptyAcuteCase(),
        ...visit.caseFields.acuteData,
        preliminary: { ...createEmptyPreliminary(), ...(visit.preliminary || {}) }
      });
      setAcuteFinalDiagnosis(visit.finalDiagnosis || '');
      setAcutePrescriptions(
        visit.prescriptions && visit.prescriptions.length > 0
          ? visit.prescriptions.map((r, i) => ({
              ...r,
              bottleColor: r.bottleColor || BOTTLE_OPTIONS[i % BOTTLE_OPTIONS.length].id
            }))
          : [createEmptyPrescriptionRow()]
      );
      setAcuteRegimenAdvice(visit.regimenAdvice || DEFAULT_REGIMEN_ADVICE);
      setAcuteFees({
        consultationFee: String(visit.fees?.consultationFee ?? 400),
        medicineFee: String(visit.fees?.medicineFee ?? 0),
        amountPaid: String(visit.fees?.amountPaid ?? 0),
        paymentMode: visit.fees?.paymentMode || 'UPI',
        nextFollowUp: visit.fees?.nextFollowUp || getDateOffset(3)
      });
      setAcuteAiAnalysis(visit.aiAnalysis || null);
      setAcuteAiError('');
      setActiveTab('acute-case');
      showToast(`Loaded Acute Case for ${visit.preliminary?.name}`);
      return;
    }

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
      },
      followUps: Array.isArray(visit.caseFields?.followUps) ? visit.caseFields.followUps : []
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
    showToast(`Loaded visit for ${visit.preliminary?.name}`);
  };

  const handleConfirmDeleteVisit = async () => {
    if (!visitPendingDelete) return;
    const target = visitPendingDelete;
    setVisitPendingDelete(null);

    if (isCloudAuthenticated && UUID_REGEX.test(target.id)) {
      try {
        const token = await getValidAccessToken();
        await supabaseDeleteVisit(supabaseConfig, token, target.id);
        setSavedVisits((prev) => prev.filter((v) => v.id !== target.id));
        if (editingVisitId === target.id) setEditingVisitId(null);
        if (editingAcuteVisitId === target.id) setEditingAcuteVisitId(null);
        showToast(`Deleted visit for ${target.preliminary?.name || 'patient'} from Cloud`);
      } catch (err) {
        showToast(err?.message || 'Failed to delete from Cloud.', 'error');
      }
      return;
    }

    setSavedVisits((prev) => prev.filter((v) => v.id !== target.id));
    if (editingVisitId === target.id) setEditingVisitId(null);
    if (editingAcuteVisitId === target.id) setEditingAcuteVisitId(null);
    showToast(`Deleted visit for ${target.preliminary?.name || 'patient'}`);
  };

  const handleOpenPreview = (visitOverride = null) => {
    const data =
      visitOverride ||
      (activeTab === 'acute-case' ? buildCurrentAcuteVisitPayload() : buildCurrentVisitPayload());
    setPreviewVisitData(data);
    setPrintCopyMode('patient');
    setShowPreviewModal(true);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleSignOut = () => {
    setAuthSession(null);
    setLocalPreviewMode(false);
    saveStoredAuthSession(null);
    showToast('Signed out of Yukta HomoeoCare');
  };

  // ==========================================================================
  // RENDER LOGIN GATE IF NOT AUTHORIZED
  // ==========================================================================

  const globalStyles = (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');
      body {
        font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
        background-color: #FAF6FB;
        color: #231D2B;
      }
      .font-serif-clinic {
        font-family: 'Cormorant Garamond', Georgia, serif;
      }
      .ig-gradient-bg {
        background: linear-gradient(135deg, #833AB4 0%, #C13584 48%, #E1306C 75%, #F77737 100%);
      }
      .ig-gradient-strip {
        background: linear-gradient(90deg, #833AB4 0%, #C13584 35%, #E1306C 68%, #FCAF45 100%);
      }
      .ig-gradient-btn {
        background: linear-gradient(135deg, #833AB4 0%, #C13584 52%, #E1306C 82%, #F77737 100%);
        color: #FFFFFF;
        box-shadow: 0 4px 12px rgba(193, 53, 132, 0.24);
        transition: all 0.2s ease;
      }
      .ig-gradient-btn:hover {
        filter: brightness(1.05);
        transform: translateY(-1px);
      }
      .clinic-card {
        background: #FFFFFF;
        border: 1px solid #EFE3F2;
        border-radius: 1rem;
        box-shadow: 0 2px 10px rgba(131, 58, 180, 0.04);
      }
      .clinic-input {
        width: 100%;
        border-radius: 0.6rem;
        border: 1px solid #E5D4EB;
        background: #FFFFFF;
        color: #231D2B;
        font-size: 0.875rem;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;
      }
      .clinic-input:focus {
        outline: none;
        border-color: #C13584;
        box-shadow: 0 0 0 3px rgba(193, 53, 132, 0.12);
      }
      @media print {
        body {
          background: #FFFFFF !important;
        }
        .no-print {
          display: none !important;
        }
        .print-only-container {
          position: static !important;
          inset: auto !important;
          background: #FFFFFF !important;
          padding: 0 !important;
          overflow: visible !important;
        }
        .print-page-break {
          page-break-before: always;
          break-before: page;
        }
      }
    `}</style>
  );

  if (!isAuthorized) {
    return (
      <>
        {globalStyles}
        <DoctorLoginScreen
          supabaseConfig={supabaseConfig}
          onSignInSuccess={(session) => {
            setAuthSession(session);
            saveStoredAuthSession(session);
            showToast('Signed in to Yukta HomoeoCare Cloud');
          }}
          onEnterLocalMode={() => {
            setLocalPreviewMode(true);
            showToast('Entered Local Preview Mode');
          }}
        />
      </>
    );
  }

  const activePrintData = previewVisitData || buildCurrentVisitPayload();

  return (
    <div className="min-h-screen bg-[#FAF6FB] text-[#231D2B] pb-12">
      {globalStyles}

      {/* ====================================================================
          TOP STICKY CLINIC HEADER
         ==================================================================== */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#EFE3F2] no-print">
        <div className="h-1 w-full ig-gradient-strip" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Clinic Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl ig-gradient-bg text-white flex items-center justify-center shrink-0 shadow-xs">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold font-serif-clinic text-[#231D2B] leading-tight">
                  {CLINIC_INFO.name}
                </h1>
                {isCloudAuthenticated ? (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#EEF7F2] text-[#2E7D5B] border border-[#C4E4D5]"
                    title={
                      lastSyncedAt
                        ? `Last synced ${lastSyncedAt.toLocaleTimeString('en-IN')}`
                        : 'Connected to Supabase Cloud'
                    }
                  >
                    <Cloud className="w-3 h-3" />
                    <span>Cloud Synced</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
                    <CloudOff className="w-3 h-3" />
                    <span>Local Mode</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-[#6E5E7E] truncate">
                {CLINIC_INFO.doctor} · {CLINIC_INFO.qualification} · {CLINIC_INFO.timings}
              </p>
            </div>
          </div>

          {/* Header Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {isCloudAuthenticated && (
              <button
                type="button"
                onClick={() => syncCloudVisits(false)}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#EFE3F2] bg-white text-[#4F425C] hover:bg-[#FCF9FD] cursor-pointer disabled:opacity-60"
                title="Sync visits from Supabase Cloud"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Sync</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleLoadSampleCase}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E5CDE9] bg-[#FBF3FC] text-[#A2328B] hover:bg-[#F3E2F7] transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Load Sample Case</span>
            </button>

            <button
              type="button"
              onClick={() => setShowClearModal(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#EFE3F2] bg-white text-[#5D4E6B] hover:bg-[#FCF9FD] cursor-pointer"
              title="Start a blank case sheet"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Case</span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenPreview(null)}
              className="ig-gradient-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Preview / Print Rx</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#F6CCD4] bg-[#FEF2F4] text-[#B4384E] hover:bg-[#FDE2E7] cursor-pointer"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 border-t border-[#F4EAF7] overflow-x-auto">
          <div className="flex items-center gap-5 sm:gap-6 whitespace-nowrap">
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
              onClick={() => setActiveTab('acute-case')}
              className={`relative py-2.5 text-xs sm:text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                activeTab === 'acute-case' ? 'text-[#A53693]' : 'text-[#6E5E7E] hover:text-[#231D2B]'
              }`}
            >
              <Zap className="w-4 h-4" />
              <span>Acute Case &amp; Chart</span>
              {editingAcuteVisitId && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#FEF2F4] text-[#D6455D] border border-[#F6CCD4]">
                  Editing
                </span>
              )}
              {activeTab === 'acute-case' && (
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
              <span className="text-[11px] font-semibold px-2 py-0.2 rounded-full bg-[#FBF3FC] text-[#A2328B] border border-[#E5CDE9]">
                {savedVisits.length}
              </span>
              {activeTab === 'history' && (
                <span className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full ig-gradient-strip" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* ====================================================================
          TAB 1: CHRONIC CASE TAKING & PRESCRIPTION (SECTIONS A–G)
         ==================================================================== */}
      {activeTab === 'new-case' && (
        <main className="max-w-5xl mx-auto px-4 sm:px-6 py-7 space-y-6 no-print">
          {/* SECTION A: PRELIMINARY DATA */}
          <CollapsibleSection
            title="Section A — Preliminary Data"
            subtitle="Patient demographics, DOB, contact details & consultation timestamp"
            icon={User}
            isOpen={openSections.A}
            onToggle={() => setOpenSections((p) => ({ ...p, A: !p.A }))}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#3D314A] mb-1">Name</label>
                <input
                  type="text"
                  value={preliminary.name}
                  onChange={(e) => updatePreliminary('name', e.target.value)}
                  placeholder="Patient full name"
                  className="clinic-input px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D314A] mb-1">
                  Age &amp; Sex
                </label>
                <input
                  type="text"
                  value={preliminary.ageSex}
                  onChange={(e) => updatePreliminary('ageSex', e.target.value)}
                  placeholder="e.g., 32 yrs / Female"
                  className="clinic-input px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D314A] mb-1">
                  Date of Birth (DOB)
                </label>
                <input
                  type="date"
                  value={preliminary.dob}
                  onChange={(e) => updatePreliminary('dob', e.target.value)}
                  className="clinic-input px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D314A] mb-1">
                  Marital Status
                </label>
                <input
                  type="text"
                  value={preliminary.maritalStatus}
                  onChange={(e) => updatePreliminary('maritalStatus', e.target.value)}
                  placeholder="Married / Unmarried"
                  className="clinic-input px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D314A] mb-1">Occupation</label>
                <input
                  type="text"
                  value={preliminary.occupation}
                  onChange={(e) => updatePreliminary('occupation', e.target.value)}
                  placeholder="Profession / Student / Homemaker"
                  className="clinic-input px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D314A] mb-1">Religion</label>
                <input
                  type="text"
                  value={preliminary.religion}
                  onChange={(e) => updatePreliminary('religion', e.target.value)}
                  placeholder="Religion"
                  className="clinic-input px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2 md:col-span-1">
                <label className="block text-xs font-medium text-[#3D314A] mb-1">Address</label>
                <input
                  type="text"
                  value={preliminary.address}
                  onChange={(e) => updatePreliminary('address', e.target.value)}
                  placeholder="Area, City"
                  className="clinic-input px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D314A] mb-1">Phone No</label>
                <input
                  type="tel"
                  value={preliminary.phone}
                  onChange={(e) => updatePreliminary('phone', e.target.value)}
                  placeholder="+91 98XXX XXXXX"
                  className="clinic-input px-3 py-2"
                />
              </div>
              <div>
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
            </div>
          </CollapsibleSection>

          {/* SECTION B: COMPLAINTS & MEDICAL HISTORY */}
          <CollapsibleSection
            title="Section B — Chief Complaints & History"
            subtitle="ODP, investigations, associated complaints, previous treatment, past & family history"
            icon={ClipboardList}
            isOpen={openSections.B}
            onToggle={() => setOpenSections((p) => ({ ...p, B: !p.B }))}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#3D314A] mb-1">
                  Chief Complaint &amp; ODP
                </label>
                <textarea
                  rows={3}
                  value={caseFields.chiefComplaint}
                  onChange={(e) => updateCaseField('chiefComplaint', e.target.value)}
                  placeholder="Origin, duration, progress, location, sensation, modalities, concomitants..."
                  className="clinic-input px-3 py-2 resize-y"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D314A] mb-1">
                  Investigations (if any)
                </label>
                <textarea
                  rows={2}
                  value={caseFields.investigations}
                  onChange={(e) => updateCaseField('investigations', e.target.value)}
                  placeholder="Blood reports, USG, X-ray, Thyroid, HbA1c..."
                  className="clinic-input px-3 py-2 resize-y"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D314A] mb-1">
                  Associated Complaint
                </label>
                <textarea
                  rows={2}
                  value={caseFields.associatedComplaint}
                  onChange={(e) => updateCaseField('associatedComplaint', e.target.value)}
                  placeholder="Secondary or accompanying complaints..."
                  className="clinic-input px-3 py-2 resize-y"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D314A] mb-1">
                  Previous Treatment
                </label>
                <textarea
                  rows={2}
                  value={caseFields.previousTreatment}
                  onChange={(e) => updateCaseField('previousTreatment', e.target.value)}
                  placeholder="Allopathic / Ayurvedic / Homeopathic medications taken..."
                  className="clinic-input px-3 py-2 resize-y"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D314A] mb-1">
                  Past History
                </label>
                <textarea
                  rows={2}
                  value={caseFields.pastHistory}
                  onChange={(e) => updateCaseField('pastHistory', e.target.value)}
                  placeholder="Major illnesses, surgeries, allergies, suppressions..."
                  className="clinic-input px-3 py-2 resize-y"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#3D314A] mb-1">
                  Family History
                </label>
                <textarea
                  rows={2}
                  value={caseFields.familyHistory}
                  onChange={(e) => updateCaseField('familyHistory', e.target.value)}
                  placeholder="Diabetes, HTN, Asthma, Thyroid, Skin, Migraine, TB, Malignancy..."
                  className="clinic-input px-3 py-2 resize-y"
                />
              </div>
            </div>
          </CollapsibleSection>

          {/* SECTION C: PERSONAL HISTORY & THERMALS */}
          <CollapsibleSection
            title="Section C — Personal History & Thermals"
            subtitle="Appetite, diet, thirst, cravings/aversions, thermals (C/H score & state), sleep & menstrual/obstetric history"
            icon={Activity}
            isOpen={openSections.C}
            onToggle={() => setOpenSections((p) => ({ ...p, C: !p.C }))}
          >
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                {[
                  ['appetite', 'Appetite', 'Good / reduced / ravenous'],
                  ['dailyDiet', 'Daily Diet', 'Veg / Non-veg, meal timings'],
                  ['thirst', 'Thirst', 'Quantity, frequency, temp preference'],
                  ['desire', 'Desire', 'Salty, sweet, sour, spicy...'],
                  ['aversion', 'Aversion', 'Milk, fats, bread, sweets...'],
                  ['aggravation', 'Aggravation', 'Food, weather, time, stress...'],
                  ['urine', 'Urine', 'Frequency, color, burning...'],
                  ['bowel', 'Bowel', 'Regularity, consistency, straining...'],
                  ['perspiration', 'Perspiration', 'Profuse/scanty, site, odor, stain...']
                ].map(([key, label, placeholder]) => (
                  <div key={key}>
                    <label className="block text-xs font-medium text-[#3D314A] mb-1">{label}</label>
                    <input
                      type="text"
                      value={caseFields[key]}
                      onChange={(e) => updateCaseField(key, e.target.value)}
                      placeholder={placeholder}
                      className="clinic-input px-3 py-2"
                    />
                  </div>
                ))}
              </div>

              {/* Thermals Sub-block */}
              <div className="p-4 rounded-xl bg-[#FCF9FD] border border-[#EFE3F2] space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-[#A2328B]">
                  Thermals
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    ['season', 'Season', 'Summer / Winter / Rainy'],
                    ['covering', 'Covering', 'Thick blanket / thin sheet / none'],
                    ['fanning', 'Fanning', 'Needs fan / dislikes fan'],
                    ['bathing', 'Bathing', 'Cold / lukewarm / hot water'],
                    ['food', 'Food / Drinks', 'Warm / cold food preference'],
                    ['openAirClosedRoom', 'Open Air / Closed Room', 'Desires open air / closed room'],
                    ['thermalScore', 'Thermal Score (e.g., C4H2)', 'e.g., C4H2 (Chilly 4, Hot 2)']
                  ].map(([key, label, placeholder]) => (
                    <div key={key} className={key === 'openAirClosedRoom' ? 'sm:col-span-2' : ''}>
                      <label className="block text-[11px] font-medium text-[#4F425C] mb-1">
                        {label}
                      </label>
                      <input
                        type="text"
                        value={caseFields.thermals[key]}
                        onChange={(e) => updateThermal(key, e.target.value)}
                        placeholder={placeholder}
                        className="clinic-input px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Thermal State Dropdown Directly Below Thermals */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#A2328B] mb-1">
                    Thermal State (Hot / Chilly / Ambithermal)
                  </label>
                  <select
                    value={caseFields.thermalState}
                    onChange={(e) => updateCaseField('thermalState', e.target.value)}
                    className="clinic-input px-3 py-2 font-medium"
                  >
                    <option value="">Select Thermal State...</option>
                    {THERMAL_STATES.filter(Boolean).map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">Sleep</label>
                  <input
                    type="text"
                    value={caseFields.sleep}
                    onChange={(e) => updateCaseField('sleep', e.target.value)}
                    placeholder="Sound / disturbed / dreams..."
                    className="clinic-input px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">
                    Sleep Position
                  </label>
                  <input
                    type="text"
                    value={caseFields.sleepPosition}
                    onChange={(e) => updateCaseField('sleepPosition', e.target.value)}
                    placeholder="Back / left / right / abdomen..."
                    className="clinic-input px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">Habits</label>
                  <input
                    type="text"
                    value={caseFields.habits}
                    onChange={(e) => updateCaseField('habits', e.target.value)}
                    placeholder="Tea, coffee, tobacco, alcohol..."
                    className="clinic-input px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">
                    Sexual Habits
                  </label>
                  <input
                    type="text"
                    value={caseFields.sexualHabits}
                    onChange={(e) => updateCaseField('sexualHabits', e.target.value)}
                    placeholder="Normal / complaints if any"
                    className="clinic-input px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">LMP</label>
                  <input
                    type="date"
                    value={caseFields.lmp}
                    onChange={(e) => updateCaseField('lmp', e.target.value)}
                    className="clinic-input px-3 py-2"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">
                    Menstrual History
                  </label>
                  <input
                    type="text"
                    value={caseFields.menstrualHistory}
                    onChange={(e) => updateCaseField('menstrualHistory', e.target.value)}
                    placeholder="Cycle length, flow, dysmenorrhea, clots..."
                    className="clinic-input px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">
                    Obstetric History
                  </label>
                  <input
                    type="text"
                    value={caseFields.obstetricHistory}
                    onChange={(e) => updateCaseField('obstetricHistory', e.target.value)}
                    placeholder="G / P / L / A details"
                    className="clinic-input px-3 py-2"
                  />
                </div>
              </div>
            </div>
          </CollapsibleSection>

          {/* SECTION D: MENTALS & EXAMINATION */}
          <CollapsibleSection
            title="Section D — Mentals & Physical Examination"
            subtitle="Mental generals, general exam, tongue, weight, vitals, local/systemic & constitutional features"
            icon={Stethoscope}
            isOpen={openSections.D}
            onToggle={() => setOpenSections((p) => ({ ...p, D: !p.D }))}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-[#A2328B] mb-1">Mentals</label>
                <textarea
                  rows={3}
                  value={caseFields.mentals}
                  onChange={(e) => updateCaseField('mentals', e.target.value)}
                  placeholder="Nature, anger, weeping, consolation, fears, anxiety, grief, memory, intellect..."
                  className="clinic-input px-3 py-2 resize-y"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3D314A] mb-1">
                  General Examination
                </label>
                <input
                  type="text"
                  value={caseFields.generalExamination}
                  onChange={(e) => updateCaseField('generalExamination', e.target.value)}
                  placeholder="Build, pallor, icterus, clubbing, edema..."
                  className="clinic-input px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D314A] mb-1">Tongue</label>
                <input
                  type="text"
                  value={caseFields.tongue}
                  onChange={(e) => updateCaseField('tongue', e.target.value)}
                  placeholder="Clean / coated / mapped / indented / cracked..."
                  className="clinic-input px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D314A] mb-1">Weight</label>
                <input
                  type="text"
                  value={caseFields.weight}
                  onChange={(e) => updateCaseField('weight', e.target.value)}
                  placeholder="e.g., 56 kg"
                  className="clinic-input px-3 py-2"
                />
              </div>

              {/* Vital Data */}
              <div>
                <label className="block text-xs font-medium text-[#3D314A] mb-1">
                  Vital Data (BP / Pulse / RR)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={caseFields.vitalData.bp}
                    onChange={(e) => updateVital('bp', e.target.value)}
                    placeholder="BP"
                    className="clinic-input px-2.5 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={caseFields.vitalData.pulse}
                    onChange={(e) => updateVital('pulse', e.target.value)}
                    placeholder="Pulse"
                    className="clinic-input px-2.5 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={caseFields.vitalData.rr}
                    onChange={(e) => updateVital('rr', e.target.value)}
                    placeholder="RR"
                    className="clinic-input px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3D314A] mb-1">
                  Local Examination
                </label>
                <textarea
                  rows={2}
                  value={caseFields.localExamination}
                  onChange={(e) => updateCaseField('localExamination', e.target.value)}
                  placeholder="Skin lesions, joint swelling, throat, tenderness..."
                  className="clinic-input px-3 py-2 resize-y"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D314A] mb-1">
                  Systemic Examination
                </label>
                <textarea
                  rows={2}
                  value={caseFields.systemicExamination}
                  onChange={(e) => updateCaseField('systemicExamination', e.target.value)}
                  placeholder="RS, CVS, P/A, CNS findings..."
                  className="clinic-input px-3 py-2 resize-y"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#3D314A] mb-1">
                  Constitutional Features / Other Observations
                </label>
                <textarea
                  rows={2}
                  value={caseFields.constitutionalFeatures}
                  onChange={(e) => updateCaseField('constitutionalFeatures', e.target.value)}
                  placeholder="Body constitution, skin/hair/nails, gait, demeanor..."
                  className="clinic-input px-3 py-2 resize-y"
                />
              </div>
            </div>
          </CollapsibleSection>

          {/* SECTION E: CLINICAL DIAGNOSIS, CASE TOTALITY & TOP 5 HMM REMEDIES */}
          <section className="clinic-card overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-[#EFE3F2] bg-[#FCF9FD]/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl ig-gradient-bg text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Brain className="w-4.5 h-4.5" />
                </span>
                <div>
                  <h2 className="text-base sm:text-lg font-semibold font-serif-clinic text-[#231D2B]">
                    Section E — Diagnosis, Case Totality &amp; Top 5 HMM Remedies
                  </h2>
                  <p className="text-xs text-[#7A6B89]">
                    Differential diagnosis, Final Diagnosis column &amp; classical Homoeopathic Materia
                    Medica synthesis
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAnalyzeCase}
                disabled={isAnalyzing}
                className="ig-gradient-btn inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium shrink-0 cursor-pointer disabled:opacity-65"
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

            <div className="p-5 sm:p-6 space-y-5">
              {aiError && (
                <div className="p-3.5 rounded-lg bg-[#FEF2F4] border border-[#F6CCD4] text-xs text-[#B4384E] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{aiError}</span>
                </div>
              )}

              {/* 2-Column Clinical Diagnosis Block */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-7 p-4 rounded-xl bg-[#FCF9FD] border border-[#EFE3F2] space-y-2.5">
                  <h3 className="text-xs sm:text-sm font-semibold font-serif-clinic text-[#231D2B]">
                    Differential Diagnosis (Symptom-Based)
                  </h3>
                  {aiAnalysis?.differentialDiagnosis?.length > 0 ? (
                    <div className="space-y-2">
                      {aiAnalysis.differentialDiagnosis.map((ddx, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-lg bg-white border border-[#EFE3F2] flex items-start justify-between gap-2"
                        >
                          <div className="text-xs">
                            <span className="font-semibold text-[#231D2B]">
                              {idx + 1}. {ddx.condition}
                            </span>{' '}
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#FBF3FC] text-[#A2328B]">
                              {ddx.likelihood}
                            </span>
                            <p className="text-[11px] text-[#5D4E6B] mt-0.5">{ddx.rationale}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setFinalDiagnosis(ddx.condition)}
                            className="shrink-0 px-2 py-1 text-[11px] font-medium rounded border border-[#E5CDE9] bg-[#FBF3FC] text-[#A2328B] hover:bg-[#F3E2F7] cursor-pointer"
                          >
                            Set Final
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#7A6B89]">
                      Click <strong>Analyze Case Totality (HMM)</strong> to generate symptom-based
                      differential diagnoses.
                    </p>
                  )}
                </div>

                <div className="md:col-span-5 p-4 rounded-xl bg-white border-2 border-[#E5CDE9] space-y-2.5">
                  <label className="block text-xs sm:text-sm font-semibold font-serif-clinic text-[#231D2B]">
                    Final Diagnosis (Doctor&apos;s Column)
                  </label>
                  <textarea
                    rows={3}
                    value={finalDiagnosis}
                    onChange={(e) => setFinalDiagnosis(e.target.value)}
                    placeholder="Confirm or enter the Final Diagnosis..."
                    className="clinic-input px-3 py-2 text-xs sm:text-sm resize-y"
                  />
                  <button
                    type="button"
                    onClick={handleTailorAdviceToDiagnosis}
                    disabled={isTailoringAdvice || !finalDiagnosis.trim()}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E5CDE9] bg-[#FBF3FC] text-[#A2328B] hover:bg-[#F3E2F7] transition-colors cursor-pointer disabled:opacity-55"
                  >
                    {isTailoringAdvice ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Tailoring Advice...</span>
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

              {/* Synthesized Case Totality + Top 5 Remedies */}
              {aiAnalysis && !isAnalyzing && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-4 rounded-xl bg-[#FCF9FD] border border-[#EFE3F2] space-y-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A2328B]">
                        Mental Generals
                      </span>
                      <ul className="space-y-1 text-xs text-[#4F425C] list-disc pl-4">
                        {(aiAnalysis.totality?.mentalGenerals || []).map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="p-4 rounded-xl bg-[#FCF9FD] border border-[#EFE3F2] space-y-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A2328B]">
                        Physical Generals
                      </span>
                      <ul className="space-y-1 text-xs text-[#4F425C] list-disc pl-4">
                        {(aiAnalysis.totality?.physicalGenerals || []).map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="p-4 rounded-xl bg-[#FCF9FD] border border-[#EFE3F2] space-y-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A2328B]">
                        Characteristic Particulars
                      </span>
                      <ul className="space-y-1 text-xs text-[#4F425C] list-disc pl-4">
                        {(aiAnalysis.totality?.characteristicParticulars || []).map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold font-serif-clinic text-[#231D2B]">
                      Top 5 Indicated Homeopathic Remedies (HMM)
                    </h3>
                    {(aiAnalysis.topRemedies || []).map((rem, idx) => (
                      <div
                        key={`${rem.name}_${idx}`}
                        className="p-4 rounded-xl bg-white border border-[#EFE3F2] flex items-start gap-3.5"
                      >
                        <div className="w-8 h-8 rounded-lg ig-gradient-bg text-white font-semibold font-serif-clinic text-xs flex items-center justify-center shrink-0">
                          #{rem.rank || idx + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold font-serif-clinic text-[#231D2B]">
                                {rem.name}
                              </span>
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#FBF3FC] text-[#A2328B] border border-[#E5CDE9]">
                                {rem.potency || '30C'}
                              </span>
                              {rem.matchScore && (
                                <span className="text-[11px] font-medium text-[#2E7D5B]">
                                  {rem.matchScore}% Match
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => addSuggestedRemedyToRx(rem)}
                              className="ig-gradient-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add to Rx</span>
                            </button>
                          </div>
                          {rem.hmmReference && (
                            <p className="text-[11px] text-[#8E7D9E] italic mt-0.5">
                              {rem.hmmReference}
                            </p>
                          )}
                          <p className="text-xs text-[#4F425C] mt-2 leading-relaxed">
                            {rem.reasoning}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </section>

          {/* SECTION F: COLOR-CODED BOTTLE PRESCRIPTION, DIETARY & AUXILIARY MANAGEMENT & FEES */}
          <section className="clinic-card overflow-hidden">
            <div className="px-5 sm:px-6 py-4 ig-gradient-bg text-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <FileText className="w-4.5 h-4.5" />
                <div>
                  <h2 className="text-base sm:text-lg font-semibold font-serif-clinic">
                    Section F — Prescription (Color-Coded Bottles) &amp; Fees
                  </h2>
                  <p className="text-[11px] text-white/85">
                    Patient Copy shows bottle cap colors &amp; schedule only; Doctor&apos;s Copy keeps
                    exact remedies confidential
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={addPrescriptionRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white/18 hover:bg-white/28 text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Bottle / Remedy Row</span>
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {/* Bottle Rows */}
              <div className="space-y-3">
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
                            <span className="text-xs font-semibold text-[#A2328B]">
                              Rx #{idx + 1} · {bottleMeta.displayName}
                            </span>
                            <span className="block text-[10px] text-[#7A6B89]">
                              Patient sees &ldquo;{bottleMeta.displayName}&rdquo;; Doctor&apos;s Copy
                              records remedy below
                            </span>
                          </div>
                        </div>
                        {prescriptions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removePrescriptionRow(row.id)}
                            className="p-1.5 text-[#9A8BA8] hover:text-[#D6455D] hover:bg-[#FEF2F4] rounded-lg cursor-pointer"
                            title="Remove row"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                            Bottle Cap Color
                          </label>
                          <select
                            value={row.bottleColor}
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

                        <div className="sm:col-span-4">
                          <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                            Remedy Name (Doctor&apos;s Copy)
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
                            placeholder="3 pills, 2 times (Morning & Evening)"
                            className="clinic-input px-2.5 py-2 text-xs"
                          />
                        </div>

                        <div className="sm:col-span-3">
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

                        <div className="sm:col-span-4">
                          <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                            Patient Instruction
                          </label>
                          <input
                            type="text"
                            value={row.instructions}
                            onChange={(e) =>
                              updatePrescriptionRow(row.id, 'instructions', e.target.value)
                            }
                            placeholder="Empty stomach / dissolve on tongue"
                            className="clinic-input px-2.5 py-2 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Dietary & Auxiliary Management + Fees */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-4 border-t border-[#EFE3F2]">
                <div className="md:col-span-7 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-[#3D314A]">
                      Dietary &amp; Auxiliary Management
                    </label>
                    {finalDiagnosis.trim() && (
                      <button
                        type="button"
                        onClick={handleTailorAdviceToDiagnosis}
                        disabled={isTailoringAdvice}
                        className="text-[11px] font-medium text-[#A2328B] hover:underline cursor-pointer"
                      >
                        {isTailoringAdvice ? 'Updating...' : 'Refresh for Diagnosis'}
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={6}
                    value={regimenAdvice}
                    onChange={(e) => setRegimenAdvice(e.target.value)}
                    className="clinic-input px-3 py-2 text-xs sm:text-sm resize-y"
                  />
                </div>

                <div className="md:col-span-5 p-4 rounded-xl bg-[#FCF9FD] border border-[#EFE3F2] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#A2328B]">
                      Fee Receipt &amp; Follow-up
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#5D4E6B] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeFeeReceipt}
                        onChange={(e) => setIncludeFeeReceipt(e.target.checked)}
                        className="accent-[#C13584]"
                      />
                      <span>Include on Rx</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                        Consultation (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={fees.consultationFee}
                        onChange={(e) =>
                          setFees((p) => ({ ...p, consultationFee: e.target.value }))
                        }
                        className="clinic-input px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                        Medicine (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={fees.medicineFee}
                        onChange={(e) => setFees((p) => ({ ...p, medicineFee: e.target.value }))}
                        className="clinic-input px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                        Amount Paid (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={fees.amountPaid}
                        onChange={(e) => setFees((p) => ({ ...p, amountPaid: e.target.value }))}
                        className="clinic-input px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                        Payment Mode
                      </label>
                      <select
                        value={fees.paymentMode}
                        onChange={(e) => setFees((p) => ({ ...p, paymentMode: e.target.value }))}
                        className="clinic-input px-2.5 py-1.5 text-xs"
                      >
                        {PAYMENT_MODES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-white border border-[#EFE3F2] text-xs">
                    <span>
                      Total: <strong>₹{computedFees.total.toLocaleString('en-IN')}</strong>
                    </span>
                    <span
                      className={
                        computedFees.balanceDue > 0
                          ? 'text-[#D6455D] font-semibold'
                          : 'text-[#2E7D5B] font-semibold'
                      }
                    >
                      Balance: ₹{computedFees.balanceDue.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                      Next Follow-up Date
                    </label>
                    <input
                      type="date"
                      value={fees.nextFollowUp}
                      onChange={(e) => setFees((p) => ({ ...p, nextFollowUp: e.target.value }))}
                      className="clinic-input px-2.5 py-1.5 text-xs"
                    />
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
                  onClick={() =>
                    openWhatsAppPatientCopy(buildCurrentVisitPayload(), includeFeeReceipt, showToast)
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-white transition-colors cursor-pointer shadow-xs"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp Patient Copy</span>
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

          {/* SECTION G: FOLLOW-UP RECORD TABLE */}
          <section className="clinic-card overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-[#EFE3F2] bg-[#FCF9FD]/90 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl ig-gradient-bg text-white flex items-center justify-center shrink-0 shadow-xs">
                  <ClipboardCheck className="w-4.5 h-4.5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-semibold font-serif-clinic text-[#231D2B]">
                    Section G — Follow-Up Record Table
                  </h2>
                  <p className="text-xs text-[#7A6B89]">
                    Track visit-by-visit progress, symptoms change, vitals, and dispensed remedies
                    for this patient
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={addFollowUpRow}
                className="ig-gradient-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Follow-Up Entry</span>
              </button>
            </div>

            <div className="p-5 sm:p-6">
              {(caseFields.followUps || []).length === 0 ? (
                <div className="py-7 px-4 rounded-xl border border-dashed border-[#E6D1EC] bg-[#FCF9FD]/60 text-center space-y-2">
                  <p className="text-xs sm:text-sm font-medium text-[#4F425C]">
                    No follow-up entries recorded for this case yet.
                  </p>
                  <p className="text-xs text-[#7A6B89]">
                    Click <strong className="text-[#231D2B]">Add Follow-Up Entry</strong> above to
                    log subsequent follow-up dates, symptom progress, and medicine updates.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[780px]">
                    <thead>
                      <tr className="bg-[#FCF9FD] border-b border-[#EFE3F2] text-[11px] font-semibold uppercase tracking-wider text-[#6E5E7E]">
                        <th className="py-2.5 px-3 w-36">Follow-Up Date</th>
                        <th className="py-2.5 px-3 w-36">Progress Status</th>
                        <th className="py-2.5 px-3">Symptoms / Improvement Notes</th>
                        <th className="py-2.5 px-3">Vitals / Observations</th>
                        <th className="py-2.5 px-3">Medicine / Bottle Given</th>
                        <th className="py-2.5 px-3 w-36">Next Follow-Up</th>
                        <th className="py-2.5 px-2 text-right w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F4EAF7] text-xs">
                      {(caseFields.followUps || []).map((row) => (
                        <tr key={row.id} className="align-top">
                          <td className="py-2.5 px-2">
                            <input
                              type="date"
                              value={row.date}
                              onChange={(e) => updateFollowUpRow(row.id, 'date', e.target.value)}
                              className="clinic-input px-2 py-1.5 text-xs"
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <select
                              value={row.status}
                              onChange={(e) => updateFollowUpRow(row.id, 'status', e.target.value)}
                              className="clinic-input px-2 py-1.5 text-xs"
                            >
                              <option value="Much Better">Much Better</option>
                              <option value="Better">Better</option>
                              <option value="Status Quo">Status Quo</option>
                              <option value="Worse">Worse</option>
                              <option value="New Complaint">New Complaint</option>
                            </select>
                          </td>
                          <td className="py-2.5 px-2">
                            <textarea
                              rows={2}
                              value={row.complaintsProgress}
                              onChange={(e) =>
                                updateFollowUpRow(row.id, 'complaintsProgress', e.target.value)
                              }
                              placeholder="Headache frequency reduced by 50%, acidity better..."
                              className="clinic-input px-2.5 py-1.5 text-xs resize-y"
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <textarea
                              rows={2}
                              value={row.clinicalNotes}
                              onChange={(e) =>
                                updateFollowUpRow(row.id, 'clinicalNotes', e.target.value)
                              }
                              placeholder="BP, Weight, Tongue, Sleep..."
                              className="clinic-input px-2.5 py-1.5 text-xs resize-y"
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <textarea
                              rows={2}
                              value={row.medicineGiven}
                              onChange={(e) =>
                                updateFollowUpRow(row.id, 'medicineGiven', e.target.value)
                              }
                              placeholder="Red Cap: Nat Mur 200C / SL..."
                              className="clinic-input px-2.5 py-1.5 text-xs resize-y"
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="date"
                              value={row.nextFollowUp}
                              onChange={(e) =>
                                updateFollowUpRow(row.id, 'nextFollowUp', e.target.value)
                              }
                              className="clinic-input px-2 py-1.5 text-xs"
                            />
                          </td>
                          <td className="py-2.5 px-2 text-right">
                            <button
                              type="button"
                              onClick={() => removeFollowUpRow(row.id)}
                              className="p-1.5 text-[#9A8BA8] hover:text-[#D6455D] hover:bg-[#FEF2F4] rounded-lg transition-colors cursor-pointer"
                              title="Remove follow-up entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </main>
      )}

      {/* ====================================================================
          TAB 2: ACUTE CASE SHEET & THEORY OF ACUTES CHART
         ==================================================================== */}
      {activeTab === 'acute-case' && (
        <main className="max-w-5xl mx-auto px-4 sm:px-6 py-7 space-y-6 no-print">
          {/* Quick Acute Case Banner */}
          <div className="clinic-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 bg-[#FCF9FD]">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl ig-gradient-bg text-white flex items-center justify-center shrink-0 shadow-xs">
                <Zap className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-base sm:text-lg font-semibold font-serif-clinic text-[#231D2B]">
                  Acute Case Sheet &amp; Theory of Acutes Analysis
                </h2>
                <p className="text-xs text-[#7A6B89]">
                  Rapid acute case taking integrated with the Flow Chart of Acutes &amp; full Case
                  Totality analysis
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLoadSampleAcuteCase}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E5CDE9] bg-white text-[#A2328B] hover:bg-[#FBF3FC] transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Load Sample Acute Case</span>
            </button>
          </div>

          {/* 1. ACUTE PRELIMINARY & PRESENTING SYMPTOMS */}
          <section className="clinic-card overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-[#EFE3F2] bg-[#FCF9FD]/85 flex items-center gap-3">
              <span className="w-8 h-8 rounded-lg ig-gradient-bg text-white flex items-center justify-center shrink-0">
                <User className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-sm sm:text-base font-semibold font-serif-clinic text-[#231D2B]">
                  1. Acute Patient Details &amp; Case Taking
                </h3>
                <p className="text-xs text-[#7A6B89]">
                  Record onset, causation, fever/vitals, modalities, thirst, thermals &amp; acute
                  mental state
                </p>
              </div>
            </div>

            <div className="px-5 sm:px-6 py-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pb-3 border-b border-[#F4EAF7]">
                <div>
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">
                    Patient Name
                  </label>
                  <input
                    type="text"
                    value={acuteCase.preliminary.name}
                    onChange={(e) => updateAcutePreliminary('name', e.target.value)}
                    placeholder="Full name"
                    className="clinic-input px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">
                    Age &amp; Sex
                  </label>
                  <input
                    type="text"
                    value={acuteCase.preliminary.ageSex}
                    onChange={(e) => updateAcutePreliminary('ageSex', e.target.value)}
                    placeholder="e.g., 9 yrs / Male"
                    className="clinic-input px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">Phone No</label>
                  <input
                    type="tel"
                    value={acuteCase.preliminary.phone}
                    onChange={(e) => updateAcutePreliminary('phone', e.target.value)}
                    placeholder="+91 98XXX XXXXX"
                    className="clinic-input px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">
                    Date &amp; Time
                  </label>
                  <input
                    type="datetime-local"
                    value={acuteCase.preliminary.dateTime}
                    onChange={(e) => updateAcutePreliminary('dateTime', e.target.value)}
                    className="clinic-input px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">
                    Acute Chief Complaint &amp; Presenting Symptoms
                  </label>
                  <textarea
                    rows={2}
                    value={acuteCase.acuteComplaint}
                    onChange={(e) => updateAcuteField('acuteComplaint', e.target.value)}
                    placeholder="Fever, cough, diarrhea, acute pain, vomiting, location & sensation..."
                    className="clinic-input px-3 py-2 resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">
                    Onset &amp; Duration
                  </label>
                  <input
                    type="text"
                    value={acuteCase.onsetDuration}
                    onChange={(e) => updateAcuteField('onsetDuration', e.target.value)}
                    placeholder="Sudden / gradual, hours or days ago..."
                    className="clinic-input px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">
                    Causation / Ailments From
                  </label>
                  <input
                    type="text"
                    value={acuteCase.causation}
                    onChange={(e) => updateAcuteField('causation', e.target.value)}
                    placeholder="Getting wet, cold wind, food poisoning, fright..."
                    className="clinic-input px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">
                    Fever / Vitals / Temp
                  </label>
                  <input
                    type="text"
                    value={acuteCase.feverVitals}
                    onChange={(e) => updateAcuteField('feverVitals', e.target.value)}
                    placeholder="Temp °F, Pulse, RR, BP, SpO2..."
                    className="clinic-input px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">
                    Modalities (Aggravation &amp; Amelioration)
                  </label>
                  <input
                    type="text"
                    value={acuteCase.modalities}
                    onChange={(e) => updateAcuteField('modalities', e.target.value)}
                    placeholder="Worse/better from motion, heat, cold, time..."
                    className="clinic-input px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">
                    Acute Thermal State
                  </label>
                  <input
                    type="text"
                    value={acuteCase.thermalDetails}
                    onChange={(e) => updateAcuteField('thermalDetails', e.target.value)}
                    placeholder="Chilly / Hot, covering, fanning, chills..."
                    className="clinic-input px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">
                    Acute Thirst
                  </label>
                  <input
                    type="text"
                    value={acuteCase.thirstDetails}
                    onChange={(e) => updateAcuteField('thirstDetails', e.target.value)}
                    placeholder="Thirstless / Thirsty (small sips or large cold water)..."
                    className="clinic-input px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">
                    Acute Mental State &amp; Activity Change
                  </label>
                  <textarea
                    rows={2}
                    value={acuteCase.mentalState}
                    onChange={(e) => updateAcuteField('mentalState', e.target.value)}
                    placeholder="Dull/drowsy, restless, anxious, irritable, loquacious, clings..."
                    className="clinic-input px-3 py-2 resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D314A] mb-1">
                    Concomitants &amp; Examination Notes
                  </label>
                  <textarea
                    rows={2}
                    value={acuteCase.concomitants}
                    onChange={(e) => updateAcuteField('concomitants', e.target.value)}
                    placeholder="Tongue, throat, chest, sweat, associated symptoms..."
                    className="clinic-input px-3 py-2 resize-y"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 2. THEORY OF ACUTES — INTERACTIVE FLOW CHART */}
          <TheoryOfAcutesChartView
            selection={acuteCase.chartSelection}
            onChangeSelection={(chartSelection) => updateAcuteField('chartSelection', chartSelection)}
            onAddChartRemedy={(rem) => addRemedyToAcuteRx(rem.name, '30C')}
            showFullChart={showFullAcuteChart}
            onToggleFullChart={() => setShowFullAcuteChart((prev) => !prev)}
          />

          {/* 3. ACUTE CASE TOTALITY & HMM ANALYSIS */}
          <section className="clinic-card overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-[#EFE3F2] bg-[#FCF9FD]/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl ig-gradient-bg text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Brain className="w-4.5 h-4.5" />
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-semibold font-serif-clinic text-[#231D2B]">
                    3. Acute Case Analysis (According to Totality + Chart)
                  </h3>
                  <p className="text-xs text-[#7A6B89]">
                    Integrates full Acute Case Totality with the selected Theory of Acutes branch
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAnalyzeAcuteCase}
                disabled={isAnalyzingAcute}
                className="ig-gradient-btn inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium shrink-0 cursor-pointer disabled:opacity-65"
              >
                {isAnalyzingAcute ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Analyzing Acute Totality...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Analyze Acute Totality</span>
                  </>
                )}
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {acuteAiError && (
                <div className="p-3.5 rounded-lg bg-[#FEF2F4] border border-[#F6CCD4] text-xs text-[#B4384E] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{acuteAiError}</span>
                </div>
              )}

              {/* Acute Diagnosis */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-7 p-4 rounded-xl bg-[#FCF9FD] border border-[#EFE3F2] space-y-2.5">
                  <h4 className="text-xs sm:text-sm font-semibold font-serif-clinic text-[#231D2B]">
                    Acute Differential Diagnosis
                  </h4>
                  {acuteAiAnalysis?.differentialDiagnosis?.length > 0 ? (
                    <div className="space-y-2">
                      {acuteAiAnalysis.differentialDiagnosis.map((ddx, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-lg bg-white border border-[#EFE3F2] flex items-start justify-between gap-2"
                        >
                          <div className="text-xs">
                            <span className="font-semibold text-[#231D2B]">
                              {idx + 1}. {ddx.condition}
                            </span>{' '}
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#FBF3FC] text-[#A2328B]">
                              {ddx.likelihood}
                            </span>
                            <p className="text-[11px] text-[#5D4E6B] mt-0.5">{ddx.rationale}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setAcuteFinalDiagnosis(ddx.condition)}
                            className="shrink-0 px-2 py-1 text-[11px] font-medium rounded border border-[#E5CDE9] bg-[#FBF3FC] text-[#A2328B] cursor-pointer"
                          >
                            Set Final
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#7A6B89]">
                      Run <strong>Analyze Acute Totality</strong> to generate acute differentials.
                    </p>
                  )}
                </div>

                <div className="md:col-span-5 p-4 rounded-xl bg-white border-2 border-[#E5CDE9] space-y-2">
                  <label className="block text-xs sm:text-sm font-semibold font-serif-clinic text-[#231D2B]">
                    Acute Final Diagnosis
                  </label>
                  <textarea
                    rows={3}
                    value={acuteFinalDiagnosis}
                    onChange={(e) => setAcuteFinalDiagnosis(e.target.value)}
                    placeholder="e.g., Acute Viral Febrile Illness / Acute URI..."
                    className="clinic-input px-3 py-2 text-xs sm:text-sm resize-y"
                  />
                </div>
              </div>

              {acuteAiAnalysis && !isAnalyzingAcute && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-4 rounded-xl bg-[#FCF9FD] border border-[#EFE3F2] space-y-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A2328B]">
                        Activity &amp; Mental State
                      </span>
                      <ul className="space-y-1 text-xs text-[#4F425C] list-disc pl-4">
                        {(acuteAiAnalysis.totality?.activityAndMentals || []).map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="p-4 rounded-xl bg-[#FCF9FD] border border-[#EFE3F2] space-y-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A2328B]">
                        Thermal &amp; Thirst Generals
                      </span>
                      <ul className="space-y-1 text-xs text-[#4F425C] list-disc pl-4">
                        {(acuteAiAnalysis.totality?.thermalAndThirstGenerals || []).map(
                          (item, i) => (
                            <li key={i}>{item}</li>
                          )
                        )}
                      </ul>
                    </div>
                    <div className="p-4 rounded-xl bg-[#FCF9FD] border border-[#EFE3F2] space-y-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A2328B]">
                        Acute Particulars &amp; Modalities
                      </span>
                      <ul className="space-y-1 text-xs text-[#4F425C] list-disc pl-4">
                        {(acuteAiAnalysis.totality?.acuteParticularsAndModalities || []).map(
                          (item, i) => (
                            <li key={i}>{item}</li>
                          )
                        )}
                      </ul>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h4 className="text-sm font-semibold font-serif-clinic text-[#231D2B]">
                      Top 5 Indicated Acute Remedies (Totality + Flow Chart)
                    </h4>
                    {(acuteAiAnalysis.topRemedies || []).map((rem, idx) => (
                      <div
                        key={`${rem.name}_${idx}`}
                        className="p-4 rounded-xl bg-white border border-[#EFE3F2] flex items-start gap-3.5"
                      >
                        <div className="w-8 h-8 rounded-lg ig-gradient-bg text-white font-semibold font-serif-clinic text-xs flex items-center justify-center shrink-0">
                          #{rem.rank || idx + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold font-serif-clinic text-[#231D2B]">
                                {rem.name}
                              </span>
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#FBF3FC] text-[#A2328B] border border-[#E5CDE9]">
                                {rem.potency || '30C'}
                              </span>
                              {rem.inAcuteChart && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EEF7F2] text-[#2E7D5B] border border-[#C4E4D5]">
                                  Matches Acute Chart
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => addRemedyToAcuteRx(rem.name, rem.potency || '30C')}
                              className="ig-gradient-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add to Acute Rx</span>
                            </button>
                          </div>
                          {rem.hmmReference && (
                            <p className="text-[11px] text-[#8E7D9E] italic mt-0.5">
                              {rem.hmmReference}
                            </p>
                          )}
                          <p className="text-xs text-[#4F425C] mt-2 leading-relaxed">
                            {rem.reasoning}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </section>

          {/* 4. ACUTE PRESCRIPTION, FEES & ACTIONS */}
          <section className="clinic-card overflow-hidden">
            <div className="px-5 sm:px-6 py-4 ig-gradient-bg text-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <FileText className="w-4.5 h-4.5" />
                <h3 className="text-base sm:text-lg font-semibold font-serif-clinic">
                  4. Acute Prescription (Color-Coded Bottles) &amp; Fees
                </h3>
              </div>
              <button
                type="button"
                onClick={addAcutePrescriptionRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white/18 hover:bg-white/28 text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Bottle Row</span>
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              <div className="space-y-3">
                {acutePrescriptions.map((row, idx) => {
                  const bottleMeta = getBottleMeta(row.bottleColor);
                  return (
                    <div
                      key={row.id}
                      className="p-4 rounded-xl bg-[#FCF9FD] border border-[#EFE3F2] space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <BottleCapIcon color={row.bottleColor} size={28} />
                          <span className="text-xs font-semibold text-[#A2328B]">
                            Acute Rx #{idx + 1} · {bottleMeta.displayName}
                          </span>
                        </div>
                        {acutePrescriptions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeAcutePrescriptionRow(row.id)}
                            className="text-xs text-[#9A8BA8] hover:text-[#D6455D] cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                            Bottle Cap Color
                          </label>
                          <select
                            value={row.bottleColor}
                            onChange={(e) =>
                              updateAcutePrescriptionRow(row.id, 'bottleColor', e.target.value)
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
                        <div className="sm:col-span-4">
                          <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                            Remedy Name (Doctor&apos;s Copy)
                          </label>
                          <input
                            type="text"
                            value={row.remedyName}
                            onChange={(e) =>
                              updateAcutePrescriptionRow(row.id, 'remedyName', e.target.value)
                            }
                            placeholder="e.g., Gelsemium"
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
                              updateAcutePrescriptionRow(row.id, 'potency', e.target.value)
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
                            Duration
                          </label>
                          <input
                            type="text"
                            value={row.duration}
                            onChange={(e) =>
                              updateAcutePrescriptionRow(row.id, 'duration', e.target.value)
                            }
                            placeholder="3 days"
                            className="clinic-input px-2.5 py-2 text-xs"
                          />
                        </div>
                        <div className="sm:col-span-6">
                          <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                            Dosage &amp; Timing
                          </label>
                          <input
                            type="text"
                            value={row.dosage}
                            onChange={(e) =>
                              updateAcutePrescriptionRow(row.id, 'dosage', e.target.value)
                            }
                            placeholder="3 pills, every 3 hours"
                            className="clinic-input px-2.5 py-2 text-xs"
                          />
                        </div>
                        <div className="sm:col-span-6">
                          <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                            Patient Note
                          </label>
                          <input
                            type="text"
                            value={row.instructions}
                            onChange={(e) =>
                              updateAcutePrescriptionRow(row.id, 'instructions', e.target.value)
                            }
                            placeholder="Empty stomach / Stop when fever settles"
                            className="clinic-input px-2.5 py-2 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-3 border-t border-[#EFE3F2]">
                <div className="md:col-span-8">
                  <label className="block text-xs font-semibold text-[#3D314A] mb-1">
                    Dietary &amp; Auxiliary Management
                  </label>
                  <textarea
                    rows={4}
                    value={acuteRegimenAdvice}
                    onChange={(e) => setAcuteRegimenAdvice(e.target.value)}
                    className="clinic-input px-3 py-2 text-xs sm:text-sm resize-y"
                  />
                </div>
                <div className="md:col-span-4 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#3D314A] mb-1">
                      Next Follow-up Date
                    </label>
                    <input
                      type="date"
                      value={acuteFees.nextFollowUp}
                      onChange={(e) =>
                        setAcuteFees((prev) => ({ ...prev, nextFollowUp: e.target.value }))
                      }
                      className="clinic-input px-3 py-2"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                        Consult (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={acuteFees.consultationFee}
                        onChange={(e) =>
                          setAcuteFees((prev) => ({ ...prev, consultationFee: e.target.value }))
                        }
                        className="clinic-input px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                        Medicine (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={acuteFees.medicineFee}
                        onChange={(e) =>
                          setAcuteFees((prev) => ({ ...prev, medicineFee: e.target.value }))
                        }
                        className="clinic-input px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                        Paid (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={acuteFees.amountPaid}
                        onChange={(e) =>
                          setAcuteFees((prev) => ({ ...prev, amountPaid: e.target.value }))
                        }
                        className="clinic-input px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#6E5E7E] mb-1">
                        Mode
                      </label>
                      <select
                        value={acuteFees.paymentMode}
                        onChange={(e) =>
                          setAcuteFees((prev) => ({ ...prev, paymentMode: e.target.value }))
                        }
                        className="clinic-input px-2.5 py-1.5 text-xs"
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
              </div>

              <div className="pt-4 flex flex-wrap items-center justify-end gap-3 border-t border-[#F4EAF7]">
                <button
                  type="button"
                  onClick={handleSaveAcuteVisit}
                  disabled={isSavingVisit}
                  className="ig-gradient-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg cursor-pointer disabled:opacity-65"
                >
                  <Save className="w-4 h-4" />
                  <span>{editingAcuteVisitId ? 'Update Acute Visit' : 'Save Acute Visit'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    openWhatsAppPatientCopy(
                      buildCurrentAcuteVisitPayload(),
                      includeFeeReceipt,
                      showToast
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-white transition-colors cursor-pointer shadow-xs"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp Patient Copy</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenPreview(buildCurrentAcuteVisitPayload())}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-[#E5CDE9] bg-[#FBF3FC] text-[#A2328B] hover:bg-[#F4E4F8] transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Preview &amp; Print Rx</span>
                </button>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* ====================================================================
          TAB 3: PATIENT HISTORY & FEES LEDGER
         ==================================================================== */}
      {activeTab === 'history' && (
        <main className="max-w-5xl mx-auto px-4 sm:px-6 py-7 space-y-6 no-print">
          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Visits', value: ledgerKpis.visits, icon: Calendar, isCurrency: false },
              {
                label: 'Total Billed',
                value: ledgerKpis.totalBilled,
                icon: IndianRupee,
                isCurrency: true
              },
              {
                label: 'Total Collected',
                value: ledgerKpis.totalCollected,
                icon: CheckCircle2,
                isCurrency: true
              },
              {
                label: 'Pending Balance',
                value: ledgerKpis.totalPending,
                icon: AlertCircle,
                isCurrency: true
              }
            ].map((kpi) => (
              <div key={kpi.label} className="clinic-card p-4 flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-[#FBF3FC] border border-[#EFE3F2] text-[#A2328B] flex items-center justify-center shrink-0">
                  <kpi.icon className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[#7A6B89]">{kpi.label}</div>
                  <div className="text-lg font-bold font-serif-clinic text-[#231D2B]">
                    {kpi.isCurrency ? `₹${kpi.value.toLocaleString('en-IN')}` : kpi.value}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Search & Table */}
          <section className="clinic-card overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[#EFE3F2] flex flex-wrap items-center justify-between gap-3 bg-[#FCF9FD]">
              <h2 className="text-base sm:text-lg font-semibold font-serif-clinic text-[#231D2B]">
                Saved Patient Records &amp; Fee Ledger
              </h2>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[#9A8BA8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search patient, phone, diagnosis, remedy..."
                  className="clinic-input pl-9 pr-3 py-2 text-xs"
                />
              </div>
            </div>

            {filteredVisits.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#7A6B89]">
                No saved patient visits found. Save a case sheet to see it here.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[820px]">
                  <thead>
                    <tr className="bg-[#FCF9FD] border-b border-[#EFE3F2] text-[11px] font-semibold uppercase tracking-wider text-[#6E5E7E]">
                      <th className="py-3 px-4">Patient</th>
                      <th className="py-3 px-4">Date &amp; Diagnosis</th>
                      <th className="py-3 px-4">Dispensed Bottles</th>
                      <th className="py-3 px-4">Fees</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F4EAF7] text-xs">
                    {filteredVisits.map((visit) => {
                      const due = Number(visit.fees?.balanceDue || 0);
                      return (
                        <tr key={visit.id} className="hover:bg-[#FCF9FD]/70 align-top">
                          <td className="py-3.5 px-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-[#231D2B]">
                                {visit.preliminary?.name || 'Unnamed Patient'}
                              </span>
                              {visit.caseFields?.caseType === 'acute' && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#FFF3E0] text-[#D97706] border border-[#FDE68A]">
                                  Acute
                                </span>
                              )}
                              {(visit.caseFields?.followUps || []).length > 0 && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#EEF7F2] text-[#2E7D5B] border border-[#C4E4D5]">
                                  {visit.caseFields.followUps.length} F/U
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#6E5E7E] flex items-center gap-1 mt-0.5">
                              <Phone className="w-3 h-3 text-[#9A8BA8]" />
                              <span>{visit.preliminary?.phone || '—'}</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="text-[#4F425C] font-medium">
                              {formatDisplayDateTime(visit.preliminary?.dateTime || visit.savedAt)}
                            </div>
                            {visit.finalDiagnosis && (
                              <div className="text-[11px] text-[#A2328B] font-medium mt-0.5">
                                {visit.finalDiagnosis}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="flex flex-wrap gap-1.5">
                              {(visit.prescriptions || []).length > 0 ? (
                                visit.prescriptions.map((rx, i) => {
                                  const meta = getBottleMeta(rx.bottleColor);
                                  return (
                                    <span
                                      key={rx.id || i}
                                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white border border-[#E5CDE9] text-[11px]"
                                    >
                                      <span
                                        className="w-2.5 h-2.5 rounded-full shrink-0"
                                        style={{
                                          backgroundColor: meta.hex,
                                          border: `1px solid ${meta.border}`
                                        }}
                                      />
                                      <span className="font-medium text-[#231D2B]">
                                        {meta.id.replace(' Cap', '')}:{' '}
                                        {rx.remedyName || 'Medicine'}{' '}
                                        {rx.potency ? rx.potency : ''}
                                      </span>
                                    </span>
                                  );
                                })
                              ) : (
                                <span className="text-[#9A8BA8]">—</span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-semibold text-[#231D2B]">
                              ₹{Number(visit.fees?.amountPaid || 0).toLocaleString('en-IN')} / ₹
                              {Number(visit.fees?.total || 0).toLocaleString('en-IN')}
                            </div>
                            <div
                              className={`text-[10px] font-semibold mt-0.5 ${
                                due > 0 ? 'text-[#D6455D]' : 'text-[#2E7D5B]'
                              }`}
                            >
                              {due > 0 ? `Due ₹${due.toLocaleString('en-IN')}` : 'Paid'} ·{' '}
                              {visit.fees?.paymentMode || 'Cash'}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleEditVisit(visit)}
                                className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#EFE3F2] bg-white text-[#4F425C] hover:bg-[#FCF9FD] cursor-pointer"
                              >
                                Edit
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
                                onClick={() => openWhatsAppPatientCopy(visit, true, showToast)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-white transition-colors cursor-pointer"
                                title="Send Patient Copy via WhatsApp"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>WhatsApp</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setVisitPendingDelete(visit)}
                                className="p-1.5 text-[#9A8BA8] hover:text-[#D6455D] hover:bg-[#FEF2F4] rounded-lg cursor-pointer"
                                title="Delete record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </main>
      )}

      {/* ====================================================================
          DUAL-COPY PRESCRIPTION PREVIEW & PRINT MODAL
         ==================================================================== */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto print-only-container">
          <div className="w-full max-w-3xl bg-[#FAF6FB] rounded-2xl overflow-hidden shadow-2xl border border-[#E5CDE9] my-auto">
            {/* Modal Controls Bar (Hidden in Print) */}
            <div className="px-4 sm:px-6 py-3.5 ig-gradient-bg text-white flex flex-wrap items-center justify-between gap-3 no-print">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'patient', label: 'Patient Copy' },
                  { id: 'doctor', label: "Doctor's Copy" },
                  { id: 'both', label: 'Both Copies (Print Together)' }
                ].map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setPrintCopyMode(mode.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      printCopyMode === mode.id
                        ? 'bg-white text-[#A2328B]'
                        : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    openWhatsAppPatientCopy(activePrintData, includeFeeReceipt, showToast)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-[#25D366] hover:bg-[#1EBE5D] text-white transition-colors cursor-pointer"
                  title="Send Patient Copy via WhatsApp"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp Patient Copy</span>
                </button>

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
                  className="p-1.5 rounded-md bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                  title="Close preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Printable Area */}
            <div className="p-4 sm:p-6 space-y-6 max-h-[80vh] overflow-y-auto print-only-container">
              {(printCopyMode === 'patient' || printCopyMode === 'both') && (
                <PrescriptionCopySheet
                  visitData={activePrintData}
                  copyType="patient"
                  includeFeeReceipt={includeFeeReceipt}
                />
              )}

              {(printCopyMode === 'doctor' || printCopyMode === 'both') && (
                <div className={printCopyMode === 'both' ? 'print-page-break' : ''}>
                  <PrescriptionCopySheet
                    visitData={activePrintData}
                    copyType="doctor"
                    includeFeeReceipt={includeFeeReceipt}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          CLEAR FORM CONFIRMATION MODAL
         ==================================================================== */}
      {showClearModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 no-print">
          <div className="w-full max-w-sm clinic-card p-6 space-y-4">
            <h3 className="text-base font-bold font-serif-clinic text-[#231D2B]">
              Start a Fresh Blank {activeTab === 'acute-case' ? 'Acute Case' : 'Case Sheet'}?
            </h3>
            <p className="text-xs text-[#6E5E7E]">
              Any unsaved entries on the current form will be cleared. Saved records in Patient
              History are safe.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowClearModal(false)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#EFE3F2] text-[#4F425C] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmClearForm}
                className="ig-gradient-btn px-4 py-2 text-xs font-medium rounded-lg cursor-pointer"
              >
                Yes, Start Fresh
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          DELETE VISIT CONFIRMATION MODAL
         ==================================================================== */}
      {visitPendingDelete && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 no-print">
          <div className="w-full max-w-sm clinic-card p-6 space-y-4">
            <h3 className="text-base font-bold font-serif-clinic text-[#231D2B]">
              Delete Patient Record?
            </h3>
            <p className="text-xs text-[#6E5E7E]">
              Are you sure you want to permanently remove the saved record for{' '}
              <strong className="text-[#231D2B]">
                {visitPendingDelete.preliminary?.name || 'this patient'}
              </strong>
              ?
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setVisitPendingDelete(null)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#EFE3F2] text-[#4F425C] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteVisit}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#D6455D] hover:bg-[#B4384E] text-white cursor-pointer"
              >
                Delete Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          FLOATING TOAST NOTIFICATION
         ==================================================================== */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 no-print">
          <div
            className={`px-4 py-2.5 rounded-xl shadow-lg text-xs font-medium flex items-center gap-2 border ${
              toast.type === 'error'
                ? 'bg-[#FEF2F4] text-[#B4384E] border-[#F6CCD4]'
                : 'bg-[#231D2B] text-white border-[#3D314A]'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <Check className="w-4 h-4 shrink-0 text-[#4ADE80]" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}