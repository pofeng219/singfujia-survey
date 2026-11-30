const CHINESE_DIGIT_MAP: Record<string, number> = {
    '零': 0,
    '〇': 0,
    '一': 1,
    '二': 2,
    '兩': 2,
    '三': 3,
    '四': 4,
    '五': 5,
    '六': 6,
    '七': 7,
    '八': 8,
    '九': 9,
};

const CHINESE_SMALL_UNIT_MAP: Record<string, number> = {
    '十': 10,
    '百': 100,
    '千': 1000,
};

const CHINESE_NUM_REGEX = /[零〇一二兩三四五六七八九十百千萬]+(?:點[零〇一二兩三四五六七八九]+)?/g;

/**
 * Converts full-width ASCII characters (digits, letters, decimal dot, full-width space)
 * into clean standard half-width characters.
 */
const toHalfWidthBasic = (input: string): string => {
    let out = '';
    for (let i = 0; i < input.length; i++) {
        const code = input.charCodeAt(i);
        if (code === 0x3000) {
            out += ' ';
        } else if (
            (code >= 0xff10 && code <= 0xff19) || // ０-９
            (code >= 0xff21 && code <= 0xff3a) || // Ａ-Ｚ
            (code >= 0xff41 && code <= 0xff5a)    // ａ-ｚ
        ) {
            out += String.fromCharCode(code - 0xfee0);
        } else if (code === 0xff0e) { // ．
            out += '.';
        } else {
            out += input[i];
        }
    }
    // Convert full-width hyphen/dash when placed between digits (e.g. "123－4" -> "123-4")
    return out.replace(/(\d)\s*[－—–]\s*(\d)/g, '$1-$2');
};

/**
 * Parses a spoken/written Chinese integer expression (up to 萬) into a number.
 * Supports both positional/unit forms ("十二", "兩百五", "一百零五", "一千五")
 * and digit-by-digit spoken strings ("一一二" -> 112).
 */
const parseChineseInteger = (intPart: string): string | null => {
    if (!intPart) return null;

    // Digit-by-digit form (no 十/百/千/萬 units), e.g. "一一二" -> "112", "零" -> "0"
    if (!/[十百千萬]/.test(intPart)) {
        let digits = '';
        for (const ch of intPart) {
            const val = CHINESE_DIGIT_MAP[ch];
            if (val === undefined) return null;
            digits += String(val);
        }
        return digits;
    }

    let total = 0;
    let section = 0;
    let currentDigit: number | null = null;
    let lastUnit = 0;
    let sawZeroAfterUnit = false;

    for (const ch of intPart) {
        if (ch in CHINESE_DIGIT_MAP) {
            const val = CHINESE_DIGIT_MAP[ch];
            if (val === 0) {
                sawZeroAfterUnit = true;
                currentDigit = null;
            } else {
                currentDigit = val;
            }
        } else if (ch in CHINESE_SMALL_UNIT_MAP) {
            const unit = CHINESE_SMALL_UNIT_MAP[ch];
            const multiplier = currentDigit !== null ? currentDigit : (unit === 10 ? 1 : 0);
            if (multiplier === 0 && unit !== 10) return null;
            section += multiplier * unit;
            currentDigit = null;
            lastUnit = unit;
            sawZeroAfterUnit = false;
        } else if (ch === '萬') {
            if (currentDigit !== null) {
                section += currentDigit;
                currentDigit = null;
            }
            if (section === 0) section = 1;
            total += section * 10000;
            section = 0;
            lastUnit = 10000;
            sawZeroAfterUnit = false;
        } else {
            return null;
        }
    }

    if (currentDigit !== null) {
        // Colloquial shorthand: "兩百五" -> 250, "一千五" -> 1500, "一萬五" -> 15000
        if (!sawZeroAfterUnit && lastUnit >= 100) {
            const shorthandMultiplier = lastUnit / 10;
            if (lastUnit === 10000) {
                total += currentDigit * shorthandMultiplier;
            } else {
                section += currentDigit * shorthandMultiplier;
            }
        } else {
            section += currentDigit;
        }
    }

    return String(total + section);
};

export const parseChineseNumberString = (expr: string): string | null => {
    if (!expr) return null;
    const parts = expr.split('點');
    if (parts.length > 2) return null;

    const intStr = parseChineseInteger(parts[0]);
    if (intStr === null) return null;

    if (parts.length === 1) return intStr;

    const fracRaw = parts[1];
    if (!fracRaw) return null;
    let fracStr = '';
    for (const ch of fracRaw) {
        const val = CHINESE_DIGIT_MAP[ch];
        if (val === undefined) return null;
        fracStr += String(val);
    }
    return `${intStr}.${fracStr}`;
};

/**
 * Normalizes general free-text input (especially from mobile voice-to-text):
 * - Converts full-width digits/letters/spaces to half-width
 * - Collapses redundant whitespace and removes extra spaces around Chinese punctuation
 * - Trims leading/trailing whitespace
 * Preserves Chinese words and place names (e.g. "三民區十全一路") untouched.
 */
export const normalizeVoiceText = (raw: string): string => {
    if (!raw) return '';
    return toHalfWidthBasic(raw)
        .replace(/[ \t\r\n]+/g, ' ')
        .replace(/\s*([，。、；：（）「」『』！？／])\s*/g, '$1')
        .trim();
};

/**
 * Normalizes numeric / measurement input (e.g. UnitInput, lottery months, land numbers):
 * - Runs normalizeVoiceText (trims whitespace, converts full-width digits/dots/hyphens)
 * - Converts spoken Chinese numbers (e.g. "三點五" -> "3.5", "兩百五" -> "250", "兩千" -> "2000")
 * - Fixes stray spaces around decimal dots and between numbers and units
 */
export const normalizeVoiceNumeric = (raw: string): string => {
    if (!raw) return '';
    let cleaned = normalizeVoiceText(raw);
    if (!cleaned) return '';

    // Voice keyboards sometimes insert "。" instead of "." between numbers
    cleaned = cleaned.replace(/(\d)。(\d)/g, '$1.$2');

    // Convert spoken Chinese number tokens into Arabic numerals
    cleaned = cleaned.replace(CHINESE_NUM_REGEX, (match) => {
        const parsed = parseChineseNumberString(match);
        return parsed !== null ? parsed : match;
    });

    // Clean stray spaces around decimal points or between numbers and common measurement units
    cleaned = cleaned
        .replace(/(\d)\s*\.\s*(\d)/g, '$1.$2')
        .replace(/(\d)\s+(m|cm|kg|t|米|公尺|公分|公斤|噸|坪|樓|年|個月|號)\b/gi, '$1$2')
        .trim();

    return cleaned;
};
