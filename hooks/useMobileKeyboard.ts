import { useState, useEffect, useRef, useCallback } from 'react';

const MOBILE_BREAKPOINT = 1024;
const KEYBOARD_HEIGHT_DROP_THRESHOLD = 140;
const KEYBOARD_DISMISS_THRESHOLD = 100;
const BLUR_DEBOUNCE_MS = 120;

const NON_TEXT_INPUT_TYPES = new Set([
    'button',
    'checkbox',
    'color',
    'file',
    'hidden',
    'image',
    'radio',
    'range',
    'reset',
    'submit',
]);

export const isTextEditableElement = (target: EventTarget | null): target is HTMLElement => {
    if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) return false;
    if (target.isContentEditable) return true;
    if (typeof HTMLTextAreaElement !== 'undefined' && target instanceof HTMLTextAreaElement) {
        return !target.readOnly && !target.disabled;
    }
    if (typeof HTMLInputElement !== 'undefined' && target instanceof HTMLInputElement) {
        if (target.readOnly || target.disabled) return false;
        const inputType = (target.type || 'text').toLowerCase();
        return !NON_TEXT_INPUT_TYPES.has(inputType);
    }
    return false;
};

export const computeMobileViewportMetrics = (
    windowInnerHeight: number,
    visualViewportHeight: number,
    visualViewportOffsetTop: number,
    wasViewportShrunk: boolean,
    baselineHeight: number = windowInnerHeight
) => {
    const vh = Math.round(visualViewportHeight);
    const effectiveFullHeight = Math.max(windowInnerHeight, baselineHeight);
    const heightDrop = effectiveFullHeight - visualViewportHeight;
    const layoutHeightDrop = Math.max(0, windowInnerHeight - visualViewportHeight);
    const safeOffsetTop = Math.round(Math.max(0, Math.min(visualViewportOffsetTop, layoutHeightDrop)));
    const keyboardOpened = heightDrop > KEYBOARD_HEIGHT_DROP_THRESHOLD;
    const keyboardDismissed = wasViewportShrunk && heightDrop < KEYBOARD_DISMISS_THRESHOLD;
    return { vh, safeOffsetTop, heightDrop, keyboardOpened, keyboardDismissed };
};

/**
 * Tracks mobile virtual keyboard visibility and synchronizes `--app-vh` / `--app-vv-top`
 * CSS custom properties with `window.visualViewport` so iOS Safari and WKWebView
 * (e.g. LINE in-app browser, where `window.innerHeight` may also shrink to match the keyboard)
 * reliably keep the active input and the "完成輸入" bar visible.
 */
export const useMobileKeyboard = () => {
    const [isMobileKeyboardOpen, setIsMobileKeyboardOpen] = useState(false);
    const blurTimerRef = useRef<number | null>(null);
    const wasViewportShrunkRef = useRef(false);
    const maxViewportHeightRef = useRef(0);
    const lastViewportWidthRef = useRef(0);

    useEffect(() => {
        if (typeof window === 'undefined' || typeof document === 'undefined') return;

        const rootStyle = document.documentElement.style;
        lastViewportWidthRef.current = window.innerWidth;
        maxViewportHeightRef.current = Math.max(
            window.innerHeight,
            window.visualViewport?.height ?? 0
        );

        const clearViewportVars = () => {
            rootStyle.removeProperty('--app-vh');
            rootStyle.removeProperty('--app-vv-top');
        };

        const syncVisualViewport = () => {
            if (window.innerWidth >= MOBILE_BREAKPOINT) {
                clearViewportVars();
                wasViewportShrunkRef.current = false;
                setIsMobileKeyboardOpen(false);
                return;
            }

            const vv = window.visualViewport;
            if (!vv) {
                clearViewportVars();
                return;
            }

            // Reset baseline height if device orientation / viewport width meaningfully changed
            if (Math.abs(window.innerWidth - lastViewportWidthRef.current) > 40) {
                lastViewportWidthRef.current = window.innerWidth;
                maxViewportHeightRef.current = Math.max(window.innerHeight, vv.height);
            } else {
                maxViewportHeightRef.current = Math.max(
                    maxViewportHeightRef.current,
                    window.innerHeight,
                    vv.height
                );
            }

            const { vh, safeOffsetTop, keyboardOpened, keyboardDismissed } = computeMobileViewportMetrics(
                window.innerHeight,
                vv.height,
                vv.offsetTop,
                wasViewportShrunkRef.current,
                maxViewportHeightRef.current
            );

            rootStyle.setProperty('--app-vh', `${vh}px`);
            rootStyle.setProperty('--app-vv-top', `${safeOffsetTop}px`);

            if (keyboardOpened) {
                wasViewportShrunkRef.current = true;
                if (isTextEditableElement(document.activeElement)) {
                    setIsMobileKeyboardOpen(true);
                }
            } else if (keyboardDismissed) {
                // User dismissed the iOS keyboard via the native hide-keyboard icon
                wasViewportShrunkRef.current = false;
                setIsMobileKeyboardOpen(false);
            }
        };

        const activateKeyboardState = (target: EventTarget | null) => {
            if (window.innerWidth >= MOBILE_BREAKPOINT) return;
            if (!isTextEditableElement(target)) return;

            if (blurTimerRef.current !== null) {
                window.clearTimeout(blurTimerRef.current);
                blurTimerRef.current = null;
            }
            setIsMobileKeyboardOpen(true);
            syncVisualViewport();
        };

        const handleFocusIn = (e: FocusEvent) => {
            activateKeyboardState(e.target);
        };

        const handleInput = (e: Event) => {
            activateKeyboardState(e.target);
        };

        const handleFocusOut = () => {
            if (blurTimerRef.current !== null) {
                window.clearTimeout(blurTimerRef.current);
            }
            blurTimerRef.current = window.setTimeout(() => {
                blurTimerRef.current = null;
                if (!isTextEditableElement(document.activeElement)) {
                    wasViewportShrunkRef.current = false;
                    setIsMobileKeyboardOpen(false);
                }
            }, BLUR_DEBOUNCE_MS);
        };

        syncVisualViewport();
        if (window.innerWidth < MOBILE_BREAKPOINT && isTextEditableElement(document.activeElement)) {
            setIsMobileKeyboardOpen(true);
        }

        document.addEventListener('focusin', handleFocusIn, true);
        document.addEventListener('input', handleInput, true);
        document.addEventListener('focusout', handleFocusOut, true);
        window.addEventListener('resize', syncVisualViewport);

        const vv = window.visualViewport;
        if (vv) {
            vv.addEventListener('resize', syncVisualViewport);
            vv.addEventListener('scroll', syncVisualViewport);
        }

        return () => {
            if (blurTimerRef.current !== null) {
                window.clearTimeout(blurTimerRef.current);
            }
            document.removeEventListener('focusin', handleFocusIn, true);
            document.removeEventListener('input', handleInput, true);
            document.removeEventListener('focusout', handleFocusOut, true);
            window.removeEventListener('resize', syncVisualViewport);
            if (vv) {
                vv.removeEventListener('resize', syncVisualViewport);
                vv.removeEventListener('scroll', syncVisualViewport);
            }
            clearViewportVars();
        };
    }, []);

    const dismissMobileKeyboard = useCallback(() => {
        if (blurTimerRef.current !== null && typeof window !== 'undefined') {
            window.clearTimeout(blurTimerRef.current);
            blurTimerRef.current = null;
        }
        if (typeof document !== 'undefined' && typeof HTMLElement !== 'undefined') {
            const activeEl = document.activeElement;
            if (activeEl instanceof HTMLElement) {
                activeEl.blur();
            }
        }
        wasViewportShrunkRef.current = false;
        setIsMobileKeyboardOpen(false);
    }, []);

    return { isMobileKeyboardOpen, dismissMobileKeyboard };
};
