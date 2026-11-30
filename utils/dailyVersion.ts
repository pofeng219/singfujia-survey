export const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

export interface TaiwanDateParts {
    year: number;
    month: string;
    day: string;
    rocYear: number;
    dateKey: string; // YYYY-MM-DD in Asia/Taipei
}

export interface DailyVersionState {
    dateKey: string;
    major: number;
    minor: number;
    lastUpdatedAt: number;
}

export const getTaiwanDateParts = (date: Date): TaiwanDateParts => {
    const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Taipei',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    });
    const parts = formatter.formatToParts(date);
    const year = Number(parts.find((p) => p.type === 'year')?.value ?? date.getFullYear());
    const month = parts.find((p) => p.type === 'month')?.value ?? '01';
    const day = parts.find((p) => p.type === 'day')?.value ?? '01';
    return {
        year,
        month,
        day,
        rocYear: year - 1911,
        dateKey: `${year}-${month}-${day}`,
    };
};

export const formatVersionTag = (major: number, minor: number): string =>
    `V${major}.${minor}`;

export const formatSystemLastUpdated = (date: Date, versionTag: string): string => {
    const { rocYear, month, day } = getTaiwanDateParts(date);
    return `系統於 ${rocYear} 年 ${month} 月 ${day} 日更新 ${versionTag}`;
};

/**
 * Computes the same-day version tag by replaying chronological update timestamps
 * within the target Taiwan calendar day (YYYY-MM-DD):
 * - First update of the day: V1.0
 * - Update within 3 hours (<= 3h) of the previous update: minor + 1 (e.g. V1.0 -> V1.1)
 * - Update more than 3 hours (> 3h) after the previous update: major + 1, minor = 0 (e.g. V1.1 -> V2.0 -> V3.0)
 */
export const computeDailyVersionFromTimestamps = (
    timestampsMs: number[],
    targetDateKey: string
): { major: number; minor: number; tag: string; lastUpdatedAt: number } => {
    const sameDay = timestampsMs
        .filter((ts) => Number.isFinite(ts) && getTaiwanDateParts(new Date(ts)).dateKey === targetDateKey)
        .sort((a, b) => a - b);

    if (sameDay.length === 0) {
        return { major: 1, minor: 0, tag: formatVersionTag(1, 0), lastUpdatedAt: Date.now() };
    }

    let major = 1;
    let minor = 0;
    let prev = sameDay[0];

    for (let i = 1; i < sameDay.length; i++) {
        const current = sameDay[i];
        if (current - prev > THREE_HOURS_MS) {
            major += 1;
            minor = 0;
        } else {
            minor += 1;
        }
        prev = current;
    }

    return {
        major,
        minor,
        tag: formatVersionTag(major, minor),
        lastUpdatedAt: prev,
    };
};

/**
 * Computes the next DailyVersionState given the previous persisted state and current timestamp.
 * Resets to V1.0 when Taiwan calendar date changes.
 */
export const computeNextDailyVersion = (
    prevState: DailyVersionState | null,
    nowMs: number,
    minBumpIntervalMs = 30_000
): DailyVersionState => {
    const { dateKey } = getTaiwanDateParts(new Date(nowMs));

    if (!prevState || prevState.dateKey !== dateKey) {
        return {
            dateKey,
            major: 1,
            minor: 0,
            lastUpdatedAt: nowMs,
        };
    }

    const diffMs = nowMs - prevState.lastUpdatedAt;
    if (diffMs < minBumpIntervalMs) {
        return prevState;
    }

    if (diffMs > THREE_HOURS_MS) {
        return {
            dateKey,
            major: prevState.major + 1,
            minor: 0,
            lastUpdatedAt: nowMs,
        };
    }

    return {
        dateKey,
        major: prevState.major,
        minor: prevState.minor + 1,
        lastUpdatedAt: nowMs,
    };
};
