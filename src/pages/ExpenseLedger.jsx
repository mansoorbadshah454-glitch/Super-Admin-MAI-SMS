import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
    Wallet,
    Plus,
    Calendar,
    ChevronLeft,
    ChevronRight,
    Upload,
    Image as ImageIcon,
    Trash2,
    Edit2,
    CheckCircle2,
    Clock,
    Search,
    Download,
    X,
    Repeat,
    Receipt,
    Tag,
    Filter,
    Loader2,
    ExternalLink,
    Sparkles,
    AlertCircle,
    Paperclip
} from 'lucide-react';
import {
    collection,
    query,
    where,
    onSnapshot,
    getDocs,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    serverTimestamp
} from 'firebase/firestore';
import {
    ref as storageRef,
    uploadBytes,
    getDownloadURL,
    deleteObject
} from 'firebase/storage';
import * as XLSX from 'xlsx';
import { db, storage, auth } from '../firebase';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import { useAlert } from '../contexts/AlertContext';

const DEFAULT_CATEGORIES = [
    { name: 'Food / Tea', color: '#D97706', bg: '#FEF3C7' },
    { name: 'Fuel / Travel', color: '#2563EB', bg: '#DBEAFE' },
    { name: 'Office Supplies', color: '#7C3AED', bg: '#EDE9FE' },
    { name: 'Internet / Bills', color: '#0891B2', bg: '#CFFAFE' },
    { name: 'Rent', color: '#DC2626', bg: '#FEE2E2' },
    { name: 'Staff / Salaries', color: '#059669', bg: '#D1FAE5' },
    { name: 'Tech / Hosting', color: '#4F46E5', bg: '#E0E7FF' },
    { name: 'Maintenance', color: '#EA580C', bg: '#FFEDD5' },
    { name: 'Other', color: '#475569', bg: '#F1F5F9' }
];

const CUSTOM_COLOR_PALETTE = [
    { color: '#BE185D', bg: '#FCE7F3' },
    { color: '#0D9488', bg: '#CCFBF1' },
    { color: '#65A30D', bg: '#ECFCCB' },
    { color: '#9333EA', bg: '#F3E8FF' },
    { color: '#0284C7', bg: '#E0F2FE' },
    { color: '#B45309', bg: '#FEF3C7' }
];

const getTodayStr = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const getMonthKeyFromDate = (dateStr) => {
    if (!dateStr || dateStr.length < 7) return getTodayStr().slice(0, 7);
    return dateStr.slice(0, 7);
};

const shiftMonthKey = (monthKey, delta) => {
    const [y, m] = monthKey.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const formatMonthLabel = (monthKey) => {
    const [y, m] = monthKey.split('-').map(Number);
    const d = new Date(y, m - 1, 1);
    return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};

const formatDateHeading = (dateStr) => {
    const today = getTodayStr();
    const [y, m, d] = dateStr.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const formatted = dateObj.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        weekday: 'short'
    });
    if (dateStr === today) return `Today · ${formatted}`;
    const yest = new Date();
    yest.setDate(yest.getDate() - 1);
    const yestStr = `${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(2, '0')}-${String(yest.getDate()).padStart(2, '0')}`;
    if (dateStr === yestStr) return `Yesterday · ${formatted}`;
    return formatted;
};

const formatPKR = (num) => {
    const n = Number(num) || 0;
    return `Rs. ${n.toLocaleString('en-PK')}`;
};

const formatActorRole = (profile, isMasterFallback = false) => {
    if (!profile) return isMasterFallback ? 'Master Admin' : 'Admin';
    const rawTitle = (profile.roleTitle || '').trim();
    if (rawTitle) {
        if (rawTitle.toLowerCase() === 'master administrator') return 'Master Admin';
        if (rawTitle.toLowerCase().startsWith('bdo')) return 'BDO';
        return rawTitle;
    }
    const rt = (profile.roleType || '').toLowerCase();
    if (rt === 'master_admin' || profile.isMasterAdmin) return 'Master Admin';
    if (rt === 'operations_manager') return 'Operations Manager';
    if (rt === 'accountant') return 'Accountant';
    if (rt === 'bdo') return 'BDO';
    const r = (profile.role || '').toLowerCase();
    if (r === 'master_admin' || isMasterFallback) return 'Master Admin';
    if (r === 'bdo') return 'BDO';
    if (r === 'super-admin' || r === 'super_admin') return 'Super Admin';
    return 'Admin';
};

const formatActorName = (profile, fallbackEmail = '') => {
    const rawName = (profile?.name || profile?.displayName || '').trim();
    if (rawName && !rawName.includes('@')) return rawName;
    const email = (profile?.email || fallbackEmail || '').trim();
    if (email.includes('@')) {
        const prefix = email.split('@')[0].replace(/[._-]+/g, ' ').trim();
        return prefix.replace(/\b\w/g, (ch) => ch.toUpperCase());
    }
    return rawName || 'Admin';
};

// Client-side fast image compression (max 1280px, WebP/JPEG ~120KB)
const compressProofImage = (file) => {
    return new Promise((resolve, reject) => {
        if (!file || !file.type.startsWith('image/')) {
            resolve(file);
            return;
        }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.onload = (event) => {
            const img = new Image();
            img.onerror = () => reject(new Error('Invalid image file'));
            img.onload = () => {
                const MAX_DIM = 1280;
                let { width, height } = img;
                if (width > MAX_DIM || height > MAX_DIM) {
                    if (width > height) {
                        height = Math.round((height * MAX_DIM) / width);
                        width = MAX_DIM;
                    } else {
                        width = Math.round((width * MAX_DIM) / height);
                        height = MAX_DIM;
                    }
                }
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                canvas.toBlob(
                    (blob) => {
                        if (blob) {
                            resolve(blob);
                        } else {
                            canvas.toBlob(
                                (jpegBlob) => resolve(jpegBlob || file),
                                'image/jpeg',
                                0.78
                            );
                        }
                    },
                    'image/webp',
                    0.78
                );
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    });
};

const ExpenseLedger = () => {
    const { adminProfile, isMasterAdmin } = useAdminAuth();
    const { showAlert, showConfirm } = useAlert();

    const todayStr = getTodayStr();
    const currentMonthKey = todayStr.slice(0, 7);

    const [selectedMonth, setSelectedMonth] = useState(currentMonthKey);
    const [expenses, setExpenses] = useState([]);
    const [fixedTemplates, setFixedTemplates] = useState([]);
    const [customCategories, setCustomCategories] = useState([]);
    const [adminDirectory, setAdminDirectory] = useState({});
    const [loading, setLoading] = useState(true);
    const [isMobile, setIsMobile] = useState(() =>
        typeof window !== 'undefined' ? window.innerWidth <= 768 : false
    );

    // Quick Add Form State
    const [quickAmount, setQuickAmount] = useState('');
    const [quickTitle, setQuickTitle] = useState('');
    const [quickCategory, setQuickCategory] = useState('Food / Tea');
    const [quickDate, setQuickDate] = useState(todayStr);
    const [quickProofFile, setQuickProofFile] = useState(null);
    const [quickProofPreview, setQuickProofPreview] = useState('');
    const [submittingQuick, setSubmittingQuick] = useState(false);
    const [isDraggingOver, setIsDraggingOver] = useState(false);

    // Custom Category Inline Add
    const [showCustomCatInput, setShowCustomCatInput] = useState(false);
    const [newCustomCatName, setNewCustomCatName] = useState('');
    const [savingCustomCat, setSavingCustomCat] = useState(false);

    // Filters
    const [searchQuery, setSearchQuery] = useState('');
    const [filterDate, setFilterDate] = useState('');
    const [filterType, setFilterType] = useState('all'); // 'all' | 'daily' | 'fixed'
    const [filterCategory, setFilterCategory] = useState('all');

    // Modals
    const [showFixedModal, setShowFixedModal] = useState(false);
    const [editingFixed, setEditingFixed] = useState(null);
    const [fixedForm, setFixedForm] = useState({
        title: '',
        defaultAmount: '',
        category: 'Rent',
        dueDay: 5
    });
    const [savingFixed, setSavingFixed] = useState(false);

    // Pay Fixed Bill Modal
    const [payingFixed, setPayingFixed] = useState(null);
    const [payForm, setPayForm] = useState({
        amount: '',
        date: todayStr,
        note: ''
    });
    const [payProofFile, setPayProofFile] = useState(null);
    const [payProofPreview, setPayProofPreview] = useState('');
    const [submittingPay, setSubmittingPay] = useState(false);

    // Edit Expense Modal
    const [editingExpense, setEditingExpense] = useState(null);
    const [editForm, setEditForm] = useState({
        title: '',
        amount: '',
        category: 'Other',
        date: todayStr
    });
    const [editProofFile, setEditProofFile] = useState(null);
    const [editProofPreview, setEditProofPreview] = useState('');
    const [removeExistingProof, setRemoveExistingProof] = useState(false);
    const [savingEdit, setSavingEdit] = useState(false);

    // Lightbox Preview
    const [lightboxImage, setLightboxImage] = useState(null);

    // Quick Attach Proof to existing row
    const [attachingRowId, setAttachingRowId] = useState(null);
    const rowProofInputRef = useRef(null);
    const quickProofInputRef = useRef(null);
    const quickAmountInputRef = useRef(null);

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth <= 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Keep quickDate synced to selectedMonth when switching months
    useEffect(() => {
        if (selectedMonth === currentMonthKey) {
            setQuickDate(todayStr);
        } else {
            setQuickDate(`${selectedMonth}-01`);
        }
        setFilterDate('');
    }, [selectedMonth, currentMonthKey, todayStr]);

    // 1. Listen to Selected Month Expenses (Single Fast Query)
    useEffect(() => {
        setLoading(true);
        const q = query(
            collection(db, 'admin_expenses'),
            where('monthKey', '==', selectedMonth)
        );
        const unsub = onSnapshot(
            q,
            (snap) => {
                const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
                list.sort((a, b) => {
                    if (a.date !== b.date) return (b.date || '').localeCompare(a.date || '');
                    const aTime = a.createdAt?.toMillis?.() || 0;
                    const bTime = b.createdAt?.toMillis?.() || 0;
                    return bTime - aTime;
                });
                setExpenses(list);
                setLoading(false);
            },
            (err) => {
                console.error('Error loading expenses:', err);
                setLoading(false);
                showAlert(`Failed to load expenses: ${err.message}`, 'error');
            }
        );
        return () => unsub();
    }, [selectedMonth, showAlert]);

    // 2. Listen to Permanent / Fixed Expense Templates
    useEffect(() => {
        const unsub = onSnapshot(
            collection(db, 'admin_fixed_expenses'),
            (snap) => {
                const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
                list.sort((a, b) => (Number(a.dueDay) || 1) - (Number(b.dueDay) || 1));
                setFixedTemplates(list);
            },
            (err) => {
                console.error('Error loading fixed expenses:', err);
            }
        );
        return () => unsub();
    }, []);

    // 3. Listen to Custom Categories
    useEffect(() => {
        const unsub = onSnapshot(
            collection(db, 'admin_expense_categories'),
            (snap) => {
                const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
                list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
                setCustomCategories(list);
            },
            (err) => {
                console.error('Error loading custom categories:', err);
            }
        );
        return () => unsub();
    }, []);

    // 4. Load Admin Profiles Lookup (for showing Role: Name on both old and new entries)
    useEffect(() => {
        let cancelled = false;
        const loadAdmins = async () => {
            const map = {};
            const register = (uid, data) => {
                if (!data) return;
                const entry = {
                    role: formatActorRole(data, uid === 'K1T1CwRoTdYtQJDCRNEc0NK9vjt2'),
                    name: formatActorName(data, data.email || '')
                };
                if (uid) map[uid] = entry;
                if (data.email) map[data.email.toLowerCase()] = entry;
            };

            if (adminProfile || auth.currentUser) {
                register(auth.currentUser?.uid || adminProfile?.id, {
                    ...(adminProfile || {}),
                    email: adminProfile?.email || auth.currentUser?.email || '',
                    displayName: auth.currentUser?.displayName || ''
                });
            }

            try {
                const snap = await getDocs(collection(db, 'global_users'));
                snap.forEach((d) => {
                    const data = d.data();
                    if (!data?.schoolId) {
                        register(d.id, data);
                    }
                });
            } catch (_) {
                // Non-blocking fallback for restricted accounts
            }

            if (!cancelled) {
                setAdminDirectory(map);
            }
        };
        loadAdmins();
        return () => {
            cancelled = true;
        };
    }, [adminProfile]);

    const getCurrentActor = () => {
        const role = formatActorRole(adminProfile, isMasterAdmin);
        const name = formatActorName(
            {
                ...(adminProfile || {}),
                displayName: auth.currentUser?.displayName || ''
            },
            auth.currentUser?.email || ''
        );
        return {
            role,
            name,
            label: `${role}: ${name}`
        };
    };

    const resolveAddedBy = (exp) => {
        if (exp?.createdByRole && exp?.createdByName) {
            return {
                role: exp.createdByRole,
                name: exp.createdByName,
                label: `${exp.createdByRole}: ${exp.createdByName}`
            };
        }
        const byUid = exp?.createdByUid ? adminDirectory[exp.createdByUid] : null;
        if (byUid) {
            return {
                role: byUid.role,
                name: byUid.name,
                label: `${byUid.role}: ${byUid.name}`
            };
        }
        const raw = (exp?.createdBy || '').trim();
        const byEmail = raw ? adminDirectory[raw.toLowerCase()] : null;
        if (byEmail) {
            return {
                role: byEmail.role,
                name: byEmail.name,
                label: `${byEmail.role}: ${byEmail.name}`
            };
        }
        if (raw.includes(':')) {
            const [r, ...rest] = raw.split(':');
            const rolePart = r.trim();
            const namePart = rest.join(':').trim();
            return { role: rolePart, name: namePart, label: `${rolePart}: ${namePart}` };
        }
        return {
            role: '',
            name: raw || 'Admin',
            label: raw || 'Admin'
        };
    };

    // Combined Categories List
    const allCategories = useMemo(() => {
        const defaults = [...DEFAULT_CATEGORIES];
        const defaultNames = new Set(defaults.map((c) => c.name.toLowerCase()));
        const extras = customCategories
            .filter((c) => c.name && !defaultNames.has(c.name.toLowerCase()))
            .map((c, idx) => {
                const palette = CUSTOM_COLOR_PALETTE[idx % CUSTOM_COLOR_PALETTE.length];
                return {
                    id: c.id,
                    name: c.name,
                    color: c.color || palette.color,
                    bg: c.bg || palette.bg,
                    isCustom: true
                };
            });
        return [...defaults, ...extras];
    }, [customCategories]);

    const getCategoryStyle = (catName) => {
        const found = allCategories.find(
            (c) => c.name.toLowerCase() === (catName || '').toLowerCase()
        );
        return found || { name: catName || 'Other', color: '#475569', bg: '#F1F5F9' };
    };

    // Upload Proof Helper
    const uploadProofToStorage = async (file, monthKey) => {
        const compressed = await compressProofImage(file);
        const ext = compressed.type === 'image/webp' ? 'webp' : 'jpg';
        const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const path = `admin/expenses/${monthKey}/${fileName}`;
        const sRef = storageRef(storage, path);
        await uploadBytes(sRef, compressed, { contentType: compressed.type || 'image/jpeg' });
        const url = await getDownloadURL(sRef);
        return { proofUrl: url, proofPath: path };
    };

    // Handle Quick Proof File Selection
    const handleQuickProofSelect = (file) => {
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            showAlert('Please select an image file (JPG, PNG, WebP).', 'warning');
            return;
        }
        setQuickProofFile(file);
        const objUrl = URL.createObjectURL(file);
        setQuickProofPreview(objUrl);
    };

    const clearQuickProof = () => {
        if (quickProofPreview) URL.revokeObjectURL(quickProofPreview);
        setQuickProofFile(null);
        setQuickProofPreview('');
        if (quickProofInputRef.current) quickProofInputRef.current.value = '';
    };

    // Handle Ctrl+V Paste Image on Quick Add Bar
    const handleQuickPaste = (e) => {
        const items = e.clipboardData?.items;
        if (!items) return;
        for (let i = 0; i < items.length; i++) {
            if (items[i].type.startsWith('image/')) {
                const file = items[i].getAsFile();
                if (file) {
                    e.preventDefault();
                    handleQuickProofSelect(file);
                    break;
                }
            }
        }
    };

    // Add Custom Category
    const handleAddCustomCategory = async () => {
        const trimmed = newCustomCatName.trim();
        if (!trimmed) return;
        const exists = allCategories.some(
            (c) => c.name.toLowerCase() === trimmed.toLowerCase()
        );
        if (exists) {
            setQuickCategory(trimmed);
            setNewCustomCatName('');
            setShowCustomCatInput(false);
            return;
        }
        setSavingCustomCat(true);
        try {
            const actor = getCurrentActor();
            const palette = CUSTOM_COLOR_PALETTE[customCategories.length % CUSTOM_COLOR_PALETTE.length];
            await addDoc(collection(db, 'admin_expense_categories'), {
                name: trimmed,
                color: palette.color,
                bg: palette.bg,
                createdAt: serverTimestamp(),
                createdBy: actor.label,
                createdByRole: actor.role,
                createdByName: actor.name,
                createdByUid: auth.currentUser?.uid || ''
            });
            setQuickCategory(trimmed);
            setNewCustomCatName('');
            setShowCustomCatInput(false);
        } catch (err) {
            console.error('Error saving custom category:', err);
            showAlert(`Could not save category: ${err.message}`, 'error');
        } finally {
            setSavingCustomCat(false);
        }
    };

    // Submit Quick Daily Expense
    const handleQuickAdd = async (e) => {
        e.preventDefault();
        const amt = Number(quickAmount);
        if (!amt || amt <= 0) {
            showAlert('Please enter a valid amount greater than 0.', 'warning');
            return;
        }
        const title = quickTitle.trim() || quickCategory;
        const dateVal = quickDate || todayStr;
        const monthKey = getMonthKeyFromDate(dateVal);

        setSubmittingQuick(true);
        try {
            let proofUrl = '';
            let proofPath = '';
            if (quickProofFile) {
                const uploaded = await uploadProofToStorage(quickProofFile, monthKey);
                proofUrl = uploaded.proofUrl;
                proofPath = uploaded.proofPath;
            }

            const actor = getCurrentActor();
            await addDoc(collection(db, 'admin_expenses'), {
                title,
                amount: amt,
                category: quickCategory,
                type: 'daily',
                date: dateVal,
                monthKey,
                proofUrl,
                proofPath,
                createdBy: actor.label,
                createdByRole: actor.role,
                createdByName: actor.name,
                createdByUid: auth.currentUser?.uid || '',
                createdAt: serverTimestamp()
            });

            setQuickAmount('');
            setQuickTitle('');
            clearQuickProof();
            if (monthKey !== selectedMonth) {
                setSelectedMonth(monthKey);
            }
            if (quickAmountInputRef.current) {
                quickAmountInputRef.current.focus();
            }
        } catch (err) {
            console.error('Error adding expense:', err);
            showAlert(`Failed to add expense: ${err.message}`, 'error');
        } finally {
            setSubmittingQuick(false);
        }
    };

    // Save Permanent / Fixed Expense Template
    const handleSaveFixedTemplate = async (e) => {
        e.preventDefault();
        if (editingFixed && !isMasterAdmin) {
            showAlert('Only Master Admin can edit permanent expenses.', 'error');
            return;
        }
        const title = fixedForm.title.trim();
        const defaultAmount = Number(fixedForm.defaultAmount);
        if (!title || !defaultAmount || defaultAmount <= 0) {
            showAlert('Please enter a title and valid default amount.', 'warning');
            return;
        }
        setSavingFixed(true);
        try {
            const payload = {
                title,
                defaultAmount,
                category: fixedForm.category || 'Rent',
                dueDay: Math.min(31, Math.max(1, Number(fixedForm.dueDay) || 1)),
                updatedAt: serverTimestamp()
            };
            if (editingFixed) {
                await updateDoc(doc(db, 'admin_fixed_expenses', editingFixed.id), payload);
            } else {
                const actor = getCurrentActor();
                await addDoc(collection(db, 'admin_fixed_expenses'), {
                    ...payload,
                    createdBy: actor.label,
                    createdByRole: actor.role,
                    createdByName: actor.name,
                    createdByUid: auth.currentUser?.uid || '',
                    createdAt: serverTimestamp()
                });
            }
            setShowFixedModal(false);
            setEditingFixed(null);
            setFixedForm({ title: '', defaultAmount: '', category: 'Rent', dueDay: 5 });
        } catch (err) {
            console.error('Error saving fixed template:', err);
            showAlert(`Failed to save fixed expense: ${err.message}`, 'error');
        } finally {
            setSavingFixed(false);
        }
    };

    const handleDeleteFixedTemplate = (tpl) => {
        if (!isMasterAdmin) {
            showAlert('Only Master Admin can delete permanent expenses.', 'error');
            return;
        }
        showConfirm({
            title: 'Remove Permanent Expense?',
            message: `Remove "${tpl.title}" from your monthly recurring checklist? (Already logged expenses in past months will NOT be deleted.)`,
            confirmText: 'Remove',
            type: 'warning',
            onConfirm: async () => {
                try {
                    await deleteDoc(doc(db, 'admin_fixed_expenses', tpl.id));
                } catch (err) {
                    showAlert(`Failed to delete: ${err.message}`, 'error');
                }
            }
        });
    };

    // Open Pay Fixed Modal
    const openPayFixedModal = (tpl) => {
        const defaultPayDate =
            selectedMonth === currentMonthKey
                ? todayStr
                : `${selectedMonth}-${String(Math.min(28, Number(tpl.dueDay) || 1)).padStart(2, '0')}`;
        setPayingFixed(tpl);
        setPayForm({
            amount: String(tpl.defaultAmount || ''),
            date: defaultPayDate,
            note: ''
        });
        setPayProofFile(null);
        setPayProofPreview('');
    };

    // Submit Pay Fixed Bill -> Logs into admin_expenses
    const handleConfirmPayFixed = async (e) => {
        e.preventDefault();
        if (!payingFixed) return;
        const amt = Number(payForm.amount);
        if (!amt || amt <= 0) {
            showAlert('Please enter a valid amount.', 'warning');
            return;
        }
        const dateVal = payForm.date || todayStr;
        const monthKey = getMonthKeyFromDate(dateVal);

        setSubmittingPay(true);
        try {
            let proofUrl = '';
            let proofPath = '';
            if (payProofFile) {
                const uploaded = await uploadProofToStorage(payProofFile, monthKey);
                proofUrl = uploaded.proofUrl;
                proofPath = uploaded.proofPath;
            }
            const finalTitle = payForm.note.trim()
                ? `${payingFixed.title} — ${payForm.note.trim()}`
                : payingFixed.title;

            const actor = getCurrentActor();
            await addDoc(collection(db, 'admin_expenses'), {
                title: finalTitle,
                amount: amt,
                category: payingFixed.category || 'Rent',
                type: 'fixed',
                templateId: payingFixed.id,
                date: dateVal,
                monthKey,
                proofUrl,
                proofPath,
                createdBy: actor.label,
                createdByRole: actor.role,
                createdByName: actor.name,
                createdByUid: auth.currentUser?.uid || '',
                createdAt: serverTimestamp()
            });

            if (payProofPreview) URL.revokeObjectURL(payProofPreview);
            setPayingFixed(null);
            setPayProofFile(null);
            setPayProofPreview('');
        } catch (err) {
            console.error('Error paying fixed expense:', err);
            showAlert(`Failed to log fixed expense: ${err.message}`, 'error');
        } finally {
            setSubmittingPay(false);
        }
    };

    // Edit Existing Expense (Master Admin Only)
    const openEditExpenseModal = (exp) => {
        if (!isMasterAdmin) {
            showAlert('Only Master Admin can edit logged expenses.', 'error');
            return;
        }
        setEditingExpense(exp);
        setEditForm({
            title: exp.title || '',
            amount: String(exp.amount || ''),
            category: exp.category || 'Other',
            date: exp.date || todayStr
        });
        setEditProofFile(null);
        setEditProofPreview(exp.proofUrl || '');
        setRemoveExistingProof(false);
    };

    const handleSaveEditExpense = async (e) => {
        e.preventDefault();
        if (!editingExpense) return;
        const amt = Number(editForm.amount);
        if (!amt || amt <= 0) {
            showAlert('Please enter a valid amount.', 'warning');
            return;
        }
        const dateVal = editForm.date || todayStr;
        const monthKey = getMonthKeyFromDate(dateVal);

        setSavingEdit(true);
        try {
            let proofUrl = editingExpense.proofUrl || '';
            let proofPath = editingExpense.proofPath || '';

            if (editProofFile) {
                const uploaded = await uploadProofToStorage(editProofFile, monthKey);
                if (editingExpense.proofPath) {
                    try {
                        await deleteObject(storageRef(storage, editingExpense.proofPath));
                    } catch (_) {
                        // ignore missing file
                    }
                }
                proofUrl = uploaded.proofUrl;
                proofPath = uploaded.proofPath;
            } else if (removeExistingProof) {
                if (editingExpense.proofPath) {
                    try {
                        await deleteObject(storageRef(storage, editingExpense.proofPath));
                    } catch (_) {
                        // ignore
                    }
                }
                proofUrl = '';
                proofPath = '';
            }

            await updateDoc(doc(db, 'admin_expenses', editingExpense.id), {
                title: editForm.title.trim() || editForm.category,
                amount: amt,
                category: editForm.category,
                date: dateVal,
                monthKey,
                proofUrl,
                proofPath,
                updatedAt: serverTimestamp()
            });

            setEditingExpense(null);
        } catch (err) {
            console.error('Error updating expense:', err);
            showAlert(`Failed to update expense: ${err.message}`, 'error');
        } finally {
            setSavingEdit(false);
        }
    };

    // Quick Attach Proof to an existing row (Master Admin Only)
    const handleRowProofUpload = async (e) => {
        if (!isMasterAdmin) return;
        const file = e.target.files?.[0];
        const targetId = attachingRowId;
        if (!file || !targetId) return;
        const targetExp = expenses.find((x) => x.id === targetId);
        if (!targetExp) return;

        try {
            const uploaded = await uploadProofToStorage(file, targetExp.monthKey || selectedMonth);
            await updateDoc(doc(db, 'admin_expenses', targetId), {
                proofUrl: uploaded.proofUrl,
                proofPath: uploaded.proofPath,
                updatedAt: serverTimestamp()
            });
        } catch (err) {
            showAlert(`Proof upload failed: ${err.message}`, 'error');
        } finally {
            setAttachingRowId(null);
            if (rowProofInputRef.current) rowProofInputRef.current.value = '';
        }
    };

    // Delete Expense (Master Admin Only)
    const handleDeleteExpense = (exp) => {
        if (!isMasterAdmin) {
            showAlert('Only Master Admin can delete logged expenses.', 'error');
            return;
        }
        showConfirm({
            title: 'Delete Expense Entry?',
            message: `Delete "${exp.title}" (${formatPKR(exp.amount)}) from ${exp.date}?`,
            confirmText: 'Delete',
            type: 'warning',
            onConfirm: async () => {
                try {
                    if (exp.proofPath) {
                        try {
                            await deleteObject(storageRef(storage, exp.proofPath));
                        } catch (_) {
                            // ignore storage cleanup errors
                        }
                    }
                    await deleteDoc(doc(db, 'admin_expenses', exp.id));
                } catch (err) {
                    showAlert(`Failed to delete expense: ${err.message}`, 'error');
                }
            }
        });
    };

    // Export Selected Month to Excel (.xlsx)
    const handleExportExcel = () => {
        if (expenses.length === 0) {
            showAlert('No expenses in this month to export.', 'info');
            return;
        }
        const rows = expenses.map((exp, idx) => ({
            '#': idx + 1,
            Date: exp.date || '',
            Title: exp.title || '',
            Category: exp.category || 'Other',
            Type: exp.type === 'fixed' ? 'Permanent / Fixed' : 'Daily',
            'Amount (PKR)': Number(exp.amount) || 0,
            'Added By': resolveAddedBy(exp).label,
            'Proof Image': exp.proofUrl || 'No proof'
        }));

        const totalAmt = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
        rows.push({
            '#': '',
            Date: '',
            Title: `TOTAL (${formatMonthLabel(selectedMonth)})`,
            Category: '',
            Type: '',
            'Amount (PKR)': totalAmt,
            'Added By': '',
            'Proof Image': ''
        });

        const ws = XLSX.utils.json_to_sheet(rows);
        ws['!cols'] = [
            { wch: 5 },
            { wch: 13 },
            { wch: 32 },
            { wch: 18 },
            { wch: 18 },
            { wch: 15 },
            { wch: 20 },
            { wch: 40 }
        ];
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, selectedMonth);
        XLSX.writeFile(wb, `MAI_Expenses_${selectedMonth}.xlsx`);
    };

    // KPI Calculations
    const stats = useMemo(() => {
        let total = 0;
        let dailyTotal = 0;
        let fixedTotal = 0;
        let dailyCount = 0;
        let fixedCount = 0;
        let todayTotal = 0;

        for (const e of expenses) {
            const amt = Number(e.amount) || 0;
            total += amt;
            if (e.type === 'fixed') {
                fixedTotal += amt;
                fixedCount++;
            } else {
                dailyTotal += amt;
                dailyCount++;
            }
            if (e.date === todayStr) {
                todayTotal += amt;
            }
        }

        const paidTemplateIds = new Set(
            expenses.filter((e) => e.templateId).map((e) => e.templateId)
        );
        const pendingTemplates = fixedTemplates.filter((t) => !paidTemplateIds.has(t.id));
        const pendingFixedTotal = pendingTemplates.reduce(
            (sum, t) => sum + (Number(t.defaultAmount) || 0),
            0
        );

        return {
            total,
            dailyTotal,
            fixedTotal,
            dailyCount,
            fixedCount,
            todayTotal,
            paidTemplateIds,
            pendingTemplatesCount: pendingTemplates.length,
            pendingFixedTotal
        };
    }, [expenses, fixedTemplates, todayStr]);

    // Active dates in this month (for quick 1-click date pills)
    const activeDates = useMemo(() => {
        const map = new Map();
        for (const e of expenses) {
            if (!e.date) continue;
            map.set(e.date, (map.get(e.date) || 0) + (Number(e.amount) || 0));
        }
        return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
    }, [expenses]);

    // Filtered & Date-Grouped Expenses
    const groupedExpenses = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const filtered = expenses.filter((e) => {
            if (filterDate && e.date !== filterDate) return false;
            if (filterType !== 'all' && (e.type || 'daily') !== filterType) return false;
            if (filterCategory !== 'all' && (e.category || 'Other') !== filterCategory) return false;
            if (q) {
                const actorLabel = resolveAddedBy(e).label;
                const hay = `${e.title || ''} ${e.category || ''} ${actorLabel} ${e.createdBy || ''} ${e.date || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const groups = [];
        const byDate = new Map();
        for (const item of filtered) {
            const d = item.date || 'Unknown';
            if (!byDate.has(d)) {
                const grp = { date: d, total: 0, items: [] };
                byDate.set(d, grp);
                groups.push(grp);
            }
            const g = byDate.get(d);
            g.items.push(item);
            g.total += Number(item.amount) || 0;
        }
        return {
            groups,
            filteredCount: filtered.length,
            filteredTotal: filtered.reduce((s, e) => s + (Number(e.amount) || 0), 0)
        };
    }, [expenses, searchQuery, filterDate, filterType, filterCategory, adminDirectory]);

    const fontFamily = "'Segoe UI', Tahoma, Verdana, sans-serif";

    return (
        <div className="animate-in fade-in duration-300" style={{ fontFamily, color: '#0F172A' }}>
            <style>{`
                @keyframes expLedgerSpin { to { transform: rotate(360deg); } }
                .exp-ledger-spin { animation: expLedgerSpin 0.8s linear infinite; }
                .exp-win-card {
                    background-color: #FFFFFF;
                    border: 1px solid #CBD5E1;
                    border-radius: 6px;
                    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.04);
                }
                .exp-win-panel-header {
                    background: linear-gradient(180deg, #F8FAFC 0%, #E2E8F0 100%);
                    border-bottom: 1px solid #CBD5E1;
                    padding: 8px 14px;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 10px;
                    flex-wrap: wrap;
                }
                .exp-win-btn {
                    font-family: inherit;
                    font-size: 12.5px;
                    font-weight: 600;
                    padding: 6px 12px;
                    border-radius: 4px;
                    cursor: pointer;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 6px;
                    border: 1px solid #CBD5E1;
                    background: linear-gradient(180deg, #FFFFFF 0%, #F1F5F9 100%);
                    color: #334155;
                    transition: all 0.12s ease;
                    white-space: nowrap;
                }
                .exp-win-btn:hover {
                    background: linear-gradient(180deg, #F8FAFC 0%, #E2E8F0 100%);
                    border-color: #94A3B8;
                    color: #0F172A;
                }
                .exp-win-btn-primary {
                    border: 1px solid #1D4ED8;
                    background: linear-gradient(180deg, #3B82F6 0%, #2563EB 50%, #1D4ED8 100%);
                    color: #FFFFFF;
                    box-shadow: 0 1px 2px rgba(37, 99, 235, 0.3);
                }
                .exp-win-btn-primary:hover {
                    background: linear-gradient(180deg, #60A5FA 0%, #3B82F6 50%, #2563EB 100%);
                    border-color: #1E40AF;
                    color: #FFFFFF;
                }
                .exp-win-btn-success {
                    border: 1px solid #15803D;
                    background: linear-gradient(180deg, #22C55E 0%, #16A34A 50%, #15803D 100%);
                    color: #FFFFFF;
                }
                .exp-win-btn-success:hover {
                    background: linear-gradient(180deg, #4ADE80 0%, #22C55E 50%, #16A34A 100%);
                    color: #FFFFFF;
                }
                .exp-win-btn-danger {
                    border: 1px solid #FECACA;
                    background: #FEF2F2;
                    color: #DC2626;
                }
                .exp-win-btn-danger:hover {
                    background: #FEE2E2;
                    border-color: #FCA5A5;
                    color: #B91C1C;
                }
                .exp-win-tab {
                    padding: 5px 11px;
                    font-size: 12px;
                    font-weight: 600;
                    cursor: pointer;
                    display: inline-flex;
                    align-items: center;
                    gap: 5px;
                    border-radius: 4px;
                    border: 1px solid #CBD5E1;
                    background: #FFFFFF;
                    color: #475569;
                    transition: all 0.12s ease;
                    user-select: none;
                }
                .exp-win-tab:hover {
                    background: #F1F5F9;
                    color: #0F172A;
                }
                .exp-win-tab-active {
                    color: #1D4ED8;
                    background: #EFF6FF;
                    border-color: #93C5FD;
                    font-weight: 700;
                }
                .exp-win-input {
                    font-family: inherit;
                    padding: 6px 10px;
                    border-radius: 4px;
                    border: 1px solid #94A3B8;
                    background: #FFFFFF;
                    font-size: 13px;
                    color: #0F172A;
                    outline: none;
                    box-sizing: border-box;
                }
                .exp-win-input:focus {
                    border-color: #2563EB;
                    box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.15);
                }
                .exp-win-table {
                    width: 100%;
                    border-collapse: collapse;
                }
                .exp-win-table th {
                    background: linear-gradient(180deg, #F8FAFC 0%, #E2E8F0 100%);
                    border-bottom: 2px solid #CBD5E1;
                    color: #334155;
                    font-weight: 700;
                    padding: 9px 14px;
                    font-size: 11.5px;
                    text-transform: uppercase;
                    letter-spacing: 0.04em;
                    text-align: left;
                }
                .exp-win-table td {
                    padding: 9px 14px;
                    border-bottom: 1px solid #E2E8F0;
                    font-size: 12.5px;
                    vertical-align: middle;
                }
                .exp-win-table tr.exp-data-row:hover td {
                    background-color: #EFF6FF !important;
                }
                .exp-fixed-tile:hover {
                    border-color: #93C5FD !important;
                    background-color: #F8FAFC !important;
                }
            `}</style>

            {/* Hidden input for quick-attaching proof to existing rows (Master Admin Only) */}
            <input
                ref={rowProofInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleRowProofUpload}
            />

            {/* 1. TOP HEADER & COMMAND TOOLBAR (Matches Dashboard.jsx / BillingSubscriptions.jsx) */}
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '1rem',
                    flexWrap: 'wrap',
                    gap: '12px'
                }}
            >
                <div>
                    <h2 style={{ fontSize: '1.55rem', fontWeight: '800', color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Wallet size={22} color="#2563EB" />
                        <span>Daily Expense Ledger</span>
                    </h2>
                    <p style={{ color: '#64748B', fontSize: '0.84rem', margin: '2px 0 0 0' }}>
                        Daily office expense log, permanent monthly bills, receipt proofs & monthly audit export.
                    </p>
                </div>

                {/* Month Selector Toolbar + Export */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <div
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            background: '#FFFFFF',
                            border: '1px solid #CBD5E1',
                            borderRadius: '4px',
                            overflow: 'hidden'
                        }}
                    >
                        <button
                            type="button"
                            onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
                            title="Previous Month"
                            style={{
                                background: 'linear-gradient(180deg, #FFFFFF 0%, #F1F5F9 100%)',
                                border: 'none',
                                borderRight: '1px solid #CBD5E1',
                                padding: '6px 9px',
                                cursor: 'pointer',
                                color: '#334155',
                                display: 'flex',
                                alignItems: 'center'
                            }}
                        >
                            <ChevronLeft size={15} />
                        </button>
                        <div
                            style={{
                                padding: '5px 14px',
                                fontSize: '12.5px',
                                fontWeight: '700',
                                color: '#0F172A',
                                minWidth: '130px',
                                textAlign: 'center',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '6px'
                            }}
                        >
                            <Calendar size={13} color="#2563EB" />
                            <span>{formatMonthLabel(selectedMonth)}</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
                            title="Next Month"
                            style={{
                                background: 'linear-gradient(180deg, #FFFFFF 0%, #F1F5F9 100%)',
                                border: 'none',
                                borderLeft: '1px solid #CBD5E1',
                                padding: '6px 9px',
                                cursor: 'pointer',
                                color: '#334155',
                                display: 'flex',
                                alignItems: 'center'
                            }}
                        >
                            <ChevronRight size={15} />
                        </button>
                    </div>

                    {selectedMonth !== currentMonthKey && (
                        <button
                            type="button"
                            onClick={() => setSelectedMonth(currentMonthKey)}
                            className="exp-win-btn"
                            style={{ borderColor: '#93C5FD', color: '#1D4ED8', background: '#EFF6FF' }}
                        >
                            This Month
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={handleExportExcel}
                        className="exp-win-btn"
                        style={{ borderColor: '#86EFAC', color: '#15803D', background: '#F0FDF4' }}
                    >
                        <Download size={14} />
                        <span>Export Excel (.xlsx)</span>
                    </button>
                </div>
            </div>

            {/* 2. WINDOWS CLASSIC KPI METRIC TILES (Matches Dashboard.jsx) */}
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: isMobile ? '1fr' : 'repeat(4, 1fr)',
                    gap: '12px',
                    marginBottom: '1rem'
                }}
            >
                {/* Tile 1: Total Monthly Spend */}
                <div className="exp-win-card" style={{ padding: '12px 14px', borderLeft: '3px solid #2563EB' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div>
                            <div style={{ fontSize: '11px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                Total Spent ({formatMonthLabel(selectedMonth)})
                            </div>
                            <div style={{ fontSize: '1.35rem', fontWeight: '800', color: '#0F172A', marginTop: '4px' }}>
                                {formatPKR(stats.total)}
                            </div>
                            <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '3px' }}>
                                {expenses.length} total ledger entries
                            </div>
                        </div>
                        <div style={{ width: '34px', height: '34px', borderRadius: '4px', background: '#EFF6FF', border: '1px solid #BFDBFE', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563EB', flexShrink: 0 }}>
                            <Wallet size={17} />
                        </div>
                    </div>
                </div>

                {/* Tile 2: Daily / Variable */}
                <div className="exp-win-card" style={{ padding: '12px 14px', borderLeft: '3px solid #0284C7' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div>
                            <div style={{ fontSize: '11px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                Daily / Variable
                            </div>
                            <div style={{ fontSize: '1.35rem', fontWeight: '800', color: '#0F172A', marginTop: '4px' }}>
                                {formatPKR(stats.dailyTotal)}
                            </div>
                            <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '3px' }}>
                                {stats.dailyCount} daily items logged
                            </div>
                        </div>
                        <div style={{ width: '34px', height: '34px', borderRadius: '4px', background: '#F0F9FF', border: '1px solid #BAE6FD', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0284C7', flexShrink: 0 }}>
                            <Receipt size={17} />
                        </div>
                    </div>
                </div>

                {/* Tile 3: Permanent / Fixed */}
                <div className="exp-win-card" style={{ padding: '12px 14px', borderLeft: '3px solid #7C3AED' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div>
                            <div style={{ fontSize: '11px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                Permanent / Fixed Paid
                            </div>
                            <div style={{ fontSize: '1.35rem', fontWeight: '800', color: '#0F172A', marginTop: '4px' }}>
                                {formatPKR(stats.fixedTotal)}
                            </div>
                            <div style={{ fontSize: '11.5px', color: stats.pendingTemplatesCount > 0 ? '#B45309' : '#059669', fontWeight: '600', marginTop: '3px' }}>
                                {stats.pendingTemplatesCount > 0
                                    ? `${stats.pendingTemplatesCount} pending (est. ${formatPKR(stats.pendingFixedTotal)})`
                                    : `All ${fixedTemplates.length} fixed bills paid`}
                            </div>
                        </div>
                        <div style={{ width: '34px', height: '34px', borderRadius: '4px', background: '#F5F3FF', border: '1px solid #DDD6FE', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7C3AED', flexShrink: 0 }}>
                            <Repeat size={17} />
                        </div>
                    </div>
                </div>

                {/* Tile 4: Today's Spend */}
                <div className="exp-win-card" style={{ padding: '12px 14px', borderLeft: '3px solid #059669' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div>
                            <div style={{ fontSize: '11px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                {selectedMonth === currentMonthKey ? "Today's Expense" : 'Active Spend Days'}
                            </div>
                            <div style={{ fontSize: '1.35rem', fontWeight: '800', color: '#0F172A', marginTop: '4px' }}>
                                {selectedMonth === currentMonthKey ? formatPKR(stats.todayTotal) : `${activeDates.length} Days`}
                            </div>
                            <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '3px' }}>
                                {selectedMonth === currentMonthKey ? `Date: ${todayStr}` : formatMonthLabel(selectedMonth)}
                            </div>
                        </div>
                        <div style={{ width: '34px', height: '34px', borderRadius: '4px', background: '#ECFDF5', border: '1px solid #A7F3D0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#059669', flexShrink: 0 }}>
                            <Sparkles size={17} />
                        </div>
                    </div>
                </div>
            </div>

            {/* 3. QUICK ADD EXPENSE CONSOLE PANEL */}
            <form
                onSubmit={handleQuickAdd}
                onPaste={handleQuickPaste}
                onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingOver(true);
                }}
                onDragLeave={() => setIsDraggingOver(false)}
                onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingOver(false);
                    const file = e.dataTransfer?.files?.[0];
                    if (file) handleQuickProofSelect(file);
                }}
                className="exp-win-card"
                style={{
                    marginBottom: '1rem',
                    overflow: 'hidden',
                    border: isDraggingOver ? '2px dashed #2563EB' : '1px solid #CBD5E1',
                    background: isDraggingOver ? '#EFF6FF' : '#FFFFFF'
                }}
            >
                {/* Classic Windows Title Strip */}
                <div className="exp-win-panel-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '12.5px', fontWeight: '800', color: '#1E293B', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                        <Plus size={15} color="#2563EB" strokeWidth={2.5} />
                        <span>Quick Add Daily Expense</span>
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#475569' }}>
                        Drop or <strong>Ctrl+V</strong> receipt photo here
                        {!isMasterAdmin && (
                            <span style={{ marginLeft: '8px', color: '#B45309', fontWeight: '700' }}>
                                · Locked after saving (Edit/Delete Master Admin only)
                            </span>
                        )}
                    </div>
                </div>

                <div style={{ padding: '12px 14px' }}>
                    {/* Input Row */}
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: isMobile ? '1fr' : '140px 1fr 145px auto auto',
                            gap: '8px',
                            alignItems: 'center'
                        }}
                    >
                        <div style={{ position: 'relative' }}>
                            <span style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)', fontSize: '12px', fontWeight: '700', color: '#64748B' }}>
                                Rs.
                            </span>
                            <input
                                ref={quickAmountInputRef}
                                type="number"
                                min="1"
                                step="any"
                                placeholder="Amount"
                                value={quickAmount}
                                onChange={(e) => setQuickAmount(e.target.value)}
                                required
                                className="exp-win-input"
                                style={{ width: '100%', paddingLeft: '32px', fontWeight: '700' }}
                            />
                        </div>

                        <input
                            type="text"
                            placeholder="Expense description (e.g. Office Tea, Fuel, Stationery...)"
                            value={quickTitle}
                            onChange={(e) => setQuickTitle(e.target.value)}
                            className="exp-win-input"
                            style={{ width: '100%' }}
                        />

                        <input
                            type="date"
                            value={quickDate}
                            onChange={(e) => setQuickDate(e.target.value)}
                            className="exp-win-input"
                            style={{ width: '100%', fontWeight: '600' }}
                        />

                        {/* Proof Picker */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <input
                                ref={quickProofInputRef}
                                type="file"
                                accept="image/*"
                                style={{ display: 'none' }}
                                onChange={(e) => handleQuickProofSelect(e.target.files?.[0])}
                            />
                            {quickProofPreview ? (
                                <div
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        padding: '2px 6px 2px 3px',
                                        borderRadius: '4px',
                                        border: '1px solid #93C5FD',
                                        background: '#EFF6FF'
                                    }}
                                >
                                    <img
                                        src={quickProofPreview}
                                        alt="Proof"
                                        onClick={() => setLightboxImage({ url: quickProofPreview, title: 'Selected Proof' })}
                                        style={{ width: '26px', height: '26px', borderRadius: '3px', objectFit: 'cover', cursor: 'pointer' }}
                                    />
                                    <span style={{ fontSize: '11.5px', fontWeight: '700', color: '#1D4ED8' }}>Proof Ready</span>
                                    <button
                                        type="button"
                                        onClick={clearQuickProof}
                                        title="Remove Proof"
                                        style={{ background: '#DBEAFE', border: 'none', borderRadius: '3px', width: '18px', height: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#1E40AF' }}
                                    >
                                        <X size={11} />
                                    </button>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => quickProofInputRef.current?.click()}
                                    className="exp-win-btn"
                                    style={{ width: isMobile ? '100%' : 'auto' }}
                                >
                                    <Upload size={14} />
                                    <span>Proof Photo</span>
                                </button>
                            )}
                        </div>

                        <button
                            type="submit"
                            disabled={submittingQuick}
                            className="exp-win-btn exp-win-btn-primary"
                            style={{ padding: '7px 16px', opacity: submittingQuick ? 0.75 : 1 }}
                        >
                            {submittingQuick ? <Loader2 size={14} className="exp-ledger-spin" /> : <Plus size={14} strokeWidth={2.5} />}
                            <span>{submittingQuick ? 'Saving...' : 'Add Entry'}</span>
                        </button>
                    </div>

                    {/* Classic Category Selector Strip */}
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '5px', marginTop: '10px', paddingTop: '9px', borderTop: '1px solid #E2E8F0' }}>
                        <span style={{ fontSize: '11.5px', fontWeight: '700', color: '#475569', marginRight: '4px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Tag size={12} /> Category:
                        </span>
                        {allCategories.map((cat) => {
                            const active = quickCategory === cat.name;
                            return (
                                <button
                                    key={cat.name}
                                    type="button"
                                    onClick={() => setQuickCategory(cat.name)}
                                    className={`exp-win-tab ${active ? 'exp-win-tab-active' : ''}`}
                                    style={
                                        active
                                            ? { borderColor: cat.color, background: cat.bg, color: cat.color }
                                            : undefined
                                    }
                                >
                                    {cat.name}
                                </button>
                            );
                        })}

                        {showCustomCatInput ? (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <input
                                    type="text"
                                    placeholder="Custom category..."
                                    value={newCustomCatName}
                                    onChange={(e) => setNewCustomCatName(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleAddCustomCategory();
                                        } else if (e.key === 'Escape') {
                                            setShowCustomCatInput(false);
                                        }
                                    }}
                                    autoFocus
                                    className="exp-win-input"
                                    style={{ padding: '4px 8px', fontSize: '12px', width: '130px' }}
                                />
                                <button
                                    type="button"
                                    disabled={savingCustomCat}
                                    onClick={handleAddCustomCategory}
                                    className="exp-win-btn exp-win-btn-primary"
                                    style={{ padding: '4px 10px', fontSize: '11.5px' }}
                                >
                                    {savingCustomCat ? '...' : 'Save'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowCustomCatInput(false)}
                                    className="exp-win-btn"
                                    style={{ padding: '4px 6px' }}
                                >
                                    <X size={12} />
                                </button>
                            </div>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setShowCustomCatInput(true)}
                                className="exp-win-tab"
                                style={{ borderStyle: 'dashed', color: '#1D4ED8' }}
                            >
                                <Plus size={12} /> Custom
                            </button>
                        )}
                    </div>
                </div>
            </form>

            {/* 4. PERMANENT / FIXED MONTHLY BILLS PANEL */}
            <div className="exp-win-card" style={{ marginBottom: '1rem', overflow: 'hidden' }}>
                <div className="exp-win-panel-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                        <Repeat size={14} color="#7C3AED" />
                        <span style={{ fontSize: '12.5px', fontWeight: '800', color: '#1E293B', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                            Permanent Monthly Bills
                        </span>
                        <span style={{ fontSize: '11.5px', color: '#64748B' }}>
                            (Office Rent, Internet, Electricity, Server, etc.)
                        </span>
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            setEditingFixed(null);
                            setFixedForm({ title: '', defaultAmount: '', category: 'Rent', dueDay: 5 });
                            setShowFixedModal(true);
                        }}
                        className="exp-win-btn"
                        style={{ padding: '4px 10px', fontSize: '12px', borderColor: '#C4B5FD', color: '#6D28D9', background: '#F5F3FF' }}
                    >
                        <Plus size={13} /> Add Permanent Expense
                    </button>
                </div>

                <div style={{ padding: '12px 14px' }}>
                    {fixedTemplates.length === 0 ? (
                        <div style={{ fontSize: '12.5px', color: '#64748B' }}>
                            No permanent expenses saved yet. Click <strong>"+ Add Permanent Expense"</strong> to save Office Rent, Internet, or Utility bills once — then log them every month in 1 click.
                        </div>
                    ) : (
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(250px, 1fr))',
                                gap: '10px'
                            }}
                        >
                            {fixedTemplates.map((tpl) => {
                                const paidEntry = expenses.find((e) => e.templateId === tpl.id);
                                const isPaid = Boolean(paidEntry);
                                const catStyle = getCategoryStyle(tpl.category);

                                return (
                                    <div
                                        key={tpl.id}
                                        className="exp-fixed-tile"
                                        style={{
                                            border: isPaid ? '1px solid #86EFAC' : '1px solid #CBD5E1',
                                            borderLeft: isPaid ? '3px solid #16A34A' : '3px solid #D97706',
                                            background: isPaid ? '#F0FDF4' : '#FFFFFF',
                                            borderRadius: '4px',
                                            padding: '9px 11px',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '6px',
                                            transition: 'all 0.12s ease'
                                        }}
                                    >
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '6px' }}>
                                            <div style={{ minWidth: 0 }}>
                                                <div style={{ fontSize: '13px', fontWeight: '700', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                                    {isPaid ? (
                                                        <CheckCircle2 size={14} color="#16A34A" style={{ flexShrink: 0 }} />
                                                    ) : (
                                                        <Clock size={14} color="#D97706" style={{ flexShrink: 0 }} />
                                                    )}
                                                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        {tpl.title}
                                                    </span>
                                                </div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px' }}>
                                                    <span style={{ fontSize: '10.5px', fontWeight: '700', padding: '1px 6px', borderRadius: '3px', background: catStyle.bg, color: catStyle.color }}>
                                                        {tpl.category}
                                                    </span>
                                                    <span style={{ fontSize: '11px', color: '#64748B' }}>
                                                        Due: {tpl.dueDay || 1}th
                                                    </span>
                                                </div>
                                            </div>

                                            {isMasterAdmin && (
                                                <div style={{ display: 'flex', gap: '3px', flexShrink: 0 }}>
                                                    <button
                                                        type="button"
                                                        title="Edit Template"
                                                        onClick={() => {
                                                            setEditingFixed(tpl);
                                                            setFixedForm({
                                                                title: tpl.title || '',
                                                                defaultAmount: String(tpl.defaultAmount || ''),
                                                                category: tpl.category || 'Rent',
                                                                dueDay: tpl.dueDay || 5
                                                            });
                                                            setShowFixedModal(true);
                                                        }}
                                                        className="exp-win-btn"
                                                        style={{ padding: '3px 5px' }}
                                                    >
                                                        <Edit2 size={11} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        title="Remove Template"
                                                        onClick={() => handleDeleteFixedTemplate(tpl)}
                                                        className="exp-win-btn exp-win-btn-danger"
                                                        style={{ padding: '3px 5px' }}
                                                    >
                                                        <Trash2 size={11} />
                                                    </button>
                                                </div>
                                            )}
                                        </div>

                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '4px', borderTop: '1px solid rgba(203, 213, 225, 0.5)' }}>
                                            <span style={{ fontSize: '13.5px', fontWeight: '800', color: isPaid ? '#15803D' : '#0F172A' }}>
                                                {formatPKR(isPaid ? paidEntry.amount : tpl.defaultAmount)}
                                            </span>

                                            {isPaid ? (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                    {paidEntry.proofUrl && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setLightboxImage({ url: paidEntry.proofUrl, title: paidEntry.title })}
                                                            className="exp-win-btn"
                                                            style={{ padding: '2px 7px', fontSize: '11px', borderColor: '#86EFAC', color: '#15803D' }}
                                                        >
                                                            <ImageIcon size={11} /> Slip
                                                        </button>
                                                    )}
                                                    <span style={{ fontSize: '11px', fontWeight: '700', color: '#15803D' }}>
                                                        Paid {paidEntry.date?.slice(8, 10)}/{paidEntry.date?.slice(5, 7)}
                                                    </span>
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => openPayFixedModal(tpl)}
                                                    className="exp-win-btn exp-win-btn-primary"
                                                    style={{ padding: '3px 10px', fontSize: '11.5px' }}
                                                >
                                                    Pay & Log
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* 5. WINDOWS EXPLORER LEDGER TABLE + FILTER TOOLBAR */}
            <div className="exp-win-card" style={{ overflow: 'hidden' }}>
                {/* Filter Toolbar Header */}
                <div className="exp-win-panel-header" style={{ padding: '10px 14px', flexDirection: 'column', alignItems: 'stretch', gap: '8px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        {/* Left: Tabs (All / Daily / Fixed) */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                            {[
                                { key: 'all', label: `All Entries (${expenses.length})` },
                                { key: 'daily', label: `Daily (${stats.dailyCount})` },
                                { key: 'fixed', label: `Fixed (${stats.fixedCount})` }
                            ].map((t) => (
                                <button
                                    key={t.key}
                                    type="button"
                                    onClick={() => setFilterType(t.key)}
                                    className={`exp-win-tab ${filterType === t.key ? 'exp-win-tab-active' : ''}`}
                                >
                                    {t.label}
                                </button>
                            ))}
                        </div>

                        {/* Right: Search + Specific Date + Category */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                            <div style={{ position: 'relative' }}>
                                <Search size={13} color="#64748B" style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)' }} />
                                <input
                                    type="text"
                                    placeholder="Search expense..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="exp-win-input"
                                    style={{ paddingLeft: '28px', width: isMobile ? '160px' : '210px', fontSize: '12.5px' }}
                                />
                            </div>

                            <input
                                type="date"
                                value={filterDate}
                                onChange={(e) => setFilterDate(e.target.value)}
                                title="Filter by specific date"
                                className="exp-win-input"
                                style={{
                                    fontSize: '12.5px',
                                    borderColor: filterDate ? '#2563EB' : '#94A3B8',
                                    background: filterDate ? '#EFF6FF' : '#FFFFFF'
                                }}
                            />
                            {filterDate && (
                                <button
                                    type="button"
                                    onClick={() => setFilterDate('')}
                                    className="exp-win-btn"
                                    style={{ padding: '5px 9px', fontSize: '11.5px', color: '#1D4ED8', borderColor: '#93C5FD' }}
                                >
                                    Clear Date
                                </button>
                            )}

                            <select
                                value={filterCategory}
                                onChange={(e) => setFilterCategory(e.target.value)}
                                className="exp-win-input"
                                style={{ fontSize: '12.5px' }}
                            >
                                <option value="all">All Categories</option>
                                {allCategories.map((c) => (
                                    <option key={c.name} value={c.name}>
                                        {c.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Quick Jump Date Strip */}
                    {activeDates.length > 1 && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', overflowX: 'auto', paddingTop: '2px' }}>
                            <span style={{ fontSize: '11px', fontWeight: '700', color: '#475569', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <Filter size={11} /> Jump Date:
                            </span>
                            <button
                                type="button"
                                onClick={() => setFilterDate('')}
                                className={`exp-win-tab ${!filterDate ? 'exp-win-tab-active' : ''}`}
                                style={{ padding: '2px 8px', fontSize: '11px' }}
                            >
                                All Days
                            </button>
                            {activeDates.map(([d, amt]) => {
                                const isSel = filterDate === d;
                                const dayNum = Number(d.slice(8, 10));
                                const monShort = new Date(
                                    Number(d.slice(0, 4)),
                                    Number(d.slice(5, 7)) - 1,
                                    dayNum
                                ).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
                                return (
                                    <button
                                        key={d}
                                        type="button"
                                        onClick={() => setFilterDate(isSel ? '' : d)}
                                        className={`exp-win-tab ${isSel ? 'exp-win-tab-active' : ''}`}
                                        style={{ padding: '2px 8px', fontSize: '11px', whiteSpace: 'nowrap' }}
                                    >
                                        {monShort} ({formatPKR(amt)})
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Active Filter Info Bar */}
                {(filterDate || filterType !== 'all' || filterCategory !== 'all' || searchQuery.trim()) && (
                    <div
                        style={{
                            padding: '7px 14px',
                            background: '#EFF6FF',
                            borderBottom: '1px solid #BFDBFE',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '12px',
                            color: '#1E40AF',
                            fontWeight: '600',
                            flexWrap: 'wrap',
                            gap: '8px'
                        }}
                    >
                        <span>
                            Filtered: <strong>{groupedExpenses.filteredCount}</strong> entries · Subtotal: <strong>{formatPKR(groupedExpenses.filteredTotal)}</strong>
                        </span>
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery('');
                                setFilterDate('');
                                setFilterType('all');
                                setFilterCategory('all');
                            }}
                            style={{ border: 'none', background: 'transparent', color: '#1D4ED8', fontWeight: '700', cursor: 'pointer', textDecoration: 'underline', fontSize: '12px' }}
                        >
                            Reset Filters
                        </button>
                    </div>
                )}

                {/* Classic Windows Table View */}
                {loading ? (
                    <div style={{ padding: '44px 20px', textAlign: 'center', color: '#64748B' }}>
                        <Loader2 size={24} className="exp-ledger-spin" style={{ margin: '0 auto 8px', color: '#2563EB' }} />
                        <div style={{ fontSize: '13px', fontWeight: '600' }}>Loading {formatMonthLabel(selectedMonth)} ledger...</div>
                    </div>
                ) : groupedExpenses.groups.length === 0 ? (
                    <div style={{ padding: '48px 20px', textAlign: 'center', color: '#64748B' }}>
                        <Receipt size={34} color="#CBD5E1" style={{ margin: '0 auto 8px' }} />
                        <div style={{ fontSize: '14px', fontWeight: '700', color: '#334155' }}>
                            No expense entries found for {filterDate ? filterDate : formatMonthLabel(selectedMonth)}
                        </div>
                        <div style={{ fontSize: '12px', marginTop: '3px' }}>
                            Use the Quick Add Daily Expense console above to record an entry.
                        </div>
                    </div>
                ) : (
                    <div style={{ overflowX: 'auto' }}>
                        <table className="exp-win-table">
                            <thead>
                                <tr>
                                    <th>Expense Item / Description</th>
                                    <th>Category</th>
                                    <th>Type</th>
                                    <th>Added By</th>
                                    <th>Proof Slip</th>
                                    <th style={{ textAlign: 'right' }}>Amount</th>
                                    {isMasterAdmin && <th style={{ textAlign: 'right', width: '90px' }}>Actions</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {groupedExpenses.groups.map((group) => (
                                    <React.Fragment key={group.date}>
                                        {/* Date Group Header Row */}
                                        <tr>
                                            <td
                                                colSpan={isMasterAdmin ? 7 : 6}
                                                style={{
                                                    background: '#F1F5F9',
                                                    borderTop: '1px solid #CBD5E1',
                                                    borderBottom: '1px solid #CBD5E1',
                                                    padding: '7px 14px'
                                                }}
                                            >
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                                    <span style={{ fontSize: '12px', fontWeight: '800', color: '#1E293B', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                                        <Calendar size={13} color="#2563EB" />
                                                        {formatDateHeading(group.date)}
                                                        <span style={{ fontWeight: '600', color: '#64748B' }}>
                                                            ({group.items.length} {group.items.length === 1 ? 'entry' : 'entries'})
                                                        </span>
                                                    </span>
                                                    <span style={{ fontSize: '12.5px', fontWeight: '800', color: '#0F172A' }}>
                                                        Day Total: <span style={{ color: '#1D4ED8' }}>{formatPKR(group.total)}</span>
                                                    </span>
                                                </div>
                                            </td>
                                        </tr>

                                        {/* Entries for this Date */}
                                        {group.items.map((exp) => {
                                            const catStyle = getCategoryStyle(exp.category);
                                            const isFixed = exp.type === 'fixed';
                                            return (
                                                <tr key={exp.id} className="exp-data-row">
                                                    <td style={{ fontWeight: '700', color: '#0F172A' }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                            <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: catStyle.color, flexShrink: 0 }} />
                                                            <span>{exp.title}</span>
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span
                                                            style={{
                                                                fontSize: '11px',
                                                                fontWeight: '700',
                                                                padding: '2px 7px',
                                                                borderRadius: '3px',
                                                                background: catStyle.bg,
                                                                color: catStyle.color,
                                                                whiteSpace: 'nowrap'
                                                            }}
                                                        >
                                                            {exp.category || 'Other'}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <span
                                                            style={{
                                                                fontSize: '11px',
                                                                fontWeight: '700',
                                                                padding: '2px 7px',
                                                                borderRadius: '3px',
                                                                background: isFixed ? '#F3E8FF' : '#F1F5F9',
                                                                color: isFixed ? '#7C3AED' : '#475569',
                                                                border: isFixed ? '1px solid #DDD6FE' : '1px solid #E2E8F0'
                                                            }}
                                                        >
                                                            {isFixed ? 'FIXED' : 'DAILY'}
                                                        </span>
                                                    </td>
                                                    <td style={{ color: '#334155', fontSize: '12px', whiteSpace: 'nowrap' }}>
                                                        {(() => {
                                                            const actor = resolveAddedBy(exp);
                                                            return actor.role ? (
                                                                <span>
                                                                    <strong style={{ color: '#475569' }}>{actor.role}:</strong>{' '}
                                                                    <span style={{ fontWeight: '600', color: '#0F172A' }}>{actor.name}</span>
                                                                </span>
                                                            ) : (
                                                                <span style={{ fontWeight: '600', color: '#0F172A' }}>{actor.name}</span>
                                                            );
                                                        })()}
                                                    </td>
                                                    <td>
                                                        {exp.proofUrl ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => setLightboxImage({ url: exp.proofUrl, title: `${exp.title} (${exp.date})` })}
                                                                className="exp-win-btn"
                                                                style={{ padding: '3px 8px', fontSize: '11.5px', color: '#1D4ED8', borderColor: '#BFDBFE', background: '#EFF6FF' }}
                                                            >
                                                                <ImageIcon size={12} /> View Proof
                                                            </button>
                                                        ) : isMasterAdmin ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setAttachingRowId(exp.id);
                                                                    rowProofInputRef.current?.click();
                                                                }}
                                                                className="exp-win-btn"
                                                                style={{ padding: '3px 8px', fontSize: '11px', borderStyle: 'dashed', color: '#64748B' }}
                                                            >
                                                                <Paperclip size={11} /> Add Proof
                                                            </button>
                                                        ) : (
                                                            <span style={{ fontSize: '11.5px', color: '#94A3B8' }}>—</span>
                                                        )}
                                                    </td>
                                                    <td style={{ textAlign: 'right', fontWeight: '800', color: '#0F172A', fontSize: '13.5px', whiteSpace: 'nowrap' }}>
                                                        {formatPKR(exp.amount)}
                                                    </td>
                                                    {isMasterAdmin && (
                                                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                                            <div style={{ display: 'inline-flex', gap: '4px' }}>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditExpenseModal(exp)}
                                                                    title="Edit Expense"
                                                                    className="exp-win-btn"
                                                                    style={{ padding: '4px 7px' }}
                                                                >
                                                                    <Edit2 size={13} />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDeleteExpense(exp)}
                                                                    title="Delete Expense"
                                                                    className="exp-win-btn exp-win-btn-danger"
                                                                    style={{ padding: '4px 7px' }}
                                                                >
                                                                    <Trash2 size={13} />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    )}
                                                </tr>
                                            );
                                        })}
                                    </React.Fragment>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* ================= CLASSIC WINDOWS DIALOG MODALS ================= */}

            {/* MODAL 1: ADD / EDIT PERMANENT FIXED EXPENSE TEMPLATE */}
            {showFixedModal && (
                <div
                    onClick={() => setShowFixedModal(false)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.5)',
                        zIndex: 9999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '16px'
                    }}
                >
                    <form
                        onSubmit={handleSaveFixedTemplate}
                        onClick={(e) => e.stopPropagation()}
                        className="exp-win-card"
                        style={{ width: '100%', maxWidth: '430px', overflow: 'hidden', boxShadow: '0 12px 32px rgba(15, 23, 42, 0.25)' }}
                    >
                        <div className="exp-win-panel-header">
                            <span style={{ fontSize: '13px', fontWeight: '800', color: '#0F172A' }}>
                                {editingFixed ? 'Edit Permanent Expense' : 'Add Permanent Monthly Expense'}
                            </span>
                            <button type="button" onClick={() => setShowFixedModal(false)} className="exp-win-btn" style={{ padding: '3px 6px' }}>
                                <X size={14} />
                            </button>
                        </div>

                        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '4px' }}>
                                    Expense Name *
                                </label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Office Rent, StormFiber Net, Electricity"
                                    value={fixedForm.title}
                                    onChange={(e) => setFixedForm({ ...fixedForm, title: e.target.value })}
                                    className="exp-win-input"
                                    style={{ width: '100%' }}
                                />
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: '10px' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '4px' }}>
                                        Default Amount (Rs.) *
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        required
                                        placeholder="e.g. 35000"
                                        value={fixedForm.defaultAmount}
                                        onChange={(e) => setFixedForm({ ...fixedForm, defaultAmount: e.target.value })}
                                        className="exp-win-input"
                                        style={{ width: '100%', fontWeight: '700' }}
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '4px' }}>
                                        Due Day (1-31)
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        max="31"
                                        value={fixedForm.dueDay}
                                        onChange={(e) => setFixedForm({ ...fixedForm, dueDay: e.target.value })}
                                        className="exp-win-input"
                                        style={{ width: '100%' }}
                                    />
                                </div>
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '4px' }}>
                                    Category
                                </label>
                                <select
                                    value={fixedForm.category}
                                    onChange={(e) => setFixedForm({ ...fixedForm, category: e.target.value })}
                                    className="exp-win-input"
                                    style={{ width: '100%' }}
                                >
                                    {allCategories.map((c) => (
                                        <option key={c.name} value={c.name}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div style={{ padding: '10px 16px', background: '#F8FAFC', borderTop: '1px solid #E2E8F0', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                            <button type="button" onClick={() => setShowFixedModal(false)} className="exp-win-btn">
                                Cancel
                            </button>
                            <button type="submit" disabled={savingFixed} className="exp-win-btn exp-win-btn-primary">
                                {savingFixed ? 'Saving...' : editingFixed ? 'Update' : 'Save Template'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* MODAL 2: PAY & LOG PERMANENT EXPENSE */}
            {payingFixed && (
                <div
                    onClick={() => setPayingFixed(null)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.5)',
                        zIndex: 9999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '16px'
                    }}
                >
                    <form
                        onSubmit={handleConfirmPayFixed}
                        onClick={(e) => e.stopPropagation()}
                        className="exp-win-card"
                        style={{ width: '100%', maxWidth: '430px', overflow: 'hidden', boxShadow: '0 12px 32px rgba(15, 23, 42, 0.25)' }}
                    >
                        <div className="exp-win-panel-header">
                            <div>
                                <div style={{ fontSize: '13px', fontWeight: '800', color: '#0F172A' }}>
                                    Pay & Log: {payingFixed.title}
                                </div>
                                <div style={{ fontSize: '11px', color: '#64748B' }}>
                                    Logs into {formatMonthLabel(selectedMonth)} ledger
                                </div>
                            </div>
                            <button type="button" onClick={() => setPayingFixed(null)} className="exp-win-btn" style={{ padding: '3px 6px' }}>
                                <X size={14} />
                            </button>
                        </div>

                        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '4px' }}>
                                        Actual Amount (Rs.) *
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        required
                                        value={payForm.amount}
                                        onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                                        className="exp-win-input"
                                        style={{ width: '100%', fontWeight: '800' }}
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '4px' }}>
                                        Payment Date *
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={payForm.date}
                                        onChange={(e) => setPayForm({ ...payForm, date: e.target.value })}
                                        className="exp-win-input"
                                        style={{ width: '100%' }}
                                    />
                                </div>
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '4px' }}>
                                    Optional Note
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Paid via JazzCash / Bank transfer"
                                    value={payForm.note}
                                    onChange={(e) => setPayForm({ ...payForm, note: e.target.value })}
                                    className="exp-win-input"
                                    style={{ width: '100%' }}
                                />
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '4px' }}>
                                    Bill / Payment Slip Proof (Optional)
                                </label>
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => {
                                        const f = e.target.files?.[0];
                                        if (f) {
                                            setPayProofFile(f);
                                            setPayProofPreview(URL.createObjectURL(f));
                                        }
                                    }}
                                    style={{ fontSize: '12px' }}
                                />
                                {payProofPreview && (
                                    <img
                                        src={payProofPreview}
                                        alt="Slip preview"
                                        style={{ marginTop: '8px', maxHeight: '100px', borderRadius: '4px', border: '1px solid #CBD5E1' }}
                                    />
                                )}
                            </div>
                        </div>

                        <div style={{ padding: '10px 16px', background: '#F8FAFC', borderTop: '1px solid #E2E8F0', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                            <button type="button" onClick={() => setPayingFixed(null)} className="exp-win-btn">
                                Cancel
                            </button>
                            <button type="submit" disabled={submittingPay} className="exp-win-btn exp-win-btn-success">
                                {submittingPay ? 'Logging...' : 'Mark Paid & Log'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* MODAL 3: EDIT EXISTING EXPENSE (Master Admin Only) */}
            {editingExpense && (
                <div
                    onClick={() => setEditingExpense(null)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.5)',
                        zIndex: 9999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '16px'
                    }}
                >
                    <form
                        onSubmit={handleSaveEditExpense}
                        onClick={(e) => e.stopPropagation()}
                        className="exp-win-card"
                        style={{ width: '100%', maxWidth: '440px', overflow: 'hidden', boxShadow: '0 12px 32px rgba(15, 23, 42, 0.25)' }}
                    >
                        <div className="exp-win-panel-header">
                            <span style={{ fontSize: '13px', fontWeight: '800', color: '#0F172A' }}>
                                Edit Expense Entry
                            </span>
                            <button type="button" onClick={() => setEditingExpense(null)} className="exp-win-btn" style={{ padding: '3px 6px' }}>
                                <X size={14} />
                            </button>
                        </div>

                        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '4px' }}>
                                    Title / Description *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={editForm.title}
                                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                                    className="exp-win-input"
                                    style={{ width: '100%' }}
                                />
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '4px' }}>
                                        Amount (Rs.) *
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        required
                                        value={editForm.amount}
                                        onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })}
                                        className="exp-win-input"
                                        style={{ width: '100%', fontWeight: '800' }}
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '4px' }}>
                                        Date *
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={editForm.date}
                                        onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                                        className="exp-win-input"
                                        style={{ width: '100%' }}
                                    />
                                </div>
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '4px' }}>
                                    Category
                                </label>
                                <select
                                    value={editForm.category}
                                    onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                                    className="exp-win-input"
                                    style={{ width: '100%' }}
                                >
                                    {allCategories.map((c) => (
                                        <option key={c.name} value={c.name}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '4px' }}>
                                    Proof Image
                                </label>
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => {
                                        const f = e.target.files?.[0];
                                        if (f) {
                                            setEditProofFile(f);
                                            setEditProofPreview(URL.createObjectURL(f));
                                            setRemoveExistingProof(false);
                                        }
                                    }}
                                    style={{ fontSize: '12px' }}
                                />
                                {editProofPreview && !removeExistingProof && (
                                    <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <img
                                            src={editProofPreview}
                                            alt="Proof"
                                            style={{ maxHeight: '85px', borderRadius: '4px', border: '1px solid #CBD5E1' }}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditProofFile(null);
                                                setEditProofPreview('');
                                                setRemoveExistingProof(true);
                                            }}
                                            className="exp-win-btn exp-win-btn-danger"
                                            style={{ padding: '4px 10px', fontSize: '11.5px' }}
                                        >
                                            Remove Proof
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div style={{ padding: '10px 16px', background: '#F8FAFC', borderTop: '1px solid #E2E8F0', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                            <button type="button" onClick={() => setEditingExpense(null)} className="exp-win-btn">
                                Cancel
                            </button>
                            <button type="submit" disabled={savingEdit} className="exp-win-btn exp-win-btn-primary">
                                {savingEdit ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* MODAL 4: PROOF IMAGE LIGHTBOX */}
            {lightboxImage && (
                <div
                    onClick={() => setLightboxImage(null)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.85)',
                        zIndex: 10000,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '20px'
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="exp-win-card"
                        style={{
                            maxWidth: '90vw',
                            maxHeight: '88vh',
                            overflow: 'hidden',
                            display: 'flex',
                            flexDirection: 'column',
                            boxShadow: '0 20px 60px rgba(0,0,0,0.5)'
                        }}
                    >
                        <div className="exp-win-panel-header">
                            <span style={{ fontSize: '13px', fontWeight: '800', color: '#0F172A' }}>{lightboxImage.title}</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <a
                                    href={lightboxImage.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="exp-win-btn"
                                    style={{ textDecoration: 'none', padding: '4px 10px', fontSize: '12px' }}
                                >
                                    <ExternalLink size={12} /> Open Original
                                </a>
                                <button
                                    type="button"
                                    onClick={() => setLightboxImage(null)}
                                    className="exp-win-btn"
                                    style={{ padding: '4px 7px' }}
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        </div>
                        <div style={{ padding: '12px', background: '#0F172A', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                            <img
                                src={lightboxImage.url}
                                alt={lightboxImage.title}
                                style={{
                                    maxWidth: '100%',
                                    maxHeight: '75vh',
                                    borderRadius: '4px',
                                    background: '#FFFFFF'
                                }}
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ExpenseLedger;
