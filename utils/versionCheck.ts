declare const __APP_BUILD_ID__: string | undefined;

export const CURRENT_BUILD_ID =
    typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : 'dev';

export const VERSION_CHECK_INTERVAL_MS = 15_000;

const RELOADED_BUILD_KEY = 'singfujia_reloaded_build_id';
const VERSION_QUERY_PARAM = '_v';
const TIMESTAMP_QUERY_PARAM = '_t';
const FETCH_TIMEOUT_MS = 5_000;
const HTML_FLUSH_TIMEOUT_MS = 1_500;

/**
 * Remove any legacy Service Workers and Cache Storage entries that might serve stale HTML/JS
 */
export const clearStaleBrowserCaches = async (): Promise<void> => {
    if (typeof window === 'undefined') return;
    try {
        if ('serviceWorker' in navigator) {
            const registrations = await navigator.serviceWorker.getRegistrations();
            await Promise.all(registrations.map((reg) => reg.unregister()));
        }
    } catch {
        // Ignore browser restrictions on serviceWorker access
    }
    try {
        if ('caches' in window) {
            const keys = await window.caches.keys();
            await Promise.all(keys.map((key) => window.caches.delete(key)));
        }
    } catch {
        // Ignore browser restrictions on Cache Storage access
    }
};

/**
 * Clean temporary cache-busting query params from URL bar once latest version has loaded
 */
export const cleanupVersionQueryParam = (): void => {
    if (typeof window === 'undefined') return;
    try {
        const url = new URL(window.location.href);
        let changed = false;
        if (url.searchParams.has(VERSION_QUERY_PARAM)) {
            url.searchParams.delete(VERSION_QUERY_PARAM);
            changed = true;
        }
        if (url.searchParams.has(TIMESTAMP_QUERY_PARAM)) {
            url.searchParams.delete(TIMESTAMP_QUERY_PARAM);
            changed = true;
        }
        if (changed) {
            window.history.replaceState({}, '', url.pathname + url.search + url.hash);
        }
    } catch {
        // Ignore URL parsing errors
    }
};

/**
 * Fetch /version.json bypassing browser & CDN caches and return the remote buildId if it differs from CURRENT_BUILD_ID
 */
export const checkServerBuildVersion = async (): Promise<string | null> => {
    if (typeof window === 'undefined' || !CURRENT_BUILD_ID || CURRENT_BUILD_ID === 'dev') {
        return null;
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller
        ? window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
        : null;

    try {
        const nonce = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const res = await fetch(`/version.json?t=${nonce}`, {
            cache: 'no-store',
            credentials: 'same-origin',
            signal: controller?.signal,
            headers: {
                'Cache-Control': 'no-cache, no-store, max-age=0, must-revalidate',
                Pragma: 'no-cache',
            },
        });
        if (!res.ok) return null;
        const payload = (await res.json()) as { buildId?: string };
        const remoteBuildId = typeof payload?.buildId === 'string' ? payload.buildId.trim() : '';
        if (remoteBuildId && remoteBuildId !== CURRENT_BUILD_ID) {
            return remoteBuildId;
        }
        return null;
    } catch {
        return null;
    } finally {
        if (timeoutId !== null) {
            window.clearTimeout(timeoutId);
        }
    }
};

/**
 * Overwrite stubborn browser HTTP cache for the root HTML entry before navigating
 */
const flushHtmlHttpCache = async (targetPath: string): Promise<void> => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller
        ? window.setTimeout(() => controller.abort(), HTML_FLUSH_TIMEOUT_MS)
        : null;
    try {
        await fetch(targetPath, {
            cache: 'reload',
            credentials: 'same-origin',
            signal: controller?.signal,
            headers: {
                'Cache-Control': 'no-cache, no-store, max-age=0, must-revalidate',
                Pragma: 'no-cache',
            },
        });
    } catch {
        // Proceed with navigation even if pre-flush times out or is blocked
    } finally {
        if (timeoutId !== null) {
            window.clearTimeout(timeoutId);
        }
    }
};

/**
 * Force reload to load the newly deployed HTML & hashed bundles, protected against reload loops
 */
export const applyVersionReload = async (
    targetBuildId: string,
    forceManual = false,
): Promise<boolean> => {
    if (typeof window === 'undefined') return false;
    try {
        if (!forceManual && sessionStorage.getItem(RELOADED_BUILD_KEY) === targetBuildId) {
            return false;
        }
        sessionStorage.setItem(RELOADED_BUILD_KEY, targetBuildId);
    } catch {
        // Ignore sessionStorage restriction in private mode
    }

    await clearStaleBrowserCaches();

    try {
        const url = new URL(window.location.href);
        // Actively refresh the cached HTML document for the clean pathname before redirecting
        await flushHtmlHttpCache(url.pathname || '/');
        url.searchParams.set(VERSION_QUERY_PARAM, targetBuildId);
        url.searchParams.set(TIMESTAMP_QUERY_PARAM, String(Date.now()));
        window.location.replace(url.toString());
    } catch {
        window.location.reload();
    }
    return true;
};
