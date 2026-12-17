import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import {
    PlayCircle, Save, Plus, Trash2, CheckCircle2, AlertCircle, Search,
    Youtube, Eye, EyeOff, ArrowUp, ArrowDown, ExternalLink, X, Sparkles,
    RefreshCw, Clock, Layers, Check
} from 'lucide-react';

const TUTORIAL_CATEGORIES = [
    { id: 'all', label: 'All Guides' },
    { id: 'overview', label: 'Overview' },
    { id: 'academics', label: 'Academics' },
    { id: 'finance_store', label: 'Finance & Logistics' },
    { id: 'hr_staff', label: 'HR & Staff' },
    { id: 'administration', label: 'Campus & Admin' }
];

const DEFAULT_TUTORIAL_VIDEOS = [
    {
        id: 'overview_complete',
        category: 'overview',
        order: 1,
        title: 'Overview Section (Dashboard, News Feeds & New Admission)',
        duration: '2:05',
        description: 'Step-by-step guide to live school KPIs, performance charts, school announcements newsfeed, and new student admissions.',
        youtubeUrl: '',
        enabled: true,
        steps: [
            'Dashboard KPI cards & School Performance graphs',
            'News Feeds announcements & Teacher Posts filter',
            'New Admission form, fee structure & Admissions History'
        ]
    },
    {
        id: 'academics_classes',
        category: 'academics',
        order: 2,
        title: 'Classes & Students Management',
        duration: '2:18',
        description: 'Switch between Grid & Table views, create a new class, assign teachers and subjects, and explore all 5 tabs in Class Details.',
        youtubeUrl: '',
        enabled: true,
        steps: [
            'Grid & Table view switch + Add New Class modal',
            'Class Details 5 tabs: Students Overview, Homework, Tests, Exam & Photo Studio',
            'Student Profile & Attendance filters'
        ]
    },
    {
        id: 'academics_exam_papers',
        category: 'academics',
        order: 3,
        title: 'Exam Papers Hub (Review, Approval & Print)',
        duration: '1:49',
        description: 'Review all 4 status tabs (All, Pending, Approved, Printed), use Search & List View, preview Question Papers + Answer Keys, and run Term Cleanup.',
        youtubeUrl: '',
        enabled: true,
        steps: [
            '4 Status Tabs: All Papers, Pending Review, Approved & Printed',
            'Search, Class/Subject filters & List View toggle',
            'Live Question Paper + Answer Key preview, Print & Term Cleanup'
        ]
    },
    {
        id: 'academics_datesheet',
        category: 'academics',
        order: 4,
        title: 'Exam Date Sheet Studio (Step-by-Step)',
        duration: '2:04',
        description: 'Configure exam details, auto-generate dates, assign subjects rapidly using Fast Paint Brush, print Classic/WhatsApp/Diary Slips, and publish to parents.',
        youtubeUrl: '',
        enabled: true,
        steps: [
            'Exam Title, Timing, Date Range & Generate Dates',
            'Fill the entire Date Sheet in seconds using Fast Paint Brush',
            'Classic B&W, Modern Branded (WhatsApp) & Class Diary Slips + Publish'
        ]
    },
    {
        id: 'academics_exams_results',
        category: 'academics',
        order: 5,
        title: 'Exams & Result Center (Gazette, Grace Marks & DMC)',
        duration: '2:18',
        description: 'Create a new Exam Term, sync live marks into Class Gazette, apply Edit & Grace Marks, and print or publish Official DMCs.',
        youtubeUrl: '',
        enabled: true,
        steps: [
            'Create New Exam Term modal & presets',
            'Class Gazette, Sync Live Marks, Filters & Export CSV',
            'Official Result Cards (DMC), Edit & Grace Marks + Bulk Publish'
        ]
    },
    {
        id: 'academics_promotions',
        category: 'academics',
        order: 6,
        title: 'Annual Promotions & History',
        duration: '1:24',
        description: 'Top-down class selection, Auto-Set Decisions by Result, manage Promote/Retain/Demote decisions, and review Promoted History.',
        youtubeUrl: '',
        enabled: true,
        steps: [
            'Active Promotions & Promoted History tabs',
            'Auto-Set Decisions by Result & Download Report',
            'Student-wise Promote, Retain & Demote decisions'
        ]
    },
    {
        id: 'academics_slc',
        category: 'academics',
        order: 7,
        title: 'School Leaving Certificate (SLC) & 50-Year Vault',
        duration: '1:35',
        description: 'Explore Growth Analytics Dashboard, issue QR-verified certificates with 360° clearance in Live SLC Studio, and manage the 50-Year Digital Vault.',
        youtubeUrl: '',
        enabled: true,
        steps: [
            'Overview Dashboard & 5-Year Retention Analytics',
            'Live SLC Studio: Class/Student selection & QR Certificate',
            '50-Year Archive Vault & Digitize Old Manual Register'
        ]
    },
    {
        id: 'academics_id_cards',
        category: 'academics',
        order: 8,
        title: 'Student ID Cards & Gate QR Studio',
        duration: '1:27',
        description: 'Filter by class, choose Vertical (9/A4) or Horizontal (8/A4) layouts, customize brand colors, and bulk print A4 sheets or download PDFs.',
        youtubeUrl: '',
        enabled: true,
        steps: [
            'Class filter, search & Select All / Clear',
            'Vertical & Horizontal layouts, Color theme & Cutting Lines',
            'Single Print 1, Print A4 Sheet & Bulk PDF Download'
        ]
    },
    {
        id: 'finance_collections',
        category: 'finance_store',
        order: 9,
        title: 'Fee Collections & Online Submissions',
        duration: '—',
        description: 'Manage monthly fee collections, fee challans, arrears tracking, and approve parents’ online payment receipts.',
        youtubeUrl: '',
        enabled: true,
        steps: []
    },
    {
        id: 'finance_store',
        category: 'finance_store',
        order: 10,
        title: 'Store & Inventory Management',
        duration: '—',
        description: 'Track books, uniforms, and stationery inventory and manage student store billing.',
        youtubeUrl: '',
        enabled: true,
        steps: []
    },
    {
        id: 'finance_transport',
        category: 'finance_store',
        order: 11,
        title: 'Transport & Fleet Tracking',
        duration: '—',
        description: 'Manage school vans, routes, drivers, and student transport assignments.',
        youtubeUrl: '',
        enabled: true,
        steps: []
    },
    {
        id: 'hr_teachers_parents',
        category: 'hr_staff',
        order: 12,
        title: 'Teachers, Parents Directory & HR Documents',
        duration: '—',
        description: 'Manage staff profiles, attendance, payroll, parents directory, and official HR letters.',
        youtubeUrl: '',
        enabled: true,
        steps: []
    },
    {
        id: 'admin_settings',
        category: 'administration',
        order: 13,
        title: 'Campus Settings, Inbox & Live Surveillance',
        duration: '—',
        description: 'Configure school profile, logo, fee rules, teacher inbox, and campus administration settings.',
        youtubeUrl: '',
        enabled: true,
        steps: []
    }
];

function extractYouTubeId(input) {
    if (!input || typeof input !== 'string') return '';
    const trimmed = input.trim();
    if (!trimmed) return '';
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
        /[?&]v=([a-zA-Z0-9_-]{11})/
    ];
    for (const rx of patterns) {
        const match = trimmed.match(rx);
        if (match && match[1]) return match[1];
    }
    return '';
}

function getYouTubeThumbnail(urlOrId) {
    const id = extractYouTubeId(urlOrId);
    return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : '';
}

function getYouTubeEmbedUrl(urlOrId) {
    const id = extractYouTubeId(urlOrId);
    return id ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1` : '';
}

const DEFAULT_IDS = new Set(DEFAULT_TUTORIAL_VIDEOS.map((v) => v.id));

const VideoTutorialsManager = () => {
    const [videos, setVideos] = useState(DEFAULT_TUTORIAL_VIDEOS);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [lastUpdated, setLastUpdated] = useState(null);
    const [statusBanner, setStatusBanner] = useState(null); // { type: 'success' | 'error', text: string }

    const [activeCategory, setActiveCategory] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [expandedStepsId, setExpandedStepsId] = useState(null);
    const [previewVideo, setPreviewVideo] = useState(null);

    const loadTutorials = async () => {
        setLoading(true);
        setStatusBanner(null);
        try {
            const ref = doc(db, 'website_content', 'principal_tutorials');
            const snap = await getDoc(ref);
            if (snap.exists()) {
                const data = snap.data() || {};
                if (data.updatedAt?.toDate) {
                    setLastUpdated(data.updatedAt.toDate());
                }
                const savedList = Array.isArray(data.videos) ? data.videos : [];
                if (savedList.length > 0) {
                    const savedMap = new Map(savedList.map((item) => [item.id, item]));
                    const merged = DEFAULT_TUTORIAL_VIDEOS.map((def) => {
                        const saved = savedMap.get(def.id);
                        return saved ? { ...def, ...saved } : def;
                    });
                    // Append any custom tutorials created by Super Admin
                    savedList.forEach((item) => {
                        if (item && item.id && !DEFAULT_IDS.has(item.id)) {
                            merged.push({
                                category: 'overview',
                                order: merged.length + 1,
                                title: '',
                                duration: '—',
                                description: '',
                                youtubeUrl: '',
                                enabled: true,
                                steps: [],
                                ...item
                            });
                        }
                    });
                    merged.sort((a, b) => (a.order || 999) - (b.order || 999));
                    setVideos(merged);
                } else {
                    setVideos(DEFAULT_TUTORIAL_VIDEOS);
                }
            } else {
                setVideos(DEFAULT_TUTORIAL_VIDEOS);
            }
            setDirty(false);
        } catch (err) {
            console.error('Error loading principal tutorials:', err);
            setStatusBanner({
                type: 'error',
                text: `Failed to load tutorials: ${err?.message || 'Unknown error'}`
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadTutorials();
    }, []);

    const updateVideoField = (id, field, value) => {
        setVideos((prev) =>
            prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
        );
        setDirty(true);
        if (statusBanner) setStatusBanner(null);
    };

    const handleMove = (id, direction) => {
        setVideos((prev) => {
            const sorted = [...prev].sort((a, b) => (a.order || 999) - (b.order || 999));
            const idx = sorted.findIndex((v) => v.id === id);
            if (idx === -1) return prev;
            const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
            if (targetIdx < 0 || targetIdx >= sorted.length) return prev;
            const temp = sorted[idx];
            sorted[idx] = sorted[targetIdx];
            sorted[targetIdx] = temp;
            return sorted.map((item, i) => ({ ...item, order: i + 1 }));
        });
        setDirty(true);
    };

    const handleSyncEnglishDefaults = () => {
        const defMap = new Map(DEFAULT_TUTORIAL_VIDEOS.map((d) => [d.id, d]));
        setVideos((prev) =>
            prev.map((item) => {
                const def = defMap.get(item.id);
                if (!def) return item;
                return {
                    ...item,
                    title: def.title,
                    description: def.description,
                    steps: def.steps
                };
            })
        );
        setDirty(true);
        setStatusBanner({
            type: 'success',
            text: 'All default tutorial titles & descriptions updated to English (your YouTube links are preserved). Click "Save & Publish" to push live.'
        });
    };

    const handleAddCustomVideo = () => {
        const newId = `custom_${Date.now()}`;
        const nextOrder = videos.length + 1;
        const newCategory = activeCategory === 'all' ? 'overview' : activeCategory;
        const newItem = {
            id: newId,
            category: newCategory,
            order: nextOrder,
            title: 'New Tutorial Video',
            duration: '2:00',
            description: 'Step-by-step video guide for school principals.',
            youtubeUrl: '',
            enabled: true,
            steps: []
        };
        setVideos((prev) => [...prev, newItem]);
        setDirty(true);
        setExpandedStepsId(newId);
    };

    const handleDeleteVideo = (id) => {
        const target = videos.find((v) => v.id === id);
        if (!target) return;
        const ok = window.confirm(`Remove "${target.title || 'this tutorial'}" from the Principal Tutorials list?`);
        if (!ok) return;
        setVideos((prev) =>
            prev
                .filter((v) => v.id !== id)
                .map((item, idx) => ({ ...item, order: idx + 1 }))
        );
        setDirty(true);
    };

    const handleSaveAll = async () => {
        // Validate any non-empty YouTube URLs before saving
        const invalidItems = videos.filter(
            (v) => v.youtubeUrl && v.youtubeUrl.trim() && !extractYouTubeId(v.youtubeUrl)
        );
        if (invalidItems.length > 0) {
            setStatusBanner({
                type: 'error',
                text: `Invalid YouTube URL in "${invalidItems[0].title}". Please paste a valid YouTube Unlisted link (e.g. https://youtu.be/... or https://youtube.com/watch?v=...).`
            });
            return;
        }

        setSaving(true);
        setStatusBanner(null);
        try {
            const cleaned = videos.map((v, idx) => ({
                id: v.id,
                category: v.category || 'overview',
                order: idx + 1,
                title: (v.title || '').trim() || 'Untitled Tutorial',
                duration: (v.duration || '').trim() || '—',
                description: (v.description || '').trim(),
                youtubeUrl: (v.youtubeUrl || '').trim(),
                enabled: v.enabled !== false,
                steps: Array.isArray(v.steps)
                    ? v.steps.map((s) => String(s).trim()).filter(Boolean)
                    : []
            }));

            await setDoc(
                doc(db, 'website_content', 'principal_tutorials'),
                {
                    videos: cleaned,
                    updatedAt: serverTimestamp()
                },
                { merge: true }
            );

            setVideos(cleaned);
            setDirty(false);
            setLastUpdated(new Date());
            setStatusBanner({
                type: 'success',
                text: 'Published! All schools’ Principal Webapp Video Tutorials Hub updated live immediately.'
            });
        } catch (err) {
            console.error('Error saving tutorials:', err);
            setStatusBanner({
                type: 'error',
                text: `Save failed: ${err?.message || 'Permission or network error'}`
            });
        } finally {
            setSaving(false);
        }
    };

    const stats = useMemo(() => {
        const total = videos.length;
        const live = videos.filter((v) => v.enabled !== false && extractYouTubeId(v.youtubeUrl)).length;
        const hidden = videos.filter((v) => v.enabled === false).length;
        const pending = total - live - hidden;
        return { total, live, pending: Math.max(0, pending), hidden };
    }, [videos]);

    const filteredVideos = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return [...videos]
            .sort((a, b) => (a.order || 999) - (b.order || 999))
            .filter((v) => {
                if (activeCategory !== 'all' && v.category !== activeCategory) return false;
                if (!q) return true;
                return (
                    (v.title || '').toLowerCase().includes(q) ||
                    (v.description || '').toLowerCase().includes(q) ||
                    (v.youtubeUrl || '').toLowerCase().includes(q)
                );
            });
    }, [videos, activeCategory, searchQuery]);

    const fontFamily = "'Segoe UI', Tahoma, Verdana, sans-serif";

    return (
        <div
            style={{
                fontFamily,
                color: '#0F172A',
                maxWidth: '1280px',
                margin: '0 auto',
                paddingBottom: '48px'
            }}
        >
            {/* Header Bar */}
            <div
                style={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    borderRadius: '10px',
                    padding: '20px 24px',
                    marginBottom: '18px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '16px',
                    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)'
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <div
                        style={{
                            width: '46px',
                            height: '46px',
                            borderRadius: '10px',
                            background: 'linear-gradient(135deg, #2563EB, #1D4ED8)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#FFFFFF',
                            flexShrink: 0,
                            boxShadow: '0 4px 10px rgba(37, 99, 235, 0.25)'
                        }}
                    >
                        <PlayCircle size={24} />
                    </div>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <h1 style={{ margin: 0, fontSize: '20px', fontWeight: '800', color: '#0F172A' }}>
                                Principal Video Tutorials Manager
                            </h1>
                            <span
                                style={{
                                    fontSize: '11px',
                                    fontWeight: '700',
                                    padding: '2px 8px',
                                    borderRadius: '999px',
                                    backgroundColor: '#EFF6FF',
                                    color: '#1D4ED8',
                                    border: '1px solid #BFDBFE'
                                }}
                            >
                                GLOBAL LIVE SYNC
                            </span>
                        </div>
                        <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748B' }}>
                            Paste YouTube Unlisted links below and click <strong>Save &amp; Publish</strong> — every school’s Principal Webapp updates instantly.
                        </p>
                    </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        onClick={loadTutorials}
                        disabled={loading || saving}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '9px 14px',
                            borderRadius: '7px',
                            border: '1px solid #CBD5E1',
                            backgroundColor: '#FFFFFF',
                            color: '#334155',
                            fontSize: '13px',
                            fontWeight: '600',
                            cursor: loading || saving ? 'not-allowed' : 'pointer',
                            fontFamily: 'inherit'
                        }}
                    >
                        <RefreshCw size={15} />
                        <span>Reload</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleSyncEnglishDefaults}
                        disabled={loading || saving}
                        title="Update default module descriptions to English without touching your YouTube links"
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '9px 14px',
                            borderRadius: '7px',
                            border: '1px solid #CBD5E1',
                            backgroundColor: '#F8FAFC',
                            color: '#334155',
                            fontSize: '13px',
                            fontWeight: '600',
                            cursor: loading || saving ? 'not-allowed' : 'pointer',
                            fontFamily: 'inherit'
                        }}
                    >
                        <Sparkles size={15} />
                        <span>Sync English Text</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleAddCustomVideo}
                        disabled={saving}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '9px 14px',
                            borderRadius: '7px',
                            border: '1px solid #93C5FD',
                            backgroundColor: '#EFF6FF',
                            color: '#1D4ED8',
                            fontSize: '13px',
                            fontWeight: '700',
                            cursor: saving ? 'not-allowed' : 'pointer',
                            fontFamily: 'inherit'
                        }}
                    >
                        <Plus size={15} />
                        <span>Add Tutorial</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleSaveAll}
                        disabled={saving || loading}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '9px 18px',
                            borderRadius: '7px',
                            border: 'none',
                            background: dirty
                                ? 'linear-gradient(135deg, #2563EB, #1D4ED8)'
                                : '#1E293B',
                            color: '#FFFFFF',
                            fontSize: '13px',
                            fontWeight: '700',
                            cursor: saving || loading ? 'not-allowed' : 'pointer',
                            boxShadow: dirty ? '0 4px 12px rgba(37, 99, 235, 0.3)' : 'none',
                            fontFamily: 'inherit'
                        }}
                    >
                        <Save size={15} />
                        <span>{saving ? 'Publishing...' : dirty ? 'Save & Publish Changes' : 'Save & Publish to All Schools'}</span>
                    </button>
                </div>
            </div>

            {/* Status Toast Banner */}
            {statusBanner && (
                <div
                    style={{
                        marginBottom: '16px',
                        padding: '12px 16px',
                        borderRadius: '8px',
                        border: statusBanner.type === 'success' ? '1px solid #86EFAC' : '1px solid #FECACA',
                        backgroundColor: statusBanner.type === 'success' ? '#F0FDF4' : '#FEF2F2',
                        color: statusBanner.type === 'success' ? '#166534' : '#991B1B',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        fontSize: '13px',
                        fontWeight: '600'
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {statusBanner.type === 'success' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
                        <span>{statusBanner.text}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setStatusBanner(null)}
                        style={{
                            border: 'none',
                            background: 'transparent',
                            color: 'inherit',
                            cursor: 'pointer',
                            padding: '2px'
                        }}
                    >
                        <X size={16} />
                    </button>
                </div>
            )}

            {/* KPI Summary Cards */}
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                    gap: '12px',
                    marginBottom: '18px'
                }}
            >
                <div
                    style={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #CBD5E1',
                        borderRadius: '8px',
                        padding: '14px 16px'
                    }}
                >
                    <div style={{ fontSize: '11.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>
                        Total Modules
                    </div>
                    <div style={{ fontSize: '24px', fontWeight: '800', color: '#0F172A', marginTop: '4px' }}>
                        {stats.total}
                    </div>
                </div>

                <div
                    style={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #BBF7D0',
                        borderRadius: '8px',
                        padding: '14px 16px'
                    }}
                >
                    <div style={{ fontSize: '11.5px', fontWeight: '700', color: '#15803D', textTransform: 'uppercase' }}>
                        Live on Principal App
                    </div>
                    <div style={{ fontSize: '24px', fontWeight: '800', color: '#16A34A', marginTop: '4px' }}>
                        {stats.live}
                    </div>
                </div>

                <div
                    style={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #FDE68A',
                        borderRadius: '8px',
                        padding: '14px 16px'
                    }}
                >
                    <div style={{ fontSize: '11.5px', fontWeight: '700', color: '#B45309', textTransform: 'uppercase' }}>
                        Awaiting YouTube Link
                    </div>
                    <div style={{ fontSize: '24px', fontWeight: '800', color: '#D97706', marginTop: '4px' }}>
                        {stats.pending}
                    </div>
                </div>

                <div
                    style={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #CBD5E1',
                        borderRadius: '8px',
                        padding: '14px 16px'
                    }}
                >
                    <div style={{ fontSize: '11.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>
                        Last Published
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: '700', color: '#334155', marginTop: '10px' }}>
                        {lastUpdated
                            ? lastUpdated.toLocaleString('en-PK', {
                                  day: '2-digit',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit'
                              })
                            : 'Not published yet'}
                    </div>
                </div>
            </div>

            {/* Filter & Search Toolbar */}
            <div
                style={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    borderRadius: '8px',
                    padding: '12px 14px',
                    marginBottom: '16px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px'
                }}
            >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {TUTORIAL_CATEGORIES.map((cat) => {
                        const isActive = activeCategory === cat.id;
                        const count =
                            cat.id === 'all'
                                ? videos.length
                                : videos.filter((v) => v.category === cat.id).length;
                        return (
                            <button
                                key={cat.id}
                                type="button"
                                onClick={() => setActiveCategory(cat.id)}
                                style={{
                                    padding: '6px 12px',
                                    borderRadius: '6px',
                                    border: isActive ? '1px solid #2563EB' : '1px solid #E2E8F0',
                                    backgroundColor: isActive ? '#EFF6FF' : '#F8FAFC',
                                    color: isActive ? '#1D4ED8' : '#475569',
                                    fontSize: '12.5px',
                                    fontWeight: isActive ? '700' : '600',
                                    cursor: 'pointer',
                                    fontFamily: 'inherit'
                                }}
                            >
                                {cat.label} ({count})
                            </button>
                        );
                    })}
                </div>

                <div style={{ position: 'relative', minWidth: '240px', flex: '0 1 280px' }}>
                    <Search
                        size={15}
                        style={{
                            position: 'absolute',
                            left: '10px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            color: '#94A3B8'
                        }}
                    />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search tutorial title or link..."
                        style={{
                            width: '100%',
                            boxSizing: 'border-box',
                            padding: '7px 10px 7px 32px',
                            borderRadius: '6px',
                            border: '1px solid #CBD5E1',
                            fontSize: '13px',
                            outline: 'none',
                            fontFamily: 'inherit'
                        }}
                    />
                </div>
            </div>

            {/* Loading State */}
            {loading ? (
                <div
                    style={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #CBD5E1',
                        borderRadius: '10px',
                        padding: '48px',
                        textAlign: 'center',
                        color: '#64748B',
                        fontSize: '14px',
                        fontWeight: '600'
                    }}
                >
                    Loading tutorial catalog from Firestore...
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {filteredVideos.map((video, idx) => {
                        const ytId = extractYouTubeId(video.youtubeUrl);
                        const hasUrlText = Boolean((video.youtubeUrl || '').trim());
                        const isInvalidUrl = hasUrlText && !ytId;
                        const thumbUrl = ytId ? getYouTubeThumbnail(ytId) : '';
                        const isEnabled = video.enabled !== false;
                        const isStepsOpen = expandedStepsId === video.id;

                        return (
                            <div
                                key={video.id}
                                style={{
                                    backgroundColor: '#FFFFFF',
                                    border: isInvalidUrl
                                        ? '1.5px solid #F87171'
                                        : ytId && isEnabled
                                        ? '1px solid #93C5FD'
                                        : '1px solid #CBD5E1',
                                    borderRadius: '10px',
                                    padding: '16px',
                                    opacity: isEnabled ? 1 : 0.72,
                                    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.03)'
                                }}
                            >
                                <div
                                    style={{
                                        display: 'grid',
                                        gridTemplateColumns: '210px 1fr',
                                        gap: '18px',
                                        alignItems: 'start'
                                    }}
                                >
                                    {/* Left: Thumbnail Preview + Quick Actions */}
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                        <div
                                            onClick={() => ytId && setPreviewVideo(video)}
                                            style={{
                                                position: 'relative',
                                                width: '100%',
                                                aspectRatio: '16 / 9',
                                                borderRadius: '8px',
                                                overflow: 'hidden',
                                                backgroundColor: '#0F172A',
                                                border: '1px solid #E2E8F0',
                                                cursor: ytId ? 'pointer' : 'default',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center'
                                            }}
                                            title={ytId ? 'Click to preview video' : 'Paste a YouTube Unlisted link'}
                                        >
                                            {thumbUrl ? (
                                                <>
                                                    <img
                                                        src={thumbUrl}
                                                        alt={video.title}
                                                        style={{
                                                            width: '100%',
                                                            height: '100%',
                                                            objectFit: 'cover'
                                                        }}
                                                    />
                                                    <div
                                                        style={{
                                                            position: 'absolute',
                                                            inset: 0,
                                                            background: 'rgba(15, 23, 42, 0.28)',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center'
                                                        }}
                                                    >
                                                        <div
                                                            style={{
                                                                width: '40px',
                                                                height: '40px',
                                                                borderRadius: '50%',
                                                                backgroundColor: 'rgba(37, 99, 235, 0.95)',
                                                                color: '#FFFFFF',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                boxShadow: '0 4px 12px rgba(0,0,0,0.35)'
                                                            }}
                                                        >
                                                            <PlayCircle size={22} />
                                                        </div>
                                                    </div>
                                                </>
                                            ) : (
                                                <div
                                                    style={{
                                                        textAlign: 'center',
                                                        padding: '10px',
                                                        color: '#94A3B8',
                                                        fontSize: '11.5px',
                                                        fontWeight: '600'
                                                    }}
                                                >
                                                    <Youtube size={24} style={{ marginBottom: '4px', opacity: 0.7 }} />
                                                    <div>No Link Yet</div>
                                                </div>
                                            )}

                                            {/* Order badge */}
                                            <span
                                                style={{
                                                    position: 'absolute',
                                                    top: '6px',
                                                    left: '6px',
                                                    backgroundColor: 'rgba(15, 23, 42, 0.85)',
                                                    color: '#FFFFFF',
                                                    fontSize: '11px',
                                                    fontWeight: '700',
                                                    padding: '2px 7px',
                                                    borderRadius: '4px'
                                                }}
                                            >
                                                #{video.order || idx + 1}
                                            </span>
                                        </div>

                                        {/* Row action buttons under thumbnail */}
                                        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                                            <button
                                                type="button"
                                                onClick={() => updateVideoField(video.id, 'enabled', !isEnabled)}
                                                style={{
                                                    flex: 1,
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    gap: '4px',
                                                    padding: '5px 8px',
                                                    borderRadius: '5px',
                                                    border: isEnabled ? '1px solid #BBF7D0' : '1px solid #CBD5E1',
                                                    backgroundColor: isEnabled ? '#F0FDF4' : '#F1F5F9',
                                                    color: isEnabled ? '#15803D' : '#475569',
                                                    fontSize: '11.5px',
                                                    fontWeight: '700',
                                                    cursor: 'pointer',
                                                    fontFamily: 'inherit'
                                                }}
                                                title={isEnabled ? 'Visible in Principal App' : 'Hidden from Principal App'}
                                            >
                                                {isEnabled ? <Eye size={13} /> : <EyeOff size={13} />}
                                                <span>{isEnabled ? 'Visible' : 'Hidden'}</span>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => handleMove(video.id, 'up')}
                                                title="Move Up"
                                                style={{
                                                    padding: '5px 7px',
                                                    borderRadius: '5px',
                                                    border: '1px solid #CBD5E1',
                                                    backgroundColor: '#FFFFFF',
                                                    color: '#334155',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                <ArrowUp size={13} />
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => handleMove(video.id, 'down')}
                                                title="Move Down"
                                                style={{
                                                    padding: '5px 7px',
                                                    borderRadius: '5px',
                                                    border: '1px solid #CBD5E1',
                                                    backgroundColor: '#FFFFFF',
                                                    color: '#334155',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                <ArrowDown size={13} />
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => handleDeleteVideo(video.id)}
                                                title="Delete Tutorial"
                                                style={{
                                                    padding: '5px 7px',
                                                    borderRadius: '5px',
                                                    border: '1px solid #FECACA',
                                                    backgroundColor: '#FEF2F2',
                                                    color: '#DC2626',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                <Trash2 size={13} />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Right: Form Fields */}
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
                                        {/* Row 1: YouTube URL (Most Important Field) */}
                                        <div>
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    marginBottom: '4px',
                                                    gap: '8px',
                                                    flexWrap: 'wrap'
                                                }}
                                            >
                                                <label style={{ fontSize: '12px', fontWeight: '700', color: '#1E293B', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                                    <Youtube size={14} style={{ color: '#DC2626' }} />
                                                    <span>YouTube Unlisted Video Link (or 11-char ID)</span>
                                                </label>

                                                {ytId ? (
                                                    <span
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '4px',
                                                            fontSize: '11.5px',
                                                            fontWeight: '700',
                                                            color: '#15803D',
                                                            backgroundColor: '#F0FDF4',
                                                            border: '1px solid #BBF7D0',
                                                            padding: '2px 8px',
                                                            borderRadius: '999px'
                                                        }}
                                                    >
                                                        <Check size={12} /> Valid ID: {ytId}
                                                    </span>
                                                ) : isInvalidUrl ? (
                                                    <span
                                                        style={{
                                                            fontSize: '11.5px',
                                                            fontWeight: '700',
                                                            color: '#DC2626',
                                                            backgroundColor: '#FEF2F2',
                                                            border: '1px solid #FECACA',
                                                            padding: '2px 8px',
                                                            borderRadius: '999px'
                                                        }}
                                                    >
                                                        Invalid YouTube URL
                                                    </span>
                                                ) : (
                                                    <span
                                                        style={{
                                                            fontSize: '11.5px',
                                                            fontWeight: '600',
                                                            color: '#B45309',
                                                            backgroundColor: '#FFFBEB',
                                                            border: '1px solid #FDE68A',
                                                            padding: '2px 8px',
                                                            borderRadius: '999px'
                                                        }}
                                                    >
                                                        Shows as “Coming Soon”
                                                    </span>
                                                )}
                                            </div>

                                            <div style={{ display: 'flex', gap: '8px' }}>
                                                <input
                                                    type="text"
                                                    value={video.youtubeUrl || ''}
                                                    onChange={(e) => updateVideoField(video.id, 'youtubeUrl', e.target.value)}
                                                    placeholder="https://youtu.be/xxxxxxxxxxx  or  https://www.youtube.com/watch?v=xxxxxxxxxxx"
                                                    style={{
                                                        flex: 1,
                                                        padding: '8px 11px',
                                                        borderRadius: '6px',
                                                        border: isInvalidUrl
                                                            ? '1.5px solid #EF4444'
                                                            : ytId
                                                            ? '1.5px solid #22C55E'
                                                            : '1px solid #CBD5E1',
                                                        fontSize: '13px',
                                                        fontFamily: 'Consolas, monospace',
                                                        backgroundColor: '#F8FAFC',
                                                        outline: 'none'
                                                    }}
                                                />
                                                {ytId && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setPreviewVideo(video)}
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '5px',
                                                            padding: '0 12px',
                                                            borderRadius: '6px',
                                                            border: '1px solid #93C5FD',
                                                            backgroundColor: '#EFF6FF',
                                                            color: '#1D4ED8',
                                                            fontSize: '12px',
                                                            fontWeight: '700',
                                                            cursor: 'pointer',
                                                            fontFamily: 'inherit',
                                                            whiteSpace: 'nowrap'
                                                        }}
                                                    >
                                                        <PlayCircle size={14} />
                                                        <span>Test Play</span>
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        {/* Row 2: Title + Category + Duration */}
                                        <div
                                            style={{
                                                display: 'grid',
                                                gridTemplateColumns: '1fr 180px 100px',
                                                gap: '10px'
                                            }}
                                        >
                                            <div>
                                                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '3px' }}>
                                                    Title
                                                </label>
                                                <input
                                                    type="text"
                                                    value={video.title || ''}
                                                    onChange={(e) => updateVideoField(video.id, 'title', e.target.value)}
                                                    style={{
                                                        width: '100%',
                                                        boxSizing: 'border-box',
                                                        padding: '7px 10px',
                                                        borderRadius: '6px',
                                                        border: '1px solid #CBD5E1',
                                                        fontSize: '13px',
                                                        fontWeight: '600',
                                                        fontFamily: 'inherit'
                                                    }}
                                                />
                                            </div>

                                            <div>
                                                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '3px' }}>
                                                    Category
                                                </label>
                                                <select
                                                    value={video.category || 'overview'}
                                                    onChange={(e) => updateVideoField(video.id, 'category', e.target.value)}
                                                    style={{
                                                        width: '100%',
                                                        boxSizing: 'border-box',
                                                        padding: '7px 8px',
                                                        borderRadius: '6px',
                                                        border: '1px solid #CBD5E1',
                                                        fontSize: '12.5px',
                                                        fontWeight: '600',
                                                        backgroundColor: '#FFFFFF',
                                                        fontFamily: 'inherit'
                                                    }}
                                                >
                                                    {TUTORIAL_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                                                        <option key={c.id} value={c.id}>
                                                            {c.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div>
                                                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '3px' }}>
                                                    Duration
                                                </label>
                                                <input
                                                    type="text"
                                                    value={video.duration || ''}
                                                    onChange={(e) => updateVideoField(video.id, 'duration', e.target.value)}
                                                    placeholder="2:05"
                                                    style={{
                                                        width: '100%',
                                                        boxSizing: 'border-box',
                                                        padding: '7px 10px',
                                                        borderRadius: '6px',
                                                        border: '1px solid #CBD5E1',
                                                        fontSize: '13px',
                                                        fontFamily: 'inherit'
                                                    }}
                                                />
                                            </div>
                                        </div>

                                        {/* Row 3: Description */}
                                        <div>
                                            <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '3px' }}>
                                                Short Description (Shown on Principal Video Card)
                                            </label>
                                            <input
                                                type="text"
                                                value={video.description || ''}
                                                onChange={(e) => updateVideoField(video.id, 'description', e.target.value)}
                                                style={{
                                                    width: '100%',
                                                    boxSizing: 'border-box',
                                                    padding: '7px 10px',
                                                    borderRadius: '6px',
                                                    border: '1px solid #CBD5E1',
                                                    fontSize: '12.5px',
                                                    color: '#334155',
                                                    fontFamily: 'inherit'
                                                }}
                                            />
                                        </div>

                                        {/* Row 4: Collapsible Key Steps */}
                                        <div>
                                            <button
                                                type="button"
                                                onClick={() => setExpandedStepsId(isStepsOpen ? null : video.id)}
                                                style={{
                                                    border: 'none',
                                                    background: 'transparent',
                                                    color: '#2563EB',
                                                    fontSize: '12px',
                                                    fontWeight: '700',
                                                    cursor: 'pointer',
                                                    padding: 0,
                                                    fontFamily: 'inherit'
                                                }}
                                            >
                                                {isStepsOpen
                                                    ? '▾ Hide "What You Will Learn" bullet points'
                                                    : `▸ Edit "What You Will Learn" bullet points (${(video.steps || []).length})`}
                                            </button>

                                            {isStepsOpen && (
                                                <textarea
                                                    rows={3}
                                                    value={(video.steps || []).join('\n')}
                                                    onChange={(e) =>
                                                        updateVideoField(
                                                            video.id,
                                                            'steps',
                                                            e.target.value.split('\n')
                                                        )
                                                    }
                                                    placeholder="One bullet point per line..."
                                                    style={{
                                                        width: '100%',
                                                        boxSizing: 'border-box',
                                                        marginTop: '6px',
                                                        padding: '8px 10px',
                                                        borderRadius: '6px',
                                                        border: '1px solid #CBD5E1',
                                                        fontSize: '12.5px',
                                                        fontFamily: 'inherit',
                                                        resize: 'vertical'
                                                    }}
                                                />
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}

                    {filteredVideos.length === 0 && (
                        <div
                            style={{
                                backgroundColor: '#FFFFFF',
                                border: '1px solid #CBD5E1',
                                borderRadius: '10px',
                                padding: '36px',
                                textAlign: 'center',
                                color: '#64748B',
                                fontSize: '13.5px'
                            }}
                        >
                            No tutorials match your current filter.
                        </div>
                    )}
                </div>
            )}

            {/* Floating Unsaved Reminder Bar */}
            {dirty && (
                <div
                    style={{
                        position: 'fixed',
                        bottom: '20px',
                        right: '24px',
                        backgroundColor: '#0F172A',
                        color: '#FFFFFF',
                        padding: '12px 18px',
                        borderRadius: '10px',
                        boxShadow: '0 10px 30px rgba(15, 23, 42, 0.35)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '14px',
                        zIndex: 1200
                    }}
                >
                    <span style={{ fontSize: '13px', fontWeight: '600' }}>
                        You have unsaved tutorial changes.
                    </span>
                    <button
                        type="button"
                        onClick={handleSaveAll}
                        disabled={saving}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '7px 14px',
                            borderRadius: '6px',
                            border: 'none',
                            backgroundColor: '#2563EB',
                            color: '#FFFFFF',
                            fontSize: '12.5px',
                            fontWeight: '700',
                            cursor: saving ? 'not-allowed' : 'pointer',
                            fontFamily: 'inherit'
                        }}
                    >
                        <Save size={14} />
                        <span>{saving ? 'Publishing...' : 'Publish Now'}</span>
                    </button>
                </div>
            )}

            {/* Test Video Preview Modal (Portal — Dark Cinema Frame, Zero White Borders) */}
            {previewVideo && createPortal(
                <div
                    onClick={() => setPreviewVideo(null)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(2, 6, 23, 0.88)',
                        backdropFilter: 'blur(8px)',
                        zIndex: 99999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '20px'
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            width: '100%',
                            maxWidth: '900px',
                            backgroundColor: '#0f172a',
                            border: '1px solid rgba(148, 163, 184, 0.2)',
                            borderRadius: '14px',
                            overflow: 'hidden',
                            boxShadow: '0 28px 80px rgba(0, 0, 0, 0.7)'
                        }}
                    >
                        <div
                            style={{
                                padding: '12px 18px',
                                borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '12px',
                                backgroundColor: '#0f172a'
                            }}
                        >
                            <div style={{ fontWeight: '700', fontSize: '15px', color: '#f8fafc' }}>
                                Preview: {previewVideo.title}
                            </div>
                            <button
                                type="button"
                                onClick={() => setPreviewVideo(null)}
                                style={{
                                    border: 'none',
                                    background: 'rgba(255, 255, 255, 0.1)',
                                    borderRadius: '6px',
                                    width: '30px',
                                    height: '30px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                    color: '#f8fafc'
                                }}
                            >
                                <X size={16} />
                            </button>
                        </div>
                        <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', backgroundColor: '#000000', overflow: 'hidden' }}>
                            <iframe
                                src={getYouTubeEmbedUrl(previewVideo.youtubeUrl)}
                                title={previewVideo.title}
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                                allowFullScreen
                                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none', display: 'block', background: '#000000' }}
                            />
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default VideoTutorialsManager;
