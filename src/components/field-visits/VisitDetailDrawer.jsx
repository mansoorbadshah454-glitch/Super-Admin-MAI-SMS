import React from 'react';
import { createPortal } from 'react-dom';
import {
    X, Phone, MessageCircle, Calendar, MapPin, User, Edit3,
    AlertTriangle, Clock, School, CheckCircle2, Trash2, ExternalLink, History
} from 'lucide-react';
import {
    getChanceMeta,
    getResponseMeta,
    getMeetingTypeMeta,
    getStageMeta,
    buildWhatsAppUrl,
    formatShortDate
} from './visitConstants';

const VisitDetailDrawer = ({
    visit,
    linkedSchool = null,
    effectiveStage = 'new_visit',
    canDelete = false,
    onClose,
    onEdit,
    onCreateSchoolAccount,
    onViewSchool,
    onDelete
}) => {
    if (!visit) return null;

    const chanceMeta = getChanceMeta(visit.onboardingChance);
    const respMeta = getResponseMeta(visit.response);
    const stageMeta = getStageMeta(effectiveStage);
    const meetingMeta = visit.nextMeetingType ? getMeetingTypeMeta(visit.nextMeetingType) : null;
    const whatsappUrl = buildWhatsAppUrl(visit.phonePrimary, visit.principalName, visit.schoolName);
    const historyList = Array.isArray(visit.history) ? visit.history : [];
    const problems = Array.isArray(visit.problemTags) ? visit.problemTags : [];

    return createPortal(
        <div
            onClick={onClose}
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 9998,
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
                    maxWidth: '540px',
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
                        padding: '18px 20px',
                        backgroundColor: '#FFFFFF',
                        borderBottom: '1px solid #E2E8F0',
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: '12px',
                        flexShrink: 0
                    }}
                >
                    <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                            <span
                                style={{
                                    padding: '3px 9px',
                                    borderRadius: '999px',
                                    fontSize: '11.5px',
                                    fontWeight: '800',
                                    backgroundColor: stageMeta.bg,
                                    color: stageMeta.color,
                                    border: `1px solid ${stageMeta.border}`
                                }}
                            >
                                {stageMeta.emoji} {stageMeta.label}
                            </span>
                            <span
                                style={{
                                    padding: '3px 9px',
                                    borderRadius: '999px',
                                    fontSize: '11.5px',
                                    fontWeight: '800',
                                    backgroundColor: chanceMeta.bg,
                                    color: chanceMeta.color,
                                    border: `1px solid ${chanceMeta.border}`
                                }}
                            >
                                {visit.onboardingChance ?? 0}% {chanceMeta.emoji}
                            </span>
                        </div>
                        <h2 style={{ margin: 0, fontSize: '19px', fontWeight: '800', color: '#0F172A', lineHeight: 1.25 }}>
                            {visit.schoolName}
                        </h2>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginTop: '6px', fontSize: '12.5px', color: '#64748B', fontWeight: '600' }}>
                            {visit.areaCity && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                    <MapPin size={13} color="#0D9488" /> {visit.areaCity}
                                </span>
                            )}
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <User size={13} color="#7C3AED" /> BDO: {visit.assignedBdoName || 'Team'}
                            </span>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        style={{
                            background: '#F1F5F9',
                            border: '1px solid #CBD5E1',
                            borderRadius: '8px',
                            width: '34px',
                            height: '34px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#334155',
                            cursor: 'pointer',
                            flexShrink: 0
                        }}
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Body */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px 28px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {/* Quick Action Bar */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                        <a
                            href={`tel:${visit.phonePrimary}`}
                            style={{
                                padding: '10px 8px',
                                borderRadius: '10px',
                                backgroundColor: '#ECFDF5',
                                border: '1px solid #A7F3D0',
                                color: '#047857',
                                textDecoration: 'none',
                                fontSize: '12.5px',
                                fontWeight: '800',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '6px'
                            }}
                        >
                            <Phone size={15} /> Call
                        </a>
                        <a
                            href={whatsappUrl || '#'}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                                padding: '10px 8px',
                                borderRadius: '10px',
                                backgroundColor: '#F0FDF4',
                                border: '1px solid #86EFAC',
                                color: '#15803D',
                                textDecoration: 'none',
                                fontSize: '12.5px',
                                fontWeight: '800',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '6px'
                            }}
                        >
                            <MessageCircle size={15} /> WhatsApp
                        </a>
                        <button
                            type="button"
                            onClick={() => onEdit(visit)}
                            style={{
                                padding: '10px 8px',
                                borderRadius: '10px',
                                backgroundColor: '#EFF6FF',
                                border: '1px solid #93C5FD',
                                color: '#1D4ED8',
                                fontSize: '12.5px',
                                fontWeight: '800',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '6px'
                            }}
                        >
                            <Edit3 size={15} /> Follow-Up
                        </button>
                    </div>

                    {/* School Account Creation / Linked Card */}
                    {visit.linkedSchoolId ? (
                        <div
                            style={{
                                padding: '14px',
                                borderRadius: '12px',
                                backgroundColor: '#F5F3FF',
                                border: '1.5px solid #C4B5FD',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '10px'
                            }}
                        >
                            <div>
                                <div style={{ fontSize: '13px', fontWeight: '800', color: '#5B21B6', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <CheckCircle2 size={16} />
                                    School Account Linked ({visit.linkedSchoolId})
                                </div>
                                <div style={{ fontSize: '12px', color: '#6D28D9', marginTop: '2px' }}>
                                    {linkedSchool
                                        ? `Live Status: ${effectiveStage === 'onboarded' ? 'Onboarded 🎉' : effectiveStage === 'trial_active' ? 'Trial Active 🧪' : 'Account Created (Training / Pre-Trial) 🏫'}`
                                        : 'Account Created — BDO training ke baad trial start karega'}
                                </div>
                            </div>
                            {onViewSchool && (
                                <button
                                    type="button"
                                    onClick={() => onViewSchool(visit.linkedSchoolId)}
                                    style={{
                                        padding: '7px 12px',
                                        borderRadius: '8px',
                                        border: '1px solid #8B5CF6',
                                        backgroundColor: '#FFFFFF',
                                        color: '#6D28D9',
                                        fontSize: '12px',
                                        fontWeight: '700',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        flexShrink: 0
                                    }}
                                >
                                    Open <ExternalLink size={13} />
                                </button>
                            )}
                        </div>
                    ) : (
                        <div
                            style={{
                                padding: '14px',
                                borderRadius: '12px',
                                background: 'linear-gradient(135deg, #EFF6FF 0%, #F5F3FF 100%)',
                                border: '1.5px dashed #818CF8',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '10px',
                                flexWrap: 'wrap'
                            }}
                        >
                            <div style={{ flex: 1, minWidth: '180px' }}>
                                <div style={{ fontSize: '13px', fontWeight: '800', color: '#1E3A8A' }}>
                                    School Ready for Setup?
                                </div>
                                <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>
                                    Sirf School Account banega (Trial training ke baad start hoga).
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => onCreateSchoolAccount(visit)}
                                style={{
                                    padding: '9px 14px',
                                    borderRadius: '9px',
                                    border: 'none',
                                    background: 'linear-gradient(135deg, #4F46E5 0%, #2563EB 100%)',
                                    color: '#FFFFFF',
                                    fontSize: '12.5px',
                                    fontWeight: '800',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    boxShadow: '0 3px 10px rgba(37, 99, 235, 0.25)'
                                }}
                            >
                                <School size={15} /> Create School Account
                            </button>
                        </div>
                    )}

                    {/* Contact & Meeting Card */}
                    <div style={{ backgroundColor: '#FFFFFF', padding: '14px', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                            <div>
                                <div style={{ fontSize: '11px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Principal / Contact</div>
                                <div style={{ fontSize: '15px', fontWeight: '800', color: '#0F172A', marginTop: '2px' }}>{visit.principalName}</div>
                            </div>
                            <span
                                style={{
                                    padding: '4px 10px',
                                    borderRadius: '999px',
                                    backgroundColor: respMeta.bg,
                                    color: respMeta.color,
                                    border: `1px solid ${respMeta.border}`,
                                    fontSize: '12px',
                                    fontWeight: '700'
                                }}
                            >
                                {respMeta.emoji} {respMeta.label}
                            </span>
                        </div>

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '13px', color: '#334155', fontWeight: '600' }}>
                            <span>📞 Primary: <strong>{visit.phonePrimary}</strong></span>
                            {visit.phoneSecondary && (
                                <span>
                                    📱 2nd: <a href={`tel:${visit.phoneSecondary}`} style={{ color: '#2563EB', textDecoration: 'none', fontWeight: '700' }}>{visit.phoneSecondary}</a>
                                </span>
                            )}
                        </div>

                        {visit.nextMeetingDate && (
                            <div
                                style={{
                                    padding: '10px 12px',
                                    borderRadius: '9px',
                                    backgroundColor: '#EFF6FF',
                                    border: '1px solid #BFDBFE',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    fontSize: '13px',
                                    color: '#1E40AF',
                                    fontWeight: '700'
                                }}
                            >
                                <Calendar size={15} />
                                <span>
                                    Next Meeting: {formatShortDate(visit.nextMeetingDate)} ({visit.nextMeetingDate})
                                    {visit.nextMeetingTime ? ` at ${visit.nextMeetingTime}` : ''}
                                    {meetingMeta ? ` • ${meetingMeta.emoji} ${meetingMeta.label}` : ''}
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Problems / Blockers */}
                    {(problems.length > 0 || visit.problemNote) && (
                        <div style={{ backgroundColor: '#FFFBEB', padding: '14px', borderRadius: '12px', border: '1px solid #FDE68A' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: '800', color: '#B45309', marginBottom: '8px' }}>
                                <AlertTriangle size={15} /> Reported Problems / Blockers
                            </div>
                            {problems.length > 0 && (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: visit.problemNote ? '8px' : 0 }}>
                                    {problems.map((p) => (
                                        <span key={p} style={{ padding: '4px 9px', borderRadius: '999px', backgroundColor: '#FEF3C7', border: '1px solid #F59E0B', color: '#92400E', fontSize: '11.5px', fontWeight: '700' }}>
                                            {p}
                                        </span>
                                    ))}
                                </div>
                            )}
                            {visit.problemNote && (
                                <div style={{ fontSize: '13px', color: '#78350F', lineHeight: 1.45 }}>
                                    {visit.problemNote}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Visit History Timeline */}
                    <div style={{ backgroundColor: '#FFFFFF', padding: '14px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: '800', color: '#0F172A', marginBottom: '12px' }}>
                            <History size={15} color="#2563EB" /> Visit & Follow-Up Timeline ({historyList.length})
                        </div>

                        {historyList.length === 0 ? (
                            <div style={{ fontSize: '13px', color: '#94A3B8' }}>No history logged yet.</div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', borderLeft: '2px solid #E2E8F0', paddingLeft: '14px', marginLeft: '6px' }}>
                                {historyList.map((entry, idx) => {
                                    const eChance = getChanceMeta(entry.onboardingChance);
                                    const eResp = getResponseMeta(entry.response);
                                    const dateLabel = entry.date
                                        ? new Date(entry.date).toLocaleString('en-US', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
                                        : entry.dateKey || '';
                                    return (
                                        <div key={idx} style={{ position: 'relative' }}>
                                            <div
                                                style={{
                                                    position: 'absolute',
                                                    left: '-21px',
                                                    top: '4px',
                                                    width: '10px',
                                                    height: '10px',
                                                    borderRadius: '50%',
                                                    backgroundColor: idx === 0 ? '#2563EB' : '#94A3B8',
                                                    border: '2px solid #FFFFFF'
                                                }}
                                            />
                                            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: '#64748B', fontWeight: '600' }}>
                                                <Clock size={12} />
                                                <span>{dateLabel}</span>
                                                <span>•</span>
                                                <span style={{ color: eChance.color, fontWeight: '800' }}>{entry.onboardingChance ?? 0}% {eChance.emoji}</span>
                                                <span>•</span>
                                                <span>{eResp.emoji} {eResp.label}</span>
                                            </div>
                                            <div style={{ fontSize: '13px', color: '#1E293B', marginTop: '4px', lineHeight: 1.45, backgroundColor: '#F8FAFC', padding: '8px 10px', borderRadius: '8px', border: '1px solid #F1F5F9' }}>
                                                {entry.remark || '—'}
                                            </div>
                                            {entry.meetingScheduled && (
                                                <div style={{ fontSize: '11.5px', color: '#2563EB', marginTop: '4px', fontWeight: '600' }}>
                                                    📅 Scheduled: {entry.meetingScheduled}
                                                </div>
                                            )}
                                            <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '2px' }}>
                                                Logged by {entry.loggedByName || 'Team'}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {canDelete && onDelete && (
                        <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '4px' }}>
                            <button
                                type="button"
                                onClick={() => onDelete(visit)}
                                style={{
                                    padding: '8px 12px',
                                    borderRadius: '8px',
                                    border: '1px solid #FECACA',
                                    backgroundColor: '#FEF2F2',
                                    color: '#DC2626',
                                    fontSize: '12px',
                                    fontWeight: '700',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px'
                                }}
                            >
                                <Trash2 size={14} /> Delete Visit Record
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>,
        document.body
    );
};

export default VisitDetailDrawer;
