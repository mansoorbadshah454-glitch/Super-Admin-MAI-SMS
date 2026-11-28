import React from 'react';
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  Star,
  Play,
  LogIn,
  ChevronDown,
  Phone,
  Mail,
  ShieldCheck,
  MapPin,
  Building2,
  Globe,
} from 'lucide-react';
import { resolvePreviewImage } from './defaultWebsiteContent';

export default function LiveWebsiteCanvas({
  content,
  reviews,
  videos,
  posts,
  viewport,
  activeSection,
  onSelectSection,
}) {
  const primary = content?.brand?.primaryColor || '#4f46e5';
  const secondary = content?.brand?.secondaryColor || '#06b6d4';

  const maxWidth =
    viewport === 'mobile' ? '390px' : viewport === 'tablet' ? '768px' : '100%';
  const isNarrow = viewport === 'mobile';
  const isAboutPreview = activeSection === 'about';
  const about = content?.about || {};

  const sectionWrapperStyle = (key) => ({
    position: 'relative',
    cursor: 'pointer',
    outline: activeSection === key ? `3px solid ${primary}` : '2px solid transparent',
    outlineOffset: '-3px',
    transition: 'outline 0.15s ease',
  });

  const sectionTag = (key, label) =>
    activeSection === key ? (
      <div
        style={{
          position: 'absolute',
          top: 8,
          left: 10,
          zIndex: 20,
          background: primary,
          color: '#fff',
          fontSize: 10,
          fontWeight: 800,
          padding: '3px 9px',
          borderRadius: 999,
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
        }}
      >
        Editing: {label}
      </div>
    ) : null;

  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        height: '100%',
        backgroundColor: '#E2E8F0',
        backgroundImage: 'radial-gradient(#CBD5E1 1px, transparent 1px)',
        backgroundSize: '18px 18px',
        padding: '16px 20px 40px',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 12,
      }}
    >
      {/* Page Preview Switcher Bar */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          background: '#0F172A',
          padding: 4,
          borderRadius: 10,
          boxShadow: '0 6px 18px rgba(15,23,42,0.18)',
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          onClick={() => onSelectSection('hero')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 14px',
            borderRadius: 7,
            border: 'none',
            cursor: 'pointer',
            fontSize: 11.5,
            fontWeight: 800,
            background: !isAboutPreview ? primary : 'transparent',
            color: !isAboutPreview ? '#fff' : '#94A3B8',
          }}
        >
          <Globe size={13} />
          <span>Home Page (maischools.com)</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectSection('about')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 14px',
            borderRadius: 7,
            border: 'none',
            cursor: 'pointer',
            fontSize: 11.5,
            fontWeight: 800,
            background: isAboutPreview ? primary : 'transparent',
            color: isAboutPreview ? '#fff' : '#94A3B8',
          }}
        >
          <Building2 size={13} />
          <span>About Us Page (/about)</span>
        </button>
      </div>

      <div
        style={{
          width: '100%',
          maxWidth,
          flexShrink: 0,
          backgroundColor: '#f8fafc',
          borderRadius: viewport === 'desktop' ? '14px' : '24px',
          overflow: 'hidden',
          boxShadow: '0 20px 50px rgba(15, 23, 42, 0.22)',
          border: viewport === 'desktop' ? '1px solid #CBD5E1' : '8px solid #0F172A',
          fontFamily: "'Outfit', 'Segoe UI', sans-serif",
          transition: 'max-width 0.25s ease',
        }}
      >
        {/* 1. NAVBAR PREVIEW */}
        <div
          onClick={() => onSelectSection('brand')}
          style={{
            ...sectionWrapperStyle('brand'),
            background: '#0f172a',
            padding: '14px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          {sectionTag('brand', 'Brand & Portals')}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img
              src={resolvePreviewImage(content?.brand?.logoUrl, '/website-images/mai-sms-logo.jpg')}
              alt="Logo"
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                objectFit: 'cover',
              }}
            />
            <div>
              <div style={{ color: '#fff', fontWeight: 800, fontSize: 15, lineHeight: 1.1 }}>
                {content?.brand?.name || 'Mai SMS'}
              </div>
              <div style={{ color: '#67e8f9', fontSize: 10, fontWeight: 700 }}>
                by {content?.brand?.companyName || 'MAI Tech'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {!isNarrow && (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSection('portals');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.1)',
                  color: '#fff',
                  fontSize: 11,
                  fontWeight: 700,
                  border: '1px solid rgba(255,255,255,0.15)',
                }}
              >
                <LogIn size={13} color="#67e8f9" />
                <span>Login & Apps</span>
                <ChevronDown size={13} />
              </div>
            )}
            <div
              style={{
                padding: '7px 14px',
                borderRadius: 10,
                background: `linear-gradient(135deg, ${primary}, ${secondary})`,
                color: '#fff',
                fontSize: 11,
                fontWeight: 800,
              }}
            >
              Book Demo
            </div>
          </div>
        </div>

        {/* 2. ABOUT US LIVE PREVIEW MODE */}
        {isAboutPreview ? (
          <div style={{ background: '#f8fafc' }}>
            {/* About Hero */}
            <div
              style={{
                background: '#0f172a',
                color: '#fff',
                padding: isNarrow ? '28px 16px' : '36px 28px',
              }}
            >
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 11px',
                  borderRadius: 999,
                  background: 'rgba(16,185,129,0.16)',
                  border: '1px solid rgba(52,211,153,0.35)',
                  color: '#6ee7b7',
                  fontSize: 10.5,
                  fontWeight: 700,
                  marginBottom: 12,
                }}
              >
                <ShieldCheck size={12} />
                <span>SECP Government Registered • CUIN {about.registrationNumber || '0359083'}</span>
              </div>
              <h1 style={{ margin: '0 0 10px', fontSize: isNarrow ? 22 : 30, fontWeight: 900, lineHeight: 1.15 }}>
                About{' '}
                <span style={{ color: '#67e8f9' }}>
                  {about.companyLegalName || 'MAI TECH (SMC-PRIVATE) LIMITED'}
                </span>
              </h1>
              <p style={{ margin: 0, fontSize: 13, color: '#cbd5e1', lineHeight: 1.55, maxWidth: 620 }}>
                {about.story}
              </p>
            </div>

            {/* SECP Certificate + Details */}
            <div
              style={{
                padding: isNarrow ? '24px 16px' : '32px 28px',
                background: '#fff',
                borderBottom: '1px solid #e2e8f0',
                display: 'grid',
                gridTemplateColumns: isNarrow ? '1fr' : '1.2fr 0.8fr',
                gap: 20,
                alignItems: 'center',
              }}
            >
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#059669', textTransform: 'uppercase' }}>
                  Verified Legal Incorporation
                </div>
                <h2 style={{ margin: '6px 0 12px', fontSize: 20, fontWeight: 900, color: '#0f172a' }}>
                  {about.registrationBody || 'SECP Registered'}
                </h2>
                <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, overflow: 'hidden', fontSize: 12 }}>
                  {[
                    ['Legal Name', about.companyLegalName],
                    ['CUIN Number', about.registrationNumber],
                    ['Incorporation Date', about.incorporationDate],
                  ].map(([k, v], i) => (
                    <div
                      key={i}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '8px 12px',
                        borderBottom: i < 2 ? '1px solid #e2e8f0' : 'none',
                        background: i % 2 === 0 ? '#f8fafc' : '#fff',
                      }}
                    >
                      <span style={{ color: '#64748b', fontWeight: 600 }}>{k}</span>
                      <strong style={{ color: '#0f172a' }}>{v}</strong>
                    </div>
                  ))}
                </div>
              </div>

              <div
                style={{
                  borderRadius: 16,
                  padding: 8,
                  background: '#0f172a',
                  boxShadow: '0 12px 28px rgba(15,23,42,0.2)',
                }}
              >
                <img
                  src={resolvePreviewImage(about.certificateImageUrl, '/website-images/secp-certificate.png')}
                  alt="SECP Certificate"
                  style={{ width: '100%', display: 'block', borderRadius: 10, background: '#fff' }}
                />
              </div>
            </div>

            {/* Founder & CEO Executive Card */}
            <div style={{ padding: isNarrow ? '24px 16px' : '32px 28px' }}>
              <div
                style={{
                  borderRadius: 20,
                  background: 'linear-gradient(135deg, #0f172a, #1e1b4b)',
                  color: '#fff',
                  padding: isNarrow ? 18 : 26,
                  display: 'grid',
                  gridTemplateColumns: isNarrow ? '1fr' : '210px 1fr',
                  gap: 22,
                  alignItems: 'center',
                  marginBottom: 28,
                }}
              >
                <div
                  style={{
                    padding: 2,
                    borderRadius: 18,
                    background: `linear-gradient(135deg, ${primary}, ${secondary})`,
                    maxWidth: 210,
                    margin: isNarrow ? '0 auto' : 0,
                  }}
                >
                  <div
                    style={{
                      position: 'relative',
                      borderRadius: 16,
                      overflow: 'hidden',
                      aspectRatio: '4/5',
                      background: '#0f172a',
                    }}
                  >
                    <img
                      src={resolvePreviewImage(about.ceoPhotoUrl, '/website-images/ceo-mansoor.jpg')}
                      alt={about.ceoName || 'CEO'}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        left: 8,
                        right: 8,
                        bottom: 8,
                        padding: '6px 10px',
                        borderRadius: 10,
                        background: 'rgba(2,6,23,0.82)',
                        border: '1px solid rgba(255,255,255,0.15)',
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 800, color: '#fff' }}>{about.ceoName}</div>
                      <div style={{ fontSize: 9.5, fontWeight: 700, color: '#67e8f9', textTransform: 'uppercase' }}>
                        Founder & CEO
                      </div>
                    </div>
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: '#67e8f9', textTransform: 'uppercase', marginBottom: 8 }}>
                    Leadership & Vision
                  </div>
                  <div style={{ fontSize: 14, lineHeight: 1.6, color: '#e2e8f0', marginBottom: 12 }}>
                    “{about.ceoMessage}”
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 800 }}>{about.ceoName}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>{about.ceoTitle}</div>
                </div>
              </div>

              {/* Leadership & Core Team Live Preview Grid */}
              {Array.isArray(about.team) && about.team.length > 0 && (
                <div>
                  <div style={{ textAlign: 'center', marginBottom: 16 }}>
                    <div style={{ fontSize: 10.5, fontWeight: 800, color: primary, textTransform: 'uppercase', letterSpacing: '0.15em' }}>
                      Leadership & Core Team ({about.team.length})
                    </div>
                    <h3 style={{ margin: '4px 0 0', fontSize: 20, fontWeight: 900, color: '#0f172a' }}>
                      The Dedicated Team Behind Your School’s Success
                    </h3>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: isNarrow
                        ? '210px'
                        : 'repeat(auto-fit, minmax(190px, 210px))',
                      justifyContent: 'center',
                      gap: 14,
                    }}
                  >
                    {about.team.map((member, idx) => {
                      const accent = member.accentColor || (idx % 3 === 0 ? '#4f46e5' : idx % 3 === 1 ? '#06b6d4' : '#10b981');
                      const initials = (member.name || 'MT')
                        .split(' ')
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase();
                      return (
                        <div
                          key={member.id || idx}
                          style={{
                            borderRadius: 18,
                            padding: 2,
                            background: `linear-gradient(155deg, ${accent}, ${secondary})`,
                          }}
                        >
                          <div
                            style={{
                              borderRadius: 16,
                              overflow: 'hidden',
                              background: '#0f172a',
                              color: '#fff',
                              height: '100%',
                              display: 'flex',
                              flexDirection: 'column',
                            }}
                          >
                            <div
                              style={{
                                position: 'relative',
                                aspectRatio: '4/5',
                                background: '#1e293b',
                                overflow: 'hidden',
                              }}
                            >
                              {member.photoUrl ? (
                                <img
                                  src={resolvePreviewImage(member.photoUrl, '')}
                                  alt={member.name}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }}
                                />
                              ) : (
                                <div
                                  style={{
                                    width: '100%',
                                    height: '100%',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    background: `radial-gradient(circle at 30% 20%, ${accent}55 0%, #0f172a 75%)`,
                                  }}
                                >
                                  <div
                                    style={{
                                      width: 58,
                                      height: 58,
                                      borderRadius: 16,
                                      background: `linear-gradient(135deg, ${accent}, ${secondary})`,
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      fontWeight: 900,
                                      fontSize: 20,
                                    }}
                                  >
                                    {initials}
                                  </div>
                                </div>
                              )}
                              {member.department && (
                                <span
                                  style={{
                                    position: 'absolute',
                                    top: 8,
                                    left: 8,
                                    padding: '3px 8px',
                                    borderRadius: 999,
                                    background: `${accent}dd`,
                                    fontSize: 9,
                                    fontWeight: 800,
                                    textTransform: 'uppercase',
                                  }}
                                >
                                  {member.department}
                                </span>
                              )}
                              <div
                                style={{
                                  position: 'absolute',
                                  left: 8,
                                  right: 8,
                                  bottom: 8,
                                  padding: '6px 9px',
                                  borderRadius: 10,
                                  background: 'rgba(2,6,23,0.82)',
                                  border: '1px solid rgba(255,255,255,0.15)',
                                }}
                              >
                                <div style={{ fontSize: 12.5, fontWeight: 800 }}>{member.name}</div>
                                <div style={{ fontSize: 9.5, fontWeight: 700, color: '#67e8f9', textTransform: 'uppercase' }}>
                                  {member.role}
                                </div>
                              </div>
                            </div>
                            <div style={{ padding: 12, fontSize: 11, color: '#cbd5e1', flex: 1 }}>
                              <div style={{ marginBottom: 8, lineHeight: 1.45 }}>{member.bio}</div>
                              {member.city && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#94a3b8', fontSize: 10.5, fontWeight: 600 }}>
                                  <MapPin size={11} color="#22d3ee" />
                                  <span>{member.city}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Kohat Office Card */}
              <div
                style={{
                  marginTop: 24,
                  borderRadius: 16,
                  background: '#0f172a',
                  color: '#fff',
                  padding: 18,
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: 10,
                  fontSize: 12,
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, color: '#67e8f9', marginBottom: 4 }}>
                    {about.officeTitle || 'Kohat Head Office'}
                  </div>
                  <div style={{ color: '#e2e8f0' }}>{about.officeAddress}</div>
                </div>
                <div style={{ color: '#94a3b8', fontSize: 11.5 }}>
                  <div>{about.officePhone} • {about.officeEmail}</div>
                  <div>{about.officeHours}</div>
                </div>
              </div>
            </div>
          </div>
        ) : (
        <>
        {/* 2. HERO SECTION PREVIEW */}
        <div
          onClick={() => onSelectSection('hero')}
          style={{
            ...sectionWrapperStyle('hero'),
            background: '#0f172a',
            color: '#fff',
            padding: isNarrow ? '32px 18px' : '48px 32px',
            textAlign: 'center',
          }}
        >
          {sectionTag('hero', 'Hero Section')}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              marginBottom: 10,
            }}
          >
            <span style={{ width: 28, height: 1, background: 'linear-gradient(to right, transparent, rgba(255,255,255,0.28))' }} />
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase' }}>
              <img
                src={resolvePreviewImage(content?.brand?.companyLogoUrl, '/website-images/mai-tech-logo.jpg')}
                alt=""
                style={{ width: 16, height: 16, borderRadius: 4, background: '#fff', padding: 1, objectFit: 'contain' }}
              />
              <span style={{ fontWeight: 600, color: '#cbd5e1' }}>
                {content?.brand?.companyName || 'MAI Tech'}
              </span>
              <span style={{ color: '#64748b', fontWeight: 400 }}>presents</span>
              <span style={{ fontWeight: 800, color: '#fff', letterSpacing: '0.14em' }}>
                {content?.brand?.name || 'Mai SMS'}
              </span>
            </div>
            <span style={{ width: 28, height: 1, background: 'linear-gradient(to left, transparent, rgba(255,255,255,0.28))' }} />
          </div>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '5px 13px',
              borderRadius: 999,
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.1)',
              color: '#cbd5e1',
              fontSize: 10.5,
              fontWeight: 500,
              marginBottom: 14,
            }}
          >
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#34d399', boxShadow: '0 0 8px rgba(52,211,153,0.9)' }} />
            <span>{content?.hero?.badge}</span>
          </div>

          <h1
            style={{
              margin: '0 auto 14px',
              maxWidth: 680,
              fontSize: isNarrow ? 24 : 34,
              fontWeight: 900,
              lineHeight: 1.15,
            }}
          >
            {content?.hero?.headline}{' '}
            <span
              style={{
                background: `linear-gradient(135deg, #818cf8, ${secondary}, #34d399)`,
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              {content?.hero?.highlightText}
            </span>
          </h1>

          <p
            style={{
              margin: '0 auto 20px',
              maxWidth: 560,
              color: '#cbd5e1',
              fontSize: isNarrow ? 12.5 : 14,
              lineHeight: 1.55,
            }}
          >
            {content?.hero?.subheadline}
          </p>

          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: 10,
              marginBottom: 24,
            }}
          >
            <span
              style={{
                padding: '10px 20px',
                borderRadius: 12,
                background: `linear-gradient(135deg, ${primary}, ${secondary})`,
                color: '#fff',
                fontWeight: 800,
                fontSize: 13,
              }}
            >
              {content?.hero?.primaryCta}
            </span>
            <span
              style={{
                padding: '10px 18px',
                borderRadius: 12,
                background: 'rgba(255,255,255,0.1)',
                color: '#fff',
                fontWeight: 700,
                fontSize: 13,
                border: '1px solid rgba(255,255,255,0.15)',
              }}
            >
              {content?.hero?.secondaryCta}
            </span>
          </div>

          <div
            style={{
              maxWidth: 740,
              margin: '0 auto',
              borderRadius: 16,
              overflow: 'hidden',
              border: '1px solid rgba(255,255,255,0.18)',
            }}
          >
            <img
              src={resolvePreviewImage(
                content?.hero?.heroImageUrl,
                '/website-images/hero-ecosystem.jpg'
              )}
              alt="Hero Preview"
              style={{ width: '100%', display: 'block', aspectRatio: '16/9', objectFit: 'cover' }}
            />
          </div>

          {/* Stats Strip */}
          <div
            onClick={(e) => {
              e.stopPropagation();
              onSelectSection('stats');
            }}
            style={{
              ...sectionWrapperStyle('stats'),
              marginTop: 22,
              display: 'grid',
              gridTemplateColumns: isNarrow ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)',
              gap: 10,
              padding: 4,
              borderRadius: 12,
            }}
          >
            {(content?.stats || []).map((st, idx) => (
              <div
                key={idx}
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 12,
                  padding: '12px 10px',
                }}
              >
                <div style={{ fontSize: 20, fontWeight: 900, color: '#67e8f9' }}>{st.value}</div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#fff' }}>{st.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* 3. BEFORE VS AFTER COMPARISON */}
        <div
          onClick={() => onSelectSection('comparison')}
          style={{
            ...sectionWrapperStyle('comparison'),
            padding: isNarrow ? '28px 16px' : '40px 28px',
            background: '#f8fafc',
          }}
        >
          {sectionTag('comparison', 'Before vs After')}
          <div style={{ textAlign: 'center', marginBottom: 18 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: primary, textTransform: 'uppercase' }}>
              {content?.comparison?.badge}
            </div>
            <h2 style={{ margin: '6px 0', fontSize: isNarrow ? 20 : 26, fontWeight: 900, color: '#0f172a' }}>
              {content?.comparison?.title}
            </h2>
            <p style={{ margin: '0 auto', maxWidth: 540, fontSize: 12.5, color: '#64748b' }}>
              {content?.comparison?.subtitle}
            </p>
          </div>

          <div
            style={{
              borderRadius: 14,
              overflow: 'hidden',
              border: '1px solid #cbd5e1',
              marginBottom: 16,
            }}
          >
            <img
              src={resolvePreviewImage(
                content?.comparison?.imageUrl,
                '/website-images/before-after.jpg'
              )}
              alt="Before vs After"
              style={{ width: '100%', display: 'block', aspectRatio: '16/8.5', objectFit: 'cover' }}
            />
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: isNarrow ? '1fr' : '1fr 1fr',
              gap: 12,
            }}
          >
            <div
              style={{
                background: '#fff',
                border: '1px solid #fecdd3',
                borderRadius: 14,
                padding: 16,
              }}
            >
              <div style={{ fontWeight: 800, fontSize: 14, color: '#be123c', marginBottom: 10 }}>
                {content?.comparison?.beforeTitle}
              </div>
              {(content?.comparison?.beforePoints || []).slice(0, 3).map((pt, i) => (
                <div
                  key={i}
                  style={{ display: 'flex', gap: 6, fontSize: 11.5, color: '#475569', marginBottom: 6 }}
                >
                  <XCircle size={14} color="#e11d48" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{pt}</span>
                </div>
              ))}
            </div>
            <div
              style={{
                background: '#0f172a',
                border: '1px solid #334155',
                borderRadius: 14,
                padding: 16,
                color: '#fff',
              }}
            >
              <div style={{ fontWeight: 800, fontSize: 14, color: '#34d399', marginBottom: 10 }}>
                {content?.comparison?.afterTitle}
              </div>
              {(content?.comparison?.afterPoints || []).slice(0, 3).map((pt, i) => (
                <div
                  key={i}
                  style={{ display: 'flex', gap: 6, fontSize: 11.5, color: '#e2e8f0', marginBottom: 6 }}
                >
                  <CheckCircle2 size={14} color="#34d399" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 4. PRICING PREVIEW */}
        <div
          onClick={() => onSelectSection('pricing')}
          style={{
            ...sectionWrapperStyle('pricing'),
            background: '#0f172a',
            color: '#fff',
            padding: isNarrow ? '28px 16px' : '40px 28px',
          }}
        >
          {sectionTag('pricing', 'Pricing Plans')}
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#67e8f9', textTransform: 'uppercase' }}>
              {content?.pricing?.badge}
            </div>
            <h2 style={{ margin: '6px 0', fontSize: isNarrow ? 20 : 26, fontWeight: 900 }}>
              {content?.pricing?.title}
            </h2>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: isNarrow
                ? '1fr'
                : (content?.pricing?.plans || []).length === 2
                  ? 'repeat(2, 1fr)'
                  : 'repeat(3, 1fr)',
              gap: 12,
              maxWidth: (content?.pricing?.plans || []).length === 2 ? 640 : '100%',
              margin: '0 auto',
            }}
          >
            {(content?.pricing?.plans || []).map((plan, idx) => (
              <div
                key={idx}
                style={{
                  borderRadius: 14,
                  padding: 16,
                  background: plan.popular ? 'rgba(79, 70, 229, 0.25)' : 'rgba(255,255,255,0.05)',
                  border: plan.popular ? `1.5px solid ${secondary}` : '1px solid rgba(255,255,255,0.1)',
                }}
              >
                <div style={{ fontSize: 10, fontWeight: 800, color: '#67e8f9', textTransform: 'uppercase' }}>
                  {plan.badge}
                </div>
                <div style={{ fontSize: 16, fontWeight: 800, marginTop: 4 }}>{plan.name}</div>
                <div style={{ fontSize: 22, fontWeight: 900, margin: '8px 0', color: '#fff' }}>
                  {String(plan.monthlyPrice).toLowerCase() !== 'custom' && (
                    <span style={{ fontSize: 11, color: '#94a3b8', marginRight: 4 }}>
                      {content?.pricing?.currency || 'PKR'}
                    </span>
                  )}
                  {plan.monthlyPrice}
                </div>
                <div style={{ fontSize: 11, color: '#cbd5e1', marginBottom: 10 }}>{plan.description}</div>
                {(plan.features || []).slice(0, 3).map((f, i) => (
                  <div key={i} style={{ fontSize: 11, color: '#e2e8f0', marginBottom: 4 }}>
                    ✓ {f}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* 5. REVIEWS, VIDEOS & POSTS LIVE SUMMARY */}
        <div
          style={{
            padding: isNarrow ? '24px 16px' : '32px 28px',
            background: '#fff',
          }}
        >
          <div style={{ fontSize: 15, fontWeight: 900, color: '#0f172a', marginBottom: 12 }}>
            Live Dynamic Collections ({reviews.length} Reviews • {videos.length} Videos • {posts.length} Posts)
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: isNarrow ? '1fr' : 'repeat(3, 1fr)',
              gap: 10,
            }}
          >
            {reviews.slice(0, 3).map((r, i) => (
              <div
                key={r.id || i}
                style={{
                  padding: 12,
                  borderRadius: 12,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                }}
              >
                <div style={{ display: 'flex', gap: 2, marginBottom: 6 }}>
                  {Array.from({ length: r.rating || 5 }).map((_, s) => (
                    <Star key={s} size={11} fill="#f59e0b" color="#f59e0b" />
                  ))}
                </div>
                <div style={{ fontSize: 11, color: '#334155', marginBottom: 6 }}>
                  “{(r.quote || '').slice(0, 90)}...”
                </div>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#0f172a' }}>{r.name}</div>
                <div style={{ fontSize: 10, color: '#64748b' }}>{r.schoolName}</div>
              </div>
            ))}
          </div>

          {videos.length > 0 && (
            <div
              style={{
                marginTop: 14,
                display: 'grid',
                gridTemplateColumns: isNarrow ? '1fr' : 'repeat(3, 1fr)',
                gap: 10,
              }}
            >
              {videos.slice(0, 3).map((v, i) => (
                <div
                  key={v.id || i}
                  style={{
                    borderRadius: 10,
                    overflow: 'hidden',
                    border: '1px solid #e2e8f0',
                    background: '#0f172a',
                    color: '#fff',
                    padding: 10,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: primary,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Play size={12} fill="#fff" color="#fff" />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {v.title}
                    </div>
                    <div style={{ fontSize: 10, color: '#94a3b8' }}>{v.category}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 6. CTA & CONTACT FOOTER PREVIEW */}
        <div
          onClick={() => onSelectSection('contact')}
          style={{
            ...sectionWrapperStyle('contact'),
            background: '#080d1a',
            color: '#cbd5e1',
            padding: '24px 28px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          {sectionTag('contact', 'CTA & Contact')}
          <div>
            <div style={{ color: '#fff', fontWeight: 800, fontSize: 15 }}>
              {content?.ctaBanner?.headline}
            </div>
            <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 4, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Phone size={12} color="#67e8f9" /> {content?.contact?.phone}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Mail size={12} color="#67e8f9" /> {content?.contact?.email}
              </span>
            </div>
          </div>
          <span
            style={{
              padding: '8px 14px',
              borderRadius: 10,
              background: '#10b981',
              color: '#0f172a',
              fontWeight: 800,
              fontSize: 11.5,
            }}
          >
            WhatsApp: {content?.contact?.whatsappNumber}
          </span>
        </div>
        </>
        )}
      </div>
    </div>
  );
}
