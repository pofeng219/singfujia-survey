
import React, { useState, useEffect, useRef, ReactNode, useMemo, useDeferredValue, useCallback } from 'react';
import { Save, Image as ImageIcon, FileText, Edit3, Eye, ArrowLeft, Trash2, Download, X, Sun, Moon, Check, Loader2, ChevronRight, FolderOpen } from 'lucide-react';

import { SurveyData, SurveyType, MobileTab, ValidationError } from '../types';
import { INITIAL_STATE, createInitialState } from '../constants';

import { Toast, DraftFoundModal, AlertModal, ImagePreviewModal, ExportSuccessModal, ConfirmModal } from './SharedUI';
import { CaseManagerModal, SaveCaseModal, QuickDraftMeta } from './CaseManagerModal';
import { SurveyPreview } from './SurveyPreview';
import { validateForm } from '../utils/validators';
import { exportToJPG, exportToPDF } from '../utils/exporter';
import { Step1, Step2, Step3, Step4 } from './FormSteps';
import { useInterface } from './InterfaceContext';
import { useAuth } from './AuthContext';
import {
    saveSurveyDraft,
    loadSurveyDraftWithMeta,
    clearSurveyDraft,
    CaseDraftRecord,
    createSafeCaseId,
    listSurveyCases,
    saveSurveyCase,
    deleteSurveyCase
} from '../firebase';

interface ErrorBoundaryProps {
    children?: ReactNode;
}

interface ErrorBoundaryState {
    hasError: boolean;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
    state: ErrorBoundaryState = { hasError: false };
    
    static getDerivedStateFromError(_: Error): ErrorBoundaryState { return { hasError: true }; }
    
    render() {
        if (this.state.hasError) {
            return (
                <div className="flex items-center justify-center h-full bg-red-50 p-10 flex-col text-center dark:bg-red-900/20">
                    <h1 className="text-4xl font-black text-red-600 mb-6 dark:text-red-400">⚠️ 畫面暫時中斷</h1>
                    <button onClick={() => { if (typeof window !== 'undefined') window.location.reload(); }} className="bg-red-600 text-white px-10 py-6 rounded-2xl font-black text-2xl border-b-[6px] border-red-800 active:border-b-2 active:translate-y-[4px] transition-all duration-150 dark:bg-red-700 dark:border-red-900">重新整理頁面</button>
                </div>
            );
        }
        return (this as any).props.children;
    }
}

interface SurveyFormProps {
    type: SurveyType;
    onBack: () => void;
    isDarkMode: boolean;
    toggleTheme: () => void;
}

// Helper to check for real changes, ignoring date and deprecated/unknown legacy keys
const isDataDirty = (current: SurveyData, initial: SurveyData): boolean => {
    try {
        const activeKeys = Object.keys(INITIAL_STATE) as (keyof SurveyData)[];
        for (const key of activeKeys) {
            if (key === 'fillDate') continue;
            const curVal = key in current ? current[key] : INITIAL_STATE[key];
            const initVal = key in initial ? initial[key] : INITIAL_STATE[key];
            if (JSON.stringify(curVal) !== JSON.stringify(initVal)) {
                return true;
            }
        }
        return false;
    } catch (e) {
        return false;
    }
};

const formatSavedTime = (ts: number): string => {
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
};

const sanitizeFileName = (raw: string): string => {
    const cleaned = raw
        .trim()
        .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^[._\s]+|[._\s]+$/g, '');
    return cleaned || '未命名';
};

// Sticky Action Bar Component removed (inlined)

export const SurveyForm: React.FC<SurveyFormProps> = ({ type, onBack, isDarkMode, toggleTheme }) => {
    const { user } = useAuth();
    const mode = useInterface();
    const isStandard = mode === 'standard';
    const [data, setData] = useState<SurveyData>(() => createInitialState());
    const [activeStep, setActiveStep] = useState(1);
    const [exporting, setExporting] = useState(false);
    const [mobileTab, setMobileTab] = useState<MobileTab>('edit');
    const [previewPage, setPreviewPage] = useState(1);
    const [isMobile, setIsMobile] = useState(false);
    const [previewScale, setPreviewScale] = useState(1);
    const [toastMsg, setToastMsg] = useState<string | null>(null);
    const [draftFoundModalOpen, setDraftFoundModalOpen] = useState(false);
    const [alertModalOpen, setAlertModalOpen] = useState(false);
    const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
    const [generatedImage, setGeneratedImage] = useState<string[]>([]);
    const [showImageModal, setShowImageModal] = useState(false);
    const [highlightedField, setHighlightedField] = useState<string | null>(null);
    const [showExportSuccessModal, setShowExportSuccessModal] = useState(false);
    const [showHomeConfirm, setShowHomeConfirm] = useState(false);
    const [showClearConfirm, setShowClearConfirm] = useState(false);
    const [caseModalOpen, setCaseModalOpen] = useState(false);
    const [saveModalOpen, setSaveModalOpen] = useState(false);
    const [cases, setCases] = useState<CaseDraftRecord[]>([]);
    const [casesLoading, setCasesLoading] = useState(false);
    const [activeCaseId, setActiveCaseId] = useState<string | null>(null);
    const [quickDraftMeta, setQuickDraftMeta] = useState<QuickDraftMeta | null>(null);
    const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
    const [highlightExportActions, setHighlightExportActions] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [showScrollTop, setShowScrollTop] = useState(false); // New state for scroll button
    const [scrollDirection, setScrollDirection] = useState<'up' | 'down'>('up');
    const lastScrollY = useRef(0);

    const DRAFT_KEY = `survey_draft_${type}`;
    const DRAFT_TIME_KEY = `survey_draft_${type}_updatedAt`;
    const CASES_KEY = `survey_cases_${type}`;
    const page1Ref = useRef<HTMLDivElement>(null);
    const page2Ref = useRef<HTMLDivElement>(null);
    const page3Ref = useRef<HTMLDivElement>(null); // Added Page 3 Ref
    const dynamicPageRefs = useRef<(HTMLDivElement | null)[]>([]);
    const formScrollRef = useRef<HTMLDivElement>(null);
    const previewWrapperRef = useRef<HTMLDivElement>(null);
    const exportActionsRef = useRef<HTMLDivElement>(null);
    const exportHighlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const dataRef = useRef(data);
    const lastSavedSnapshotRef = useRef<SurveyData>(createInitialState());
    const userRef = useRef(user);
    const activeCaseIdRef = useRef<string | null>(activeCaseId);
    const isJumpingToError = useRef(false);

    useEffect(() => {
        return () => {
            if (exportHighlightTimerRef.current) clearTimeout(exportHighlightTimerRef.current);
        };
    }, []);

    // Scroll to Top Logic
    useEffect(() => {
        const handleScroll = () => {
            if (formScrollRef.current) {
                const currentScrollY = formScrollRef.current.scrollTop;
                setShowScrollTop(currentScrollY > 100);
                
                if (currentScrollY > lastScrollY.current + 10 && currentScrollY > 60) {
                    setScrollDirection('down');
                } else if (currentScrollY < lastScrollY.current - 10) {
                    setScrollDirection('up');
                }
                lastScrollY.current = currentScrollY;
            }
        };

        const scrollContainer = formScrollRef.current;
        if (scrollContainer) {
            scrollContainer.addEventListener('scroll', handleScroll);
        }

        return () => {
            if (scrollContainer) {
                scrollContainer.removeEventListener('scroll', handleScroll);
            }
        };
    }, []);

    const scrollToTop = () => {
        if (formScrollRef.current) {
            formScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };

    // Use deferred value for preview to prevent typing lag
    const deferredData = useDeferredValue(data);

    // Synchronize colors with LandingPage - Added Dark Mode variants
    const themeBg = useMemo(() => type === 'parking' ? 'bg-rose-600 dark:bg-rose-900' : (type === 'land' ? 'bg-emerald-600 dark:bg-emerald-900' : (type === 'factory' ? 'bg-orange-600 dark:bg-orange-900' : 'bg-sky-600 dark:bg-sky-900')), [type]);
    // Theme borders for cards are handled in FormSteps via props
    const themeBorder = useMemo(() => type === 'parking' ? 'border-rose-200 dark:border-rose-800' : (type === 'land' ? 'border-emerald-200 dark:border-emerald-800' : (type === 'factory' ? 'border-orange-200 dark:border-orange-800' : 'border-sky-200 dark:border-sky-800')), [type]);
    // Text colors
    const themeText = useMemo(() => type === 'parking' ? 'text-rose-700 dark:text-rose-300' : (type === 'land' ? 'text-emerald-700 dark:text-emerald-300' : (type === 'factory' ? 'text-orange-700 dark:text-orange-300' : 'text-sky-700 dark:text-sky-300')), [type]);

    const highlightStyles = useMemo(() => {
        switch (type) {
            case 'parking': return { '--highlight-bg': '#fff1f2', '--highlight-border': '#fda4af', '--highlight-dark-bg': 'rgba(159, 18, 57, 0.3)' } as React.CSSProperties; // rose-50, rose-300
            case 'land': return { '--highlight-bg': '#ecfdf5', '--highlight-border': '#6ee7b7', '--highlight-dark-bg': 'rgba(6, 78, 59, 0.3)' } as React.CSSProperties; // emerald-50, emerald-300
            case 'factory': return { '--highlight-bg': '#fff7ed', '--highlight-border': '#fdba74', '--highlight-dark-bg': 'rgba(124, 45, 18, 0.3)' } as React.CSSProperties; // orange-50, orange-300
            default: return { '--highlight-bg': '#f0f9ff', '--highlight-border': '#7dd3fc', '--highlight-dark-bg': 'rgba(12, 74, 110, 0.3)' } as React.CSSProperties; // sky-50, sky-300
        }
    }, [type]);

    useEffect(() => { dataRef.current = data; }, [data]);
    useEffect(() => { userRef.current = user; }, [user]);
    useEffect(() => { activeCaseIdRef.current = activeCaseId; }, [activeCaseId]);

    const parkingLogic = useMemo(() => {
        const isNoParking = data?.q10_noParking === true;
        const pts = data?.q10_parkTypes || [];
        const isOtherPt = data?.q10_hasParkTypeOther === true;
        const hasCarMethod = pts.length > 0 || isOtherPt;
        
        // Defines types that don't need weight
        const isPlaneType = pts.includes("坡道平面") || pts.includes("一樓平面") || pts.includes("法定空地／自家門前");
        
        // Only disable size/height for Legal Vacant Land (Front of House), 
        // User requested Ramp Plane and 1F Plane to SHOW dimensions and height.
        const isVacantLand = pts.includes("法定空地／自家門前");

        // NEW: Check if 'Unable to measure' is selected to disable weight
        const isUnableToMeasure = data.q10_measureType === '無法測量也無相關資訊';

        return { 
            isNoParking, 
            isOtherPt, 
            hasCarMethod,
            disableMethod: isNoParking, 
            disableNumber: isNoParking || isOtherPt, 
            disableCarStatus: isNoParking || isOtherPt, 
            disableCarSize: isNoParking || isOtherPt || isVacantLand, 
            // Update: Disable weight if plane type OR unable to measure
            disableWeight: isNoParking || isOtherPt || isPlaneType || isUnableToMeasure, 
            disableHeight: isNoParking || isOtherPt || isVacantLand, 
            disableCharging: isNoParking, 
            disableAbnormal: isNoParking, 
            disableSupplement: isNoParking, 
            disableMoto: false 
        };
    }, [data.q10_noParking, data.q10_parkTypes, data.q10_hasParkTypeOther, data.q10_measureType]);

    useEffect(() => {
        const updates: Partial<SurveyData> = {};
        const d = dataRef.current;
        const shouldUpdate = (key: keyof SurveyData, newValue: any) => {
            if (Array.isArray(newValue)) return ((d[key] as any[]) || []).length > 0;
            return d[key] !== newValue;
        };
        if (parkingLogic.isNoParking) {
            if (shouldUpdate('q10_parkTypes', [])) updates.q10_parkTypes = [];
            if (shouldUpdate('q10_hasParkTypeOther', false)) updates.q10_hasParkTypeOther = false;
            if (shouldUpdate('q10_parkTypeOther', '')) updates.q10_parkTypeOther = '';
            if (shouldUpdate('q10_rampMechLoc', '')) updates.q10_rampMechLoc = '';
            if (shouldUpdate('q10_liftMechLoc', '')) updates.q10_liftMechLoc = '';
            if (shouldUpdate('q10_parkingNumberType', '')) updates.q10_parkingNumberType = '';
            if (shouldUpdate('q10_parkingNumberVal', '')) updates.q10_parkingNumberVal = '';
            if (shouldUpdate('q10_carUsage', [])) updates.q10_carUsage = [];
            if (shouldUpdate('q10_carLotteryMonth', '')) updates.q10_carLotteryMonth = '';
            if (shouldUpdate('q10_hasCarUsageOther', false)) updates.q10_hasCarUsageOther = false;
            if (shouldUpdate('q10_carUsageOther', '')) updates.q10_carUsageOther = '';
            if (shouldUpdate('q10_measureType', '')) updates.q10_measureType = '';
            if (shouldUpdate('q10_dimL', '')) updates.q10_dimL = ''; 
            if (shouldUpdate('q10_dimW', '')) updates.q10_dimW = ''; 
            if (shouldUpdate('q10_dimH', '')) updates.q10_dimH = '';
            if (shouldUpdate('q10_mechWeight', '')) updates.q10_mechWeight = '';
            if (shouldUpdate('q10_entryHeight', '')) updates.q10_entryHeight = '';
            if (shouldUpdate('q10_entryHeight_desc', '')) updates.q10_entryHeight_desc = '';
            if (shouldUpdate('q10_laneSection', '')) updates.q10_laneSection = '';
            if (shouldUpdate('q10_laneSubSection', '')) updates.q10_laneSubSection = '';
            if (shouldUpdate('q10_laneNumber', '')) updates.q10_laneNumber = '';
            if (shouldUpdate('q10_charging', '')) updates.q10_charging = '';
            if (shouldUpdate('q10_chargingOther', '')) updates.q10_chargingOther = '';
            if (shouldUpdate('q11_hasIssue', '')) updates.q11_hasIssue = '';
            if (shouldUpdate('q11_items', [])) updates.q11_items = [];
            if (shouldUpdate('q11_hasOther', false)) updates.q11_hasOther = false;
            if (shouldUpdate('q11_other', '')) updates.q11_other = '';
            if (shouldUpdate('q12_hasNote', '')) updates.q12_hasNote = '';
            if (shouldUpdate('q12_note', '')) updates.q12_note = '';
        } else if (!parkingLogic.hasCarMethod) {
            if (shouldUpdate('q10_rampMechLoc', '')) updates.q10_rampMechLoc = '';
            if (shouldUpdate('q10_liftMechLoc', '')) updates.q10_liftMechLoc = '';
            if (shouldUpdate('q10_parkingNumberType', '')) updates.q10_parkingNumberType = '';
            if (shouldUpdate('q10_parkingNumberVal', '')) updates.q10_parkingNumberVal = '';
            if (shouldUpdate('q10_carUsage', [])) updates.q10_carUsage = [];
            if (shouldUpdate('q10_carLotteryMonth', '')) updates.q10_carLotteryMonth = '';
            if (shouldUpdate('q10_hasCarUsageOther', false)) updates.q10_hasCarUsageOther = false;
            if (shouldUpdate('q10_carUsageOther', '')) updates.q10_carUsageOther = '';
            if (shouldUpdate('q10_measureType', '')) updates.q10_measureType = '';
            if (shouldUpdate('q10_dimL', '')) updates.q10_dimL = '';
            if (shouldUpdate('q10_dimW', '')) updates.q10_dimW = '';
            if (shouldUpdate('q10_dimH', '')) updates.q10_dimH = '';
            if (shouldUpdate('q10_mechWeight', '')) updates.q10_mechWeight = '';
            if (shouldUpdate('q10_entryHeight', '')) updates.q10_entryHeight = '';
            if (shouldUpdate('q10_entryHeight_desc', '')) updates.q10_entryHeight_desc = '';
            if (shouldUpdate('q10_laneSection', '')) updates.q10_laneSection = '';
            if (shouldUpdate('q10_laneSubSection', '')) updates.q10_laneSubSection = '';
            if (shouldUpdate('q10_laneNumber', '')) updates.q10_laneNumber = '';
        } else if (parkingLogic.isOtherPt) {
            if (shouldUpdate('q10_parkingNumberType', '')) updates.q10_parkingNumberType = '';
            if (shouldUpdate('q10_parkingNumberVal', '')) updates.q10_parkingNumberVal = '';
            if (shouldUpdate('q10_carUsage', [])) updates.q10_carUsage = [];
            if (shouldUpdate('q10_carLotteryMonth', '')) updates.q10_carLotteryMonth = '';
            if (shouldUpdate('q10_hasCarUsageOther', false)) updates.q10_hasCarUsageOther = false;
            if (shouldUpdate('q10_carUsageOther', '')) updates.q10_carUsageOther = '';
            if (shouldUpdate('q10_measureType', '')) updates.q10_measureType = '';
            if (shouldUpdate('q10_dimL', '')) updates.q10_dimL = ''; 
            if (shouldUpdate('q10_dimW', '')) updates.q10_dimW = ''; 
            if (shouldUpdate('q10_dimH', '')) updates.q10_dimH = '';
            if (shouldUpdate('q10_mechWeight', '')) updates.q10_mechWeight = '';
            if (shouldUpdate('q10_entryHeight', '')) updates.q10_entryHeight = '';
            if (shouldUpdate('q10_entryHeight_desc', '')) updates.q10_entryHeight_desc = '';
        } else {
            // Updated Phase 2: Clear dimensions if disabled by logic
            if (parkingLogic.disableCarSize) {
                if (shouldUpdate('q10_measureType', '')) updates.q10_measureType = '';
                if (shouldUpdate('q10_dimL', '')) updates.q10_dimL = ''; 
                if (shouldUpdate('q10_dimW', '')) updates.q10_dimW = ''; 
                if (shouldUpdate('q10_dimH', '')) updates.q10_dimH = '';
            }
            if (parkingLogic.disableWeight && shouldUpdate('q10_mechWeight', '')) updates.q10_mechWeight = '';
            if (parkingLogic.disableHeight) {
                if (shouldUpdate('q10_entryHeight', '')) updates.q10_entryHeight = '';
                if (shouldUpdate('q10_entryHeight_desc', '')) updates.q10_entryHeight_desc = '';
            }
        }
        if (Object.keys(updates).length > 0) setData(prev => ({ ...prev, ...updates }));
    }, [parkingLogic.isNoParking, parkingLogic.hasCarMethod, parkingLogic.isOtherPt, parkingLogic.disableWeight, parkingLogic.disableHeight, parkingLogic.disableCarSize]);

    useEffect(() => {
        const checkMobile = () => { if (typeof window !== 'undefined') setIsMobile(/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth < 1024); };
        checkMobile();
        window.addEventListener('resize', checkMobile);
        return () => window.removeEventListener('resize', checkMobile);
    }, []);

    const performSave = async (silent: boolean = false) => { 
        let localSaved = false;
        const savedNow = Date.now();
        try { 
            // Always save locally first for speed
            localStorage.setItem(DRAFT_KEY, JSON.stringify(dataRef.current));
            localStorage.setItem(DRAFT_TIME_KEY, String(savedNow));
            localSaved = true;
            lastSavedSnapshotRef.current = JSON.parse(JSON.stringify(dataRef.current));
            setLastSavedAt(savedNow);
        } catch (e) { 
            if (!silent) setToastMsg("儲存失敗：請檢查瀏覽器設定");
            return;
        }

        // Sync to cloud if user is logged in (use userRef to avoid stale closure)
        const currentUser = userRef.current;
        const currentActiveCaseId = activeCaseIdRef.current;
        let resolvedActiveCaseName: string | undefined;
        if (currentActiveCaseId) {
            const existingLocal = getLocalCases().find(item => item.id === currentActiveCaseId);
            resolvedActiveCaseName = (dataRef.current.caseName || '').trim().slice(0, 120) || existingLocal?.caseName || '未命名案件';
            upsertLocalCase({
                id: currentActiveCaseId,
                type,
                caseName: resolvedActiveCaseName,
                address: (dataRef.current.address || '').trim().slice(0, 200),
                data: dataRef.current,
                updatedAt: savedNow,
                source: currentUser ? 'cloud' : 'local'
            });
        }
        if (currentUser) {
            try {
                await saveSurveyDraft(currentUser.uid, type, dataRef.current);
                if (currentActiveCaseId) {
                    await saveSurveyCase(currentUser.uid, type, dataRef.current, {
                        caseId: currentActiveCaseId,
                        caseName: resolvedActiveCaseName
                    });
                }
                setLastSavedAt(Date.now());
                if (!silent) setToastMsg("✅ 文字已同步儲存至本機與雲端！");
            } catch (e) {
                if (!silent) setToastMsg("✅ 已暫存至本機（雲端同步失敗，待有網路時再儲存）");
            }
        } else if (localSaved && !silent) {
            setToastMsg("✅ 文字已儲存成功！");
        }
    };

    const getLocalCases = (): CaseDraftRecord[] => {
        try {
            const raw = localStorage.getItem(CASES_KEY);
            if (!raw) return [];
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) return [];
            return parsed.filter(item => item && typeof item.id === 'string' && item.data);
        } catch {
            return [];
        }
    };

    const saveLocalCases = (list: CaseDraftRecord[]) => {
        try {
            localStorage.setItem(CASES_KEY, JSON.stringify(list));
        } catch (e) {
            console.error('Failed to persist local cases:', e);
        }
    };

    const upsertLocalCase = (record: CaseDraftRecord) => {
        const list = getLocalCases();
        const idx = list.findIndex(item => item.id === record.id);
        if (idx >= 0) {
            list[idx] = record;
        } else {
            list.unshift(record);
        }
        list.sort((a, b) => b.updatedAt - a.updatedAt);
        saveLocalCases(list);
    };

    const refreshCases = async () => {
        setCasesLoading(true);
        const localList = getLocalCases();
        const mergedMap = new Map<string, CaseDraftRecord>();
        localList.forEach(item => mergedMap.set(item.id, item));

        const localDraft = getLocalDraftWithMeta();
        let nextQuickDraft: QuickDraftMeta = localDraft.data
            ? {
                exists: true,
                caseName: (localDraft.data.caseName || '').trim() || undefined,
                updatedAt: localDraft.updatedAt,
                source: 'local'
            }
            : { exists: false, updatedAt: 0 };

        const currentUser = userRef.current;
        if (currentUser) {
            try {
                const [cloudCasesRes, cloudDraftRes] = await Promise.allSettled([
                    listSurveyCases(currentUser.uid, type),
                    loadSurveyDraftWithMeta(currentUser.uid, type)
                ]);
                if (cloudCasesRes.status === 'fulfilled') {
                    cloudCasesRes.value.forEach(cloudItem => {
                        const existingLocal = mergedMap.get(cloudItem.id);
                        if (!existingLocal || cloudItem.updatedAt >= existingLocal.updatedAt) {
                            mergedMap.set(cloudItem.id, cloudItem);
                        }
                    });
                } else {
                    console.error(cloudCasesRes.reason);
                }
                if (cloudDraftRes.status === 'fulfilled') {
                    const res = cloudDraftRes.value;
                    if (res.data && isDataDirty(res.data as SurveyData, INITIAL_STATE)) {
                        const cloudData = res.data as SurveyData;
                        if (!nextQuickDraft.exists || res.updatedAt >= nextQuickDraft.updatedAt) {
                            nextQuickDraft = {
                                exists: true,
                                caseName: (cloudData.caseName || '').trim() || undefined,
                                updatedAt: res.updatedAt,
                                source: 'cloud'
                            };
                        }
                    }
                } else {
                    console.error(cloudDraftRes.reason);
                }
            } catch (err) {
                console.error(err);
            }
        }

        const merged = Array.from(mergedMap.values()).sort((a, b) => b.updatedAt - a.updatedAt);
        setCases(merged);
        setQuickDraftMeta(nextQuickDraft);
        setCasesLoading(false);
    };

    const openCaseManager = () => {
        setCaseModalOpen(true);
        refreshCases();
    };

    const handleSaveAsNewCase = async (customName: string) => {
        const newId = createSafeCaseId();
        const cleanName = customName.trim().slice(0, 120) || (dataRef.current.caseName || '').trim().slice(0, 120) || '未命名案件';
        const cleanAddress = (dataRef.current.address || '').trim().slice(0, 200);
        const currentUser = userRef.current;
        const savedNow = Date.now();
        const localRecord: CaseDraftRecord = {
            id: newId,
            type,
            caseName: cleanName,
            address: cleanAddress,
            data: JSON.parse(JSON.stringify(dataRef.current)),
            updatedAt: savedNow,
            source: 'local'
        };
        upsertLocalCase(localRecord);
        lastSavedSnapshotRef.current = JSON.parse(JSON.stringify(localRecord.data));
        setActiveCaseId(newId);
        setLastSavedAt(savedNow);

        if (currentUser) {
            try {
                const cloudRecord = await saveSurveyCase(currentUser.uid, type, localRecord.data, {
                    caseId: newId,
                    caseName: cleanName
                });
                upsertLocalCase(cloudRecord);
                setLastSavedAt(cloudRecord.updatedAt || Date.now());
                setToastMsg(`✅ 已建立雲端案件「${cleanName}」`);
            } catch {
                setToastMsg(`✅ 已建立本機案件「${cleanName}」（雲端同步失敗）`);
            }
        } else {
            setToastMsg(`✅ 已建立本機案件「${cleanName}」`);
        }
        await refreshCases();
    };

    const handleUpdateActiveCase = async (customName: string) => {
        if (!activeCaseId) return;
        const cleanName = customName.trim().slice(0, 120) || (dataRef.current.caseName || '').trim().slice(0, 120) || '未命名案件';
        const cleanAddress = (dataRef.current.address || '').trim().slice(0, 200);
        const currentUser = userRef.current;
        const savedNow = Date.now();
        const localRecord: CaseDraftRecord = {
            id: activeCaseId,
            type,
            caseName: cleanName,
            address: cleanAddress,
            data: JSON.parse(JSON.stringify(dataRef.current)),
            updatedAt: savedNow,
            source: 'local'
        };
        upsertLocalCase(localRecord);
        lastSavedSnapshotRef.current = JSON.parse(JSON.stringify(localRecord.data));
        setLastSavedAt(savedNow);

        if (currentUser) {
            try {
                const cloudRecord = await saveSurveyCase(currentUser.uid, type, localRecord.data, {
                    caseId: activeCaseId,
                    caseName: cleanName
                });
                upsertLocalCase(cloudRecord);
                setLastSavedAt(cloudRecord.updatedAt || Date.now());
                setToastMsg(`✅ 已更新雲端案件「${cleanName}」`);
            } catch {
                setToastMsg(`✅ 已更新本機案件「${cleanName}」（雲端同步失敗）`);
            }
        } else {
            setToastMsg(`✅ 已更新本機案件「${cleanName}」`);
        }
        await refreshCases();
    };

    const handleLoadCase = (record: CaseDraftRecord) => {
        const mergedData: SurveyData = { ...createInitialState(), ...record.data };
        setData(mergedData);
        lastSavedSnapshotRef.current = JSON.parse(JSON.stringify(mergedData));
        setActiveCaseId(record.id);
        setLastSavedAt(record.updatedAt || Date.now());
        setActiveStep(1);
        setCaseModalOpen(false);
        setToastMsg(`✅ 已載入案件「${record.caseName}」`);
    };

    const handleRenameCase = async (record: CaseDraftRecord, newName: string) => {
        const cleanName = newName.trim().slice(0, 120);
        if (!cleanName || cleanName === record.caseName) return;

        const savedNow = Date.now();
        const updatedLocal: CaseDraftRecord = {
            ...record,
            caseName: cleanName,
            updatedAt: savedNow,
            source: record.source
        };
        upsertLocalCase(updatedLocal);

        const currentUser = userRef.current;
        if (currentUser) {
            try {
                const cloudRecord = await saveSurveyCase(currentUser.uid, type, record.data, {
                    caseId: record.id,
                    caseName: cleanName
                });
                upsertLocalCase(cloudRecord);
                setToastMsg(`✅ 已將案件標題修改為「${cleanName}」`);
            } catch {
                setToastMsg(`✅ 已修改本機標題為「${cleanName}」（雲端同步失敗）`);
            }
        } else {
            setToastMsg(`✅ 已將案件標題修改為「${cleanName}」`);
        }
        await refreshCases();
    };

    const handleDeleteCase = async (record: CaseDraftRecord) => {
        const remaining = getLocalCases().filter(item => item.id !== record.id);
        saveLocalCases(remaining);
        if (activeCaseId === record.id) {
            setActiveCaseId(null);
        }

        const currentUser = userRef.current;
        if (currentUser && record.source === 'cloud') {
            try {
                await deleteSurveyCase(currentUser.uid, record.id);
                setToastMsg(`🗑️ 已刪除雲端案件「${record.caseName}」`);
            } catch {
                setToastMsg(`⚠️ 本機已移除，但雲端刪除失敗`);
            }
        } else {
            setToastMsg(`🗑️ 已刪除案件「${record.caseName}」`);
        }
        await refreshCases();
    };

    const handleNewBlankCase = () => {
        const fresh = createInitialState();
        setData(fresh);
        lastSavedSnapshotRef.current = JSON.parse(JSON.stringify(fresh));
        setActiveCaseId(null);
        setLastSavedAt(null);
        setActiveStep(1);
        setCaseModalOpen(false);
        setToastMsg("📄 已開啟全新空白表單（原有案件仍保留於案件庫）");
    };

    const saveDraft = () => {
        setSaveModalOpen(true);
        refreshCases();
    };
    
    // Auto-save logic
    useEffect(() => { 
        const timer = setInterval(() => { 
            if (isDataDirty(dataRef.current, INITIAL_STATE) && isDataDirty(dataRef.current, lastSavedSnapshotRef.current)) {
                performSave(true); 
            }
        }, 60000); 
        return () => clearInterval(timer); 
    }, [user]); // re-bind when user changes

    const getLocalDraftWithMeta = (): { data: SurveyData | null; updatedAt: number } => {
        try {
            const saved = localStorage.getItem(DRAFT_KEY);
            if (!saved) return { data: null, updatedAt: 0 };
            const parsed = JSON.parse(saved) as SurveyData;
            if (!isDataDirty(parsed, INITIAL_STATE)) return { data: null, updatedAt: 0 };
            const savedTime = Number(localStorage.getItem(DRAFT_TIME_KEY) || '0');
            return { data: parsed, updatedAt: Number.isFinite(savedTime) ? savedTime : 0 };
        } catch (e) {
            return { data: null, updatedAt: 0 };
        }
    };

    const loadDraft = async () => { 
        try { 
            const localResult = getLocalDraftWithMeta();
            let cloudResult: { data: SurveyData | null; updatedAt: number } = { data: null, updatedAt: 0 };

            const currentUser = userRef.current;
            if (currentUser) {
                setToastMsg("🔄 正在比對雲端與本機進度...");
                try {
                    const res = await loadSurveyDraftWithMeta(currentUser.uid, type);
                    if (res.data && isDataDirty(res.data as SurveyData, INITIAL_STATE)) {
                        cloudResult = { data: res.data as SurveyData, updatedAt: res.updatedAt };
                    }
                } catch (cloudErr) {
                    console.error(cloudErr);
                }
            }

            if (localResult.data && cloudResult.data) {
                if (localResult.updatedAt > cloudResult.updatedAt) {
                    const merged: SurveyData = { ...createInitialState(), ...localResult.data };
                    setData(merged);
                    lastSavedSnapshotRef.current = JSON.parse(JSON.stringify(merged));
                    setLastSavedAt(localResult.updatedAt || Date.now());
                    setToastMsg("✅ 已讀取較新的本機暫存檔");
                } else {
                    const merged: SurveyData = { ...createInitialState(), ...cloudResult.data };
                    setData(merged);
                    lastSavedSnapshotRef.current = JSON.parse(JSON.stringify(merged));
                    setLastSavedAt(cloudResult.updatedAt || Date.now());
                    setToastMsg("✅ 已讀取雲端暫存檔");
                }
            } else if (cloudResult.data) {
                const merged: SurveyData = { ...createInitialState(), ...cloudResult.data };
                setData(merged);
                lastSavedSnapshotRef.current = JSON.parse(JSON.stringify(merged));
                setLastSavedAt(cloudResult.updatedAt || Date.now());
                setToastMsg("✅ 已讀取雲端暫存檔");
            } else if (localResult.data) {
                const merged: SurveyData = { ...createInitialState(), ...localResult.data };
                setData(merged);
                lastSavedSnapshotRef.current = JSON.parse(JSON.stringify(merged));
                setLastSavedAt(localResult.updatedAt || Date.now());
                setToastMsg("✅ 已讀取本機暫存檔");
            } else {
                setToastMsg("ℹ️ 目前沒有可讀取的暫存檔");
            }
            setDraftFoundModalOpen(false); 
        } catch (e) { 
            setToastMsg("❌ 讀取失敗");
            console.error(e);
        } 
    };
    
    const performReset = async () => {
        try {
            localStorage.removeItem(DRAFT_KEY);
            localStorage.removeItem(DRAFT_TIME_KEY);
            const fresh = createInitialState();
            setData(fresh);
            lastSavedSnapshotRef.current = JSON.parse(JSON.stringify(fresh));
            setActiveCaseId(null);
            setLastSavedAt(null);
            setActiveStep(1);

            const currentUser = userRef.current;
            if (currentUser) {
                try {
                    await clearSurveyDraft(currentUser.uid, type);
                    setToastMsg("本機與雲端暫存檔已清空，畫面已重置");
                } catch (cloudErr) {
                    console.error(cloudErr);
                    setToastMsg("本機已清空，雲端清空失敗（請於連線後再試）");
                }
            } else {
                setToastMsg("暫存檔已清空，畫面已重置");
            }
        } catch (e) { }
    };

    const handleGoToExport = () => {
        if (isMobile) {
            setMobileTab('preview');
            return;
        }
        if (exportActionsRef.current) {
            exportActionsRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else if (previewWrapperRef.current) {
            previewWrapperRef.current.scrollTo({ top: previewWrapperRef.current.scrollHeight, behavior: 'smooth' });
        }
        setHighlightExportActions(true);
        if (exportHighlightTimerRef.current) clearTimeout(exportHighlightTimerRef.current);
        exportHighlightTimerRef.current = setTimeout(() => setHighlightExportActions(false), 2600);
        setToastMsg("👇 請點擊右側下方「匯出 JPG 圖片」或「匯出 PDF 文件」");
    };

    const clearDraft = () => { 
        setShowClearConfirm(true);
    };
    
    // Check for existing draft on mount or when user logs in
    useEffect(() => { 
        const checkForDrafts = async () => {
            try { 
                let hasDraft = false;
                
                if (user) {
                    try {
                        const cloudRes = await loadSurveyDraftWithMeta(user.uid, type);
                        if (cloudRes.data && isDataDirty(cloudRes.data as SurveyData, INITIAL_STATE)) {
                            hasDraft = true;
                        }
                    } catch (cloudErr) {
                        console.error(cloudErr);
                    }
                }

                if (!hasDraft) {
                    const localRes = getLocalDraftWithMeta();
                    if (localRes.data) {
                        hasDraft = true;
                    }
                }

                if (hasDraft) {
                    setDraftFoundModalOpen(true); 
                }
            } catch (e) { console.error(e); } 
        };
        checkForDrafts();
    }, [DRAFT_KEY, user, type]);

    useEffect(() => {
        let inactivityTimer: ReturnType<typeof setTimeout>;
        const resetInactivityTimer = () => { clearTimeout(inactivityTimer); inactivityTimer = setTimeout(() => { if (isDataDirty(dataRef.current, INITIAL_STATE) && isDataDirty(dataRef.current, lastSavedSnapshotRef.current)) performSave(true); }, 5 * 60 * 1000); };
        let lastActivity = 0;
        const handleActivity = () => { const now = Date.now(); if (now - lastActivity > 1000) { resetInactivityTimer(); lastActivity = now; } };
        const handleBeforeUnload = (e: BeforeUnloadEvent) => { 
            if (isDataDirty(dataRef.current, lastSavedSnapshotRef.current)) { 
                e.preventDefault(); e.returnValue = '確定尚未存檔就離開分頁嗎？'; return '確定尚未存檔就離開分頁嗎？'; 
            } 
        };
        const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
        events.forEach(event => window.addEventListener(event, handleActivity));
        window.addEventListener('beforeunload', handleBeforeUnload);
        resetInactivityTimer();
        return () => { events.forEach(event => window.removeEventListener(event, handleActivity)); window.removeEventListener('beforeunload', handleBeforeUnload); clearTimeout(inactivityTimer); };
    }, []);

    useEffect(() => {
        const handleResize = () => { 
            if (exporting || typeof window === 'undefined') return; 
            const A4_WIDTH = 794; 
            let newScale = 1; 
            if (window.innerWidth >= 1024) { 
                if (previewWrapperRef.current) { 
                    const containerWidth = previewWrapperRef.current.clientWidth; 
                    const availableWidth = containerWidth - 100; 
                    newScale = Math.min(1, availableWidth / A4_WIDTH); 
                } 
            } else { 
                if (mobileTab === 'preview') { 
                    // Use screen.width to avoid getting a smaller value when the user pinch-zooms
                    // window.innerWidth can change based on the visual viewport scale on mobile.
                    const screenWidth = window.screen && window.screen.width ? window.screen.width : window.innerWidth;
                    const availableWidth = screenWidth - 32; 
                    newScale = Math.min(1, availableWidth / A4_WIDTH); 
                } 
            } 
            setPreviewScale(newScale > 0.1 ? newScale : 0.1); 
        };
        handleResize();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [mobileTab, exporting]);

    const update = useCallback((key: keyof SurveyData, val: any) => setData(p => ({ ...p, [key]: val })), []);
    const toggleArr = useCallback((key: keyof SurveyData, val: string) => setData(p => { const arr = Array.isArray(p[key]) ? p[key] as string[] : []; return { ...p, [key]: arr.includes(val) ? arr.filter(i => i !== val) : [...arr, val] }; }), []);

    useEffect(() => { 
        if (isJumpingToError.current) return;
        const scrollToTop = () => {
            if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'auto' }); 
            if (formScrollRef.current) formScrollRef.current.scrollTo({ top: 0, behavior: 'auto' }); 
        };
        
        // Immediate scroll
        scrollToTop();
        
        // Scroll after short delay (for React render)
        const t1 = setTimeout(scrollToTop, 50);
        
        // Scroll after animation delay (300ms is the duration of slide-in)
        const t2 = setTimeout(scrollToTop, 320); 
        
        return () => {
            clearTimeout(t1);
            clearTimeout(t2);
        };
    }, [activeStep]);

    const handleJumpToError = (id: string, step: number) => {
        setAlertModalOpen(false);
        setMobileTab('edit'); // Ensure we switch to edit mode on mobile
        isJumpingToError.current = true;
        setActiveStep(step);
        
        setTimeout(() => {
            let attempts = 0;
            const findAndScroll = () => {
                const el = document.getElementById(id);
                if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    setHighlightedField(id);
                    setTimeout(() => {
                        setHighlightedField(null);
                        isJumpingToError.current = false;
                    }, 2000);
                } else if (attempts < 15) { // Try for up to 750ms
                    attempts++;
                    setTimeout(findAndScroll, 50);
                } else {
                    isJumpingToError.current = false;
                }
            };
            findAndScroll();
        }, 300);
    };

    const handleBackHome = () => {
        if (isDataDirty(data, lastSavedSnapshotRef.current)) {
            setShowHomeConfirm(true);
        } else {
            onBack();
        }
    };

    // Refactored handleExport to use the utility
    const handleExport = async (fmt: 'jpg' | 'pdf') => {
        const errors = validateForm(data, type); 
        if (errors.length > 0) { setValidationErrors(errors); setAlertModalOpen(true); return; }
        
        setExporting(true);
        if (typeof window !== 'undefined') { if (window.innerWidth < 1024) setMobileTab('preview'); window.scrollTo(0, 0); }
        await new Promise(resolve => setTimeout(resolve, 800)); // Wait for render

        const collectedDynamicPages = dynamicPageRefs.current.filter(
            (el): el is HTMLDivElement => el !== null
        );

        const primaryPage = collectedDynamicPages[0] || page1Ref.current;
        if (!primaryPage) {
            console.error("Preview elements not found");
            setExporting(false);
            return;
        }

        const now = new Date();
        const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
        const safeCaseName = sanitizeFileName(data.caseName || '未命名');
        const fileName = `現況調查表_${safeCaseName}_${dateStr}`;
        let exportFailed = false;
        const exportOpts = {
            fileName,
            page1Ref: primaryPage,
            page2Ref: (type !== 'parking' && page2Ref.current) ? page2Ref.current : null,
            page3Ref: page3Ref.current || null,
            pageRefs: collectedDynamicPages.length > 0 ? collectedDynamicPages : undefined,
            isMobile,
            onSuccess: (msg: string) => setToastMsg(msg),
            onError: (e: any) => { exportFailed = true; console.error("Export Error:", e); setToastMsg("❌ 匯出失敗，請重試或縮短案名。"); }
        };

        if (fmt === 'jpg') {
            const resultUrl = await exportToJPG(exportOpts);
            if (resultUrl) {
                setGeneratedImage(resultUrl);
                setShowImageModal(true);
            }
        } else {
            await exportToPDF(exportOpts);
        }
        
        setExporting(false);
        if (!exportFailed && (!isMobile || fmt !== 'jpg')) setShowExportSuccessModal(true);
    };

    const stepsToShow = (type === 'land') ? 4 : (type === 'parking' ? 3 : 4);
    const stepLabels = useMemo(() => { 
        const labels = ["基本資料"]; 
        if (type === 'land') { 
            labels.push("使用現況-1", "使用現況-2", "環境／其他"); 
        } else if (type === 'parking') { 
            labels.push("車位資訊", "環境與其他"); 
        } else if (type === 'factory') {
            labels.push("內部現況", "設備現況", "外觀／環境");
        } else { 
            labels.push("內部現況", "公設／車位", "外觀／環境"); 
        } 
        return labels; 
    }, [type]);

    const stepProps = {
        data,
        setData,
        update,
        toggleArr,
        type,
        highlightedField,
        themeText,
        themeBorder,
        parkingLogic
    };

    // isCurrentStepValid useMemo removed

    return (
        <div className="relative w-full flex flex-col lg:flex-row h-full bg-slate-50 dark:bg-slate-950 overflow-hidden text-base transition-colors duration-300" style={highlightStyles}>
            {toastMsg && <Toast message={toastMsg} onClose={() => setToastMsg(null)} />}
            
            <ConfirmModal 
                isOpen={showHomeConfirm}
                title="確定要返回首頁嗎？"
                message="您尚未儲存資料，未儲存的內容將會遺失。"
                onConfirm={() => { setShowHomeConfirm(false); onBack(); }}
                onCancel={() => setShowHomeConfirm(false)}
                type="danger"
                confirmText="確定返回（不儲存）"
                cancelText="留在頁面"
            />

            <ConfirmModal 
                isOpen={showClearConfirm}
                title="確定要清空所有內容嗎？"
                message="此動作無法復原，所有已填寫的內容將被移除。"
                onConfirm={() => { setShowClearConfirm(false); setDraftFoundModalOpen(false); performReset(); }}
                onCancel={() => setShowClearConfirm(false)}
                type="danger"
                confirmText="確定清空（重填）"
                cancelText="取消"
            />

            <DraftFoundModal isOpen={draftFoundModalOpen} onLoad={loadDraft} onClear={() => { setDraftFoundModalOpen(false); clearDraft(); }} onClose={() => setDraftFoundModalOpen(false)} />
            <CaseManagerModal
                isOpen={caseModalOpen}
                onClose={() => setCaseModalOpen(false)}
                cases={cases}
                loading={casesLoading}
                activeCaseId={activeCaseId}
                isSignedIn={!!user}
                quickDraftMeta={quickDraftMeta}
                onLoadQuickDraft={async () => {
                    await loadDraft();
                    setCaseModalOpen(false);
                }}
                onLoadCase={handleLoadCase}
                onRenameCase={handleRenameCase}
                onDeleteCase={handleDeleteCase}
                onNewBlankCase={handleNewBlankCase}
            />
            <SaveCaseModal
                isOpen={saveModalOpen}
                onClose={() => setSaveModalOpen(false)}
                activeCaseId={activeCaseId}
                activeCaseName={cases.find(c => c.id === activeCaseId)?.caseName}
                defaultCaseName={data.caseName || ''}
                isSignedIn={!!user}
                onSaveAsNew={handleSaveAsNewCase}
                onUpdateActive={handleUpdateActiveCase}
            />
            <AlertModal isOpen={alertModalOpen} errors={validationErrors} onClose={() => setAlertModalOpen(false)} onJumpTo={handleJumpToError} />
            <ImagePreviewModal isOpen={showImageModal} imageUrls={generatedImage} onClose={() => setShowImageModal(false)} />
            <ExportSuccessModal isOpen={showExportSuccessModal} onConfirm={() => { performReset(); setShowExportSuccessModal(false); }} onCancel={() => setShowExportSuccessModal(false)} />

            <div className={`w-full lg:w-[600px] bg-slate-50 dark:bg-slate-950 shadow-2xl flex flex-col no-print z-40 border-r border-slate-200 dark:border-slate-800 transition-all duration-300 absolute inset-0 lg:relative pb-[6rem] lg:pb-0 ${mobileTab === 'edit' ? 'translate-x-0 opacity-100 pointer-events-auto' : '-translate-x-full lg:translate-x-0 lg:opacity-100 opacity-0 pointer-events-none lg:pointer-events-auto'}`}>
                {/* Top Action Bar */}
                <div className={`${themeBg} absolute top-0 left-0 right-0 flex flex-col shadow-md z-50 transition-transform duration-300 ${scrollDirection === 'down' ? '-translate-y-[calc(100%-8px)] opacity-90' : 'translate-y-0 opacity-100'}`}>
                    <div className="flex justify-between items-center w-full gap-2 p-3 md:p-4">
                        <button type="button" onClick={handleBackHome} className="bg-yellow-300 text-slate-900 border-b-[3px] border-yellow-500 px-3 md:px-4 py-2 rounded-xl hover:bg-yellow-400 transition-all duration-150 active:border-b-0 active:translate-y-[3px] flex items-center justify-center gap-1 shadow-sm dark:bg-yellow-600 dark:text-white dark:border-yellow-800 shrink-0">
                            <ArrowLeft className="w-5 h-5" strokeWidth={2.5} />
                            <span className="font-bold text-sm whitespace-nowrap">回首頁</span>
                        </button>
                        
                        <div className="flex gap-2 flex-grow justify-center overflow-x-auto no-scrollbar">
                            <button 
                                onClick={() => {
                                    if (activeStep > 1) {
                                        setActiveStep(prev => prev - 1);
                                        if (formScrollRef.current) formScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
                                    }
                                }}
                                className={`flex-1 min-w-[70px] max-w-[120px] px-2 py-2 rounded-lg font-bold text-sm md:text-base flex items-center justify-center transition-all ${activeStep > 1 ? 'bg-amber-100 text-amber-900 border-[2px] border-amber-400 shadow-sm hover:bg-amber-200 active:scale-95 dark:bg-amber-900/50 dark:text-amber-200' : 'bg-sky-700/50 text-sky-100 border border-sky-400 opacity-60 cursor-not-allowed dark:bg-slate-800/50 dark:text-slate-600'}`}
                                disabled={activeStep === 1}
                            >
                                <ArrowLeft className="w-4 h-4 mr-1 hidden sm:block" /> 上一步
                            </button>
                            <button 
                                onClick={() => {
                                    if (activeStep < stepsToShow) {
                                        setActiveStep(prev => prev + 1);
                                        if (formScrollRef.current) formScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
                                    } else {
                                        handleGoToExport();
                                    }
                                }}
                                className={`flex-1 min-w-[82px] max-w-[138px] px-2.5 py-2 rounded-lg font-bold text-sm md:text-base flex items-center justify-center whitespace-nowrap transition-all shadow-md border-[2px] active:scale-95 text-white ${activeStep === stepsToShow ? 'bg-emerald-500 hover:bg-emerald-600 border-white' : 'bg-orange-500 hover:bg-orange-600 border-white'}`}
                            >
                                {activeStep === stepsToShow ? (isMobile ? '預覽' : '前往匯出') : '下一步'} <ChevronRight className="w-4 h-4 ml-1 hidden sm:block shrink-0" />
                            </button>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            <span className="hidden sm:inline-block bg-black/20 px-2 py-1 rounded-lg text-white text-[10px] md:text-xs font-bold tracking-wider">{data?.version}</span>
                            <button onClick={toggleTheme} className="p-1.5 md:p-2 bg-white/10 rounded-full text-white hover:bg-white/20 transition-colors shrink-0" aria-label="Toggle Theme">
                                {isDarkMode ? <Sun className="w-4 h-4 md:w-5 md:h-5" /> : <Moon className="w-4 h-4 md:w-5 md:h-5" />}
                            </button>
                        </div>
                    </div>
                </div>

                <div className="relative flex-grow flex flex-col min-h-0">
                    <div ref={formScrollRef} className="flex-grow overflow-y-auto min-h-0 px-4 pb-8 pt-[84px] md:px-6 md:pb-8 md:pt-[92px] space-y-6 bg-slate-50 dark:bg-slate-950 relative transition-colors duration-300">
                    <ErrorBoundary>
                        {activeStep === 1 && <Step1 {...stepProps} />}
                        {activeStep === 2 && <Step2 {...stepProps} />}
                        {activeStep === 3 && <Step3 {...stepProps} />}
                        {activeStep === 4 && type !== 'parking' && <Step4 {...stepProps} />}
                    </ErrorBoundary>

                    {/* Progress Bar */}
                    <div className="w-full relative pt-5 pb-5 mt-1 md:pt-6 md:pb-6 border-t-2 border-slate-200/60 dark:border-slate-800/60">
                        <div className="w-full max-w-[240px] md:max-w-[360px] lg:max-w-[420px] mx-auto relative">
                            {/* Track */}
                            <div className="absolute left-0 top-1/2 w-full h-1 bg-slate-200 -z-10 rounded-full -translate-y-1/2 dark:bg-slate-700"></div>
                            {/* Progress Line */}
                            <div 
                                className="absolute left-0 top-1/2 h-1 bg-sky-500 -z-10 rounded-full transition-all duration-500 -translate-y-1/2"
                                style={{ width: `${((activeStep - 1) / (stepsToShow - 1)) * 100}%` }}
                            ></div>
                            
                            <div className="flex justify-between items-center w-full">
                                {stepLabels.slice(0, stepsToShow).map((label, idx) => {
                                    const stepNum = idx + 1;
                                    const isActive = activeStep === stepNum;
                                    const isCompleted = activeStep > stepNum;
                                    const pageLabel = ["第一頁", "第二頁", "第三頁", "第四頁"][idx];

                                    return (
                                        <button 
                                            key={stepNum} 
                                            type="button"
                                            onClick={() => setActiveStep(stepNum)}
                                            className="group relative flex flex-col items-center focus:outline-none cursor-pointer"
                                        >
                                            {/* Page Label (Above) */}
                                            <span className={`absolute -top-5 md:-top-6 ${isStandard ? 'text-[11px] md:text-sm' : 'text-[14px] md:text-base'} font-bold whitespace-nowrap transition-all duration-300 ${isActive ? 'text-sky-600 dark:text-sky-400 translate-y-0 opacity-100' : (isCompleted ? 'text-slate-500 dark:text-slate-300 translate-y-1 opacity-80' : 'text-slate-400 dark:text-slate-400 translate-y-1 opacity-60')}`}>
                                                {pageLabel}
                                            </span>
                                            
                                            {/* Dot */}
                                            <div className={`rounded-full flex items-center justify-center font-bold transition-all duration-300 border-[2px] z-10 ${isActive ? 'bg-sky-500 border-sky-100 text-white scale-110 shadow-md dark:border-sky-900 ring-4 ring-sky-100 dark:ring-sky-900/30' : (isCompleted ? 'bg-sky-500 border-sky-500 text-white dark:border-sky-600' : 'bg-white border-slate-300 text-slate-400 dark:bg-slate-800 dark:border-slate-600 dark:text-slate-400')} ${isStandard ? 'w-8 h-8 md:w-10 md:h-10 text-sm md:text-lg' : 'w-10 h-10 md:w-12 md:h-12 text-lg md:text-xl'}`}>
                                                {isCompleted ? <Check className={`w-4 h-4 md:w-5 md:h-5 ${!isStandard && 'scale-125'}`} strokeWidth={3} /> : stepNum}
                                            </div>
                                            
                                            {/* Content Label (Below) */}
                                            <span className={`absolute -bottom-5 md:-bottom-6 w-max max-w-[80px] md:max-w-[120px] text-center transition-all duration-300 leading-tight ${isActive ? (isStandard ? 'text-[11px] md:text-sm' : 'text-[15px] md:text-lg') + ' font-bold text-slate-900 dark:text-white opacity-100 scale-110' : (isStandard ? 'text-[10px] md:text-xs' : 'text-[13px] md:text-sm') + ' font-medium text-slate-500 dark:text-slate-300 opacity-80'}`}>
                                                {label}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>

                    {/* Scroll To Top Button */}
                    {showScrollTop && (!isMobile || mobileTab === 'edit') && !exporting && (
                        <button
                            type="button"
                            onClick={scrollToTop}
                            className="absolute bottom-4 right-4 z-40 p-3.5 rounded-full bg-sky-600 text-white shadow-xl hover:bg-sky-700 transition-all duration-300 animate-in fade-in slide-in-from-bottom-4 border-4 border-white dark:border-slate-800"
                            aria-label="Scroll to top"
                        >
                            <svg 
                                xmlns="http://www.w3.org/2000/svg" 
                                width="24" 
                                height="24" 
                                viewBox="0 0 24 24" 
                                fill="none" 
                                stroke="currentColor" 
                                strokeWidth="3" 
                                strokeLinecap="round" 
                                strokeLinejoin="round"
                            >
                                <path d="M12 19V5" />
                                <path d="M5 12l7-7 7 7" />
                            </svg>
                        </button>
                    )}
                </div>

                <div className="px-3 pt-2 pb-3 md:px-4 md:pt-2.5 md:pb-4 bg-white/90 backdrop-blur-md border-t border-slate-200/70 dark:bg-slate-900/90 dark:border-slate-800/70 flex flex-col gap-2 shadow-[0_-4px_15px_-5px_rgba(0,0,0,0.05)] shrink-0 relative z-40 mt-auto">
                    <div className={`flex items-center justify-end px-0.5 ${isStandard ? 'text-xs md:text-sm' : 'text-base md:text-lg'} font-bold`}>
                        {lastSavedAt ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                                <Check className={`${isStandard ? 'w-3.5 h-3.5' : 'w-5 h-5'} shrink-0`} strokeWidth={3} />
                                已存檔 {formatSavedTime(lastSavedAt)}
                            </span>
                        ) : (
                            <span className="text-slate-500 dark:text-slate-400 font-medium">
                                尚未存檔（系統每分鐘自動備份）
                            </span>
                        )}
                    </div>
                    <div className="flex justify-between gap-2.5 md:gap-3">
                        <button onClick={openCaseManager} className={`flex-[1.35] bg-sky-50 text-sky-700 border-2 border-sky-400 ${isStandard ? 'py-3 px-2 text-sm sm:text-base md:text-lg' : 'py-3.5 px-2.5 text-base sm:text-xl md:text-2xl'} rounded-xl transition-all duration-150 flex justify-center items-center gap-1.5 font-extrabold whitespace-nowrap active:scale-95 hover:bg-sky-100 dark:bg-sky-900/40 dark:text-sky-300 dark:border-sky-700`}>
                            <FolderOpen className={`${isStandard ? 'w-5 h-5' : 'w-6 h-6'} shrink-0`} strokeWidth={2.5} /> 案件庫（含讀檔）
                        </button>
                        <button onClick={saveDraft} className={`flex-1 bg-orange-50 text-orange-700 border-2 border-orange-400 ${isStandard ? 'py-3 px-2 text-sm sm:text-base md:text-lg' : 'py-3.5 px-2.5 text-base sm:text-xl md:text-2xl'} rounded-xl transition-all duration-150 flex justify-center items-center gap-1.5 font-extrabold whitespace-nowrap active:scale-95 hover:bg-orange-100 dark:bg-orange-900/40 dark:text-orange-400 dark:border-orange-700`}>
                            <Save className={`${isStandard ? 'w-5 h-5' : 'w-6 h-6'} shrink-0`} strokeWidth={2.5} /> 存檔
                        </button>
                        <button onClick={clearDraft} className={`flex-1 bg-rose-50 text-rose-700 border-2 border-rose-400 ${isStandard ? 'py-3 px-2 text-sm sm:text-base md:text-lg' : 'py-3.5 px-2.5 text-base sm:text-xl md:text-2xl'} rounded-xl transition-all duration-150 flex justify-center items-center gap-1.5 font-extrabold whitespace-nowrap active:scale-95 hover:bg-rose-100 dark:bg-rose-900/40 dark:text-rose-400 dark:border-rose-700`}>
                            <Trash2 className={`${isStandard ? 'w-5 h-5' : 'w-6 h-6'} shrink-0`} strokeWidth={2.5} /> 清空
                        </button>
                    </div>
                </div>
            </div>

            <div ref={previewWrapperRef} className={`flex-grow bg-slate-200 lg:p-10 p-4 pt-4 lg:pt-10 overflow-auto flex flex-col items-start lg:items-center absolute lg:relative inset-0 z-30 transition-all duration-300 ${mobileTab === 'preview' ? 'translate-x-0 opacity-100 pointer-events-auto' : 'translate-x-full lg:translate-x-0 lg:opacity-100 opacity-0 pointer-events-none lg:pointer-events-auto'} pb-32 lg:pb-10 dark:bg-slate-900`}>
                <div className="w-full flex lg:justify-center justify-start pb-8">
                    <SurveyPreview data={deferredData} type={type} exporting={exporting} previewScale={previewScale} previewPage={previewPage} setPreviewPage={setPreviewPage} page1Ref={page1Ref} page2Ref={page2Ref} page3Ref={page3Ref} dynamicPageRefs={dynamicPageRefs} isMobile={isMobile} />
                </div>

                <div
                    ref={exportActionsRef}
                    className={`hidden lg:flex shrink-0 w-full gap-4 justify-center mt-10 lg:flex-row text-left relative z-20 rounded-3xl p-3 transition-all duration-300 ${highlightExportActions ? 'ring-4 ring-emerald-400 bg-emerald-50/90 dark:bg-emerald-900/30 shadow-2xl scale-[1.02]' : ''}`}
                >
                    <button onClick={() => handleExport('jpg')} className="w-full lg:w-auto px-10 py-5 bg-sky-600 text-white rounded-2xl font-black text-2xl flex items-center justify-center gap-3 transition-all duration-150 border-b-[6px] border-sky-800 active:border-b-2 active:translate-y-[4px] active:scale-95 shadow-xl dark:bg-sky-700 dark:border-sky-900"><ImageIcon className="w-8 h-8" /> 匯出 JPG 圖片</button>
                    <button onClick={() => handleExport('pdf')} className="w-full lg:w-auto px-10 py-5 bg-red-600 text-white rounded-2xl font-black text-2xl flex items-center justify-center gap-3 transition-all duration-150 border-b-[6px] border-red-800 active:border-b-2 active:translate-y-[4px] active:scale-95 shadow-xl dark:bg-red-700 dark:border-red-900"><FileText className="w-8 h-8" /> 匯出 PDF 文件</button>
                </div>
            </div>

            <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t-2 border-slate-200 flex justify-around items-center pb-safe pt-1 z-50 shadow-[0_-4px_20px_-5px_rgba(0,0,0,0.1)] dark:bg-slate-900 dark:border-slate-800">
                <button onClick={() => setMobileTab('edit')} className={`flex flex-col items-center justify-center w-full py-2 transition-colors duration-200 ${mobileTab === 'edit' ? 'text-slate-900 bg-slate-50 dark:text-white dark:bg-slate-800' : 'text-slate-400 dark:text-slate-400'}`}>
                    <Edit3 className={`w-6 h-6 mb-1 ${mobileTab === 'edit' ? 'fill-slate-900 dark:fill-white' : ''}`} strokeWidth={mobileTab === 'edit' ? 2.5 : 2} />
                    <span className="text-lg font-black">填寫資料</span>
                </button>
                <div className="w-[2px] h-10 bg-slate-100 dark:bg-slate-800"></div>
                <button onClick={() => setMobileTab('preview')} className={`flex flex-col items-center justify-center w-full py-2 transition-colors duration-200 ${mobileTab === 'preview' ? 'text-slate-900 bg-slate-50 dark:text-white dark:bg-slate-800' : 'text-slate-400 dark:text-slate-400'}`}>
                    <Eye className={`w-6 h-6 mb-1 ${mobileTab === 'preview' ? 'fill-slate-900 dark:fill-white' : ''}`} strokeWidth={mobileTab === 'preview' ? 2.5 : 2} />
                    <span className="text-lg font-black">預覽／匯出</span>
                </button>
            </div>

            {isMobile && mobileTab === 'preview' && !exporting && (
                <>
                    {mobileMenuOpen && <div className="fixed inset-0 bg-black/20 z-[35] backdrop-blur-[1px]" onClick={() => setMobileMenuOpen(false)} />}
                    <div className="fixed bottom-24 right-5 z-[40] flex flex-col items-end gap-4">
                        <div className={`flex flex-col gap-3 transition-all duration-200 origin-bottom-right ${mobileMenuOpen ? 'scale-100 opacity-100 translate-y-0' : 'scale-50 opacity-0 translate-y-10 pointer-events-none'}`}>
                            <button onClick={() => { setMobileMenuOpen(false); handleExport('jpg'); }} className="flex items-center gap-3 bg-white text-slate-800 px-5 py-3 rounded-full shadow-lg border-2 border-sky-100 active:scale-95 transition-transform dark:bg-slate-800 dark:text-white dark:border-slate-700">
                                <span className="font-bold whitespace-nowrap">匯出 JPG</span>
                                <div className="bg-sky-100 p-2 rounded-full dark:bg-sky-900"><ImageIcon className="w-5 h-5 text-sky-600 dark:text-sky-300" /></div>
                            </button>
                            <button onClick={() => { setMobileMenuOpen(false); handleExport('pdf'); }} className="flex items-center gap-3 bg-white text-slate-800 px-5 py-3 rounded-full shadow-lg border-2 border-red-100 active:scale-95 transition-transform dark:bg-slate-800 dark:text-white dark:border-slate-700">
                                <span className="font-bold whitespace-nowrap">匯出 PDF</span>
                                <div className="bg-red-100 p-2 rounded-full dark:bg-red-900"><FileText className="w-5 h-5 text-red-600 dark:text-red-300" /></div>
                            </button>
                        </div>
                        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className={`p-4 rounded-full shadow-2xl transition-all duration-200 border-4 border-white dark:border-slate-800 flex items-center justify-center active:scale-95 ${mobileMenuOpen ? 'bg-slate-800 text-white rotate-45 dark:bg-slate-600' : 'bg-sky-500 text-white hover:bg-sky-600 dark:bg-sky-600'}`}>
                            {mobileMenuOpen ? <X className="w-8 h-8" strokeWidth={3} /> : <Download className="w-8 h-8" strokeWidth={3} />}
                        </button>
                    </div>
                </>
            )}

            {/* Exporting Loading Overlay */}
            {exporting && (
                <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center text-white animate-in fade-in duration-200">
                    <Loader2 className="w-16 h-16 animate-spin mb-6 text-sky-400" />
                    <p className="text-2xl md:text-3xl font-black tracking-widest drop-shadow-md">正在製作圖片中，請稍候...</p>
                </div>
            )}
        </div>
    );
};
