import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
    Plus, Bell, BellRing, Search, Phone, MessageCircle, Calendar, MapPin,
    AlertTriangle, Flame, CheckCircle2, Clock, Download, Wifi, WifiOff,
    LayoutGrid, List, Zap, User, School, ChevronRight, RefreshCw, Award
} from 'lucide-react';
import { db } from '../firebase';
import { collection, query, where, onSnapshot, doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import CreateSchoolModal from '../components/CreateSchoolModal';
import QuickVisitDrawer from '../components/field-visits/QuickVisitDrawer';
import VisitDetailDrawer from '../components/field-visits/VisitDetailDrawer';
import {
    VISIT_RESPONSES,
    PIPELINE_STAGES,
    getChanceMeta,
    getResponseMeta,
    getMeetingTypeMeta,
    getStageMeta,
    getLocalDateKey,
    addDaysKey,
    buildWhatsAppUrl,
    formatShortDate,
    computeEffectiveStage
} from '../components/field-visits/visitConstants';

const waitForWriteOrQueue = (writePromise) => {
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const timeoutMs = isOffline ? 120 : 1200;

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

const FieldVisits = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const urlBdoId = searchParams.get('bdoId') || '';
    const { adminProfile, user, isBdo, isMasterAdmin, hasPermission } = useAdminAuth();
    const myUid = adminProfile?.id || user?.uid;
    const canViewAllTeam = Boolean(!isBdo && (isMasterAdmin || hasPermission('manageFieldVisits')));

    const [visits, setVisits] = useState([]);
    const [allBdoUsers, setAllBdoUsers] = useState([]);
    const [schoolsMap, setSchoolsMap] = useState({});
    const [loading, setLoading] = useState(true);
    const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));

    // UI State
    const [activeTab, setActiveTab] = useState('today'); // 'today' | 'pipeline' | 'directory'
    const [showQuickDrawer, setShowQuickDrawer] = useState(false);
    const [editingVisit, setEditingVisit] = useState(null);
    const [selectedVisitId, setSelectedVisitId] = useState(null);
    const [creatingSchoolForVisit, setCreatingSchoolForVisit] = useState(null);
    const [showBellPopover, setShowBellPopover] = useState(false);
    const [toastMsg, setToastMsg] = useState('');

    // Notification Permission State
    const [notifPermission, setNotifPermission] = useState(() =>
        typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
    );
    const notifiedKeysRef = useRef(new Set());

    // Filters
    const [searchQuery, setSearchQuery] = useState('');
    const [filterBdo, setFilterBdo] = useState(() => urlBdoId || 'all');
    const [filterResponse, setFilterResponse] = useState('all');
    const [filterChance, setFilterChance] = useState('all'); // 'all' | 'hot' | 'warm' | 'cold'
    const [filterProblemsOnly, setFilterProblemsOnly] = useState(false);

    // Sync filterBdo when navigating with ?bdoId=...
    useEffect(() => {
        if (urlBdoId && canViewAllTeam) {
            setFilterBdo(urlBdoId);
        }
    }, [urlBdoId, canViewAllTeam]);

    // Load all BDO accounts from global_users for Super Admin / Ops Manager dropdown
    useEffect(() => {
        if (!canViewAllTeam) return;
        const unsub = onSnapshot(
            collection(db, 'global_users'),
            (snap) => {
                const list = [];
                snap.forEach((d) => {
                    const u = d.data() || {};
                    const rt = (u.roleType || '').toLowerCase();
                    const r = (u.role || '').toLowerCase();
                    const title = (u.roleTitle || '').toLowerCase();
                    if (rt === 'bdo' || r === 'bdo' || title.includes('bdo') || title.includes('business development')) {
                        list.push({ id: d.id, name: u.name || u.email || 'BDO', city: u.territoryCity || u.territoryDistrict || '' });
                    }
                });
                list.sort((a, b) => a.name.localeCompare(b.name));
                setAllBdoUsers(list);
            },
            () => {}
        );
        return () => unsub();
    }, [canViewAllTeam]);

    // Online / Offline listener
    useEffect(() => {
        const goOnline = () => setIsOnline(true);
        const goOffline = () => setIsOnline(false);
        window.addEventListener('online', goOnline);
        window.addEventListener('offline', goOffline);
        return () => {
            window.removeEventListener('online', goOnline);
            window.removeEventListener('offline', goOffline);
        };
    }, []);

    // Live Firestore listener for field_visits
    useEffect(() => {
        if (!myUid) return;
        const visitsQuery = canViewAllTeam
            ? collection(db, 'field_visits')
            : query(collection(db, 'field_visits'), where('assignedBdoId', '==', myUid));

        const unsub = onSnapshot(
            visitsQuery,
            { includeMetadataChanges: true },
            (snap) => {
                const list = [];
                snap.forEach((docSnap) => {
                    const data = docSnap.data() || {};
                    if (canViewAllTeam || data.assignedBdoId === myUid) {
                        list.push({
                            id: docSnap.id,
                            ...data,
                            _hasPendingWrites: Boolean(docSnap.metadata?.hasPendingWrites)
                        });
                    }
                });
                list.sort((a, b) => {
                    const tA = a.updatedAt?.seconds ? a.updatedAt.seconds * 1000 : new Date(a.updatedAtIso || a.createdAtIso || 0).getTime();
                    const tB = b.updatedAt?.seconds ? b.updatedAt.seconds * 1000 : new Date(b.updatedAtIso || b.createdAtIso || 0).getTime();
                    return tB - tA;
                });
                setVisits(list);
                setLoading(false);
            },
            (err) => {
                console.error('Error loading field visits:', err);
                setLoading(false);
            }
        );
        return () => unsub();
    }, [myUid, canViewAllTeam]);

    // Lightweight live listener on schools for linkedSchoolId status sync
    useEffect(() => {
        const unsub = onSnapshot(
            collection(db, 'schools'),
            (snap) => {
                const map = {};
                snap.forEach((docSnap) => {
                    const d = docSnap.data() || {};
                    map[docSnap.id] = {
                        accountType: d.accountType || '',
                        trialStartDate: d.trialStartDate || null,
                        firstTrialStartedAt: d.firstTrialStartedAt || null
                    };
                });
                setSchoolsMap(map);
            },
            () => {}
        );
        return () => unsub();
    }, []);

    const showToast = (msg) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg(''), 3200);
    };

    const todayKey = getLocalDateKey();
    const next7Key = addDaysKey(7);

    // Enrich visits with live effectiveStage
    const enrichedVisits = useMemo(() => {
        return visits.map((v) => {
            const linkedSchool = v.linkedSchoolId ? schoolsMap[v.linkedSchoolId] || null : null;
            const effectiveStage = computeEffectiveStage(v, linkedSchool);
            return { ...v, linkedSchool, effectiveStage };
        });
    }, [visits, schoolsMap]);

    // Unique BDO list for Admin/Ops Manager filter (combines all BDO accounts + anyone who logged visits)
    const bdoOptions = useMemo(() => {
        const map = new Map();
        allBdoUsers.forEach((b) => {
            map.set(b.id, b.name);
        });
        enrichedVisits.forEach((v) => {
            if (v.assignedBdoId && !map.has(v.assignedBdoId)) {
                map.set(v.assignedBdoId, v.assignedBdoName || 'Team Member');
            }
        });
        return Array.from(map.entries())
            .map(([id, name]) => ({ id, name }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [allBdoUsers, enrichedVisits]);

    const selectedBdoName = useMemo(() => {
        if (filterBdo === 'all') return '';
        const found = bdoOptions.find((b) => b.id === filterBdo);
        return found ? found.name : 'Selected BDO';
    }, [filterBdo, bdoOptions]);

    const handleSelectBdoFilter = (val) => {
        setFilterBdo(val);
        if (val === 'all') {
            if (searchParams.has('bdoId')) {
                const next = new URLSearchParams(searchParams);
                next.delete('bdoId');
                setSearchParams(next, { replace: true });
            }
        } else {
            const next = new URLSearchParams(searchParams);
            next.set('bdoId', val);
            setSearchParams(next, { replace: true });
        }
    };

    // Filtered visits
    const filteredVisits = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return enrichedVisits.filter((v) => {
            if (filterBdo !== 'all' && v.assignedBdoId !== filterBdo) return false;
            if (filterResponse !== 'all' && v.response !== filterResponse) return false;
            if (filterProblemsOnly) {
                const hasProb = (Array.isArray(v.problemTags) && v.problemTags.length > 0) || Boolean(v.problemNote);
                if (!hasProb) return false;
            }
            if (filterChance === 'hot' && (v.onboardingChance || 0) < 65) return false;
            if (filterChance === 'warm' && ((v.onboardingChance || 0) < 35 || (v.onboardingChance || 0) >= 65)) return false;
            if (filterChance === 'cold' && (v.onboardingChance || 0) >= 35) return false;

            if (q) {
                const hay = [
                    v.schoolName,
                    v.principalName,
                    v.phonePrimary,
                    v.phoneSecondary,
                    v.areaCity,
                    v.assignedBdoName,
                    v.lastRemark,
                    v.problemNote
                ]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [enrichedVisits, filterBdo, filterResponse, filterChance, filterProblemsOnly, searchQuery]);

    // Meeting buckets (based on filteredVisits)
    const overdueMeetings = useMemo(
        () =>
            filteredVisits
                .filter((v) => v.nextMeetingDate && v.nextMeetingDate < todayKey && !['onboarded', 'lost'].includes(v.effectiveStage))
                .sort((a, b) => a.nextMeetingDate.localeCompare(b.nextMeetingDate)),
        [filteredVisits, todayKey]
    );

    const todayMeetings = useMemo(
        () =>
            filteredVisits
                .filter((v) => v.nextMeetingDate === todayKey && !['onboarded', 'lost'].includes(v.effectiveStage))
                .sort((a, b) => (a.nextMeetingTime || '').localeCompare(b.nextMeetingTime || '')),
        [filteredVisits, todayKey]
    );

    const upcomingMeetings = useMemo(
        () =>
            filteredVisits
                .filter((v) => v.nextMeetingDate && v.nextMeetingDate > todayKey && v.nextMeetingDate <= next7Key && !['onboarded', 'lost'].includes(v.effectiveStage))
                .sort((a, b) => a.nextMeetingDate.localeCompare(b.nextMeetingDate)),
        [filteredVisits, todayKey, next7Key]
    );

    const visitedToday = useMemo(
        () => filteredVisits.filter((v) => v.lastVisitedDateKey === todayKey || v.visitedDateKey === todayKey),
        [filteredVisits, todayKey]
    );

    const urgentAlerts = useMemo(() => [...overdueMeetings, ...todayMeetings], [overdueMeetings, todayMeetings]);

    // Browser Notification Trigger for Today's Meetings
    useEffect(() => {
        if (notifPermission !== 'granted' || urgentAlerts.length === 0) return;
        urgentAlerts.slice(0, 3).forEach((v) => {
            const key = `${v.id}-${todayKey}`;
            if (notifiedKeysRef.current.has(key)) return;
            notifiedKeysRef.current.add(key);
            const isOverdue = v.nextMeetingDate < todayKey;
            const mType = v.nextMeetingType ? getMeetingTypeMeta(v.nextMeetingType).label : 'Follow-Up';
            try {
                new Notification(
                    isOverdue ? `⚠️ Overdue Meeting: ${v.schoolName}` : `📅 Today's Meeting: ${v.schoolName}`,
                    {
                        body: `Principal: ${v.principalName} (${v.phonePrimary}) • ${mType}${v.nextMeetingTime ? ' at ' + v.nextMeetingTime : ''} • ${v.onboardingChance || 0}% Chance`,
                        icon: '/mai-official-logo.jpg',
                        tag: key
                    }
                );
            } catch {
                // Ignore Notification constructor restrictions on mobile browsers
            }
        });
    }, [notifPermission, urgentAlerts, todayKey]);

    const handleEnableBrowserNotifications = async () => {
        if (!('Notification' in window)) {
            showToast('Browser notifications is device par supported nahi hain.');
            return;
        }
        try {
            const res = await Notification.requestPermission();
            setNotifPermission(res);
            if (res === 'granted') {
                showToast('🔔 Browser Meeting Alerts Enabled!');
            } else {
                showToast('Browser notification permission blocked hai.');
            }
        } catch {
            showToast('Notification permission request fail ho gayi.');
        }
    };

    // Quick Reschedule (+1 Day)
    const handleQuickReschedule = async (visit, days = 1) => {
        const newDate = addDaysKey(days);
        try {
            const res = await waitForWriteOrQueue(
                updateDoc(doc(db, 'field_visits', visit.id), {
                    nextMeetingDate: newDate,
                    updatedAt: serverTimestamp(),
                    updatedAtIso: new Date().toISOString()
                })
            );
            showToast(
                res.queuedOffline
                    ? `💾 ${visit.schoolName} rescheduled offline (${formatShortDate(newDate)}) — auto-syncing`
                    : `⏰ ${visit.schoolName} rescheduled to ${formatShortDate(newDate)}`
            );
        } catch (err) {
            console.error(err);
            showToast('Reschedule fail hua.');
        }
    };

    // Link Created School Account -> mark as account_created (NOT trial, NOT onboarded)
    const handleSchoolAccountCreated = async (schoolCode) => {
        if (!creatingSchoolForVisit) return;
        const targetVisit = creatingSchoolForVisit;
        const actorUid = adminProfile?.id || user?.uid || 'unknown';
        const actorName = adminProfile?.name || user?.displayName || 'Team Member';
        const nowIso = new Date().toISOString();
        const prevHistory = Array.isArray(targetVisit.history) ? targetVisit.history : [];

        try {
            await updateDoc(doc(db, 'field_visits', targetVisit.id), {
                stage: 'account_created',
                linkedSchoolId: schoolCode && schoolCode !== 'Unknown' ? schoolCode : 'created',
                history: [
                    {
                        date: nowIso,
                        dateKey: todayKey,
                        type: 'account_created',
                        response: targetVisit.response || 'interested',
                        onboardingChance: targetVisit.onboardingChance ?? 80,
                        remark: `🏫 School Account Created (ID: ${schoolCode || 'Created'}). Training ke baad trial start hoga.`,
                        loggedByUid: actorUid,
                        loggedByName: actorName
                    },
                    ...prevHistory
                ],
                updatedAt: serverTimestamp(),
                updatedAtIso: nowIso
            });
            showToast(`🏫 ${targetVisit.schoolName} — School Account Created!`);
        } catch (err) {
            console.error('Failed to link school to visit:', err);
        } finally {
            setCreatingSchoolForVisit(null);
        }
    };

    const handleDeleteVisit = async (visit) => {
        if (!window.confirm(`Kya aap "${visit.schoolName}" ka visit record delete karna chahte hain?`)) return;
        try {
            const res = await waitForWriteOrQueue(deleteDoc(doc(db, 'field_visits', visit.id)));
            setSelectedVisitId(null);
            showToast(res.queuedOffline ? '💾 Deleted offline — net aate hi sync ho jayega.' : 'Visit record deleted.');
        } catch (err) {
            console.error(err);
            showToast('Delete karne me error aya.');
        }
    };

    // Excel Export
    const handleExportExcel = () => {
        const rows = filteredVisits.map((v) => ({
            'School Name': v.schoolName || '',
            'Area / City': v.areaCity || '',
            'Principal Name': v.principalName || '',
            'Primary Phone': v.phonePrimary || '',
            'Secondary Phone': v.phoneSecondary || '',
            'Response': getResponseMeta(v.response).label,
            'Onboarding Chance (%)': v.onboardingChance ?? 0,
            'Stage': getStageMeta(v.effectiveStage).label,
            'Next Meeting Date': v.nextMeetingDate || '',
            'Next Meeting Time': v.nextMeetingTime || '',
            'Meeting Type': v.nextMeetingType ? getMeetingTypeMeta(v.nextMeetingType).label : '',
            'Problems': [...(v.problemTags || []), v.problemNote].filter(Boolean).join('; '),
            'Last Remark': v.lastRemark || '',
            'Team Member (BDO)': v.assignedBdoName || '',
            'Linked School ID': v.linkedSchoolId || ''
        }));
        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Field Visits');
        XLSX.writeFile(wb, `MAI_Field_Visits_${todayKey}.xlsx`);
        showToast('📊 Excel report downloaded!');
    };

    // Stats
    const stats = useMemo(() => {
        const hotLeads = filteredVisits.filter((v) => (v.onboardingChance || 0) >= 70 && !['onboarded', 'lost'].includes(v.effectiveStage)).length;
        const accountsOrOnboarded = filteredVisits.filter((v) => ['account_created', 'trial_active', 'onboarded'].includes(v.effectiveStage)).length;
        return {
            todayVisits: visitedToday.length,
            todayMeetings: todayMeetings.length,
            overdue: overdueMeetings.length,
            hotLeads,
            accountsOrOnboarded
        };
    }, [filteredVisits, visitedToday, todayMeetings, overdueMeetings]);

    // Team Leaderboard (for Super Admin / Operation Manager)
    const teamLeaderboard = useMemo(() => {
        if (!canViewAllTeam) return [];
        const map = new Map();
        enrichedVisits.forEach((v) => {
            const id = v.assignedBdoId || 'unknown';
            const name = v.assignedBdoName || 'Team Member';
            if (!map.has(id)) {
                map.set(id, { id, name, total: 0, today: 0, hot: 0, accounts: 0 });
            }
            const row = map.get(id);
            row.total += 1;
            if (v.lastVisitedDateKey === todayKey || v.visitedDateKey === todayKey) row.today += 1;
            if ((v.onboardingChance || 0) >= 70 && !['onboarded', 'lost'].includes(v.effectiveStage)) row.hot += 1;
            if (['account_created', 'trial_active', 'onboarded'].includes(v.effectiveStage)) row.accounts += 1;
        });
        return Array.from(map.values()).sort((a, b) => b.today - a.today || b.total - a.total);
    }, [canViewAllTeam, enrichedVisits, todayKey]);

    const pendingSyncCount = useMemo(
        () => visits.filter((v) => v._hasPendingWrites).length,
        [visits]
    );

    const selectedVisit = useMemo(
        () => enrichedVisits.find((v) => v.id === selectedVisitId) || null,
        [enrichedVisits, selectedVisitId]
    );

    const renderVisitCard = (v, highlightMode = null) => {
        const chanceMeta = getChanceMeta(v.onboardingChance);
        const respMeta = getResponseMeta(v.response);
        const stageMeta = getStageMeta(v.effectiveStage);
        const mType = v.nextMeetingType ? getMeetingTypeMeta(v.nextMeetingType) : null;
        const waUrl = buildWhatsAppUrl(v.phonePrimary, v.principalName, v.schoolName);
        const hasProblem = (Array.isArray(v.problemTags) && v.problemTags.length > 0) || Boolean(v.problemNote);

        const borderColor =
            highlightMode === 'overdue'
                ? '#FCA5A5'
                : highlightMode === 'today'
                ? '#93C5FD'
                : '#E2E8F0';

        return (
            <div
                key={v.id}
                onClick={() => setSelectedVisitId(v.id)}
                style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '14px',
                    border: `1.5px solid ${borderColor}`,
                    padding: '14px 16px',
                    cursor: 'pointer',
                    boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    transition: 'transform 0.12s ease, box-shadow 0.12s ease'
                }}
            >
                {/* Top Row: School Name + Chance Badge */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: '15px', fontWeight: '800', color: '#0F172A', lineHeight: 1.25 }}>
                            {v.schoolName}
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px', fontSize: '12px', color: '#64748B', fontWeight: '600' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <User size={12} color="#6366F1" /> {v.principalName}
                            </span>
                            {v.areaCity && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                    <MapPin size={12} color="#0D9488" /> {v.areaCity}
                                </span>
                            )}
                            {canViewAllTeam && (
                                <span style={{ color: '#475569', backgroundColor: '#F1F5F9', padding: '1px 6px', borderRadius: '6px' }}>
                                    {v.assignedBdoName || 'BDO'}
                                </span>
                            )}
                        </div>
                    </div>
                    <span
                        style={{
                            padding: '4px 9px',
                            borderRadius: '999px',
                            backgroundColor: chanceMeta.bg,
                            color: chanceMeta.color,
                            border: `1px solid ${chanceMeta.border}`,
                            fontSize: '12px',
                            fontWeight: '800',
                            flexShrink: 0
                        }}
                    >
                        {v.onboardingChance ?? 0}% {chanceMeta.emoji}
                    </span>
                </div>

                {/* Badges Row */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                    <span style={{ padding: '3px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: '700', backgroundColor: stageMeta.bg, color: stageMeta.color, border: `1px solid ${stageMeta.border}` }}>
                        {stageMeta.emoji} {stageMeta.label}
                    </span>
                    <span style={{ padding: '3px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: '700', backgroundColor: respMeta.bg, color: respMeta.color, border: `1px solid ${respMeta.border}` }}>
                        {respMeta.emoji} {respMeta.label}
                    </span>
                    {v.nextMeetingDate && (
                        <span
                            style={{
                                padding: '3px 8px',
                                borderRadius: '999px',
                                fontSize: '11px',
                                fontWeight: '700',
                                backgroundColor: v.nextMeetingDate < todayKey ? '#FEF2F2' : '#EFF6FF',
                                color: v.nextMeetingDate < todayKey ? '#B91C1C' : '#1D4ED8',
                                border: `1px solid ${v.nextMeetingDate < todayKey ? '#FECACA' : '#BFDBFE'}`
                            }}
                        >
                            📅 {formatShortDate(v.nextMeetingDate)}{v.nextMeetingTime ? ` ${v.nextMeetingTime}` : ''}{mType ? ` • ${mType.label}` : ''}
                        </span>
                    )}
                    {hasProblem && (
                        <span style={{ padding: '3px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: '700', backgroundColor: '#FFFBEB', color: '#B45309', border: '1px solid #FDE68A' }}>
                            ⚠️ Problem
                        </span>
                    )}
                    {v._hasPendingWrites && (
                        <span style={{ padding: '3px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: '800', backgroundColor: '#FFF7ED', color: '#C2410C', border: '1px solid #FDBA74' }}>
                            ⏳ Pending Sync
                        </span>
                    )}
                </div>

                {/* Last Remark Preview */}
                {v.lastRemark && (
                    <div
                        style={{
                            fontSize: '12.5px',
                            color: '#334155',
                            backgroundColor: '#F8FAFC',
                            padding: '7px 10px',
                            borderRadius: '8px',
                            border: '1px solid #F1F5F9',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                        }}
                    >
                        💬 {v.lastRemark}
                    </div>
                )}

                {/* Action Row */}
                <div
                    onClick={(e) => e.stopPropagation()}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', paddingTop: '4px', borderTop: '1px solid #F1F5F9', flexWrap: 'wrap' }}
                >
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <a
                            href={`tel:${v.phonePrimary}`}
                            style={{
                                padding: '5px 10px',
                                borderRadius: '8px',
                                backgroundColor: '#ECFDF5',
                                color: '#047857',
                                border: '1px solid #A7F3D0',
                                fontSize: '11.5px',
                                fontWeight: '700',
                                textDecoration: 'none',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px'
                            }}
                        >
                            <Phone size={12} /> {v.phonePrimary}
                        </a>
                        <a
                            href={waUrl || '#'}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                                padding: '5px 9px',
                                borderRadius: '8px',
                                backgroundColor: '#F0FDF4',
                                color: '#15803D',
                                border: '1px solid #86EFAC',
                                fontSize: '11.5px',
                                fontWeight: '700',
                                textDecoration: 'none',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px'
                            }}
                        >
                            <MessageCircle size={12} /> WA
                        </a>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                        {highlightMode && (
                            <button
                                type="button"
                                onClick={() => handleQuickReschedule(v, 1)}
                                title="Shift meeting to tomorrow"
                                style={{
                                    padding: '5px 9px',
                                    borderRadius: '8px',
                                    backgroundColor: '#F8FAFC',
                                    color: '#475569',
                                    border: '1px solid #CBD5E1',
                                    fontSize: '11.5px',
                                    fontWeight: '700',
                                    cursor: 'pointer'
                                }}
                            >
                                +1d
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => {
                                setEditingVisit(v);
                                setShowQuickDrawer(true);
                            }}
                            style={{
                                padding: '5px 10px',
                                borderRadius: '8px',
                                backgroundColor: '#EFF6FF',
                                color: '#1D4ED8',
                                border: '1px solid #BFDBFE',
                                fontSize: '11.5px',
                                fontWeight: '800',
                                cursor: 'pointer'
                            }}
                        >
                            Log Follow-Up
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div style={{ fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif", maxWidth: '1400px', margin: '0 auto', paddingBottom: '72px' }}>
            {/* Floating Toast */}
            {toastMsg && (
                <div
                    style={{
                        position: 'fixed',
                        bottom: '22px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        zIndex: 10000,
                        backgroundColor: '#0F172A',
                        color: '#FFFFFF',
                        padding: '10px 18px',
                        borderRadius: '999px',
                        fontSize: '13px',
                        fontWeight: '700',
                        boxShadow: '0 10px 25px rgba(15, 23, 42, 0.35)'
                    }}
                >
                    {toastMsg}
                </div>
            )}

            {/* Top Header */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '16px' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <h1 style={{ margin: 0, fontSize: '22px', fontWeight: '900', color: '#0F172A', letterSpacing: '-0.02em' }}>
                            Field Visits & Pipeline CRM
                        </h1>
                        <span
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                padding: '3px 10px',
                                borderRadius: '999px',
                                fontSize: '11.5px',
                                fontWeight: '700',
                                backgroundColor: isOnline ? '#ECFDF5' : '#FFFBEB',
                                color: isOnline ? '#047857' : '#B45309',
                                border: `1px solid ${isOnline ? '#A7F3D0' : '#FDE68A'}`
                            }}
                        >
                            {isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
                            {isOnline ? 'Live Sync' : 'Offline Mode (Auto-Sync)'}
                        </span>
                        {pendingSyncCount > 0 && (
                            <span
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    padding: '3px 10px',
                                    borderRadius: '999px',
                                    fontSize: '11.5px',
                                    fontWeight: '800',
                                    backgroundColor: '#FFF7ED',
                                    color: '#C2410C',
                                    border: '1px solid #FDBA74'
                                }}
                            >
                                ⏳ {pendingSyncCount} {isOnline ? 'Syncing...' : 'Saved Offline'}
                            </span>
                        )}
                    </div>
                    <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748B', fontWeight: '500' }}>
                        {canViewAllTeam
                            ? 'Team ke saare school visits, follow-up alerts aur onboarding pipeline ek jagah.'
                            : 'Apne daily school visits, remarks aur scheduled meetings 15 seconds me manage karein.'}
                    </p>
                </div>

                {/* Right Controls */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {/* Notification Bell */}
                    <div style={{ position: 'relative' }}>
                        <button
                            type="button"
                            onClick={() => setShowBellPopover((prev) => !prev)}
                            style={{
                                position: 'relative',
                                padding: '9px 12px',
                                borderRadius: '10px',
                                border: `1.5px solid ${urgentAlerts.length > 0 ? '#F59E0B' : '#CBD5E1'}`,
                                backgroundColor: urgentAlerts.length > 0 ? '#FFFBEB' : '#FFFFFF',
                                color: urgentAlerts.length > 0 ? '#B45309' : '#334155',
                                fontWeight: '700',
                                fontSize: '13px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px'
                            }}
                        >
                            {urgentAlerts.length > 0 ? <BellRing size={16} /> : <Bell size={16} />}
                            <span>Alerts</span>
                            {urgentAlerts.length > 0 && (
                                <span
                                    style={{
                                        backgroundColor: '#DC2626',
                                        color: '#FFFFFF',
                                        fontSize: '11px',
                                        fontWeight: '800',
                                        padding: '1px 6px',
                                        borderRadius: '999px'
                                    }}
                                >
                                    {urgentAlerts.length}
                                </span>
                            )}
                        </button>

                        {showBellPopover && (
                            <div
                                style={{
                                    position: 'absolute',
                                    right: 0,
                                    top: '46px',
                                    width: '320px',
                                    maxWidth: '90vw',
                                    backgroundColor: '#FFFFFF',
                                    borderRadius: '14px',
                                    border: '1px solid #CBD5E1',
                                    boxShadow: '0 14px 36px rgba(15, 23, 42, 0.18)',
                                    zIndex: 200,
                                    overflow: 'hidden'
                                }}
                            >
                                <div style={{ padding: '12px 14px', backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: '13px', fontWeight: '800', color: '#0F172A' }}>
                                        Meeting Reminders ({urgentAlerts.length})
                                    </span>
                                    {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
                                        <button
                                            type="button"
                                            onClick={handleEnableBrowserNotifications}
                                            style={{
                                                padding: '4px 8px',
                                                borderRadius: '6px',
                                                border: 'none',
                                                backgroundColor: '#2563EB',
                                                color: '#FFFFFF',
                                                fontSize: '11px',
                                                fontWeight: '700',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            Enable Push
                                        </button>
                                    )}
                                </div>
                                <div style={{ maxHeight: '300px', overflowY: 'auto', padding: '8px' }}>
                                    {urgentAlerts.length === 0 ? (
                                        <div style={{ padding: '20px', textAlign: 'center', fontSize: '12.5px', color: '#64748B' }}>
                                            ✅ Aaj ki koi pending meeting alert nahi hai!
                                        </div>
                                    ) : (
                                        urgentAlerts.map((a) => (
                                            <div
                                                key={a.id}
                                                onClick={() => {
                                                    setShowBellPopover(false);
                                                    setSelectedVisitId(a.id);
                                                }}
                                                style={{
                                                    padding: '10px',
                                                    borderRadius: '10px',
                                                    marginBottom: '6px',
                                                    backgroundColor: a.nextMeetingDate < todayKey ? '#FEF2F2' : '#EFF6FF',
                                                    border: `1px solid ${a.nextMeetingDate < todayKey ? '#FECACA' : '#BFDBFE'}`,
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                <div style={{ fontSize: '13px', fontWeight: '800', color: '#0F172A' }}>{a.schoolName}</div>
                                                <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>
                                                    {a.principalName} • {a.phonePrimary}
                                                </div>
                                                <div style={{ fontSize: '11px', fontWeight: '700', color: a.nextMeetingDate < todayKey ? '#DC2626' : '#1D4ED8', marginTop: '3px' }}>
                                                    {a.nextMeetingDate < todayKey ? `⚠️ Overdue (${a.nextMeetingDate})` : `📅 Today ${a.nextMeetingTime || ''}`} • {a.onboardingChance || 0}%
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Excel Export */}
                    <button
                        type="button"
                        onClick={handleExportExcel}
                        style={{
                            padding: '9px 12px',
                            borderRadius: '10px',
                            border: '1.5px solid #CBD5E1',
                            backgroundColor: '#FFFFFF',
                            color: '#334155',
                            fontWeight: '700',
                            fontSize: '13px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px'
                        }}
                    >
                        <Download size={15} />
                        <span>Excel</span>
                    </button>

                    {/* Primary + Quick Visit Button */}
                    <button
                        type="button"
                        onClick={() => {
                            setEditingVisit(null);
                            setShowQuickDrawer(true);
                        }}
                        style={{
                            padding: '10px 16px',
                            borderRadius: '10px',
                            border: 'none',
                            background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
                            color: '#FFFFFF',
                            fontWeight: '800',
                            fontSize: '13.5px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            boxShadow: '0 4px 12px rgba(37, 99, 235, 0.3)'
                        }}
                    >
                        <Plus size={17} />
                        <span>Quick Visit</span>
                    </button>
                </div>
            </div>

            {/* Specific BDO Focus Banner (when filtered to a single BDO) */}
            {canViewAllTeam && filterBdo !== 'all' && (
                <div
                    style={{
                        marginBottom: '14px',
                        padding: '10px 14px',
                        borderRadius: '12px',
                        backgroundColor: '#F0FDFA',
                        border: '1.5px solid #5EEAD4',
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px'
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', fontWeight: '800', color: '#0F766E' }}>
                        <User size={16} />
                        <span>Viewing BDO CRM: {selectedBdoName} ({filteredVisits.length} visits)</span>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                            type="button"
                            onClick={() => navigate(`/bdo/${filterBdo}`)}
                            style={{
                                padding: '5px 10px',
                                borderRadius: '8px',
                                border: '1px solid #99F6E4',
                                backgroundColor: '#FFFFFF',
                                color: '#0F766E',
                                fontSize: '12px',
                                fontWeight: '700',
                                cursor: 'pointer'
                            }}
                        >
                            Open BDO Profile
                        </button>
                        <button
                            type="button"
                            onClick={() => handleSelectBdoFilter('all')}
                            style={{
                                padding: '5px 10px',
                                borderRadius: '8px',
                                border: 'none',
                                backgroundColor: '#0F766E',
                                color: '#FFFFFF',
                                fontSize: '12px',
                                fontWeight: '800',
                                cursor: 'pointer'
                            }}
                        >
                            Show All Team
                        </button>
                    </div>
                </div>
            )}

            {/* Live Today / Overdue Alert Banner */}
            {urgentAlerts.length > 0 && (
                <div
                    style={{
                        marginBottom: '16px',
                        padding: '14px 16px',
                        borderRadius: '14px',
                        background: overdueMeetings.length > 0
                            ? 'linear-gradient(135deg, #FEF2F2 0%, #FFFBEB 100%)'
                            : 'linear-gradient(135deg, #EFF6FF 0%, #F0F9FF 100%)',
                        border: `1.5px solid ${overdueMeetings.length > 0 ? '#FCA5A5' : '#93C5FD'}`,
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px'
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: '240px' }}>
                        <div
                            style={{
                                width: '40px',
                                height: '40px',
                                borderRadius: '10px',
                                backgroundColor: overdueMeetings.length > 0 ? '#DC2626' : '#2563EB',
                                color: '#FFFFFF',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                            }}
                        >
                            <BellRing size={20} />
                        </div>
                        <div>
                            <div style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A' }}>
                                {overdueMeetings.length > 0 && `${overdueMeetings.length} Overdue`}
                                {overdueMeetings.length > 0 && todayMeetings.length > 0 && ' • '}
                                {todayMeetings.length > 0 && `${todayMeetings.length} Meeting${todayMeetings.length > 1 ? 's' : ''} Today`}
                            </div>
                            <div style={{ fontSize: '12.5px', color: '#475569', marginTop: '2px' }}>
                                Next: <strong>{urgentAlerts[0].schoolName}</strong> ({urgentAlerts[0].principalName} — {urgentAlerts[0].phonePrimary})
                            </div>
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
                            <button
                                type="button"
                                onClick={handleEnableBrowserNotifications}
                                style={{
                                    padding: '7px 12px',
                                    borderRadius: '8px',
                                    border: '1px solid #93C5FD',
                                    backgroundColor: '#FFFFFF',
                                    color: '#1D4ED8',
                                    fontSize: '12px',
                                    fontWeight: '700',
                                    cursor: 'pointer'
                                }}
                            >
                                🔔 Enable Browser Alerts
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setSelectedVisitId(urgentAlerts[0].id)}
                            style={{
                                padding: '7px 12px',
                                borderRadius: '8px',
                                border: 'none',
                                backgroundColor: overdueMeetings.length > 0 ? '#DC2626' : '#2563EB',
                                color: '#FFFFFF',
                                fontSize: '12px',
                                fontWeight: '800',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px'
                            }}
                        >
                            View Details <ChevronRight size={14} />
                        </button>
                    </div>
                </div>
            )}

            {/* 4 Compact Stat Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '12px', marginBottom: '16px' }}>
                {[
                    { label: "Today's Visits", value: stats.todayVisits, sub: 'Logged today', icon: Zap, color: '#2563EB', bg: '#EFF6FF' },
                    { label: "Today's Meetings", value: stats.todayMeetings, sub: stats.overdue > 0 ? `${stats.overdue} overdue!` : 'On schedule', icon: Calendar, color: stats.overdue > 0 ? '#DC2626' : '#D97706', bg: stats.overdue > 0 ? '#FEF2F2' : '#FFFBEB' },
                    { label: 'Hot Leads (70%+)', value: stats.hotLeads, sub: 'High chance', icon: Flame, color: '#059669', bg: '#ECFDF5' },
                    { label: 'Accounts / Onboarded', value: stats.accountsOrOnboarded, sub: 'Converted', icon: School, color: '#7C3AED', bg: '#F5F3FF' }
                ].map((c) => {
                    const Icon = c.icon;
                    return (
                        <div
                            key={c.label}
                            style={{
                                backgroundColor: '#FFFFFF',
                                borderRadius: '14px',
                                border: '1px solid #E2E8F0',
                                padding: '14px 16px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                boxShadow: '0 1px 4px rgba(15, 23, 42, 0.03)'
                            }}
                        >
                            <div>
                                <div style={{ fontSize: '11.5px', fontWeight: '700', color: '#64748B' }}>{c.label}</div>
                                <div style={{ fontSize: '24px', fontWeight: '900', color: '#0F172A', lineHeight: 1.2, marginTop: '2px' }}>{c.value}</div>
                                <div style={{ fontSize: '11px', fontWeight: '600', color: c.color, marginTop: '2px' }}>{c.sub}</div>
                            </div>
                            <div style={{ width: '40px', height: '40px', borderRadius: '12px', backgroundColor: c.bg, color: c.color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <Icon size={20} />
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Team Leaderboard Strip (Only for Super Admin / Operations Manager) */}
            {canViewAllTeam && teamLeaderboard.length > 0 && (
                <div style={{ marginBottom: '16px', backgroundColor: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '12px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: '800', color: '#0F172A', marginBottom: '10px' }}>
                        <Award size={15} color="#D97706" /> Team Live Activity (Click member to filter)
                    </div>
                    <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '2px' }}>
                        <button
                            type="button"
                            onClick={() => handleSelectBdoFilter('all')}
                            style={{
                                padding: '6px 12px',
                                borderRadius: '10px',
                                border: `1.5px solid ${filterBdo === 'all' ? '#2563EB' : '#E2E8F0'}`,
                                backgroundColor: filterBdo === 'all' ? '#EFF6FF' : '#F8FAFC',
                                color: filterBdo === 'all' ? '#1D4ED8' : '#334155',
                                fontSize: '12px',
                                fontWeight: '800',
                                cursor: 'pointer',
                                flexShrink: 0
                            }}
                        >
                            All Team ({enrichedVisits.length})
                        </button>
                        {teamLeaderboard.map((m) => {
                            const active = filterBdo === m.id;
                            return (
                                <button
                                    key={m.id}
                                    type="button"
                                    onClick={() => handleSelectBdoFilter(active ? 'all' : m.id)}
                                    style={{
                                        padding: '6px 12px',
                                        borderRadius: '10px',
                                        border: `1.5px solid ${active ? '#2563EB' : '#E2E8F0'}`,
                                        backgroundColor: active ? '#EFF6FF' : '#F8FAFC',
                                        color: active ? '#1D4ED8' : '#0F172A',
                                        fontSize: '12px',
                                        fontWeight: '700',
                                        cursor: 'pointer',
                                        flexShrink: 0,
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '8px'
                                    }}
                                >
                                    <span>{m.name}</span>
                                    <span style={{ fontSize: '11px', padding: '1px 6px', borderRadius: '999px', backgroundColor: '#DBEAFE', color: '#1E40AF', fontWeight: '800' }}>
                                        {m.today} today
                                    </span>
                                    <span style={{ fontSize: '11px', color: '#64748B' }}>
                                        {m.total} total • {m.hot} 🔥
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Tabs + Search & Filters Bar */}
            <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '12px 14px', marginBottom: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                    {/* 3 View Tabs */}
                    <div style={{ display: 'flex', gap: '6px', backgroundColor: '#F1F5F9', padding: '4px', borderRadius: '10px' }}>
                        {[
                            { id: 'today', label: 'Today & Upcoming', icon: Zap },
                            { id: 'pipeline', label: 'Pipeline Board', icon: LayoutGrid },
                            { id: 'directory', label: `All Visits (${filteredVisits.length})`, icon: List }
                        ].map((t) => {
                            const Icon = t.icon;
                            const active = activeTab === t.id;
                            return (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => setActiveTab(t.id)}
                                    style={{
                                        padding: '7px 12px',
                                        borderRadius: '8px',
                                        border: 'none',
                                        backgroundColor: active ? '#FFFFFF' : 'transparent',
                                        color: active ? '#1D4ED8' : '#475569',
                                        fontSize: '12.5px',
                                        fontWeight: active ? '800' : '600',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        boxShadow: active ? '0 1px 3px rgba(15, 23, 42, 0.1)' : 'none'
                                    }}
                                >
                                    <Icon size={14} />
                                    <span>{t.label}</span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Search Input */}
                    <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: '340px' }}>
                        <Search size={15} style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search school, principal, phone, area..."
                            style={{
                                width: '100%',
                                padding: '8px 12px 8px 34px',
                                borderRadius: '9px',
                                border: '1.5px solid #CBD5E1',
                                fontSize: '13px',
                                outline: 'none',
                                boxSizing: 'border-box'
                            }}
                        />
                    </div>
                </div>

                {/* Filter Chips Row */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                    <select
                        value={filterChance}
                        onChange={(e) => setFilterChance(e.target.value)}
                        style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12px', fontWeight: '600', color: '#334155', backgroundColor: '#F8FAFC' }}
                    >
                        <option value="all">All Chances (%)</option>
                        <option value="hot">🔥 Hot (65%+)</option>
                        <option value="warm">🌤️ Warm (35%–64%)</option>
                        <option value="cold">🧊 Cold (&lt;35%)</option>
                    </select>

                    <select
                        value={filterResponse}
                        onChange={(e) => setFilterResponse(e.target.value)}
                        style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12px', fontWeight: '600', color: '#334155', backgroundColor: '#F8FAFC' }}
                    >
                        <option value="all">All Responses</option>
                        {VISIT_RESPONSES.map((r) => (
                            <option key={r.id} value={r.id}>{r.emoji} {r.label}</option>
                        ))}
                    </select>

                    {canViewAllTeam && bdoOptions.length > 0 && (
                        <select
                            value={filterBdo}
                            onChange={(e) => handleSelectBdoFilter(e.target.value)}
                            style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12px', fontWeight: '600', color: '#334155', backgroundColor: '#F8FAFC' }}
                        >
                            <option value="all">All Team Members ({bdoOptions.length})</option>
                            {bdoOptions.map((b) => (
                                <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                        </select>
                    )}

                    <button
                        type="button"
                        onClick={() => setFilterProblemsOnly((p) => !p)}
                        style={{
                            padding: '6px 10px',
                            borderRadius: '8px',
                            border: `1px solid ${filterProblemsOnly ? '#D97706' : '#CBD5E1'}`,
                            backgroundColor: filterProblemsOnly ? '#FFFBEB' : '#F8FAFC',
                            color: filterProblemsOnly ? '#B45309' : '#475569',
                            fontSize: '12px',
                            fontWeight: '700',
                            cursor: 'pointer'
                        }}
                    >
                        ⚠️ Has Problem Only
                    </button>

                    {(searchQuery || filterBdo !== 'all' || filterResponse !== 'all' || filterChance !== 'all' || filterProblemsOnly) && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery('');
                                handleSelectBdoFilter('all');
                                setFilterResponse('all');
                                setFilterChance('all');
                                setFilterProblemsOnly(false);
                            }}
                            style={{
                                padding: '6px 10px',
                                borderRadius: '8px',
                                border: 'none',
                                backgroundColor: '#FEE2E2',
                                color: '#B91C1C',
                                fontSize: '12px',
                                fontWeight: '700',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px'
                            }}
                        >
                            <RefreshCw size={12} /> Reset
                        </button>
                    )}
                </div>
            </div>

            {/* Content Area */}
            {loading ? (
                <div style={{ padding: '48px', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>
                    Loading Field Visits...
                </div>
            ) : activeTab === 'today' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    {/* 1. Overdue */}
                    {overdueMeetings.length > 0 && (
                        <section>
                            <h3 style={{ margin: '0 0 10px 0', fontSize: '14px', fontWeight: '800', color: '#B91C1C', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <AlertTriangle size={16} /> Overdue Follow-Ups ({overdueMeetings.length})
                            </h3>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: '12px' }}>
                                {overdueMeetings.map((v) => renderVisitCard(v, 'overdue'))}
                            </div>
                        </section>
                    )}

                    {/* 2. Today's Scheduled Meetings */}
                    <section>
                        <h3 style={{ margin: '0 0 10px 0', fontSize: '14px', fontWeight: '800', color: '#1D4ED8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Calendar size={16} /> Today&apos;s Scheduled Meetings ({todayMeetings.length})
                        </h3>
                        {todayMeetings.length === 0 ? (
                            <div style={{ padding: '18px', backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px dashed #CBD5E1', color: '#64748B', fontSize: '13px' }}>
                                Aaj ke liye koi scheduled meeting pending nahi hai.
                            </div>
                        ) : (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: '12px' }}>
                                {todayMeetings.map((v) => renderVisitCard(v, 'today'))}
                            </div>
                        )}
                    </section>

                    {/* 3. Upcoming Next 7 Days */}
                    <section>
                        <h3 style={{ margin: '0 0 10px 0', fontSize: '14px', fontWeight: '800', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Clock size={16} color="#0D9488" /> Upcoming Meetings — Next 7 Days ({upcomingMeetings.length})
                        </h3>
                        {upcomingMeetings.length === 0 ? (
                            <div style={{ padding: '18px', backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px dashed #CBD5E1', color: '#64748B', fontSize: '13px' }}>
                                Aglay 7 dino me koi scheduled meeting nahi hai.
                            </div>
                        ) : (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: '12px' }}>
                                {upcomingMeetings.map((v) => renderVisitCard(v))}
                            </div>
                        )}
                    </section>

                    {/* 4. Visited Today */}
                    <section>
                        <h3 style={{ margin: '0 0 10px 0', fontSize: '14px', fontWeight: '800', color: '#047857', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <CheckCircle2 size={16} /> Visited / Updated Today ({visitedToday.length})
                        </h3>
                        {visitedToday.length === 0 ? (
                            <div style={{ padding: '22px', backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px dashed #CBD5E1', textAlign: 'center', color: '#64748B', fontSize: '13px' }}>
                                Aaj abhi tak koi school visit log nahi hui. Upar <strong>+ Quick Visit</strong> daba kar 15 seconds me pehli visit add karein!
                            </div>
                        ) : (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: '12px' }}>
                                {visitedToday.map((v) => renderVisitCard(v))}
                            </div>
                        )}
                    </section>
                </div>
            ) : activeTab === 'pipeline' ? (
                /* Kanban Pipeline Board */
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px', alignItems: 'start' }}>
                    {PIPELINE_STAGES.filter((s) => s.id !== 'lost').map((stage) => {
                        const colItems = filteredVisits.filter((v) => v.effectiveStage === stage.id);
                        return (
                            <div
                                key={stage.id}
                                style={{
                                    backgroundColor: '#F8FAFC',
                                    borderRadius: '14px',
                                    border: `1.5px solid ${stage.border}`,
                                    padding: '10px',
                                    minHeight: '200px'
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 8px', marginBottom: '8px', borderRadius: '8px', backgroundColor: stage.bg }}>
                                    <span style={{ fontSize: '12.5px', fontWeight: '800', color: stage.color }}>
                                        {stage.emoji} {stage.label}
                                    </span>
                                    <span style={{ fontSize: '11.5px', fontWeight: '800', color: stage.color, backgroundColor: '#FFFFFF', padding: '1px 7px', borderRadius: '999px' }}>
                                        {colItems.length}
                                    </span>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                    {colItems.length === 0 ? (
                                        <div style={{ textAlign: 'center', padding: '20px 8px', fontSize: '12px', color: '#94A3B8' }}>
                                            No schools
                                        </div>
                                    ) : (
                                        colItems.map((v) => renderVisitCard(v))
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                /* All Visits Directory */
                filteredVisits.length === 0 ? (
                    <div style={{ padding: '40px', backgroundColor: '#FFFFFF', borderRadius: '14px', border: '1px dashed #CBD5E1', textAlign: 'center', color: '#64748B' }}>
                        Koi matching school visit nahi mili.
                    </div>
                ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '12px' }}>
                        {filteredVisits.map((v) => renderVisitCard(v))}
                    </div>
                )
            )}

            {/* Quick Visit / Follow-Up Slide-Over Drawer */}
            <QuickVisitDrawer
                isOpen={showQuickDrawer}
                onClose={() => {
                    setShowQuickDrawer(false);
                    setEditingVisit(null);
                }}
                existingVisit={editingVisit}
                allVisits={visits}
                onSwitchToExisting={(existing) => {
                    setEditingVisit(existing);
                }}
                onSaved={(mode, meta) => {
                    if (meta?.queuedOffline) {
                        showToast(
                            mode === 'created'
                                ? '💾 Saved offline! Net aate hi auto-sync ho jayega.'
                                : '💾 Follow-up saved offline! Auto-sync ho jayega.'
                        );
                    } else {
                        showToast(mode === 'created' ? '✅ School visit saved!' : '✅ Follow-up updated!');
                    }
                }}
            />

            {/* School Visit Detail & History Drawer */}
            <VisitDetailDrawer
                visit={selectedVisit}
                linkedSchool={selectedVisit?.linkedSchool || null}
                effectiveStage={selectedVisit?.effectiveStage || 'new_visit'}
                canDelete={Boolean(isMasterAdmin || (selectedVisit && selectedVisit.assignedBdoId === myUid))}
                onClose={() => setSelectedVisitId(null)}
                onEdit={(v) => {
                    setSelectedVisitId(null);
                    setEditingVisit(v);
                    setShowQuickDrawer(true);
                }}
                onCreateSchoolAccount={(v) => {
                    setSelectedVisitId(null);
                    setCreatingSchoolForVisit(v);
                }}
                onViewSchool={(schoolId) => {
                    setSelectedVisitId(null);
                    navigate(`/schools/${schoolId}`);
                }}
                onDelete={handleDeleteVisit}
            />

            {/* 1-Click Create School Account Modal (Pre-filled from Visit) */}
            {creatingSchoolForVisit && (
                <CreateSchoolModal
                    initialData={{
                        schoolName: creatingSchoolForVisit.schoolName || '',
                        city: creatingSchoolForVisit.areaCity || '',
                        schoolContact: creatingSchoolForVisit.phonePrimary || '',
                        principalName: creatingSchoolForVisit.principalName || '',
                        principalContact: creatingSchoolForVisit.phonePrimary || ''
                    }}
                    onClose={() => setCreatingSchoolForVisit(null)}
                    onSuccess={handleSchoolAccountCreated}
                />
            )}
        </div>
    );
};

export default FieldVisits;
