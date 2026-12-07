import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
    X, Save, School, User, Phone, MapPin, Calendar, Clock,
    AlertTriangle, MessageSquare, Sparkles, Loader2, Check
} from 'lucide-react';
import { db } from '../../firebase';
import { collection, doc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { useAdminAuth } from '../../contexts/AdminAuthContext';
import {
    VISIT_RESPONSES,
    MEETING_TYPES,
    PROBLEM_TAGS,
    getChanceMeta,
    addDaysKey,
    getLocalDateKey,
    normalizePhone
} from './visitConstants';

const DEDUP_WINDOW_MS = 15000;
const recentSubmissionMap = new Map();

const waitForWriteOrQueue = (writePromise) => {
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const timeoutMs = isOffline ? 120 : 1200;

    // Prevent unhandled rejection if the server write settles after drawer closes
    writePromise.catch((err) => {
        console.error('Background Firestore write failed:', err);
    });

    return new Promise((resolve, reject) => {
        let settled = false;
        const timer = setTimeout(() => {
            if (!settled) {
                settled = true;
                resolve({ queuedOffline: true });
            }
        }, timeoutMs);

        writePromise.then(
            () => {
                if (!settled) {
                    settled = true;
                    clearTimeout(timer);
                    resolve({ queuedOffline: false });
                }
            },
            (err) => {
                if (!settled) {
                    settled = true;
                    clearTimeout(timer);
                    reject(err);
                }
            }
        );
    });
};

const QuickVisitDrawer = ({ isOpen, onClose, existingVisit = null, allVisits = [], onSaved, onSwitchToExisting }) => {
    const { adminProfile, user } = useAdminAuth();
    const isEditing = Boolean(existingVisit);
    const submittingRef = useRef(false);

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const [schoolName, setSchoolName] = useState('');
    const [areaCity, setAreaCity] = useState('');
    const [principalName, setPrincipalName] = useState('');
    const [phonePrimary, setPhonePrimary] = useState('');
    const [phoneSecondary, setPhoneSecondary] = useState('');
    const [response, setResponse] = useState('interested');
    const [onboardingChance, setOnboardingChance] = useState(50);
    const [nextMeetingDate, setNextMeetingDate] = useState('');
    const [nextMeetingTime, setNextMeetingTime] = useState('11:00');
    const [nextMeetingType, setNextMeetingType] = useState('in_person');
    const [problemTags, setProblemTags] = useState([]);
    const [problemNote, setProblemNote] = useState('');
    const [remark, setRemark] = useState('');
    const [showProblems, setShowProblems] = useState(false);

    useEffect(() => {
        if (!isOpen) {
            submittingRef.current = false;
            setSaving(false);
            return;
        }
        submittingRef.current = false;
        setSaving(false);
        setError('');
        if (existingVisit) {
            setSchoolName(existingVisit.schoolName || '');
            setAreaCity(existingVisit.areaCity || '');
            setPrincipalName(existingVisit.principalName || '');
            setPhonePrimary(existingVisit.phonePrimary || '');
            setPhoneSecondary(existingVisit.phoneSecondary || '');
            setResponse(existingVisit.response || 'interested');
            setOnboardingChance(existingVisit.onboardingChance ?? 50);
            setNextMeetingDate(existingVisit.nextMeetingDate || '');
            setNextMeetingTime(existingVisit.nextMeetingTime || '11:00');
            setNextMeetingType(existingVisit.nextMeetingType || 'in_person');
            const tags = Array.isArray(existingVisit.problemTags) ? existingVisit.problemTags : [];
            setProblemTags(tags);
            setProblemNote(existingVisit.problemNote || '');
            setShowProblems(tags.length > 0 || Boolean(existingVisit.problemNote));
            setRemark('');
        } else {
            setSchoolName('');
            setAreaCity(adminProfile?.territoryCity || '');
            setPrincipalName('');
            setPhonePrimary('');
            setPhoneSecondary('');
            setResponse('interested');
            setOnboardingChance(50);
            setNextMeetingDate('');
            setNextMeetingTime('11:00');
            setNextMeetingType('in_person');
            setProblemTags([]);
            setProblemNote('');
            setShowProblems(false);
            setRemark('');
        }
    }, [isOpen, existingVisit, adminProfile]);

    // Real-time duplicate guard
    const duplicateMatch = useMemo(() => {
        if (isEditing) return null;
        const cleanPhone = normalizePhone(phonePrimary);
        const cleanName = schoolName.trim().toLowerCase();
        if (cleanPhone.length < 7 && cleanName.length < 4) return null;

        return allVisits.find((v) => {
            const vPhone1 = normalizePhone(v.phonePrimary);
            const vPhone2 = normalizePhone(v.phoneSecondary);
            if (cleanPhone.length >= 7 && (vPhone1 === cleanPhone || vPhone2 === cleanPhone)) {
                return true;
            }
            if (cleanName.length >= 4 && (v.schoolName || '').trim().toLowerCase() === cleanName) {
                return true;
            }
            return false;
        }) || null;
    }, [isEditing, phonePrimary, schoolName, allVisits]);

    const chanceMeta = getChanceMeta(onboardingChance);

    const toggleProblemTag = (tag) => {
        setProblemTags((prev) =>
            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
        );
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submittingRef.current || saving) return;

        if (!schoolName.trim()) return setError('School Name likhna zaroori hai.');
        if (!principalName.trim()) return setError('Principal / Contact Person ka naam likhein.');
        if (!phonePrimary.trim()) return setError('Primary Phone Number likhein.');

        const actorUid = adminProfile?.id || user?.uid || 'unknown';
        const dedupKey = `${actorUid}|${schoolName.trim().toLowerCase()}|${normalizePhone(phonePrimary)}`;
        const nowMs = Date.now();

        if (!isEditing) {
            const lastSubmittedAt = recentSubmissionMap.get(dedupKey);
            if (lastSubmittedAt && nowMs - lastSubmittedAt < DEDUP_WINDOW_MS) {
                setError('Yeh school visit abhi save ho chuki hai (duplicate entry roki gayi).');
                return;
            }
        }

        submittingRef.current = true;
        setSaving(true);
        setError('');

        try {
            const actorName = adminProfile?.name || user?.displayName || user?.email || 'Team Member';
            const nowIso = new Date().toISOString();
            const todayKey = getLocalDateKey();

            let derivedStage = existingVisit?.stage || 'new_visit';
            if (!['account_created', 'trial_active', 'onboarded'].includes(derivedStage)) {
                if (response === 'not_interested') derivedStage = 'lost';
                else if (response === 'demo_needed' || nextMeetingType === 'live_demo' || onboardingChance >= 70) derivedStage = 'demo_scheduled';
                else if (nextMeetingDate || isEditing) derivedStage = 'follow_up';
                else derivedStage = 'new_visit';
            }

            const newHistoryEntry = {
                date: nowIso,
                dateKey: todayKey,
                type: isEditing ? 'follow_up' : 'initial_visit',
                response,
                onboardingChance: Number(onboardingChance),
                remark: remark.trim() || (isEditing ? 'Follow-up updated' : 'Initial school visit logged'),
                meetingScheduled: nextMeetingDate ? `${nextMeetingDate} ${nextMeetingTime || ''}`.trim() : '',
                meetingType: nextMeetingDate ? nextMeetingType : '',
                loggedByUid: actorUid,
                loggedByName: actorName
            };

            let writePromise;
            if (isEditing && existingVisit?.id) {
                const prevHistory = Array.isArray(existingVisit.history) ? existingVisit.history : [];
                writePromise = updateDoc(doc(db, 'field_visits', existingVisit.id), {
                    schoolName: schoolName.trim(),
                    areaCity: areaCity.trim(),
                    principalName: principalName.trim(),
                    phonePrimary: phonePrimary.trim(),
                    phoneSecondary: phoneSecondary.trim(),
                    response,
                    onboardingChance: Number(onboardingChance),
                    stage: derivedStage,
                    nextMeetingDate: nextMeetingDate || '',
                    nextMeetingTime: nextMeetingDate ? (nextMeetingTime || '11:00') : '',
                    nextMeetingType: nextMeetingDate ? nextMeetingType : '',
                    problemTags,
                    problemNote: problemNote.trim(),
                    lastRemark: remark.trim() || existingVisit.lastRemark || '',
                    lastVisitedDateKey: todayKey,
                    history: [newHistoryEntry, ...prevHistory],
                    updatedAt: serverTimestamp(),
                    updatedAtIso: nowIso
                });
            } else {
                recentSubmissionMap.set(dedupKey, nowMs);
                const newDocRef = doc(collection(db, 'field_visits'));
                writePromise = setDoc(newDocRef, {
                    schoolName: schoolName.trim(),
                    areaCity: areaCity.trim(),
                    principalName: principalName.trim(),
                    phonePrimary: phonePrimary.trim(),
                    phoneSecondary: phoneSecondary.trim(),
                    response,
                    onboardingChance: Number(onboardingChance),
                    stage: derivedStage,
                    nextMeetingDate: nextMeetingDate || '',
                    nextMeetingTime: nextMeetingDate ? (nextMeetingTime || '11:00') : '',
                    nextMeetingType: nextMeetingDate ? nextMeetingType : '',
                    problemTags,
                    problemNote: problemNote.trim(),
                    lastRemark: remark.trim(),
                    visitedDateKey: todayKey,
                    lastVisitedDateKey: todayKey,
                    assignedBdoId: actorUid,
                    assignedBdoName: actorName,
                    linkedSchoolId: '',
                    history: [newHistoryEntry],
                    createdAt: serverTimestamp(),
                    createdAtIso: nowIso,
                    updatedAt: serverTimestamp(),
                    updatedAtIso: nowIso
                });
            }

            const result = await waitForWriteOrQueue(writePromise);

            if (onSaved) onSaved(isEditing ? 'updated' : 'created', result);
            onClose();
        } catch (err) {
            if (!isEditing) recentSubmissionMap.delete(dedupKey);
            console.error('Error saving field visit:', err);
            setError(err?.message || 'Save karne me masla aya. Dobara try karein.');
        } finally {
            submittingRef.current = false;
            setSaving(false);
        }
    };

    if (!isOpen) return null;

    const inputStyle = {
        width: '100%',
        padding: '10px 12px',
        borderRadius: '10px',
        border: '1.5px solid #CBD5E1',
        fontSize: '14px',
        color: '#0F172A',
        backgroundColor: '#FFFFFF',
        outline: 'none',
        boxSizing: 'border-box',
        fontFamily: 'inherit'
    };

    const labelStyle = {
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        fontSize: '12px',
        fontWeight: '700',
        color: '#334155',
        marginBottom: '6px'
    };

    return createPortal(
        <div
            onClick={() => { if (!saving) onClose(); }}
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 9999,
                backgroundColor: 'rgba(15, 23, 42, 0.55)',
                backdropFilter: 'blur(3px)',
                display: 'flex',
                justifyContent: 'flex-end',
                fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif"
            }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    width: '100%',
                    maxWidth: '520px',
                    height: '100vh',
                    backgroundColor: '#F8FAFC',
                    boxShadow: '-8px 0 32px rgba(15, 23, 42, 0.25)',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden'
                }}
            >
                {/* Header */}
                <div
                    style={{
                        padding: '16px 20px',
                        background: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)',
                        color: '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexShrink: 0
                    }}
                >
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '17px', fontWeight: '800' }}>
                            <Sparkles size={18} />
                            <span>{isEditing ? 'Log Follow-Up / Update Visit' : 'Quick School Visit Entry'}</span>
                        </div>
                        <div style={{ fontSize: '12px', color: '#DBEAFE', marginTop: '2px' }}>
                            {isEditing ? `${existingVisit.schoolName} — History me auto-save hoga` : '15-second super-fast logger (Offline ready)'}
                        </div>
                    </div>
                    <button
                        type="button"
                        disabled={saving}
                        onClick={() => { if (!saving) onClose(); }}
                        style={{
                            background: 'rgba(255,255,255,0.18)',
                            border: 'none',
                            borderRadius: '8px',
                            width: '34px',
                            height: '34px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#FFFFFF',
                            cursor: saving ? 'not-allowed' : 'pointer',
                            opacity: saving ? 0.5 : 1
                        }}
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Scrollable Body */}
                <form
                    onSubmit={handleSubmit}
                    style={{
                        flex: 1,
                        overflowY: 'auto',
                        padding: '18px 20px 24px 20px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '16px'
                    }}
                >
                    {error && (
                        <div style={{ padding: '10px 12px', borderRadius: '10px', backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', fontSize: '13px', fontWeight: '600' }}>
                            {error}
                        </div>
                    )}

                    {duplicateMatch && (
                        <div style={{ padding: '12px', borderRadius: '10px', backgroundColor: '#FFFBEB', border: '1.5px solid #F59E0B', color: '#92400E', fontSize: '12.5px', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                            <AlertTriangle size={18} style={{ color: '#D97706', flexShrink: 0, marginTop: '1px' }} />
                            <div style={{ flex: 1 }}>
                                <div style={{ fontWeight: '800' }}>Duplicate Alert — Pehle Se Entry Maujood Hai!</div>
                                <div style={{ marginTop: '2px' }}>
                                    <strong>{duplicateMatch.schoolName}</strong> ({duplicateMatch.phonePrimary}) pehle <strong>{duplicateMatch.assignedBdoName || 'Team'}</strong> ne visit kiya tha ({duplicateMatch.onboardingChance || 0}% chance).
                                </div>
                                {onSwitchToExisting && (
                                    <button
                                        type="button"
                                        onClick={() => onSwitchToExisting(duplicateMatch)}
                                        style={{
                                            marginTop: '8px',
                                            padding: '6px 11px',
                                            borderRadius: '8px',
                                            border: '1px solid #D97706',
                                            backgroundColor: '#FEF3C7',
                                            color: '#92400E',
                                            fontSize: '12px',
                                            fontWeight: '800',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        Duplicate na banayein — Existing Visit Update Karein
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Section 1: School & Area */}
                    <div style={{ backgroundColor: '#FFFFFF', padding: '14px', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                        <div style={{ gridColumn: '1 / -1' }}>
                            <label style={labelStyle}><School size={14} color="#2563EB" /> School Name *</label>
                            <input
                                type="text"
                                value={schoolName}
                                onChange={(e) => setSchoolName(e.target.value)}
                                placeholder="e.g. Allied Public High School"
                                style={inputStyle}
                                autoFocus={!isEditing}
                                required
                            />
                        </div>
                        <div style={{ gridColumn: '1 / -1' }}>
                            <label style={labelStyle}><MapPin size={14} color="#0D9488" /> Area / City</label>
                            <input
                                type="text"
                                value={areaCity}
                                onChange={(e) => setAreaCity(e.target.value)}
                                placeholder="e.g. Gulberg, Lahore"
                                style={inputStyle}
                            />
                        </div>
                        <div style={{ gridColumn: '1 / -1' }}>
                            <label style={labelStyle}><User size={14} color="#7C3AED" /> Principal / Decision Maker Name *</label>
                            <input
                                type="text"
                                value={principalName}
                                onChange={(e) => setPrincipalName(e.target.value)}
                                placeholder="e.g. Sir Tariq Mehmood"
                                style={inputStyle}
                                required
                            />
                        </div>
                        <div>
                            <label style={labelStyle}><Phone size={14} color="#059669" /> Phone Number *</label>
                            <input
                                type="tel"
                                value={phonePrimary}
                                onChange={(e) => setPhonePrimary(e.target.value)}
                                placeholder="0300-1234567"
                                style={inputStyle}
                                required
                            />
                        </div>
                        <div>
                            <label style={labelStyle}><Phone size={14} color="#64748B" /> 2nd Number (Optional)</label>
                            <input
                                type="tel"
                                value={phoneSecondary}
                                onChange={(e) => setPhoneSecondary(e.target.value)}
                                placeholder="Admin / Owner #"
                                style={inputStyle}
                            />
                        </div>
                    </div>

                    {/* Section 2: Response Chips */}
                    <div style={{ backgroundColor: '#FFFFFF', padding: '14px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                        <label style={labelStyle}>Visit Response (1-Tap Select)</label>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                            {VISIT_RESPONSES.map((r) => {
                                const active = response === r.id;
                                return (
                                    <button
                                        key={r.id}
                                        type="button"
                                        onClick={() => {
                                            setResponse(r.id);
                                            if (!isEditing) {
                                                if (r.id === 'not_interested') setOnboardingChance(10);
                                                else if (r.id === 'demo_needed') setOnboardingChance(75);
                                                else if (r.id === 'interested') setOnboardingChance(65);
                                                else if (r.id === 'busy') setOnboardingChance(35);
                                            }
                                        }}
                                        style={{
                                            padding: '7px 12px',
                                            borderRadius: '999px',
                                            border: `1.5px solid ${active ? r.color : '#E2E8F0'}`,
                                            backgroundColor: active ? r.bg : '#F8FAFC',
                                            color: active ? r.color : '#475569',
                                            fontSize: '12.5px',
                                            fontWeight: active ? '800' : '600',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '5px',
                                            transition: 'all 0.12s ease'
                                        }}
                                    >
                                        <span>{r.emoji}</span>
                                        <span>{r.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Section 3: Onboarding Chance % Slider */}
                    <div style={{ backgroundColor: '#FFFFFF', padding: '14px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                            <label style={{ ...labelStyle, marginBottom: 0 }}>Onboarding Chance (%)</label>
                            <span
                                style={{
                                    padding: '4px 10px',
                                    borderRadius: '999px',
                                    backgroundColor: chanceMeta.bg,
                                    color: chanceMeta.color,
                                    border: `1px solid ${chanceMeta.border}`,
                                    fontSize: '13px',
                                    fontWeight: '800'
                                }}
                            >
                                {onboardingChance}% {chanceMeta.emoji} {chanceMeta.label}
                            </span>
                        </div>
                        <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={onboardingChance}
                            onChange={(e) => setOnboardingChance(Number(e.target.value))}
                            style={{ width: '100%', accentColor: chanceMeta.bar, cursor: 'pointer', height: '8px' }}
                        />
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#94A3B8', marginTop: '4px', fontWeight: '600' }}>
                            <span>0% Cold</span>
                            <span>25%</span>
                            <span>50% Warm</span>
                            <span>75% Hot</span>
                            <span>100%</span>
                        </div>
                    </div>

                    {/* Section 4: Future Meeting Schedule */}
                    <div style={{ backgroundColor: '#FFFFFF', padding: '14px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                        <label style={labelStyle}><Calendar size={14} color="#2563EB" /> Next Meeting / Follow-Up Reminder</label>

                        {/* Quick Date Chips */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                            {[
                                { label: 'Today', val: getLocalDateKey() },
                                { label: 'Tomorrow', val: addDaysKey(1) },
                                { label: '+3 Days', val: addDaysKey(3) },
                                { label: 'Next Week', val: addDaysKey(7) }
                            ].map((q) => {
                                const active = nextMeetingDate === q.val;
                                return (
                                    <button
                                        key={q.label}
                                        type="button"
                                        onClick={() => setNextMeetingDate(q.val)}
                                        style={{
                                            padding: '5px 10px',
                                            borderRadius: '8px',
                                            border: `1px solid ${active ? '#2563EB' : '#CBD5E1'}`,
                                            backgroundColor: active ? '#EFF6FF' : '#F8FAFC',
                                            color: active ? '#1D4ED8' : '#334155',
                                            fontSize: '12px',
                                            fontWeight: '700',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        {q.label}
                                    </button>
                                );
                            })}
                            {nextMeetingDate && (
                                <button
                                    type="button"
                                    onClick={() => setNextMeetingDate('')}
                                    style={{
                                        padding: '5px 10px',
                                        borderRadius: '8px',
                                        border: '1px solid #FECACA',
                                        backgroundColor: '#FEF2F2',
                                        color: '#DC2626',
                                        fontSize: '12px',
                                        fontWeight: '700',
                                        cursor: 'pointer'
                                    }}
                                >
                                    Clear
                                </button>
                            )}
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: '10px', marginBottom: nextMeetingDate ? '12px' : 0 }}>
                            <input
                                type="date"
                                value={nextMeetingDate}
                                onChange={(e) => setNextMeetingDate(e.target.value)}
                                style={inputStyle}
                            />
                            <div style={{ position: 'relative' }}>
                                <input
                                    type="time"
                                    value={nextMeetingTime}
                                    onChange={(e) => setNextMeetingTime(e.target.value)}
                                    disabled={!nextMeetingDate}
                                    style={{ ...inputStyle, opacity: nextMeetingDate ? 1 : 0.5 }}
                                />
                            </div>
                        </div>

                        {nextMeetingDate && (
                            <div>
                                <div style={{ fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '6px' }}>
                                    Meeting Type:
                                </div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                    {MEETING_TYPES.map((m) => {
                                        const active = nextMeetingType === m.id;
                                        return (
                                            <button
                                                key={m.id}
                                                type="button"
                                                onClick={() => setNextMeetingType(m.id)}
                                                style={{
                                                    padding: '6px 10px',
                                                    borderRadius: '8px',
                                                    border: `1.5px solid ${active ? '#2563EB' : '#E2E8F0'}`,
                                                    backgroundColor: active ? '#EFF6FF' : '#F8FAFC',
                                                    color: active ? '#1D4ED8' : '#475569',
                                                    fontSize: '12px',
                                                    fontWeight: '700',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                {m.emoji} {m.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Section 5: Remarks */}
                    <div style={{ backgroundColor: '#FFFFFF', padding: '14px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                        <label style={labelStyle}><MessageSquare size={14} color="#2563EB" /> Remarks / Meeting Summary</label>
                        <textarea
                            rows={3}
                            value={remark}
                            onChange={(e) => setRemark(e.target.value)}
                            placeholder={isEditing ? 'Aaj ki baat cheet ka naya update likhein...' : 'Principal ka response, requirements ya koi khaas baat likhein...'}
                            style={{ ...inputStyle, resize: 'vertical', minHeight: '72px' }}
                        />
                    </div>

                    {/* Section 6: Problem / Blocker (Collapsible for speed) */}
                    <div style={{ backgroundColor: '#FFFFFF', padding: '14px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                        <button
                            type="button"
                            onClick={() => setShowProblems((prev) => !prev)}
                            style={{
                                width: '100%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                background: 'none',
                                border: 'none',
                                padding: 0,
                                cursor: 'pointer',
                                fontFamily: 'inherit'
                            }}
                        >
                            <span style={{ ...labelStyle, marginBottom: 0, color: '#B45309' }}>
                                <AlertTriangle size={14} color="#D97706" />
                                Any Problem / Blocker? {problemTags.length > 0 ? `(${problemTags.length} selected)` : '(Optional)'}
                            </span>
                            <span style={{ fontSize: '12px', fontWeight: '700', color: '#2563EB' }}>
                                {showProblems ? 'Hide' : '+ Add Problem'}
                            </span>
                        </button>

                        {showProblems && (
                            <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                    {PROBLEM_TAGS.map((tag) => {
                                        const active = problemTags.includes(tag);
                                        return (
                                            <button
                                                key={tag}
                                                type="button"
                                                onClick={() => toggleProblemTag(tag)}
                                                style={{
                                                    padding: '5px 10px',
                                                    borderRadius: '999px',
                                                    border: `1.5px solid ${active ? '#D97706' : '#E2E8F0'}`,
                                                    backgroundColor: active ? '#FFFBEB' : '#F8FAFC',
                                                    color: active ? '#B45309' : '#475569',
                                                    fontSize: '12px',
                                                    fontWeight: '700',
                                                    cursor: 'pointer',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '4px'
                                                }}
                                            >
                                                {active && <Check size={12} />}
                                                <span>{tag}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                                <input
                                    type="text"
                                    value={problemNote}
                                    onChange={(e) => setProblemNote(e.target.value)}
                                    placeholder="Koi aur specific problem detail likhein..."
                                    style={inputStyle}
                                />
                            </div>
                        )}
                    </div>

                    {/* Footer Submit */}
                    <div style={{ display: 'flex', gap: '10px', paddingTop: '4px', paddingBottom: '12px' }}>
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            style={{
                                flex: 1,
                                padding: '12px',
                                borderRadius: '10px',
                                border: '1.5px solid #CBD5E1',
                                backgroundColor: '#FFFFFF',
                                color: '#475569',
                                fontSize: '14px',
                                fontWeight: '700',
                                cursor: 'pointer'
                            }}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            style={{
                                flex: 2,
                                padding: '12px',
                                borderRadius: '10px',
                                border: 'none',
                                background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
                                color: '#FFFFFF',
                                fontSize: '14px',
                                fontWeight: '800',
                                cursor: saving ? 'not-allowed' : 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.3)'
                            }}
                        >
                            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                            <span>{saving ? 'Saving...' : (isEditing ? 'Save Follow-Up' : 'Save Visit')}</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
};

export default QuickVisitDrawer;
