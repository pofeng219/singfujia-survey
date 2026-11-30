import React, { useState, useRef, useEffect } from 'react';
import { SurveyData, SurveyType, MobileTab, ValidationError } from '../types';
import { validateForm } from '../utils/validators';
import { exportToJPG, exportToPDF } from '../utils/exporter';

export const sanitizeFileName = (raw: string): string => {
    const cleaned = raw
        .trim()
        .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^[._\s]+|[._\s]+$/g, '');
    return cleaned || '未命名';
};

interface UseSurveyExportParams {
    data: SurveyData;
    type: SurveyType;
    isMobile: boolean;
    setMobileTab: React.Dispatch<React.SetStateAction<MobileTab>>;
    setToastMsg: React.Dispatch<React.SetStateAction<string | null>>;
    page1Ref: React.RefObject<HTMLDivElement>;
    page2Ref: React.RefObject<HTMLDivElement>;
    page3Ref: React.RefObject<HTMLDivElement>;
    dynamicPageRefs: React.MutableRefObject<(HTMLDivElement | null)[]>;
    previewWrapperRef: React.RefObject<HTMLDivElement>;
}

export const useSurveyExport = ({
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
}: UseSurveyExportParams) => {
    const [exporting, setExporting] = useState(false);
    const [alertModalOpen, setAlertModalOpen] = useState(false);
    const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
    const [generatedImage, setGeneratedImage] = useState<string[]>([]);
    const [showImageModal, setShowImageModal] = useState(false);
    const [showExportSuccessModal, setShowExportSuccessModal] = useState(false);
    const [highlightExportActions, setHighlightExportActions] = useState(false);

    const exportActionsRef = useRef<HTMLDivElement>(null);
    const exportHighlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (exportHighlightTimerRef.current) clearTimeout(exportHighlightTimerRef.current);
        };
    }, []);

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

    const handleExport = async (fmt: 'jpg' | 'pdf') => {
        const errors = validateForm(data, type);
        if (errors.length > 0) {
            setValidationErrors(errors);
            setAlertModalOpen(true);
            return;
        }

        setExporting(true);
        if (typeof window !== 'undefined') {
            if (window.innerWidth < 1024) setMobileTab('preview');
            window.scrollTo(0, 0);
        }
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
            onError: (e: any) => {
                exportFailed = true;
                console.error("Export Error:", e);
                setToastMsg("❌ 匯出失敗，請重試或縮短案名。");
            }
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

    return {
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
    };
};
