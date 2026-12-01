import React, { useState, useEffect, useRef, ReactNode, useMemo, useDeferredValue, useCallback } from 'react';
import { Save, Image as ImageIcon, FileText, Edit3, Eye, ArrowLeft, Trash2, Download, X, Sun, Moon, Check, Loader2, ChevronRight, ChevronUp, ChevronDown, FolderOpen, Cloud, CloudOff, WifiOff, HardDrive, AlertTriangle } from 'lucide-react';

import { SurveyData, SurveyType, MobileTab } from '../types';
import { createInitialState } from '../constants';

import { Toast, DraftFoundModal, AlertModal, ImagePreviewModal, ExportSuccessModal, ConfirmModal } from './SharedUI';
import { CaseManagerModal, SaveCaseModal } from './CaseManagerModal';
import { SurveyPreview } from './SurveyPreview';
import { getSectionErrorIds } from '../utils/validators';
import { Step1, Step2, Step3, Step4 } from './FormSteps';
import { useInterface } from './InterfaceContext';
import { useAuth } from './AuthContext';
import { useParkingLogic } from '../hooks/useParkingLogic';
import { useSurveyDrafts, isDataDirty, formatSavedTime } from '../hooks/useSurveyDrafts';
import { useSurveyExport } from '../hooks/useSurveyExport';
import { isTextEditableElement } from '../hooks/useMobileKeyboard';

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
    isMobileKeyboardOpen?: boolean;
    onDismissMobileKeyboard?: () => void;
}

export const SurveyForm: React.FC<SurveyFormProps> = ({ type, onBack, isDarkMode, toggleTheme, isMobileKeyboardOpen = false, onDismissMobileKeyboard }) => {
    const { user } = useAuth();
    const mode = useInterface();
    const isStandard = mode === 'standard';
    const [data, setData] = useState<SurveyData>(() => createInitialState());
    const [activeStep, setActiveStep] = useState(1);
    const [mobileTab, setMobileTab] = useState<MobileTab>('edit');
    const [previewPage, setPreviewPage] = useState(1);
    const [isMobile, setIsMobile] = useState(false);
    const [previewScale, setPreviewScale] = useState(1);
    const [toastMsg, setToastMsg] = useState<string | null>(null);
    const [highlightedField, setHighlightedField] = useState<string | null>(null);
    const [showHomeConfirm, setShowHomeConfirm] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [mobileBottomDockOpen, setMobileBottomDockOpen] = useState(false);
    const [showScrollTop, setShowScrollTop] = useState(false);
    const [scrollDirection, setScrollDirection] = useState<'up' | 'down'>('up');
    const lastScrollY = useRef(0);
    const mobileBottomDockOpenRef = useRef(false);
    const formTouchStartYRef = useRef<number | null>(null);
    const dockTouchStartYRef = useRef<number | null>(null);
    const dockGuardUntilRef = useRef<number>(0);

    const page1Ref = useRef<HTMLDivElement>(null);
    const page2Ref = useRef<HTMLDivElement>(null);
    const page3Ref = useRef<HTMLDivElement>(null);
    const dynamicPageRefs = useRef<(HTMLDivElement | null)[]>([]);
    const formScrollRef = useRef<HTMLDivElement>(null);
    const previewWrapperRef = useRef<HTMLDivElement>(null);
    const dataRef = useRef(data);
    const isJumpingToError = useRef(false);

    useEffect(() => { dataRef.current = data; }, [data]);
    useEffect(() => { mobileBottomDockOpenRef.current = mobileBottomDockOpen; }, [mobileBottomDockOpen]);

    // Auto-collapse mobile bottom dock whenever virtual keyboard opens or tab switches
    useEffect(() => {
        if (isMobileKeyboardOpen) {
            setMobileBottomDockOpen(false);
        }
    }, [isMobileKeyboardOpen]);

    useEffect(() => {
        setMobileBottomDockOpen(false);
    }, [mobileTab]);

    const openMobileBottomDock = useCallback((fromTouchMove = false) => {
        if (fromTouchMove) {
            dockGuardUntilRef.current = Date.now() + 260;
        }
        setMobileBottomDockOpen(true);
    }, []);

    const isDockActionGuarded = () => Date.now() < dockGuardUntilRef.current;

    // Custom Hooks: Parking rules, Draft/Case persistence + schemaVersion migration, JPG/PDF export
    const parkingLogic = useParkingLogic(data, setData, dataRef);

    const {
        draftFoundModalOpen,
        setDraftFoundModalOpen,
        showClearConfirm,
        setShowClearConfirm,
        caseModalOpen,
        setCaseModalOpen,
        saveModalOpen,
        setSaveModalOpen,
        cases,
        casesLoading,
        activeCaseId,
        quickDraftMeta,
        lastSavedAt,
        syncStatus,
        isOnline,
        saveConflict,
        clearSaveConflict,
        lastSavedSnapshotRef,
        markUserEdited,
        openCaseManager,
        handleSaveAsNewCase,
        handleUpdateActiveCase,
        handleLoadCase,
        handleRenameCase,
        handleDeleteCase,
        handleNewBlankCase,
        saveDraft,
        loadDraft,
        performReset,
        clearDraft
    } = useSurveyDrafts({
        type,
        user,
        data,
        dataRef,
        setData,
        setActiveStep,
        setToastMsg
    });

    const {
        exporting,
        alertModalOpen,
        setAlertModalOpen,
        validationErrors,
        generatedImage,
        showImageModal,
        setShowImageModal,
        showExportSuccessModal,
        setShowExportSuccessModal,
        highlightExportActions,
        exportActionsRef,
        handleGoToExport,
        handleExport
    } = useSurveyExport({
        data,
        type,
        isMobile,
        setMobileTab,
        setToastMsg,
        page1Ref,
        page2Ref,
        page3Ref,
        dynamicPageRefs,
        previewWrapperRef
    });

    // Single Source of Truth: compute section validation errors once for all step status lamps
    const sectionErrorIds = useMemo(() => getSectionErrorIds(data, type), [data, type]);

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
                if (mobileBottomDockOpenRef.current && Math.abs(currentScrollY - lastScrollY.current) > 12) {
                    setMobileBottomDockOpen(false);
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

    // Auto-scroll focused text inputs cleanly into view on mobile (especially iOS Safari)
    useEffect(() => {
        if (typeof window === 'undefined') return;
        const container = formScrollRef.current;
        if (!container) return;

        let timer1: number | null = null;
        let timer2: number | null = null;

        const scrollTargetIntoView = (el: HTMLElement) => {
            if (window.innerWidth >= 1024 || !container.contains(el)) return;
            const containerRect = container.getBoundingClientRect();
            const elRect = el.getBoundingClientRect();
            if (containerRect.height <= 0) return;

            const targetTopInContainer = Math.min(96, Math.max(24, containerRect.height * 0.28));
            const delta = elRect.top - containerRect.top - targetTopInContainer;
            const isComfortablyVisible =
                elRect.top >= containerRect.top + 16 &&
                elRect.bottom <= containerRect.bottom - 24;

            if (!isComfortablyVisible || Math.abs(delta) > 40) {
                container.scrollTo({
                    top: Math.max(0, container.scrollTop + delta),
                    behavior: 'smooth',
                });
            }
        };

        const scheduleScroll = (el: HTMLElement) => {
            if (timer1 !== null) window.clearTimeout(timer1);
            if (timer2 !== null) window.clearTimeout(timer2);
            timer1 = window.setTimeout(() => scrollTargetIntoView(el), 80);
            timer2 = window.setTimeout(() => scrollTargetIntoView(el), 320);
        };

        const handleFocusIn = (e: FocusEvent) => {
            if (window.innerWidth >= 1024) return;
            if (!isTextEditableElement(e.target)) return;
            scheduleScroll(e.target);
        };

        const handleViewportResize = () => {
            if (window.innerWidth >= 1024) return;
            const active = document.activeElement;
            if (isTextEditableElement(active) && container.contains(active)) {
                scrollTargetIntoView(active);
            }
        };

        container.addEventListener('focusin', handleFocusIn);
        const vv = window.visualViewport;
        if (vv) {
            vv.addEventListener('resize', handleViewportResize);
        }

        return () => {
            if (timer1 !== null) window.clearTimeout(timer1);
            if (timer2 !== null) window.clearTimeout(timer2);
            container.removeEventListener('focusin', handleFocusIn);
            if (vv) {
                vv.removeEventListener('resize', handleViewportResize);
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
    const themeBorder = useMemo(() => type === 'parking' ? 'border-rose-200 dark:border-rose-800' : (type === 'land' ? 'border-emerald-200 dark:border-emerald-800' : (type === 'factory' ? 'border-orange-200 dark:border-orange-800' : 'border-sky-200 dark:border-sky-800')), [type]);
    const themeText = useMemo(() => type === 'parking' ? 'text-rose-700 dark:text-rose-300' : (type === 'land' ? 'text-emerald-700 dark:text-emerald-300' : (type === 'factory' ? 'text-orange-700 dark:text-orange-300' : 'text-sky-700 dark:text-sky-300')), [type]);

    const highlightStyles = useMemo(() => {
        switch (type) {
            case 'parking': return { '--highlight-bg': '#fff1f2', '--highlight-border': '#fda4af', '--highlight-dark-bg': 'rgba(159, 18, 57, 0.3)' } as React.CSSProperties;
            case 'land': return { '--highlight-bg': '#ecfdf5', '--highlight-border': '#6ee7b7', '--highlight-dark-bg': 'rgba(6, 78, 59, 0.3)' } as React.CSSProperties;
            case 'factory': return { '--highlight-bg': '#fff7ed', '--highlight-border': '#fdba74', '--highlight-dark-bg': 'rgba(124, 45, 18, 0.3)' } as React.CSSProperties;
            default: return { '--highlight-bg': '#f0f9ff', '--highlight-border': '#7dd3fc', '--highlight-dark-bg': 'rgba(12, 74, 110, 0.3)' } as React.CSSProperties;
        }
    }, [type]);

    useEffect(() => {
        const checkMobile = () => { if (typeof window !== 'undefined') setIsMobile(/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth < 1024); };
        checkMobile();
        window.addEventListener('resize', checkMobile);
        return () => window.removeEventListener('resize', checkMobile);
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

    const handleUserSetData: React.Dispatch<React.SetStateAction<SurveyData>> = useCallback((updater) => {
        markUserEdited();
        setData(updater);
    }, [markUserEdited]);

    const update = useCallback((key: keyof SurveyData, val: any) => {
        markUserEdited();
        setData(p => ({ ...p, [key]: val }));
    }, [markUserEdited]);

    const toggleArr = useCallback((key: keyof SurveyData, val: string) => {
        markUserEdited();
        setData(p => { const arr = Array.isArray(p[key]) ? p[key] as string[] : []; return { ...p, [key]: arr.includes(val) ? arr.filter(i => i !== val) : [...arr, val] }; });
    }, [markUserEdited]);

    useEffect(() => {
        if (isJumpingToError.current) return;
        const scrollToTopPos = () => {
            if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'auto' });
            if (formScrollRef.current) formScrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
        };

        scrollToTopPos();
        const t1 = setTimeout(scrollToTopPos, 50);
        const t2 = setTimeout(scrollToTopPos, 320);

        return () => {
            clearTimeout(t1);
            clearTimeout(t2);
        };
    }, [activeStep]);

    const handleJumpToError = (id: string, step: number) => {
        setAlertModalOpen(false);
        setMobileTab('edit');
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
                } else if (attempts < 15) {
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
        setData: handleUserSetData,
        update,
        toggleArr,
        type,
        highlightedField,
        themeText,
        themeBorder,
        parkingLogic,
        sectionErrorIds
    };

    const handleFormTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
        if (typeof window !== 'undefined' && window.innerWidth >= 1024) return;
        formTouchStartYRef.current = e.touches[0]?.clientY ?? null;
        if (mobileBottomDockOpen) {
            setMobileBottomDockOpen(false);
        }
    };

    const handleFormTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
        if (typeof window !== 'undefined' && window.innerWidth >= 1024) return;
        if (isMobileKeyboardOpen || mobileBottomDockOpen) return;
        const touchY = e.touches[0]?.clientY;
        const container = formScrollRef.current;
        if (touchY === undefined || formTouchStartYRef.current === null || !container) return;
        const rect = container.getBoundingClientRect();
        // Reveal dock when user slides/moves finger down to the bottom edge
        if (touchY - formTouchStartYRef.current > 18 && touchY >= rect.bottom - 56) {
            openMobileBottomDock(true);
        }
    };

    const handleFormTouchEnd = () => {
        formTouchStartYRef.current = null;
    };

    const handleDockTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
        dockTouchStartYRef.current = e.touches[0]?.clientY ?? null;
    };

    const handleDockTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
        const touchY = e.touches[0]?.clientY;
        if (touchY === undefined || dockTouchStartYRef.current === null) return;
        if (touchY - dockTouchStartYRef.current > 24) {
            setMobileBottomDockOpen(false);
            dockTouchStartYRef.current = null;
        }
    };

    const handleDockTouchEnd = () => {
        dockTouchStartYRef.current = null;
    };

    const handleDismissKeyboard = () => {
        if (onDismissMobileKeyboard) {
            onDismissMobileKeyboard();
        } else if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
        }
        setMobileBottomDockOpen(true);
    };

    const renderSaveActionBarContent = (closeDockAfterAction: boolean) => (
        <>
            <div className={`flex items-center justify-end px-0.5 ${isStandard ? 'text-xs md:text-sm' : 'text-base md:text-lg'} font-bold`}>
                {syncStatus === 'syncing' ? (
                    <span className="inline-flex items-center gap-1.5 text-sky-600 dark:text-sky-400">
                        <Loader2 className={`${isStandard ? 'w-3.5 h-3.5' : 'w-5 h-5'} shrink-0 animate-spin`} />
                        雲端同步中...
                    </span>
                ) : syncStatus === 'conflict' ? (
                    <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                        <AlertTriangle className={`${isStandard ? 'w-3.5 h-3.5' : 'w-5 h-5'} shrink-0`} />
                        雲端有較新版本（請點「存檔」確認）
                    </span>
                ) : !isOnline || syncStatus === 'offline' ? (
                    <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                        <WifiOff className={`${isStandard ? 'w-3.5 h-3.5' : 'w-5 h-5'} shrink-0`} />
                        {lastSavedAt ? `離線中・本機暫存 ${formatSavedTime(lastSavedAt)}` : '離線中・編輯將先暫存於本機'}
                    </span>
                ) : syncStatus === 'sync_failed' && lastSavedAt ? (
                    <span className="inline-flex items-center gap-1.5 text-orange-700 dark:text-orange-400">
                        <CloudOff className={`${isStandard ? 'w-3.5 h-3.5' : 'w-5 h-5'} shrink-0`} />
                        本機已暫存 {formatSavedTime(lastSavedAt)}（雲端待同步）
                    </span>
                ) : syncStatus === 'cloud_synced' && lastSavedAt ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                        <Cloud className={`${isStandard ? 'w-3.5 h-3.5' : 'w-5 h-5'} shrink-0`} strokeWidth={2.5} />
                        雲端已同步 {formatSavedTime(lastSavedAt)}
                    </span>
                ) : lastSavedAt ? (
                    <span className="inline-flex items-center gap-1.5 text-sky-700 dark:text-sky-400">
                        <HardDrive className={`${isStandard ? 'w-3.5 h-3.5' : 'w-5 h-5'} shrink-0`} />
                        本機暫存 {formatSavedTime(lastSavedAt)}{!user ? '（未登入雲端）' : ''}
                    </span>
                ) : (
                    <span className="text-slate-500 dark:text-slate-400 font-medium">
                        尚未存檔（系統每分鐘自動備份）
                    </span>
                )}
            </div>
            <div className="flex justify-between gap-2.5 md:gap-3">
                <button
                    onClick={() => {
                        if (closeDockAfterAction && isDockActionGuarded()) return;
                        if (closeDockAfterAction) setMobileBottomDockOpen(false);
                        openCaseManager();
                    }}
                    className={`flex-[1.35] bg-sky-50 text-sky-700 border-2 border-sky-400 ${isStandard ? 'py-3 px-2 text-sm sm:text-base md:text-lg' : 'py-3.5 px-2.5 text-base sm:text-xl md:text-2xl'} rounded-xl transition-all duration-150 flex justify-center items-center gap-1.5 font-extrabold whitespace-nowrap active:scale-95 hover:bg-sky-100 dark:bg-sky-900/40 dark:text-sky-300 dark:border-sky-700`}
                >
                    <FolderOpen className={`${isStandard ? 'w-5 h-5' : 'w-6 h-6'} shrink-0`} strokeWidth={2.5} /> 案件庫（含讀檔）
                </button>
                <button
                    onClick={() => {
                        if (closeDockAfterAction && isDockActionGuarded()) return;
                        if (closeDockAfterAction) setMobileBottomDockOpen(false);
                        saveDraft();
                    }}
                    className={`flex-1 bg-orange-50 text-orange-700 border-2 border-orange-400 ${isStandard ? 'py-3 px-2 text-sm sm:text-base md:text-lg' : 'py-3.5 px-2.5 text-base sm:text-xl md:text-2xl'} rounded-xl transition-all duration-150 flex justify-center items-center gap-1.5 font-extrabold whitespace-nowrap active:scale-95 hover:bg-orange-100 dark:bg-orange-900/40 dark:text-orange-400 dark:border-orange-700`}
                >
                    <Save className={`${isStandard ? 'w-5 h-5' : 'w-6 h-6'} shrink-0`} strokeWidth={2.5} /> 存檔
                </button>
                <button
                    onClick={() => {
                        if (closeDockAfterAction && isDockActionGuarded()) return;
                        if (closeDockAfterAction) setMobileBottomDockOpen(false);
                        clearDraft();
                    }}
                    className={`flex-1 bg-rose-50 text-rose-700 border-2 border-rose-400 ${isStandard ? 'py-3 px-2 text-sm sm:text-base md:text-lg' : 'py-3.5 px-2.5 text-base sm:text-xl md:text-2xl'} rounded-xl transition-all duration-150 flex justify-center items-center gap-1.5 font-extrabold whitespace-nowrap active:scale-95 hover:bg-rose-100 dark:bg-rose-900/40 dark:text-rose-400 dark:border-rose-700`}
                >
                    <Trash2 className={`${isStandard ? 'w-5 h-5' : 'w-6 h-6'} shrink-0`} strokeWidth={2.5} /> 清空
                </button>
            </div>
        </>
    );

    const renderMobileTabButtons = (respectDockGuard: boolean) => (
        <div className="bg-white border-t-2 border-slate-200 flex justify-around items-center pb-safe pt-1 dark:bg-slate-900 dark:border-slate-800">
            <button
                onClick={() => {
                    if (respectDockGuard && isDockActionGuarded()) return;
                    setMobileTab('edit');
                    setMobileBottomDockOpen(false);
                }}
                className={`flex flex-col items-center justify-center w-full py-2 transition-colors duration-200 ${mobileTab === 'edit' ? 'text-slate-900 bg-slate-50 dark:text-white dark:bg-slate-800' : 'text-slate-400 dark:text-slate-400'}`}
            >
                <Edit3 className={`w-6 h-6 mb-1 ${mobileTab === 'edit' ? 'fill-slate-900 dark:fill-white' : ''}`} strokeWidth={mobileTab === 'edit' ? 2.5 : 2} />
                <span className="text-lg font-black">填寫資料</span>
            </button>
            <div className="w-[2px] h-10 bg-slate-100 dark:bg-slate-800"></div>
            <button
                onClick={() => {
                    if (respectDockGuard && isDockActionGuarded()) return;
                    setMobileTab('preview');
                    setMobileBottomDockOpen(false);
                }}
                className={`flex flex-col items-center justify-center w-full py-2 transition-colors duration-200 ${mobileTab === 'preview' ? 'text-slate-900 bg-slate-50 dark:text-white dark:bg-slate-800' : 'text-slate-400 dark:text-slate-400'}`}
            >
                <Eye className={`w-6 h-6 mb-1 ${mobileTab === 'preview' ? 'fill-slate-900 dark:fill-white' : ''}`} strokeWidth={mobileTab === 'preview' ? 2.5 : 2} />
                <span className="text-lg font-black">預覽／匯出</span>
            </button>
        </div>
    );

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
                onClose={() => { clearSaveConflict(); setSaveModalOpen(false); }}
                activeCaseId={activeCaseId}
                activeCaseName={cases.find(c => c.id === activeCaseId)?.caseName}
                defaultCaseName={data.caseName || ''}
                isSignedIn={!!user}
                saveConflict={saveConflict}
                onClearConflict={clearSaveConflict}
                onSaveAsNew={handleSaveAsNewCase}
                onUpdateActive={handleUpdateActiveCase}
            />
            <AlertModal isOpen={alertModalOpen} errors={validationErrors} onClose={() => setAlertModalOpen(false)} onJumpTo={handleJumpToError} />
            <ImagePreviewModal isOpen={showImageModal} imageUrls={generatedImage} onClose={() => setShowImageModal(false)} />
            <ExportSuccessModal isOpen={showExportSuccessModal} onConfirm={() => { performReset(); setShowExportSuccessModal(false); }} onCancel={() => setShowExportSuccessModal(false)} />

            <div className={`w-full lg:w-[600px] bg-slate-50 dark:bg-slate-950 shadow-2xl flex flex-col no-print z-40 border-r border-slate-200 dark:border-slate-800 transition-all duration-300 absolute inset-0 lg:relative pb-0 ${mobileTab === 'edit' ? 'translate-x-0 opacity-100 pointer-events-auto' : '-translate-x-full lg:translate-x-0 lg:opacity-100 opacity-0 pointer-events-none lg:pointer-events-auto'}`}>
                {/* Top Action Bar */}
                <div className={`${themeBg} absolute top-0 left-0 right-0 flex flex-col shadow-md z-50 transition-transform duration-300 ${isMobileKeyboardOpen ? '-translate-y-full pointer-events-none lg:translate-y-0 lg:pointer-events-auto' : (scrollDirection === 'down' ? '-translate-y-[calc(100%-8px)] opacity-90' : 'translate-y-0 opacity-100')}`}>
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
                    <div
                        ref={formScrollRef}
                        onTouchStart={handleFormTouchStart}
                        onTouchMove={handleFormTouchMove}
                        onTouchEnd={handleFormTouchEnd}
                        className={`flex-grow overflow-y-auto min-h-0 px-4 md:px-6 ${isMobileKeyboardOpen ? 'pt-4 pb-28 lg:pt-[92px] lg:pb-8' : 'pt-[84px] pb-16 md:pt-[92px] lg:pb-8'} space-y-6 bg-slate-50 dark:bg-slate-950 relative transition-colors duration-300`}
                    >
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
                    {showScrollTop && (!isMobile || mobileTab === 'edit') && !exporting && !isMobileKeyboardOpen && !mobileBottomDockOpen && (
                        <button
                            type="button"
                            onClick={scrollToTop}
                            className="absolute bottom-11 lg:bottom-4 right-4 z-40 p-3.5 rounded-full bg-sky-600 text-white shadow-xl hover:bg-sky-700 transition-all duration-300 animate-in fade-in slide-in-from-bottom-4 border-4 border-white dark:border-slate-800"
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

                {/* Mobile Keyboard Active Bar: Always visible directly above software keyboard */}
                {isMobileKeyboardOpen && mobileTab === 'edit' && (
                    <div className="lg:hidden px-3 py-2 bg-white/95 backdrop-blur-md border-t-2 border-sky-400 dark:bg-slate-900/95 dark:border-sky-600 flex items-center justify-between gap-3 shadow-[0_-6px_20px_-6px_rgba(2,132,199,0.3)] shrink-0 relative z-50">
                        <span className={`${isStandard ? 'text-xs' : 'text-base'} font-bold text-slate-600 dark:text-slate-300 truncate`}>
                            輸入完點右側即可收起鍵盤
                        </span>
                        <button
                            type="button"
                            onMouseDown={e => e.preventDefault()}
                            onClick={handleDismissKeyboard}
                            className={`shrink-0 bg-sky-600 hover:bg-sky-700 active:scale-95 text-white font-black rounded-xl shadow-md border-b-[3px] border-sky-800 active:border-b-0 active:translate-y-[2px] transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${isStandard ? 'px-4 py-2 text-sm' : 'px-5 py-2.5 text-lg'}`}
                        >
                            <Check className={isStandard ? 'w-4 h-4' : 'w-5 h-5'} strokeWidth={3} />
                            完成輸入
                        </button>
                    </div>
                )}

                {/* Desktop Save Status & Action Bar (always visible on lg+) */}
                <div className="hidden lg:flex px-3 pt-2 pb-3 md:px-4 md:pt-2.5 md:pb-4 bg-white/90 backdrop-blur-md border-t border-slate-200/70 dark:bg-slate-900/90 dark:border-slate-800/70 flex-col gap-2 shadow-[0_-4px_15px_-5px_rgba(0,0,0,0.05)] shrink-0 relative z-40 mt-auto">
                    {renderSaveActionBarContent(false)}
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

            {/* Mobile Edit Mode: Slim Bottom Edge Trigger Zone (reveals save/tab dock when hand moves here) */}
            {mobileTab === 'edit' && !isMobileKeyboardOpen && !mobileBottomDockOpen && (
                <div
                    onTouchMove={() => openMobileBottomDock(true)}
                    onMouseEnter={() => openMobileBottomDock(false)}
                    onClick={() => openMobileBottomDock(false)}
                    role="button"
                    tabIndex={0}
                    aria-label="展開存檔與切換列"
                    className="lg:hidden absolute bottom-0 left-0 right-0 z-50 pb-safe pt-1.5 pb-1 flex flex-col items-center justify-center bg-gradient-to-t from-white/95 via-white/85 to-transparent dark:from-slate-900/95 dark:via-slate-900/85 cursor-pointer select-none"
                >
                    <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/95 dark:bg-slate-800/95 border border-slate-300/90 dark:border-slate-600 shadow-sm text-slate-600 dark:text-slate-300">
                        <ChevronUp className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" strokeWidth={3} />
                        <span className={`${isStandard ? 'text-xs' : 'text-sm'} font-bold whitespace-nowrap`}>移至此處開啟存檔／切換列</span>
                    </div>
                </div>
            )}

            {/* Mobile Edit Mode: Auto-Hiding Bottom Dock (Save Bar + Tab Switcher) */}
            {mobileTab === 'edit' && !isMobileKeyboardOpen && (
                <div
                    onTouchStart={handleDockTouchStart}
                    onTouchMove={handleDockTouchMove}
                    onTouchEnd={handleDockTouchEnd}
                    onMouseLeave={() => setMobileBottomDockOpen(false)}
                    className={`lg:hidden absolute bottom-0 left-0 right-0 z-50 flex flex-col bg-white/95 backdrop-blur-md dark:bg-slate-900/95 shadow-[0_-8px_28px_-6px_rgba(15,23,42,0.18)] border-t-2 border-slate-200 dark:border-slate-700 transition-transform duration-200 ease-out ${mobileBottomDockOpen ? 'translate-y-0 pointer-events-auto' : 'translate-y-full pointer-events-none'}`}
                >
                    <button
                        type="button"
                        onClick={() => setMobileBottomDockOpen(false)}
                        className="w-full py-1.5 flex items-center justify-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 border-b border-slate-100 dark:border-slate-800"
                        aria-label="收合存檔與切換列"
                    >
                        <ChevronDown className="w-4 h-4" strokeWidth={2.5} />
                        <span>向下滑或點此收合</span>
                    </button>
                    <div className="px-3 pt-2 pb-2.5 flex flex-col gap-2">
                        {renderSaveActionBarContent(true)}
                    </div>
                    {renderMobileTabButtons(true)}
                </div>
            )}

            {/* Mobile Preview Mode: Keep Bottom Tab Switcher visible for easy return to Edit */}
            {mobileTab === 'preview' && !isMobileKeyboardOpen && (
                <div className="lg:hidden absolute bottom-0 left-0 right-0 z-50 shadow-[0_-4px_20px_-5px_rgba(0,0,0,0.1)]">
                    {renderMobileTabButtons(false)}
                </div>
            )}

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
