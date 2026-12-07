import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase';

const AdminAuthContext = createContext();

export const useAdminAuth = () => useContext(AdminAuthContext);

const PROFILE_CACHE_PREFIX = 'mai_cached_admin_profile_';

const readCachedProfile = (uid) => {
    if (!uid) return null;
    try {
        const raw = localStorage.getItem(PROFILE_CACHE_PREFIX + uid);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && parsed.id === uid ? parsed : null;
    } catch {
        return null;
    }
};

const writeCachedProfile = (uid, profile) => {
    if (!uid || !profile) return;
    try {
        localStorage.setItem(PROFILE_CACHE_PREFIX + uid, JSON.stringify(profile));
    } catch {
        // ignore storage quota errors
    }
};

const clearAllCachedProfiles = () => {
    try {
        Object.keys(localStorage).forEach((k) => {
            if (k.startsWith(PROFILE_CACHE_PREFIX)) {
                localStorage.removeItem(k);
            }
        });
    } catch {
        // ignore
    }
};

export const AdminAuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [adminProfile, setAdminProfile] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Clear any legacy instant-session bypass key for security
        if (localStorage.getItem('manual_admin_session')) {
            localStorage.removeItem('manual_admin_session');
        }

        let unsubscribeDoc = null;

        const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
            if (unsubscribeDoc) {
                unsubscribeDoc();
                unsubscribeDoc = null;
            }
            setUser(currentUser);

            if (currentUser) {
                const cachedProfile = readCachedProfile(currentUser.uid);
                if (cachedProfile) {
                    setAdminProfile(cachedProfile);
                    setLoading(false);
                } else {
                    setLoading(true);
                }

                const userDocRef = doc(db, 'global_users', currentUser.uid);
                unsubscribeDoc = onSnapshot(userDocRef, { includeMetadataChanges: true }, (docSnap) => {
                    if (docSnap.exists()) {
                        const freshProfile = { id: docSnap.id, ...docSnap.data() };
                        setAdminProfile(freshProfile);
                        writeCachedProfile(currentUser.uid, freshProfile);
                    } else if (currentUser.uid === 'K1T1CwRoTdYtQJDCRNEc0NK9vjt2') {
                        // Master owner fallback ONLY for verified master UID
                        setAdminProfile({
                            id: currentUser.uid,
                            email: currentUser.email,
                            name: currentUser.displayName || 'Master Administrator',
                            role: 'super-admin',
                            isMasterAdmin: true,
                            permissions: {
                                manageSchools: true,
                                deleteSchool: true,
                                manageBilling: true,
                                viewRevenue: true,
                                systemControl: true,
                                manageSettings: true,
                                broadcastAnnouncements: true,
                                resetCredentials: true,
                                manageAdmins: true,
                                manageBdos: true,
                                manageFieldVisits: true,
                                manageWebsite: true,
                                manageExpenses: true
                            },
                            territoryScope: 'all',
                            territoryState: '',
                            territoryDistrict: '',
                            territoryCity: ''
                        });
                    } else {
                        const isOfflineCacheMiss = docSnap.metadata?.fromCache || (typeof navigator !== 'undefined' && navigator.onLine === false);
                        if (isOfflineCacheMiss && cachedProfile) {
                            // Keep cached profile while offline so BDO is not falsely signed out
                            setAdminProfile(cachedProfile);
                        } else {
                            // Fail-closed: unknown users without a global_users admin profile get NO access
                            setAdminProfile(null);
                            clearAllCachedProfiles();
                        }
                    }
                    setLoading(false);
                }, (err) => {
                    console.error("Error fetching admin profile:", err);
                    if (cachedProfile) {
                        setAdminProfile(cachedProfile);
                    }
                    setLoading(false);
                });
            } else {
                setAdminProfile(null);
                clearAllCachedProfiles();
                setLoading(false);
                if (unsubscribeDoc) unsubscribeDoc();
            }
        });

        return () => {
            unsubscribeAuth();
            if (unsubscribeDoc) unsubscribeDoc();
        };
    }, []);

    // Helper to check if a profile is a BDO (Business Development Officer)
    const isBdoProfile = (profile) => {
        if (!profile) return false;
        const roleType = (profile.roleType || '').toLowerCase();
        const role = (profile.role || '').toLowerCase();
        const roleTitle = (profile.roleTitle || '').toLowerCase();
        return roleType === 'bdo' || role === 'bdo' || roleTitle.includes('bdo') || roleTitle.includes('business development');
    };

    // Master Super Admin check: true for owner/full admin (manageAdmins: true or default super-admin), false for restricted staff or BDOs
    const isMaster = Boolean(
        !isBdoProfile(adminProfile) && (
            adminProfile?.isMasterAdmin ||
            adminProfile?.role === 'master_admin' ||
            adminProfile?.permissions?.manageAdmins === true ||
            (adminProfile?.role === 'super-admin' && adminProfile?.permissions?.manageAdmins !== false && !adminProfile?.roleTitle?.includes('Manager') && !adminProfile?.roleTitle?.includes('Accountant')) ||
            user?.uid === 'K1T1CwRoTdYtQJDCRNEc0NK9vjt2' ||
            user?.email === 'admin@system.local'
        )
    );

    const isBdo = Boolean(!isMaster && isBdoProfile(adminProfile));

    // Check if admin has a specific permission
    const hasPermission = (permKey) => {
        if (!adminProfile && !user) return false;
        
        // Master super admins have unrestricted permission for everything
        if (isMaster) return true;

        // Admins without restricted permissions object have full access
        if (adminProfile?.role === 'super-admin' && (!adminProfile?.permissions || Object.keys(adminProfile.permissions).length === 0)) {
            return true;
        }

        // If permissions object exists, check the specific key
        if (adminProfile?.permissions && adminProfile.permissions[permKey] !== undefined) {
            return Boolean(adminProfile.permissions[permKey]);
        }

        return false;
    };

    // Check if a school is within the admin's assigned territory (or owned/assigned for BDOs)
    const isSchoolInTerritory = (school, profile = adminProfile) => {
        if (!school) return false;
        if (!profile) return false;

        // BDOs can ONLY view and manage schools created by them or assigned to them
        if (isBdoProfile(profile)) {
            const bdoUid = profile.id || user?.uid;
            if (!bdoUid) return false;
            return school.assignedBdoId === bdoUid || school.createdByUid === bdoUid;
        }

        // Master admins or profiles with 'all' scope have unrestricted access
        if (isMaster || profile.role === 'master_admin' || !profile.territoryScope || profile.territoryScope === 'all') {
            return true;
        }

        const schoolState = (school.state || '').trim().toLowerCase();
        const schoolDistrict = (school.district || '').trim().toLowerCase();
        const schoolCity = (school.city || '').trim().toLowerCase();

        const targetState = (profile.territoryState || '').trim().toLowerCase();
        const targetDistrict = (profile.territoryDistrict || '').trim().toLowerCase();
        const targetCity = (profile.territoryCity || '').trim().toLowerCase();

        if (profile.territoryScope === 'state') {
            return targetState ? schoolState === targetState : true;
        }

        if (profile.territoryScope === 'district') {
            const stateMatches = !targetState || schoolState === targetState;
            return stateMatches && schoolDistrict === targetDistrict;
        }

        if (profile.territoryScope === 'city') {
            const stateMatches = !targetState || schoolState === targetState;
            const districtMatches = !targetDistrict || schoolDistrict === targetDistrict;
            return stateMatches && districtMatches && schoolCity === targetCity;
        }

        return true;
    };

    const filterSchoolsByTerritory = (schools, profile = adminProfile) => {
        if (!Array.isArray(schools)) return [];
        return schools.filter(s => isSchoolInTerritory(s, profile));
    };

    // Check if a BDO falls within the logged-in Operations Manager's territory (or was created by them)
    const isBdoInTerritory = (bdo, profile = adminProfile) => {
        if (!bdo || !profile) return false;
        if (isMaster || profile.role === 'master_admin' || !profile.territoryScope || profile.territoryScope === 'all') {
            return true;
        }
        // Always allow if this manager created the BDO
        const managerUid = profile.id || user?.uid;
        if (managerUid && (bdo.createdByUid === managerUid || bdo.managedByUid === managerUid)) {
            return true;
        }

        const bdoState = (bdo.territoryState || '').trim().toLowerCase();
        const bdoDistrict = (bdo.territoryDistrict || '').trim().toLowerCase();
        const bdoCity = (bdo.territoryCity || '').trim().toLowerCase();

        const targetState = (profile.territoryState || '').trim().toLowerCase();
        const targetDistrict = (profile.territoryDistrict || '').trim().toLowerCase();
        const targetCity = (profile.territoryCity || '').trim().toLowerCase();

        if (profile.territoryScope === 'state') {
            return targetState ? bdoState === targetState : true;
        }
        if (profile.territoryScope === 'district') {
            const stateMatches = !targetState || bdoState === targetState;
            return stateMatches && bdoDistrict === targetDistrict;
        }
        if (profile.territoryScope === 'city') {
            const stateMatches = !targetState || bdoState === targetState;
            const districtMatches = !targetDistrict || bdoDistrict === targetDistrict;
            return stateMatches && districtMatches && bdoCity === targetCity;
        }
        return true;
    };

    return (
        <AdminAuthContext.Provider value={{
            user,
            adminProfile,
            loading,
            hasPermission,
            isMasterAdmin: isMaster,
            isBdo,
            isSchoolInTerritory,
            filterSchoolsByTerritory,
            isBdoInTerritory
        }}>
            {children}
        </AdminAuthContext.Provider>
    );
};
