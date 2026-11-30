import React, { useState, useEffect, useRef, useCallback } from 'react';
import { SurveyData, SurveyType } from '../types';
import { INITIAL_STATE, createInitialState, CURRENT_SCHEMA_VERSION } from '../constants';
import { migrateSurveyData } from '../utils/surveyMigration';
import { QuickDraftMeta } from '../components/CaseManagerModal';
import {
    saveSurveyDraft,
    loadSurveyDraftWithMeta,
    clearSurveyDraft,
    CaseDraftRecord,
    createSafeCaseId,
    listSurveyCases,
    getSurveyCaseMeta,
    saveSurveyCase,
    deleteSurveyCase,
    User
} from '../firebase';

export const DRAFT_PROMPT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const CLOUD_CONFLICT_TOLERANCE_MS = 1500;

export type SyncStatus =
    | 'unsaved'
    | 'syncing'
    | 'cloud_synced'
    | 'local_only'
    | 'offline'
    | 'sync_failed'
    | 'conflict';

export interface CloudSaveConflict {
    caseName: string;
    cloudUpdatedAt: number;
    localUpdatedAt: number;
}

/**
 * Returns true if the cloud document was modified after the version loaded/saved on this device,
 * allowing a small tolerance (1.5s) to absorb minor server timestamp rounding.
 */
export const hasCloudSaveConflict = (
    knownCloudUpdatedAt: number | null,
    remoteCloudUpdatedAt: number | null,
    toleranceMs: number = CLOUD_CONFLICT_TOLERANCE_MS
): boolean => {
    if (knownCloudUpdatedAt === null || remoteCloudUpdatedAt === null) return false;
    if (!Number.isFinite(knownCloudUpdatedAt) || !Number.isFinite(remoteCloudUpdatedAt)) return false;
    if (knownCloudUpdatedAt <= 0 || remoteCloudUpdatedAt <= 0) return false;
    return remoteCloudUpdatedAt > knownCloudUpdatedAt + toleranceMs;
};

/**
 * Only auto-prompt the draft recovery modal when the draft was updated within maxAgeMs (default 7 days).
 * Older drafts remain accessible manually in the Case Manager under "快速暫存草稿".
 */
export const shouldPromptDraftRecovery = (
    updatedAt: number,
    nowMs: number = Date.now(),
    maxAgeMs: number = DRAFT_PROMPT_MAX_AGE_MS
): boolean => {
    if (!Number.isFinite(updatedAt) || updatedAt <= 0) return false;
    return nowMs - updatedAt <= maxAgeMs;
};

const normalizeFieldForDirtyCheck = (val: unknown, key: keyof SurveyData): unknown => {
    if (key === 'signatureImage') {
        return typeof val === 'string' ? val : '';
    }
    if (typeof val === 'string') {
        return val.trim();
    }
    if (Array.isArray(val)) {
        return val
            .map(item => (typeof item === 'string' ? item.trim() : item))
            .filter(item => item !== '');
    }
    return val;
};

// Helper to check for real changes, ignoring date, schemaVersion, whitespace-only text, and deprecated legacy keys
export const isDataDirty = (current: SurveyData, initial: SurveyData): boolean => {
    try {
        const activeKeys = Object.keys(INITIAL_STATE) as (keyof SurveyData)[];
        for (const key of activeKeys) {
            if (key === 'fillDate' || key === 'schemaVersion') continue;
            const curRaw = key in current ? current[key] : INITIAL_STATE[key];
            const initRaw = key in initial ? initial[key] : INITIAL_STATE[key];
            const curVal = normalizeFieldForDirtyCheck(curRaw, key);
            const initVal = normalizeFieldForDirtyCheck(initRaw, key);
            if (JSON.stringify(curVal) !== JSON.stringify(initVal)) {
                return true;
            }
        }
        return false;
    } catch {
        return false;
    }
};

export const formatSavedTime = (ts: number): string => {
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
};

interface UseSurveyDraftsParams {
    type: SurveyType;
    user: User | null;
    data: SurveyData;
    dataRef: React.MutableRefObject<SurveyData>;
    setData: React.Dispatch<React.SetStateAction<SurveyData>>;
    setActiveStep: React.Dispatch<React.SetStateAction<number>>;
    setToastMsg: React.Dispatch<React.SetStateAction<string | null>>;
}

export const useSurveyDrafts = ({
    type,
    user,
    data,
    dataRef,
    setData,
    setActiveStep,
    setToastMsg
}: UseSurveyDraftsParams) => {
    const [draftFoundModalOpen, setDraftFoundModalOpen] = useState(false);
    const [showClearConfirm, setShowClearConfirm] = useState(false);
    const [caseModalOpen, setCaseModalOpen] = useState(false);
    const [saveModalOpen, setSaveModalOpen] = useState(false);
    const [cases, setCases] = useState<CaseDraftRecord[]>([]);
    const [casesLoading, setCasesLoading] = useState(false);
    const [activeCaseId, setActiveCaseId] = useState<string | null>(null);
    const [quickDraftMeta, setQuickDraftMeta] = useState<QuickDraftMeta | null>(null);
    const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
    const [syncStatus, setSyncStatus] = useState<SyncStatus>('unsaved');
    const [isOnline, setIsOnline] = useState<boolean>(() =>
        typeof navigator === 'undefined' ? true : navigator.onLine
    );
    const [saveConflict, setSaveConflict] = useState<CloudSaveConflict | null>(null);

    const DRAFT_KEY = `survey_draft_${type}`;
    const DRAFT_TIME_KEY = `survey_draft_${type}_updatedAt`;
    const CASES_KEY = `survey_cases_${type}`;

    const lastSavedSnapshotRef = useRef<SurveyData>(createInitialState());
    const userRef = useRef(user);
    const activeCaseIdRef = useRef<string | null>(activeCaseId);
    const activeCaseCloudUpdatedAtRef = useRef<number | null>(null);
    const hasUserEditedRef = useRef(false);
    const hasQuickDraftInSessionRef = useRef(false);

    useEffect(() => { userRef.current = user; }, [user]);
    useEffect(() => { activeCaseIdRef.current = activeCaseId; }, [activeCaseId]);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    const clearSaveConflict = useCallback(() => {
        setSaveConflict(null);
    }, []);

    const markUserEdited = useCallback(() => {
        hasUserEditedRef.current = true;
    }, []);

    const clearQuickDraftOnly = useCallback(async () => {
        hasQuickDraftInSessionRef.current = false;
        try {
            localStorage.removeItem(DRAFT_KEY);
            localStorage.removeItem(DRAFT_TIME_KEY);
        } catch {
            // Ignore localStorage restrictions
        }
        const currentUser = userRef.current;
        if (currentUser) {
            try {
                await clearSurveyDraft(currentUser.uid, type);
            } catch (cloudErr) {
                console.error(cloudErr);
            }
        }
    }, [DRAFT_KEY, DRAFT_TIME_KEY, type]);

    const getPayloadForSave = (): SurveyData => ({
        ...dataRef.current,
        schemaVersion: CURRENT_SCHEMA_VERSION
    });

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

    const getLocalDraftWithMeta = (): { data: SurveyData | null; updatedAt: number } => {
        try {
            const saved = localStorage.getItem(DRAFT_KEY);
            if (!saved) return { data: null, updatedAt: 0 };
            const parsed = JSON.parse(saved) as Partial<SurveyData>;
            const migrated = migrateSurveyData(parsed);
            if (!isDataDirty(migrated, INITIAL_STATE)) return { data: null, updatedAt: 0 };
            const savedTime = Number(localStorage.getItem(DRAFT_TIME_KEY) || '0');
            return { data: migrated, updatedAt: Number.isFinite(savedTime) ? savedTime : 0 };
        } catch {
            return { data: null, updatedAt: 0 };
        }
    };

    const performSave = async (silent: boolean = false) => {
        let localSaved = false;
        const savedNow = Date.now();
        const payload = getPayloadForSave();
        try {
            // Always save locally first for speed
            localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
            localStorage.setItem(DRAFT_TIME_KEY, String(savedNow));
            localSaved = true;
            hasQuickDraftInSessionRef.current = true;
            lastSavedSnapshotRef.current = JSON.parse(JSON.stringify(payload));
            setLastSavedAt(savedNow);
        } catch {
            if (!silent) setToastMsg("儲存失敗：請檢查瀏覽器設定");
            return;
        }

        // Sync to cloud if user is logged in (use userRef to avoid stale closure)
        const currentUser = userRef.current;
        const currentActiveCaseId = activeCaseIdRef.current;
        let resolvedActiveCaseName: string | undefined;
        if (currentActiveCaseId) {
            const existingLocal = getLocalCases().find(item => item.id === currentActiveCaseId);
            resolvedActiveCaseName = (payload.caseName || '').trim().slice(0, 120) || existingLocal?.caseName || '未命名案件';
            upsertLocalCase({
                id: currentActiveCaseId,
                type,
                caseName: resolvedActiveCaseName,
                address: (payload.address || '').trim().slice(0, 200),
                data: payload,
                updatedAt: savedNow,
                source: currentUser ? 'cloud' : 'local'
            });
        }
        if (currentUser) {
            if (typeof navigator !== 'undefined' && navigator.onLine === false) {
                setSyncStatus('offline');
                if (!silent) setToastMsg("✅ 目前離線：已先暫存於本機（恢復網路後請再按存檔）");
                return;
            }
            setSyncStatus('syncing');
            try {
                await saveSurveyDraft(currentUser.uid, type, payload);
                if (currentActiveCaseId) {
                    // Guard against silent auto-save overwriting a newer version from another device
                    const knownCloudTs = activeCaseCloudUpdatedAtRef.current;
                    if (knownCloudTs !== null) {
                        const remoteMeta = await getSurveyCaseMeta(currentUser.uid, currentActiveCaseId);
                        if (remoteMeta?.exists && hasCloudSaveConflict(knownCloudTs, remoteMeta.updatedAt)) {
                            setSyncStatus('conflict');
                            if (!silent) setToastMsg("⚠️ 偵測到另一台裝置有較新雲端版本，請按「存檔」確認處理方式");
                            return;
                        }
                    }
                    const cloudRecord = await saveSurveyCase(currentUser.uid, type, payload, {
                        caseId: currentActiveCaseId,
                        caseName: resolvedActiveCaseName
                    });
                    activeCaseCloudUpdatedAtRef.current = cloudRecord.updatedAt;
                }
                setLastSavedAt(Date.now());
                setSyncStatus('cloud_synced');
                if (!silent) setToastMsg("✅ 文字已同步儲存至本機與雲端！");
            } catch {
                const offlineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
                setSyncStatus(offlineNow ? 'offline' : 'sync_failed');
                if (!silent) setToastMsg("✅ 已暫存至本機（雲端同步失敗，待有網路時再儲存）");
            }
        } else if (localSaved) {
            setSyncStatus('local_only');
            if (!silent) setToastMsg("✅ 文字已儲存成功！");
        }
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
                    if (res.data) {
                        const migratedCloud = migrateSurveyData(res.data as Partial<SurveyData>);
                        if (isDataDirty(migratedCloud, INITIAL_STATE)) {
                            if (!nextQuickDraft.exists || res.updatedAt >= nextQuickDraft.updatedAt) {
                                nextQuickDraft = {
                                    exists: true,
                                    caseName: (migratedCloud.caseName || '').trim() || undefined,
                                    updatedAt: res.updatedAt,
                                    source: 'cloud'
                                };
                            }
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
        const payload = getPayloadForSave();
        const cleanName = customName.trim().slice(0, 120) || (payload.caseName || '').trim().slice(0, 120) || '未命名案件';
        const cleanAddress = (payload.address || '').trim().slice(0, 200);
        const currentUser = userRef.current;
        const savedNow = Date.now();
        const localRecord: CaseDraftRecord = {
            id: newId,
            type,
            caseName: cleanName,
            address: cleanAddress,
            data: JSON.parse(JSON.stringify(payload)),
            updatedAt: savedNow,
            source: 'local'
        };
        upsertLocalCase(localRecord);
        lastSavedSnapshotRef.current = JSON.parse(JSON.stringify(localRecord.data));
        hasUserEditedRef.current = false;
        setActiveCaseId(newId);
        setLastSavedAt(savedNow);
        setSaveConflict(null);

        // Clear quick draft once formally saved into the Case Library
        await clearQuickDraftOnly();

        if (currentUser) {
            setSyncStatus('syncing');
            try {
                const cloudRecord = await saveSurveyCase(currentUser.uid, type, localRecord.data, {
                    caseId: newId,
                    caseName: cleanName
                });
                upsertLocalCase(cloudRecord);
                activeCaseCloudUpdatedAtRef.current = cloudRecord.updatedAt;
                setLastSavedAt(cloudRecord.updatedAt || Date.now());
                setSyncStatus('cloud_synced');
                setToastMsg(`✅ 已建立雲端案件「${cleanName}」`);
            } catch {
                activeCaseCloudUpdatedAtRef.current = null;
                const offlineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
                setSyncStatus(offlineNow ? 'offline' : 'sync_failed');
                setToastMsg(`✅ 已建立本機案件「${cleanName}」（雲端同步失敗）`);
            }
        } else {
            activeCaseCloudUpdatedAtRef.current = null;
            setSyncStatus('local_only');
            setToastMsg(`✅ 已建立本機案件「${cleanName}」`);
        }
        await refreshCases();
    };

    const handleUpdateActiveCase = async (
        customName: string,
        options?: { forceOverwrite?: boolean }
    ): Promise<'saved' | 'conflict'> => {
        if (!activeCaseId) return 'saved';
        const payload = getPayloadForSave();
        const cleanName = customName.trim().slice(0, 120) || (payload.caseName || '').trim().slice(0, 120) || '未命名案件';
        const cleanAddress = (payload.address || '').trim().slice(0, 200);
        const currentUser = userRef.current;

        // Lightweight cross-device conflict guard before overwriting an active cloud case
        if (currentUser && !options?.forceOverwrite && activeCaseCloudUpdatedAtRef.current !== null) {
            const remoteMeta = await getSurveyCaseMeta(currentUser.uid, activeCaseId);
            if (remoteMeta?.exists && hasCloudSaveConflict(activeCaseCloudUpdatedAtRef.current, remoteMeta.updatedAt)) {
                setSaveConflict({
                    caseName: remoteMeta.caseName || cleanName,
                    cloudUpdatedAt: remoteMeta.updatedAt,
                    localUpdatedAt: activeCaseCloudUpdatedAtRef.current
                });
                setSyncStatus('conflict');
                return 'conflict';
            }
        }

        const savedNow = Date.now();
        const localRecord: CaseDraftRecord = {
            id: activeCaseId,
            type,
            caseName: cleanName,
            address: cleanAddress,
            data: JSON.parse(JSON.stringify(payload)),
            updatedAt: savedNow,
            source: 'local'
        };
        upsertLocalCase(localRecord);
        lastSavedSnapshotRef.current = JSON.parse(JSON.stringify(localRecord.data));
        hasUserEditedRef.current = false;
        setLastSavedAt(savedNow);
        setSaveConflict(null);

        // Clear quick draft once formally updated in the Case Library
        await clearQuickDraftOnly();

        if (currentUser) {
            setSyncStatus('syncing');
            try {
                const cloudRecord = await saveSurveyCase(currentUser.uid, type, localRecord.data, {
                    caseId: activeCaseId,
                    caseName: cleanName
                });
                upsertLocalCase(cloudRecord);
                activeCaseCloudUpdatedAtRef.current = cloudRecord.updatedAt;
                setLastSavedAt(cloudRecord.updatedAt || Date.now());
                setSyncStatus('cloud_synced');
                setToastMsg(`✅ 已更新雲端案件「${cleanName}」`);
            } catch {
                const offlineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
                setSyncStatus(offlineNow ? 'offline' : 'sync_failed');
                setToastMsg(`✅ 已更新本機案件「${cleanName}」（雲端同步失敗）`);
            }
        } else {
            setSyncStatus('local_only');
            setToastMsg(`✅ 已更新本機案件「${cleanName}」`);
        }
        await refreshCases();
        return 'saved';
    };

    const handleLoadCase = (record: CaseDraftRecord) => {
        const mergedData = migrateSurveyData(record.data as Partial<SurveyData>);
        setData(mergedData);
        lastSavedSnapshotRef.current = JSON.parse(JSON.stringify(mergedData));
        hasUserEditedRef.current = false;
        setActiveCaseId(record.id);
        activeCaseCloudUpdatedAtRef.current = record.source === 'cloud' ? (record.updatedAt || null) : null;
        setSaveConflict(null);
        setLastSavedAt(record.updatedAt || Date.now());
        setSyncStatus(record.source === 'cloud' ? 'cloud_synced' : 'local_only');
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
        hasUserEditedRef.current = false;
        hasQuickDraftInSessionRef.current = false;
        setActiveCaseId(null);
        activeCaseCloudUpdatedAtRef.current = null;
        setSaveConflict(null);
        setLastSavedAt(null);
        setSyncStatus('unsaved');
        setActiveStep(1);
        setCaseModalOpen(false);
        setToastMsg("📄 已開啟全新空白表單（原有案件仍保留於案件庫）");
    };

    const saveDraft = () => {
        setSaveConflict(null);
        setSaveModalOpen(true);
        refreshCases();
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
                    if (res.data) {
                        const migratedCloud = migrateSurveyData(res.data as Partial<SurveyData>);
                        if (isDataDirty(migratedCloud, INITIAL_STATE)) {
                            cloudResult = { data: migratedCloud, updatedAt: res.updatedAt };
                        }
                    }
                } catch (cloudErr) {
                    console.error(cloudErr);
                }
            }

            if (localResult.data && cloudResult.data) {
                if (localResult.updatedAt > cloudResult.updatedAt) {
                    const merged = migrateSurveyData(localResult.data);
                    setData(merged);
                    lastSavedSnapshotRef.current = JSON.parse(JSON.stringify(merged));
                    hasUserEditedRef.current = false;
                    hasQuickDraftInSessionRef.current = true;
                    setLastSavedAt(localResult.updatedAt || Date.now());
                    setSyncStatus('local_only');
                    setToastMsg("✅ 已讀取較新的本機暫存檔");
                } else {
                    const merged = migrateSurveyData(cloudResult.data);
                    setData(merged);
                    lastSavedSnapshotRef.current = JSON.parse(JSON.stringify(merged));
                    hasUserEditedRef.current = false;
                    hasQuickDraftInSessionRef.current = true;
                    setLastSavedAt(cloudResult.updatedAt || Date.now());
                    setSyncStatus('cloud_synced');
                    setToastMsg("✅ 已讀取雲端暫存檔");
                }
            } else if (cloudResult.data) {
                const merged = migrateSurveyData(cloudResult.data);
                setData(merged);
                lastSavedSnapshotRef.current = JSON.parse(JSON.stringify(merged));
                hasUserEditedRef.current = false;
                hasQuickDraftInSessionRef.current = true;
                setLastSavedAt(cloudResult.updatedAt || Date.now());
                setSyncStatus('cloud_synced');
                setToastMsg("✅ 已讀取雲端暫存檔");
            } else if (localResult.data) {
                const merged = migrateSurveyData(localResult.data);
                setData(merged);
                lastSavedSnapshotRef.current = JSON.parse(JSON.stringify(merged));
                hasUserEditedRef.current = false;
                hasQuickDraftInSessionRef.current = true;
                setLastSavedAt(localResult.updatedAt || Date.now());
                setSyncStatus('local_only');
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
            hasUserEditedRef.current = false;
            hasQuickDraftInSessionRef.current = false;
            setActiveCaseId(null);
            activeCaseCloudUpdatedAtRef.current = null;
            setSaveConflict(null);
            setLastSavedAt(null);
            setSyncStatus('unsaved');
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
        } catch { }
    };

    const clearDraft = () => {
        setShowClearConfirm(true);
    };

    // If user edited fields and then cleared everything back to blank, auto-remove any quick draft saved in this session
    useEffect(() => {
        if (!hasUserEditedRef.current) return;
        if (!isDataDirty(data, INITIAL_STATE)) {
            if (hasQuickDraftInSessionRef.current) {
                void clearQuickDraftOnly();
            }
            lastSavedSnapshotRef.current = createInitialState();
            hasUserEditedRef.current = false;
            if (!activeCaseIdRef.current) {
                setLastSavedAt(null);
                setSyncStatus('unsaved');
            }
        }
    }, [data, clearQuickDraftOnly]);

    // Auto-save every 60s (only when user has actually edited AND form has non-empty content)
    useEffect(() => {
        const timer = setInterval(() => {
            if (
                hasUserEditedRef.current &&
                isDataDirty(dataRef.current, INITIAL_STATE) &&
                isDataDirty(dataRef.current, lastSavedSnapshotRef.current)
            ) {
                performSave(true);
            }
        }, 60000);
        return () => clearInterval(timer);
    }, [user]);

    // Check for existing draft on mount or when user logs in (auto-prompt only if updated within 7 days)
    useEffect(() => {
        const checkForDrafts = async () => {
            try {
                let latestDraftUpdatedAt = 0;

                if (user) {
                    try {
                        const cloudRes = await loadSurveyDraftWithMeta(user.uid, type);
                        if (
                            cloudRes.data &&
                            isDataDirty(migrateSurveyData(cloudRes.data as Partial<SurveyData>), INITIAL_STATE)
                        ) {
                            latestDraftUpdatedAt = Math.max(latestDraftUpdatedAt, cloudRes.updatedAt || 0);
                        }
                    } catch (cloudErr) {
                        console.error(cloudErr);
                    }
                }

                const localRes = getLocalDraftWithMeta();
                if (localRes.data) {
                    latestDraftUpdatedAt = Math.max(latestDraftUpdatedAt, localRes.updatedAt || 0);
                }

                if (shouldPromptDraftRecovery(latestDraftUpdatedAt)) {
                    setDraftFoundModalOpen(true);
                }
            } catch (e) { console.error(e); }
        };
        checkForDrafts();
    }, [DRAFT_KEY, user, type]);

    // 5-minute inactivity auto-save & beforeunload guard
    useEffect(() => {
        let inactivityTimer: ReturnType<typeof setTimeout>;
        const resetInactivityTimer = () => {
            clearTimeout(inactivityTimer);
            inactivityTimer = setTimeout(() => {
                if (
                    hasUserEditedRef.current &&
                    isDataDirty(dataRef.current, INITIAL_STATE) &&
                    isDataDirty(dataRef.current, lastSavedSnapshotRef.current)
                ) {
                    performSave(true);
                }
            }, 5 * 60 * 1000);
        };
        let lastActivity = 0;
        const handleActivity = () => {
            const now = Date.now();
            if (now - lastActivity > 1000) {
                resetInactivityTimer();
                lastActivity = now;
            }
        };
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            if (hasUserEditedRef.current && isDataDirty(dataRef.current, lastSavedSnapshotRef.current)) {
                e.preventDefault();
                e.returnValue = '確定尚未存檔就離開分頁嗎？';
                return '確定尚未存檔就離開分頁嗎？';
            }
        };
        const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
        events.forEach(event => window.addEventListener(event, handleActivity));
        window.addEventListener('beforeunload', handleBeforeUnload);
        resetInactivityTimer();
        return () => {
            events.forEach(event => window.removeEventListener(event, handleActivity));
            window.removeEventListener('beforeunload', handleBeforeUnload);
            clearTimeout(inactivityTimer);
        };
    }, []);

    return {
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
    };
};
