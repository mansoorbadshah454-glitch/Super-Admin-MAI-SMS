import React, { useState, useEffect } from 'react';
import {
  doc,
  setDoc,
  collection,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../firebase';
import {
  Globe,
  Monitor,
  Tablet,
  Smartphone,
  Save,
  RotateCcw,
  Sparkles,
  Star,
  Video,
  FileText,
  Users,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Palette,
  Link2,
  Layout,
  BarChart3,
  Columns,
  CreditCard,
  PhoneCall,
  Building2,
  Lock,
} from 'lucide-react';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import {
  DEFAULT_STUDIO_CONTENT,
  deepMergeContent,
} from '../components/website-studio/defaultWebsiteContent';
import LiveWebsiteCanvas from '../components/website-studio/LiveWebsiteCanvas';
import CollectionsAndLeadsManager from '../components/website-studio/CollectionsAndLeadsManager';

const inputStyle = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: '8px',
  border: '1px solid #CBD5E1',
  fontSize: '12.5px',
  outline: 'none',
  backgroundColor: '#FFFFFF',
  color: '#0F172A',
  boxSizing: 'border-box',
  fontFamily: 'inherit',
};

const labelStyle = {
  display: 'block',
  fontSize: '11px',
  fontWeight: 700,
  color: '#475569',
  marginBottom: '4px',
  textTransform: 'uppercase',
  letterSpacing: '0.03em',
};

const INSPECTOR_SECTIONS = [
  { id: 'brand', label: 'Brand', icon: Palette },
  { id: 'portals', label: 'Logins', icon: Link2 },
  { id: 'hero', label: 'Hero', icon: Layout },
  { id: 'stats', label: 'Stats', icon: BarChart3 },
  { id: 'comparison', label: 'Compare', icon: Columns },
  { id: 'pricing', label: 'Pricing', icon: CreditCard },
  { id: 'about', label: 'About Us', icon: Building2 },
  { id: 'contact', label: 'Contact', icon: PhoneCall },
];

export default function WebsiteStudio() {
  const { isMasterAdmin } = useAdminAuth();
  const [activeMode, setActiveMode] = useState('editor'); // 'editor' | 'reviews' | 'videos' | 'posts' | 'leads'
  const [viewport, setViewport] = useState('desktop'); // 'desktop' | 'tablet' | 'mobile'
  const [activeSection, setActiveSection] = useState('hero');

  const [savedContent, setSavedContent] = useState(DEFAULT_STUDIO_CONTENT);
  const [draft, setDraft] = useState(DEFAULT_STUDIO_CONTENT);
  const [dirty, setDirty] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [uploadingField, setUploadingField] = useState('');
  const [toast, setToast] = useState(null);

  // Live collections
  const [reviews, setReviews] = useState([]);
  const [videos, setVideos] = useState([]);
  const [posts, setPosts] = useState([]);
  const [leads, setLeads] = useState([]);
  const [bdos, setBdos] = useState([]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    const unsubMain = onSnapshot(doc(db, 'website_content', 'main'), (snap) => {
      if (snap.exists()) {
        const merged = deepMergeContent(DEFAULT_STUDIO_CONTENT, snap.data());
        setSavedContent(merged);
        setDraft((prev) => (dirty ? prev : merged));
      }
    });

    const unsubReviews = onSnapshot(collection(db, 'website_reviews'), (snap) => {
      setReviews(
        snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.order || 99) - (b.order || 99))
      );
    });

    const unsubVideos = onSnapshot(collection(db, 'website_videos'), (snap) => {
      setVideos(
        snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.order || 99) - (b.order || 99))
      );
    });

    const unsubPosts = onSnapshot(collection(db, 'website_posts'), (snap) => {
      setPosts(
        snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')))
      );
    });

    const unsubLeads = onSnapshot(collection(db, 'website_leads'), (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setLeads(list);
    });

    const unsubUsers = onSnapshot(collection(db, 'global_users'), (snap) => {
      const bdoList = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((u) => u.role === 'bdo' && u.status !== 'disabled');
      setBdos(bdoList);
    });

    return () => {
      unsubMain();
      unsubReviews();
      unsubVideos();
      unsubPosts();
      unsubLeads();
      unsubUsers();
    };
  }, []);

  const updateSection = (sectionKey, field, value) => {
    // Hard RBAC lock: About Us (Legal/SECP/CEO) is strictly Master Admin only
    if (sectionKey === 'about' && !isMasterAdmin) return;
    setDraft((prev) => ({
      ...prev,
      [sectionKey]: {
        ...prev[sectionKey],
        [field]: value,
      },
    }));
    setDirty(true);
  };

  const handleImageUpload = async (file, sectionKey, field, folder) => {
    if (!file) return;
    if (sectionKey === 'about' && !isMasterAdmin) return;
    setUploadingField(`${sectionKey}.${field}`);
    try {
      const storageRef = ref(storage, `website_media/${folder}/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      updateSection(sectionKey, field, url);
      showToast('Image uploaded! Click "Publish Live" to save.', 'success');
    } catch (err) {
      showToast(`Upload failed: ${err.message}`, 'error');
    } finally {
      setUploadingField('');
    }
  };

  const handlePublishLive = async () => {
    setPublishing(true);
    try {
      const payloadToPublish = isMasterAdmin
        ? draft
        : { ...draft, about: savedContent.about };
      await setDoc(
        doc(db, 'website_content', 'main'),
        {
          ...payloadToPublish,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setSavedContent(payloadToPublish);
      setDirty(false);
      showToast('Website published live! Visitors see changes immediately.', 'success');
    } catch (err) {
      console.error('Publish error:', err);
      showToast(`Publish failed: ${err.message}`, 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleReset = () => {
    setDraft(savedContent);
    setDirty(false);
    showToast('Draft reset to last published version.', 'success');
  };

  const newLeadsCount = leads.filter((l) => (l.status || 'new') === 'new').length;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: 'calc(100vh - 24px)',
        margin: '-12px',
        backgroundColor: '#F1F5F9',
        fontFamily: "'Segoe UI', Tahoma, Verdana, sans-serif",
        overflow: 'hidden',
      }}
    >
      {/* TOP CANVA-STYLE STUDIO TOOLBAR */}
      <div
        style={{
          height: 58,
          background: '#0F172A',
          color: '#FFFFFF',
          padding: '0 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          borderBottom: '1px solid #1E293B',
          flexShrink: 0,
        }}
      >
        {/* Left: Studio Branding & Mode Switcher */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 9,
                background: 'linear-gradient(135deg, #4f46e5, #06b6d4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Globe size={17} color="#fff" />
            </div>
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 800, lineHeight: 1.1 }}>
                Website Studio
              </div>
              <div style={{ fontSize: 10, color: '#94A3B8', fontWeight: 600 }}>
                Canva-Style Live CMS
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              background: '#1E293B',
              padding: 4,
              borderRadius: 10,
            }}
          >
            {[
              { id: 'editor', label: 'Visual Editor', icon: Sparkles },
              { id: 'reviews', label: 'Reviews', icon: Star },
              { id: 'videos', label: 'Principal Videos', icon: Video },
              { id: 'posts', label: 'Blog Posts', icon: FileText },
              { id: 'leads', label: 'Leads & BDOs', icon: Users, badge: newLeadsCount },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveMode(tab.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 11px',
                    borderRadius: 7,
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: 12,
                    fontWeight: 700,
                    background: active ? '#4f46e5' : 'transparent',
                    color: active ? '#fff' : '#CBD5E1',
                  }}
                >
                  <Icon size={13} />
                  <span>{tab.label}</span>
                  {tab.badge > 0 && (
                    <span
                      style={{
                        background: '#10B981',
                        color: '#0F172A',
                        borderRadius: 999,
                        padding: '1px 6px',
                        fontSize: 10,
                        fontWeight: 900,
                      }}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Center/Right: Viewport Switcher & Publish Live */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {activeMode === 'editor' && (
            <>
              <div
                style={{
                  display: 'flex',
                  background: '#1E293B',
                  padding: 3,
                  borderRadius: 8,
                  gap: 2,
                }}
              >
                {[
                  { id: 'desktop', icon: Monitor, title: 'Desktop View' },
                  { id: 'tablet', icon: Tablet, title: 'Tablet View' },
                  { id: 'mobile', icon: Smartphone, title: 'Mobile View' },
                ].map((vp) => {
                  const Icon = vp.icon;
                  const active = viewport === vp.id;
                  return (
                    <button
                      key={vp.id}
                      type="button"
                      title={vp.title}
                      onClick={() => setViewport(vp.id)}
                      style={{
                        padding: '5px 8px',
                        borderRadius: 6,
                        border: 'none',
                        cursor: 'pointer',
                        background: active ? '#334155' : 'transparent',
                        color: active ? '#38BDF8' : '#94A3B8',
                        display: 'flex',
                        alignItems: 'center',
                      }}
                    >
                      <Icon size={15} />
                    </button>
                  );
                })}
              </div>

              {dirty && (
                <button
                  type="button"
                  onClick={handleReset}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '7px 11px',
                    borderRadius: 8,
                    border: '1px solid #475569',
                    background: 'transparent',
                    color: '#CBD5E1',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <RotateCcw size={13} />
                  Reset
                </button>
              )}

              <button
                type="button"
                onClick={handlePublishLive}
                disabled={publishing}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 16px',
                  borderRadius: 9,
                  border: 'none',
                  background: dirty
                    ? 'linear-gradient(135deg, #10b981, #06b6d4)'
                    : 'linear-gradient(135deg, #4f46e5, #06b6d4)',
                  color: '#FFFFFF',
                  fontSize: 12.5,
                  fontWeight: 800,
                  cursor: 'pointer',
                  boxShadow: '0 4px 14px rgba(6, 182, 212, 0.35)',
                }}
              >
                {publishing ? <Loader2 size={14} /> : <Save size={14} />}
                <span>{publishing ? 'Publishing...' : dirty ? 'Publish Changes Live' : 'Publish Live'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* TOAST NOTIFICATION */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 22,
            right: 22,
            zIndex: 9999,
            background: toast.type === 'error' ? '#DC2626' : '#0F172A',
            color: '#fff',
            padding: '11px 16px',
            borderRadius: 10,
            boxShadow: '0 10px 28px rgba(0,0,0,0.25)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          {toast.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} color="#34D399" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* MAIN STUDIO WORKSPACE */}
      {activeMode !== 'editor' ? (
        <div style={{ flex: 1, overflow: 'hidden' }}>
          <CollectionsAndLeadsManager
            activeTab={activeMode}
            reviews={reviews}
            videos={videos}
            posts={posts}
            leads={leads}
            bdos={bdos}
            onNotify={showToast}
          />
        </div>
      ) : (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', overflow: 'hidden' }}>
          {/* LEFT CANVA-STYLE INSPECTOR SIDEBAR */}
          <div
            style={{
              width: 365,
              background: '#FFFFFF',
              borderRight: '1px solid #CBD5E1',
              display: 'flex',
              flexDirection: 'column',
              flexShrink: 0,
              overflow: 'hidden',
            }}
          >
            {/* Section Selector Grid */}
            <div
              style={{
                padding: 10,
                borderBottom: '1px solid #E2E8F0',
                background: '#F8FAFC',
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: 5,
              }}
            >
              {INSPECTOR_SECTIONS.map((sec) => {
                const Icon = sec.icon;
                const active = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setActiveSection(sec.id)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 3,
                      padding: '7px 4px',
                      borderRadius: 8,
                      border: active ? '1.5px solid #4f46e5' : '1px solid #E2E8F0',
                      background: active ? '#EEF2FF' : '#FFFFFF',
                      color: active ? '#4338CA' : '#475569',
                      cursor: 'pointer',
                      fontSize: 10.5,
                      fontWeight: 700,
                    }}
                  >
                    <Icon size={14} />
                    <span>{sec.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Section Controls */}
            <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 13 }}>
              {/* BRAND */}
              {activeSection === 'brand' && (
                <>
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#0F172A' }}>Brand Identity & Theme Colors</div>
                  <div>
                    <label style={labelStyle}>Product Name</label>
                    <input style={inputStyle} value={draft.brand.name} onChange={(e) => updateSection('brand', 'name', e.target.value)} />
                  </div>
                  <div>
                    <label style={labelStyle}>Tagline</label>
                    <input style={inputStyle} value={draft.brand.tagline} onChange={(e) => updateSection('brand', 'tagline', e.target.value)} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label style={labelStyle}>Primary Color</label>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input type="color" value={draft.brand.primaryColor} onChange={(e) => updateSection('brand', 'primaryColor', e.target.value)} style={{ width: 34, height: 34, border: 'none', cursor: 'pointer' }} />
                        <input style={inputStyle} value={draft.brand.primaryColor} onChange={(e) => updateSection('brand', 'primaryColor', e.target.value)} />
                      </div>
                    </div>
                    <div>
                      <label style={labelStyle}>Secondary Color</label>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input type="color" value={draft.brand.secondaryColor} onChange={(e) => updateSection('brand', 'secondaryColor', e.target.value)} style={{ width: 34, height: 34, border: 'none', cursor: 'pointer' }} />
                        <input style={inputStyle} value={draft.brand.secondaryColor} onChange={(e) => updateSection('brand', 'secondaryColor', e.target.value)} />
                      </div>
                    </div>
                  </div>
                  <div>
                    <label style={labelStyle}>Brand Logo (Upload or URL)</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input style={inputStyle} value={draft.brand.logoUrl} onChange={(e) => updateSection('brand', 'logoUrl', e.target.value)} />
                      <label style={{ padding: '8px 10px', borderRadius: 8, background: '#EFF6FF', color: '#1D4ED8', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>
                        {uploadingField === 'brand.logoUrl' ? <Loader2 size={14} /> : <Upload size={14} />}
                        <input type="file" accept="image/*" hidden onChange={(e) => handleImageUpload(e.target.files?.[0], 'brand', 'logoUrl', 'brand')} />
                      </label>
                    </div>
                  </div>
                </>
              )}

              {/* PORTALS & APP DOWNLOAD LINKS */}
              {activeSection === 'portals' && (
                <>
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#0F172A' }}>Navbar Login & App Download Links</div>
                  <div>
                    <label style={labelStyle}>Principal Portal Login URL</label>
                    <input style={inputStyle} value={draft.portals.principalLoginUrl} onChange={(e) => updateSection('portals', 'principalLoginUrl', e.target.value)} placeholder="https://mai-sms-a8dad.web.app/login" />
                  </div>
                  <div>
                    <label style={labelStyle}>Teacher Mobile App Link (Play Store / APK)</label>
                    <input style={inputStyle} value={draft.portals.teacherAppUrl} onChange={(e) => updateSection('portals', 'teacherAppUrl', e.target.value)} />
                  </div>
                  <div>
                    <label style={labelStyle}>Parent Mobile App Link (Play Store / APK)</label>
                    <input style={inputStyle} value={draft.portals.parentAppUrl} onChange={(e) => updateSection('portals', 'parentAppUrl', e.target.value)} />
                  </div>
                  <div>
                    <label style={labelStyle}>Driver GPS App Link (Play Store / APK)</label>
                    <input style={inputStyle} value={draft.portals.driverAppUrl} onChange={(e) => updateSection('portals', 'driverAppUrl', e.target.value)} />
                  </div>
                </>
              )}

              {/* HERO */}
              {activeSection === 'hero' && (
                <>
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#0F172A' }}>Hero Section (First 5 Seconds)</div>
                  <div>
                    <label style={labelStyle}>Top Badge Pill</label>
                    <input style={inputStyle} value={draft.hero.badge} onChange={(e) => updateSection('hero', 'badge', e.target.value)} />
                  </div>
                  <div>
                    <label style={labelStyle}>Main Headline</label>
                    <textarea rows={2} style={inputStyle} value={draft.hero.headline} onChange={(e) => updateSection('hero', 'headline', e.target.value)} />
                  </div>
                  <div>
                    <label style={labelStyle}>Gradient Highlight Text</label>
                    <input style={inputStyle} value={draft.hero.highlightText} onChange={(e) => updateSection('hero', 'highlightText', e.target.value)} />
                  </div>
                  <div>
                    <label style={labelStyle}>Subheadline</label>
                    <textarea rows={3} style={inputStyle} value={draft.hero.subheadline} onChange={(e) => updateSection('hero', 'subheadline', e.target.value)} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <div>
                      <label style={labelStyle}>Primary Button</label>
                      <input style={inputStyle} value={draft.hero.primaryCta} onChange={(e) => updateSection('hero', 'primaryCta', e.target.value)} />
                    </div>
                    <div>
                      <label style={labelStyle}>Secondary Button</label>
                      <input style={inputStyle} value={draft.hero.secondaryCta} onChange={(e) => updateSection('hero', 'secondaryCta', e.target.value)} />
                    </div>
                  </div>
                  <div>
                    <label style={labelStyle}>Trust Guarantee Line</label>
                    <input style={inputStyle} value={draft.hero.trustLine} onChange={(e) => updateSection('hero', 'trustLine', e.target.value)} />
                  </div>
                  <div>
                    <label style={labelStyle}>Hero Showcase Image (Upload or URL)</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input style={inputStyle} value={draft.hero.heroImageUrl} onChange={(e) => updateSection('hero', 'heroImageUrl', e.target.value)} />
                      <label style={{ padding: '8px 10px', borderRadius: 8, background: '#EFF6FF', color: '#1D4ED8', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>
                        {uploadingField === 'hero.heroImageUrl' ? <Loader2 size={14} /> : <Upload size={14} />}
                        <input type="file" accept="image/*" hidden onChange={(e) => handleImageUpload(e.target.files?.[0], 'hero', 'heroImageUrl', 'hero')} />
                      </label>
                    </div>
                  </div>
                </>
              )}

              {/* STATS */}
              {activeSection === 'stats' && (
                <>
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#0F172A' }}>Key Impact Stats Strip</div>
                  {(draft.stats || []).map((st, idx) => (
                    <div key={idx} style={{ padding: 10, borderRadius: 10, background: '#F8FAFC', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: '#4f46e5' }}>Stat #{idx + 1}</div>
                      <input
                        style={inputStyle}
                        value={st.value}
                        placeholder="Value (e.g. 100%)"
                        onChange={(e) => {
                          const next = [...draft.stats];
                          next[idx] = { ...next[idx], value: e.target.value };
                          setDraft((p) => ({ ...p, stats: next }));
                          setDirty(true);
                        }}
                      />
                      <input
                        style={inputStyle}
                        value={st.label}
                        placeholder="Label"
                        onChange={(e) => {
                          const next = [...draft.stats];
                          next[idx] = { ...next[idx], label: e.target.value };
                          setDraft((p) => ({ ...p, stats: next }));
                          setDirty(true);
                        }}
                      />
                      <input
                        style={inputStyle}
                        value={st.sub}
                        placeholder="Subtext"
                        onChange={(e) => {
                          const next = [...draft.stats];
                          next[idx] = { ...next[idx], sub: e.target.value };
                          setDraft((p) => ({ ...p, stats: next }));
                          setDirty(true);
                        }}
                      />
                    </div>
                  ))}
                </>
              )}

              {/* BEFORE VS AFTER */}
              {activeSection === 'comparison' && (
                <>
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#0F172A' }}>Before vs. After Comparison</div>
                  <div>
                    <label style={labelStyle}>Section Title</label>
                    <input style={inputStyle} value={draft.comparison.title} onChange={(e) => updateSection('comparison', 'title', e.target.value)} />
                  </div>
                  <div>
                    <label style={labelStyle}>Subtitle</label>
                    <textarea rows={2} style={inputStyle} value={draft.comparison.subtitle} onChange={(e) => updateSection('comparison', 'subtitle', e.target.value)} />
                  </div>
                  <div>
                    <label style={labelStyle}>Comparison Visual (Upload or URL)</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input style={inputStyle} value={draft.comparison.imageUrl} onChange={(e) => updateSection('comparison', 'imageUrl', e.target.value)} />
                      <label style={{ padding: '8px 10px', borderRadius: 8, background: '#EFF6FF', color: '#1D4ED8', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>
                        <Upload size={14} />
                        <input type="file" accept="image/*" hidden onChange={(e) => handleImageUpload(e.target.files?.[0], 'comparison', 'imageUrl', 'comparison')} />
                      </label>
                    </div>
                  </div>
                  <div>
                    <label style={labelStyle}>Before Pain Points (1 per line)</label>
                    <textarea
                      rows={5}
                      style={inputStyle}
                      value={(draft.comparison.beforePoints || []).join('\n')}
                      onChange={(e) =>
                        updateSection(
                          'comparison',
                          'beforePoints',
                          e.target.value.split('\n')
                        )
                      }
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>After Mastery Points (1 per line)</label>
                    <textarea
                      rows={5}
                      style={inputStyle}
                      value={(draft.comparison.afterPoints || []).join('\n')}
                      onChange={(e) =>
                        updateSection(
                          'comparison',
                          'afterPoints',
                          e.target.value.split('\n')
                        )
                      }
                    />
                  </div>
                </>
              )}

              {/* PRICING */}
              {activeSection === 'pricing' && (
                <>
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#0F172A' }}>Pricing Plans Editor</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: 8 }}>
                    <div>
                      <label style={labelStyle}>Section Title</label>
                      <input style={inputStyle} value={draft.pricing.title} onChange={(e) => updateSection('pricing', 'title', e.target.value)} />
                    </div>
                    <div>
                      <label style={labelStyle}>Currency</label>
                      <input style={inputStyle} value={draft.pricing.currency} onChange={(e) => updateSection('pricing', 'currency', e.target.value)} />
                    </div>
                  </div>
                  {(draft.pricing.plans || []).map((plan, idx) => (
                    <div key={idx} style={{ padding: 11, borderRadius: 10, background: '#F8FAFC', border: '1px solid #CBD5E1', display: 'flex', flexDirection: 'column', gap: 7 }}>
                      <div style={{ fontSize: 11.5, fontWeight: 800, color: '#4f46e5' }}>Plan #{idx + 1}: {plan.name}</div>
                      <input
                        style={inputStyle}
                        value={plan.name}
                        placeholder="Plan Name"
                        onChange={(e) => {
                          const plans = [...draft.pricing.plans];
                          plans[idx] = { ...plans[idx], name: e.target.value };
                          updateSection('pricing', 'plans', plans);
                        }}
                      />
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                        <div>
                          <label style={labelStyle}>Monthly</label>
                          <input
                            style={inputStyle}
                            value={plan.monthlyPrice}
                            onChange={(e) => {
                              const plans = [...draft.pricing.plans];
                              plans[idx] = { ...plans[idx], monthlyPrice: e.target.value };
                              updateSection('pricing', 'plans', plans);
                            }}
                          />
                        </div>
                        <div>
                          <label style={labelStyle}>Annual / mo</label>
                          <input
                            style={inputStyle}
                            value={plan.yearlyPrice}
                            onChange={(e) => {
                              const plans = [...draft.pricing.plans];
                              plans[idx] = { ...plans[idx], yearlyPrice: e.target.value };
                              updateSection('pricing', 'plans', plans);
                            }}
                          />
                        </div>
                      </div>
                      <label style={labelStyle}>Features (1 per line)</label>
                      <textarea
                        rows={4}
                        style={inputStyle}
                        value={(plan.features || []).join('\n')}
                        onChange={(e) => {
                          const plans = [...draft.pricing.plans];
                          plans[idx] = { ...plans[idx], features: e.target.value.split('\n') };
                          updateSection('pricing', 'plans', plans);
                        }}
                      />
                    </div>
                  ))}
                </>
              )}

              {/* ABOUT US (MAI TECH, SECP CERTIFICATE, CEO, KOHAT OFFICE) */}
              {activeSection === 'about' && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ fontWeight: 800, fontSize: 14, color: '#0F172A' }}>
                      About Us Page (MAI Tech & SECP)
                    </div>
                    {!isMasterAdmin && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          padding: '3px 8px',
                          borderRadius: 999,
                          background: '#FEF3C7',
                          color: '#B45309',
                          fontSize: 10.5,
                          fontWeight: 800,
                        }}
                      >
                        <Lock size={11} /> View Only
                      </span>
                    )}
                  </div>
                  {!isMasterAdmin && (
                    <div
                      style={{
                        padding: '9px 11px',
                        borderRadius: 8,
                        background: '#FFFBEB',
                        border: '1px solid #FDE68A',
                        color: '#92400E',
                        fontSize: 11.5,
                        lineHeight: 1.45,
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 7,
                      }}
                    >
                      <Lock size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>
                        <strong>View Only:</strong> Only <strong>Master Admin</strong> can edit Legal Company Name, SECP Certificate, CEO details, or Head Office info. All other Website Studio tabs remain editable for you.
                      </span>
                    </div>
                  )}
                  <fieldset
                    disabled={!isMasterAdmin}
                    style={{
                      border: 'none',
                      padding: 0,
                      margin: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 13,
                      opacity: isMasterAdmin ? 1 : 0.72,
                    }}
                  >
                  <div>
                    <label style={labelStyle}>Registered Legal Company Name</label>
                    <input style={inputStyle} value={draft.about?.companyLegalName || ''} onChange={(e) => updateSection('about', 'companyLegalName', e.target.value)} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <div>
                      <label style={labelStyle}>SECP CUIN Number</label>
                      <input style={inputStyle} value={draft.about?.registrationNumber || ''} onChange={(e) => updateSection('about', 'registrationNumber', e.target.value)} />
                    </div>
                    <div>
                      <label style={labelStyle}>Incorporation Date</label>
                      <input style={inputStyle} value={draft.about?.incorporationDate || ''} onChange={(e) => updateSection('about', 'incorporationDate', e.target.value)} />
                    </div>
                  </div>
                  <div>
                    <label style={labelStyle}>SECP Official Verify URL</label>
                    <input style={inputStyle} value={draft.about?.secpVerifyUrl || ''} onChange={(e) => updateSection('about', 'secpVerifyUrl', e.target.value)} />
                  </div>
                  <div>
                    <label style={labelStyle}>SECP Certificate Image (Upload or URL)</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input style={inputStyle} value={draft.about?.certificateImageUrl || ''} onChange={(e) => updateSection('about', 'certificateImageUrl', e.target.value)} />
                      {isMasterAdmin && (
                        <label style={{ padding: '8px 10px', borderRadius: 8, background: '#EFF6FF', color: '#1D4ED8', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>
                          {uploadingField === 'about.certificateImageUrl' ? <Loader2 size={14} /> : <Upload size={14} />}
                          <input type="file" accept="image/*" hidden onChange={(e) => handleImageUpload(e.target.files?.[0], 'about', 'certificateImageUrl', 'about')} />
                        </label>
                      )}
                    </div>
                  </div>
                  <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: 10, fontWeight: 800, fontSize: 13, color: '#4f46e5' }}>
                    Founder & CEO Details
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <div>
                      <label style={labelStyle}>CEO Name</label>
                      <input style={inputStyle} value={draft.about?.ceoName || ''} onChange={(e) => updateSection('about', 'ceoName', e.target.value)} />
                    </div>
                    <div>
                      <label style={labelStyle}>CEO Title</label>
                      <input style={inputStyle} value={draft.about?.ceoTitle || ''} onChange={(e) => updateSection('about', 'ceoTitle', e.target.value)} />
                    </div>
                  </div>
                  <div>
                    <label style={labelStyle}>CEO Photo (Upload or URL)</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input style={inputStyle} value={draft.about?.ceoPhotoUrl || ''} onChange={(e) => updateSection('about', 'ceoPhotoUrl', e.target.value)} placeholder="Upload portrait photo..." />
                      {isMasterAdmin && (
                        <label style={{ padding: '8px 10px', borderRadius: 8, background: '#EFF6FF', color: '#1D4ED8', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>
                          {uploadingField === 'about.ceoPhotoUrl' ? <Loader2 size={14} /> : <Upload size={14} />}
                          <input type="file" accept="image/*" hidden onChange={(e) => handleImageUpload(e.target.files?.[0], 'about', 'ceoPhotoUrl', 'about')} />
                        </label>
                      )}
                    </div>
                  </div>
                  <div>
                    <label style={labelStyle}>CEO Message to Principals</label>
                    <textarea rows={3} style={inputStyle} value={draft.about?.ceoMessage || ''} onChange={(e) => updateSection('about', 'ceoMessage', e.target.value)} />
                  </div>
                  <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: 10, fontWeight: 800, fontSize: 13, color: '#06b6d4' }}>
                    Kohat Head Office & Contact
                  </div>
                  <div>
                    <label style={labelStyle}>Kohat Office Full Address</label>
                    <textarea rows={2} style={inputStyle} value={draft.about?.officeAddress || ''} onChange={(e) => updateSection('about', 'officeAddress', e.target.value)} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <div>
                      <label style={labelStyle}>Office Phone</label>
                      <input style={inputStyle} value={draft.about?.officePhone || ''} onChange={(e) => updateSection('about', 'officePhone', e.target.value)} />
                    </div>
                    <div>
                      <label style={labelStyle}>Office Email</label>
                      <input style={inputStyle} value={draft.about?.officeEmail || ''} onChange={(e) => updateSection('about', 'officeEmail', e.target.value)} />
                    </div>
                  </div>
                  <div>
                    <label style={labelStyle}>Office Hours</label>
                    <input style={inputStyle} value={draft.about?.officeHours || ''} onChange={(e) => updateSection('about', 'officeHours', e.target.value)} />
                  </div>
                  <div>
                    <label style={labelStyle}>Google Maps Link</label>
                    <input style={inputStyle} value={draft.about?.officeMapUrl || ''} onChange={(e) => updateSection('about', 'officeMapUrl', e.target.value)} />
                  </div>

                  {/* LEADERSHIP & CORE TEAM (Master Admin Only — Below Founder & CEO) */}
                  <div
                    style={{
                      borderTop: '1px solid #E2E8F0',
                      paddingTop: 12,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span style={{ fontWeight: 800, fontSize: 13, color: '#4f46e5' }}>
                      Leadership & Core Team ({(draft.about?.team || []).length})
                    </span>
                    {isMasterAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          const currentTeam = Array.isArray(draft.about?.team) ? draft.about.team : [];
                          updateSection('about', 'team', [
                            ...currentTeam,
                            {
                              id: `team-${Date.now()}`,
                              name: 'New Team Member',
                              role: 'Operations Manager / BDO',
                              department: 'Operations',
                              city: 'Kohat',
                              bio: 'Dedicated to helping partner schools succeed with Mai SMS.',
                              photoUrl: '',
                              accentColor: '#4f46e5',
                            },
                          ]);
                        }}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 7,
                          border: 'none',
                          background: '#4f46e5',
                          color: '#fff',
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        + Add Member
                      </button>
                    )}
                  </div>

                  {(draft.about?.team || []).map((member, idx) => (
                    <div
                      key={member.id || idx}
                      style={{
                        padding: 10,
                        borderRadius: 10,
                        background: '#F8FAFC',
                        border: '1px solid #CBD5E1',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 7,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 11.5, fontWeight: 800, color: '#0F172A' }}>
                          #{idx + 1} — {member.name || 'Team Member'}
                        </span>
                        {isMasterAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = (draft.about?.team || []).filter((_, i) => i !== idx);
                              updateSection('about', 'team', next);
                            }}
                            style={{
                              padding: '3px 7px',
                              borderRadius: 6,
                              border: '1px solid #FECACA',
                              background: '#FEF2F2',
                              color: '#DC2626',
                              fontSize: 10.5,
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                        <input
                          style={inputStyle}
                          placeholder="Full Name"
                          value={member.name || ''}
                          onChange={(e) => {
                            const next = [...(draft.about?.team || [])];
                            next[idx] = { ...next[idx], name: e.target.value };
                            updateSection('about', 'team', next);
                          }}
                        />
                        <input
                          style={inputStyle}
                          placeholder="Role (e.g. Operations Manager)"
                          value={member.role || ''}
                          onChange={(e) => {
                            const next = [...(draft.about?.team || [])];
                            next[idx] = { ...next[idx], role: e.target.value };
                            updateSection('about', 'team', next);
                          }}
                        />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                        <input
                          style={inputStyle}
                          placeholder="Department"
                          value={member.department || ''}
                          onChange={(e) => {
                            const next = [...(draft.about?.team || [])];
                            next[idx] = { ...next[idx], department: e.target.value };
                            updateSection('about', 'team', next);
                          }}
                        />
                        <input
                          style={inputStyle}
                          placeholder="City / Territory"
                          value={member.city || ''}
                          onChange={(e) => {
                            const next = [...(draft.about?.team || [])];
                            next[idx] = { ...next[idx], city: e.target.value };
                            updateSection('about', 'team', next);
                          }}
                        />
                      </div>
                      <textarea
                        rows={2}
                        style={inputStyle}
                        placeholder="Short bio..."
                        value={member.bio || ''}
                        onChange={(e) => {
                          const next = [...(draft.about?.team || [])];
                          next[idx] = { ...next[idx], bio: e.target.value };
                          updateSection('about', 'team', next);
                        }}
                      />
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input
                          style={inputStyle}
                          placeholder="Photo URL (or upload)"
                          value={member.photoUrl || ''}
                          onChange={(e) => {
                            const next = [...(draft.about?.team || [])];
                            next[idx] = { ...next[idx], photoUrl: e.target.value };
                            updateSection('about', 'team', next);
                          }}
                        />
                        {isMasterAdmin && (
                          <label
                            style={{
                              padding: '7px 10px',
                              borderRadius: 8,
                              background: '#EFF6FF',
                              color: '#1D4ED8',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {uploadingField === `team.${idx}` ? <Loader2 size={14} /> : <Upload size={14} />}
                            <input
                              type="file"
                              accept="image/*"
                              hidden
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                setUploadingField(`team.${idx}`);
                                try {
                                  const storageRef = ref(storage, `website_media/team/${Date.now()}_${file.name}`);
                                  await uploadBytes(storageRef, file);
                                  const url = await getDownloadURL(storageRef);
                                  const next = [...(draft.about?.team || [])];
                                  next[idx] = { ...next[idx], photoUrl: url };
                                  updateSection('about', 'team', next);
                                  showToast('Team photo uploaded! Click Publish Live to save.', 'success');
                                } catch (err) {
                                  showToast(`Upload failed: ${err.message}`, 'error');
                                } finally {
                                  setUploadingField('');
                                }
                              }}
                            />
                          </label>
                        )}
                      </div>
                    </div>
                  ))}
                  </fieldset>
                </>
              )}

              {/* CONTACT & CTA */}
              {activeSection === 'contact' && (
                <>
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#0F172A' }}>WhatsApp, Contact & CTA Banner</div>
                  <div>
                    <label style={labelStyle}>WhatsApp Number (with country code)</label>
                    <input style={inputStyle} value={draft.contact.whatsappNumber} onChange={(e) => updateSection('contact', 'whatsappNumber', e.target.value)} placeholder="+923001234567" />
                  </div>
                  <div>
                    <label style={labelStyle}>Display Phone</label>
                    <input style={inputStyle} value={draft.contact.phone} onChange={(e) => updateSection('contact', 'phone', e.target.value)} />
                  </div>
                  <div>
                    <label style={labelStyle}>Contact Email</label>
                    <input style={inputStyle} value={draft.contact.email} onChange={(e) => updateSection('contact', 'email', e.target.value)} />
                  </div>
                  <div>
                    <label style={labelStyle}>Office Address / Coverage</label>
                    <input style={inputStyle} value={draft.contact.address} onChange={(e) => updateSection('contact', 'address', e.target.value)} />
                  </div>
                  <div>
                    <label style={labelStyle}>Bottom CTA Headline</label>
                    <input style={inputStyle} value={draft.ctaBanner.headline} onChange={(e) => updateSection('ctaBanner', 'headline', e.target.value)} />
                  </div>
                  <div>
                    <label style={labelStyle}>Bottom CTA Button Text</label>
                    <input style={inputStyle} value={draft.ctaBanner.buttonText} onChange={(e) => updateSection('ctaBanner', 'buttonText', e.target.value)} />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* CENTER CANVA-STYLE LIVE INTERACTIVE CANVAS */}
          <LiveWebsiteCanvas
            content={draft}
            reviews={reviews}
            videos={videos}
            posts={posts}
            viewport={viewport}
            activeSection={activeSection}
            onSelectSection={setActiveSection}
          />
        </div>
      )}
    </div>
  );
}
