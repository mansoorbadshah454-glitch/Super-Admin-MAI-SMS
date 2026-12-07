export const VISIT_RESPONSES = [
    { id: 'interested', label: 'Interested', emoji: '👍', bg: '#ECFDF5', color: '#047857', border: '#A7F3D0' },
    { id: 'demo_needed', label: 'Demo Needed', emoji: '💻', bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE' },
    { id: 'callback', label: 'Call Back Later', emoji: '📞', bg: '#FEFCE8', color: '#A16207', border: '#FDE047' },
    { id: 'pending', label: 'Decision Pending', emoji: '⏳', bg: '#F5F3FF', color: '#6D28D9', border: '#DDD6FE' },
    { id: 'busy', label: 'Principal Busy', emoji: '🏃', bg: '#FFF7ED', color: '#C2410C', border: '#FED7AA' },
    { id: 'not_interested', label: 'Not Interested', emoji: '👎', bg: '#FEF2F2', color: '#B91C1C', border: '#FECACA' }
];

export const MEETING_TYPES = [
    { id: 'in_person', label: 'In-Person Visit', emoji: '🏫' },
    { id: 'live_demo', label: 'Live Demo', emoji: '💻' },
    { id: 'phone_call', label: 'Phone Call', emoji: '📞' },
    { id: 'whatsapp', label: 'WhatsApp Follow-up', emoji: '💬' },
    { id: 'decision_meeting', label: 'Final Decision', emoji: '🤝' }
];

export const PROBLEM_TAGS = [
    'Price / Budget Issue',
    'Already Using Software',
    'Owner Not Available',
    'Board Approval Needed',
    'Staff Tech Fear',
    'Internet / Device Issue',
    'Wants Custom Feature'
];

export const PIPELINE_STAGES = [
    { id: 'new_visit', label: 'New Visit', emoji: '🆕', color: '#475569', bg: '#F1F5F9', border: '#CBD5E1' },
    { id: 'follow_up', label: 'Follow-Up', emoji: '🔄', color: '#B45309', bg: '#FFFBEB', border: '#FDE68A' },
    { id: 'demo_scheduled', label: 'Demo / Hot', emoji: '🔥', color: '#1D4ED8', bg: '#EFF6FF', border: '#BFDBFE' },
    { id: 'account_created', label: 'Account Created', emoji: '🏫', color: '#6D28D9', bg: '#F5F3FF', border: '#DDD6FE' },
    { id: 'trial_active', label: 'Trial Active', emoji: '🧪', color: '#0E7490', bg: '#ECFEFF', border: '#A5F3FC' },
    { id: 'onboarded', label: 'Onboarded', emoji: '🎉', color: '#047857', bg: '#ECFDF5', border: '#A7F3D0' },
    { id: 'lost', label: 'Lost / Closed', emoji: '❌', color: '#B91C1C', bg: '#FEF2F2', border: '#FECACA' }
];

export const getChanceMeta = (chance = 0) => {
    const val = Math.max(0, Math.min(100, Number(chance) || 0));
    if (val >= 85) return { label: 'Ready to Close', emoji: '🚀', color: '#6D28D9', bg: '#F5F3FF', border: '#C4B5FD', bar: '#7C3AED' };
    if (val >= 65) return { label: 'Hot Lead', emoji: '🔥', color: '#047857', bg: '#ECFDF5', border: '#6EE7B7', bar: '#10B981' };
    if (val >= 35) return { label: 'Warm', emoji: '🌤️', color: '#B45309', bg: '#FFFBEB', border: '#FCD34D', bar: '#F59E0B' };
    return { label: 'Cold', emoji: '🧊', color: '#B91C1C', bg: '#FEF2F2', border: '#FCA5A5', bar: '#EF4444' };
};

export const getResponseMeta = (id) =>
    VISIT_RESPONSES.find((r) => r.id === id) || VISIT_RESPONSES[0];

export const getMeetingTypeMeta = (id) =>
    MEETING_TYPES.find((m) => m.id === id) || MEETING_TYPES[0];

export const getStageMeta = (id) =>
    PIPELINE_STAGES.find((s) => s.id === id) || PIPELINE_STAGES[0];

export const getLocalDateKey = (date = new Date()) => {
    const d = date instanceof Date ? date : new Date(date);
    if (isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

export const addDaysKey = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return getLocalDateKey(d);
};

export const normalizePhone = (phone = '') => String(phone).replace(/[^0-9]/g, '');

export const buildWhatsAppUrl = (phone, principalName = '', schoolName = '') => {
    let digits = normalizePhone(phone);
    if (!digits) return '';
    if (digits.startsWith('03') && digits.length === 11) {
        digits = '92' + digits.slice(1);
    } else if (digits.startsWith('0') && digits.length >= 10) {
        digits = '92' + digits.slice(1);
    }
    const greeting = principalName ? `Assalam o Alaikum ${principalName}` : 'Assalam o Alaikum';
    const body = schoolName
        ? `${greeting}, MAI SMS team se baat kar raha hoon. Aapke school "${schoolName}" ke sath visit/meeting ke silsilay me rabta kiya hai.`
        : `${greeting}, MAI SMS team se baat kar raha hoon.`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(body)}`;
};

export const formatShortDate = (dateStr) => {
    if (!dateStr) return '';
    const today = getLocalDateKey();
    const tomorrow = addDaysKey(1);
    if (dateStr === today) return 'Today';
    if (dateStr === tomorrow) return 'Tomorrow';
    const parts = dateStr.split('-').map(Number);
    if (parts.length !== 3) return dateStr;
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
};

export const computeEffectiveStage = (visit, linkedSchool) => {
    if (linkedSchool) {
        if (linkedSchool.accountType === 'onboarded') return 'onboarded';
        if (linkedSchool.trialStartDate || linkedSchool.firstTrialStartedAt) {
            return 'trial_active';
        }
        return 'account_created';
    }
    if (visit.stage === 'account_created' || visit.stage === 'trial_active' || visit.stage === 'onboarded') {
        return visit.stage;
    }
    if (visit.response === 'not_interested' || visit.stage === 'lost') return 'lost';
    if (visit.response === 'demo_needed' || visit.nextMeetingType === 'live_demo' || (visit.onboardingChance || 0) >= 70) {
        return 'demo_scheduled';
    }
    if (visit.nextMeetingDate || (visit.history && visit.history.length > 1)) {
        return 'follow_up';
    }
    return visit.stage || 'new_visit';
};
