import { SurveyData } from '../types';
import { CURRENT_SCHEMA_VERSION, createInitialState } from '../constants';

export { CURRENT_SCHEMA_VERSION };

export const LEGACY_ELEC_MAP: Record<string, string> = {
    '無電力(需自行申請)': '無電力（需自行申請）',
    '無電力(尚未申請)': '無電力（尚未申請）',
    '一般用電(單相 110V／220V，僅供照明冷氣)': '一般用電（單相 110V／220V，僅供照明冷氣）',
    '一般用電(單相 110V/220V，僅供照明冷氣)': '一般用電（單相 110V／220V，僅供照明冷氣）',
    '動力用電(三相電)': '動力用電（三相電）',
    '動力用電(三相 220V／380V，供機械設備)': '動力用電（三相 220V／380V，供機械設備）',
    '動力用電(三相 220V/380V，供機械設備)': '動力用電（三相 220V／380V，供機械設備）',
    '高壓／特高壓用電(需自設變電站)': '高壓／特高壓用電（需自設變電站）',
    '高壓/特高壓用電(需自設變電站)': '高壓／特高壓用電（需自設變電站）',
    '現場無法判斷 (需詳閱電費單)': '現場無法判斷（需詳閱電費單）',
    '現場無法判斷(需詳閱電費單)': '現場無法判斷（需詳閱電費單）',
};

export const LEGACY_ELEC_CAPACITY_MAP: Record<string, string> = {
    '一般用電(無契約容量)': '一般用電（無契約容量）',
    '99馬力(HP)以下(無須設置配電室)': '99馬力（HP）以下（無須設置配電室）',
    '100馬力(HP)以上(可能需設置高壓變電站)': '100馬力（HP）以上（可能需設置高壓變電站）',
    '現場無法判斷 (需詳閱電費單)': '現場無法判斷（需詳閱電費單）',
    '現場無法判斷(需詳閱電費單)': '現場無法判斷（需詳閱電費單）',
};

export const LEGACY_GAS_MAP: Record<string, string> = {
    '一般瓦斯 (如桶裝瓦斯、天然瓦斯)': '一般瓦斯（如桶裝瓦斯、天然瓦斯）',
    '工業用氣 (如大容量儲氣槽)': '工業用氣（如大容量儲氣槽）',
};

export const LEGACY_Q6_MAP: Record<string, string> = {
    '相符 (無明顯差異)': '實測相符',
    '不符 (有明顯差異)': '實測不符',
    '無法測量／其他': '無法測量',
    '無法測量／現況說明': '無法測量',
};

/**
 * Normalizes legacy option strings and field formats in-place on a shallow-cloned record.
 * Shared by both draft/case migration (load time) and preview normalization (render time).
 */
export const normalizeLegacySurveyValues = <T extends Record<string, any>>(input: T): T => {
    const out: Record<string, any> = { ...input };

    if (out.q2_hasOccupancy === '疑似') out.q2_hasOccupancy = '待查證';
    if (out.q2_other_occupancy === '疑似') out.q2_other_occupancy = '待查證';
    if (out.q5_hasTilt === '疑似') out.q5_hasTilt = '待查證';

    if (typeof out.q6_hasIssue === 'string' && LEGACY_Q6_MAP[out.q6_hasIssue]) {
        out.q6_hasIssue = LEGACY_Q6_MAP[out.q6_hasIssue];
    }

    if (
        out.q3_leakType === '全屋天花板包覆' ||
        out.q3_leakType === '全屋天花板包覆 (無法檢查)'
    ) {
        out.q3_leakType = '全屋天花板包覆（無法檢查）';
    }

    if (out.land_q1_elec_detail === '共用電錶') out.land_q1_elec_detail = '共有電錶';
    if (out.land_q1_elec_meter === '共用電錶') out.land_q1_elec_meter = '共有電錶';
    if (out.land_q1_water_tap_detail === '共用水錶') out.land_q1_water_tap_detail = '共有水錶';

    if (out.land_q7_build_unreg_ownership === '擁有稅籍(有稅籍證明)') {
        out.land_q7_build_unreg_ownership = '擁有稅籍（有稅籍證明）';
    }

    if (typeof out.land_q1_elec === 'string' && LEGACY_ELEC_MAP[out.land_q1_elec]) {
        out.land_q1_elec = LEGACY_ELEC_MAP[out.land_q1_elec];
    }
    if (typeof out.land_q1_elec_capacity === 'string' && LEGACY_ELEC_CAPACITY_MAP[out.land_q1_elec_capacity]) {
        out.land_q1_elec_capacity = LEGACY_ELEC_CAPACITY_MAP[out.land_q1_elec_capacity];
    }
    if (typeof out.land_q1_gas === 'string' && LEGACY_GAS_MAP[out.land_q1_gas]) {
        out.land_q1_gas = LEGACY_GAS_MAP[out.land_q1_gas];
    }

    if (out.land_q7_solar === '無') out.land_q7_solar = '無設置';
    if (out.water_booster === '無') out.water_booster = '無設置';
    if (out.water_booster === '有') out.water_booster = '有設置';
    if (out.land_water_booster === '無') out.land_water_booster = '無設置';
    if (out.land_water_booster === '有') out.land_water_booster = '有設置';

    if (typeof out.q10_carLotteryMonth === 'string' && out.q10_carLotteryMonth) {
        out.q10_carLotteryMonth = out.q10_carLotteryMonth
            .replace(/(個月|月)$/, '')
            .trim();
    }

    return out as T;
};

/**
 * Centralized schema migration layer for drafts and saved cases (localStorage & Firestore).
 * Safely upgrades v1 (unversioned) and older records to CURRENT_SCHEMA_VERSION while
 * filling in any newly added fields from createInitialState().
 */
export const migrateSurveyData = (raw: Partial<SurveyData> | null | undefined): SurveyData => {
    const base = createInitialState();
    if (!raw || typeof raw !== 'object') {
        return base;
    }

    const merged: Record<string, any> = { ...base, ...raw };

    // Ensure array fields always remain valid arrays (guards against legacy string/null values)
    for (const key of Object.keys(base) as (keyof SurveyData)[]) {
        if (Array.isArray(base[key]) && !Array.isArray(merged[key])) {
            merged[key] = typeof merged[key] === 'string' && merged[key].trim()
                ? [merged[key].trim()]
                : [];
        }
    }

    const normalized = normalizeLegacySurveyValues(merged);
    normalized.schemaVersion = CURRENT_SCHEMA_VERSION;

    return normalized as SurveyData;
};
