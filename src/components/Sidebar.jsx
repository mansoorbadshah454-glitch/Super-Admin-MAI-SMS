import React from 'react';
import { LayoutDashboard, School, Settings, LogOut, Shield, ShieldCheck, CreditCard, Laptop, Briefcase, Globe, MapPin, X, Wallet, Package, PlayCircle } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import maiLogo from '../assets/mai-official-logo.jpg';

const Sidebar = ({ isMobile = false, isOpen = true, onClose = null }) => {
    const location = useLocation();
    const { adminProfile, hasPermission, isMasterAdmin, isBdo } = useAdminAuth();

    const displayRole = adminProfile?.roleTitle || 
        (isMasterAdmin ? 'Master Administrator' : 
            (isBdo ? 'BDO (Business Development)' :
                (adminProfile?.role === 'super-admin' ? 'Super Admin' : (adminProfile?.role || 'Administrator'))));

    const menuItems = isBdo
        ? [
            { icon: LayoutDashboard, label: 'My Dashboard', path: '/' },
            { icon: MapPin, label: 'Field Visits', path: '/field-visits' },
            { icon: School, label: 'My Schools', path: '/schools' },
        ]
        : [
            { icon: LayoutDashboard, label: 'Dashboard', path: '/' },
            { icon: MapPin, label: 'Field Visits CRM', path: '/field-visits', permission: 'manageFieldVisits' },
            { icon: School, label: 'Schools', path: '/schools' },
            { icon: Briefcase, label: 'BDO', path: '/bdo', permission: 'manageBdos' },
            { icon: CreditCard, label: 'Billing & Subscriptions', path: '/billing-subscriptions', permission: 'manageBilling' },
            { icon: Package, label: 'Packages & Pricing', path: '/packages-pricing', permission: 'manageBilling' },
            { icon: Wallet, label: 'Expense Ledger', path: '/expenses', permission: 'manageExpenses' },
            { icon: Globe, label: 'Website Studio', path: '/website-studio', permission: 'manageWebsite' },
            { icon: PlayCircle, label: 'Video Tutorials', path: '/video-tutorials' },
            { icon: ShieldCheck, label: 'Admins', path: '/admins', permission: 'manageAdmins' },
            { icon: Settings, label: 'Settings', path: '/settings', permission: 'manageSettings' },
        ];

    const handleLogout = async () => {
        try {
            await signOut(auth);
            window.location.reload();
        } catch (error) {
            console.error("Logout Error:", error);
            alert("Logout failed. See console.");
        }
    };

    const fontFamily = "'Segoe UI', Tahoma, Verdana, sans-serif";

    return (
        <>
        {isMobile && isOpen && (
            <div
                onClick={onClose}
                style={{
                    position: 'fixed',
                    inset: 0,
                    backgroundColor: 'rgba(15, 23, 42, 0.45)',
                    backdropFilter: 'blur(2px)',
                    zIndex: 998
                }}
            />
        )}
        <aside
            style={{
                position: 'fixed',
                left: 0,
                top: 0,
                bottom: 0,
                width: '260px',
                height: '100vh',
                backgroundColor: '#F8FAFC',
                borderRight: '1px solid #CBD5E1',
                boxShadow: isMobile ? '4px 0 24px rgba(0, 0, 0, 0.18)' : '2px 0 6px rgba(0, 0, 0, 0.03)',
                display: 'flex',
                flexDirection: 'column',
                zIndex: isMobile ? 999 : 100,
                fontFamily: fontFamily,
                userSelect: 'none',
                transform: isMobile && !isOpen ? 'translateX(-100%)' : 'translateX(0)',
                transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
        >
            {/* 1. Header (Windows Explorer / Console Banner) */}
            <div
                style={{
                    padding: '16px 18px',
                    background: 'linear-gradient(180deg, #FFFFFF 0%, #F1F5F9 100%)',
                    borderBottom: '1px solid #CBD5E1',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px'
                }}
            >
                <img
                    src={maiLogo}
                    alt="MAI Tech Logo"
                    style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: '8px',
                        objectFit: 'contain',
                        border: '1.5px solid #CBD5E1',
                        backgroundColor: '#FFFFFF',
                        padding: '2px',
                        boxShadow: '0 2px 6px rgba(37, 99, 235, 0.15)',
                        flexShrink: 0
                    }}
                />
                <div style={{ minWidth: 0, overflow: 'hidden', flex: 1 }}>
                    <h1 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#0F172A', lineHeight: 1.2 }}>
                        MAI <span style={{ color: '#2563EB' }}>Tech</span>
                    </h1>
                    <span
                        style={{
                            fontSize: '11px',
                            color: '#64748B',
                            fontWeight: '600',
                            display: 'block',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                        }}
                        title={displayRole}
                    >
                        {displayRole}
                    </span>
                </div>
                {isMobile && onClose && (
                    <button
                        onClick={onClose}
                        aria-label="Close Menu"
                        style={{
                            background: '#E2E8F0',
                            border: 'none',
                            borderRadius: '6px',
                            width: '30px',
                            height: '30px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            color: '#334155',
                            flexShrink: 0
                        }}
                    >
                        <X size={16} />
                    </button>
                )}
            </div>

            {/* 2. Navigation Pane (Windows Explorer Style) */}
            <div style={{ padding: '12px 14px 4px 14px', fontSize: '11px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                System Navigation
            </div>

            <nav style={{ flex: 1, padding: '6px 10px', display: 'flex', flexDirection: 'column', gap: '3px', overflowY: 'auto' }}>
                {menuItems.filter(item => !item.permission || isMasterAdmin || hasPermission(item.permission)).map((item) => {
                    const isActive = location.pathname === item.path;
                    const IconComponent = item.icon;

                    return (
                        <Link
                            key={item.path}
                            to={item.path}
                            onClick={() => { if (isMobile && onClose) onClose(); }}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px',
                                padding: '8px 12px',
                                borderRadius: '4px',
                                textDecoration: 'none',
                                fontSize: '13px',
                                fontWeight: isActive ? '700' : '600',
                                backgroundColor: isActive ? '#EFF6FF' : 'transparent',
                                border: isActive ? '1px solid #93C5FD' : '1px solid transparent',
                                color: isActive ? '#1D4ED8' : '#334155',
                                transition: 'all 0.12s ease'
                            }}
                            onMouseEnter={(e) => {
                                if (!isActive) {
                                    e.currentTarget.style.backgroundColor = '#F1F5F9';
                                    e.currentTarget.style.borderColor = '#E2E8F0';
                                    e.currentTarget.style.color = '#0F172A';
                                }
                            }}
                            onMouseLeave={(e) => {
                                if (!isActive) {
                                    e.currentTarget.style.backgroundColor = 'transparent';
                                    e.currentTarget.style.borderColor = 'transparent';
                                    e.currentTarget.style.color = '#334155';
                                }
                            }}
                        >
                            <IconComponent size={17} style={{ color: isActive ? '#2563EB' : '#64748B', flexShrink: 0 }} />
                            <span style={{ flex: 1 }}>{item.label}</span>
                            {isActive && (
                                <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#2563EB' }} />
                            )}
                        </Link>
                    );
                })}
            </nav>

            {/* 3. Footer (Windows 7 Start Menu User Card) */}
            <div
                style={{
                    margin: '10px',
                    padding: '12px',
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px'
                }}
            >
                {/* User Info Tile */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    <div
                        style={{
                            width: '34px',
                            height: '34px',
                            borderRadius: '4px',
                            background: 'linear-gradient(135deg, #475569, #1E293B)',
                            border: '1px solid #94A3B8',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: '800',
                            color: '#FFFFFF',
                            fontSize: '14px',
                            flexShrink: 0
                        }}
                    >
                        {(adminProfile?.name || 'A')[0].toUpperCase()}
                    </div>
                    <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
                        <div
                            style={{
                                fontSize: '12.5px',
                                fontWeight: '700',
                                color: '#0F172A',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                            }}
                            title={adminProfile?.name || 'Administrator'}
                        >
                            {adminProfile?.name || 'Administrator'}
                        </div>
                        <div
                            style={{
                                fontSize: '11px',
                                color: '#64748B',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                            }}
                            title={adminProfile?.email || auth.currentUser?.email || 'admin@school.com'}
                        >
                            {adminProfile?.email || auth.currentUser?.email || 'admin@school.com'}
                        </div>
                    </div>
                </div>

                {/* Footer Action */}
                <div>
                    <button
                        onClick={handleLogout}
                        title="Logout"
                        style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            padding: '6px 10px',
                            borderRadius: '4px',
                            border: '1px solid #FECACA',
                            background: '#FEF2F2',
                            color: '#DC2626',
                            fontSize: '12px',
                            fontWeight: '700',
                            cursor: 'pointer',
                            fontFamily: 'inherit'
                        }}
                    >
                        <LogOut size={14} />
                        <span>Sign Out / Disconnect</span>
                    </button>
                </div>
            </div>
        </aside>
        </>
    );
};

export default Sidebar;
