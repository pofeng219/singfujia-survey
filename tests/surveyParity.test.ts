import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { SurveyData, SurveyType } from '../types';
import {
    CURRENT_SCHEMA_VERSION,
    createInitialState,
    HOUSE_PROPERTY_TYPE_OPTIONS,
    LAND_PROPERTY_TYPE_OPTIONS,
    FACTORY_PROPERTY_TYPE_OPTIONS,
    EXT_LIST,
    LEAK_LOCATIONS,
    STRUCTURAL_ISSUES,
    UTILITY_ISSUES,
    FACILITY_OPTIONS,
    FACILITIES_GROUP_A,
    FACILITIES_LAND_BASE,
    FACILITIES_LAND_FARM_EXTRA,
    FACILITIES_LAND_BUILD_IND_EXTRA,
    ACCESS_SUB_OPTIONS,
    ACCESS_SUB_OPTIONS_FACTORY,
    ACCESS_SUB_OPTIONS_LAND,
    ACCESS_SUB_OPTIONS_PARKING,
    PARK_TYPES,
    CAR_USAGE_OPTS,
    Q11_OPTS,
    WATER_BOOSTER_ITEMS_A,
    WATER_BOOSTER_ITEMS_B,
    LAND_WATER_BOOSTER_ITEMS,
    GAS_SUPPLY_OPTIONS,
    BUILDING_LINE_OPTIONS,
    DRAINAGE_OPTIONS,
    PROTECTION_OPTS_PUBLIC,
    PROTECTION_OPTS_PRIVATE,
    FACTORY_FLOOR_OPTS,
    FACTORY_FIRE_OPTS,
    FACTORY_WASTE_OPTS,
    FACTORY_DOCK_OPTS,
    FACTORY_TRUCK_OPTS,
    STAIR_ISSUES,
    ENV_CATEGORIES,
    RESISTANCE_FACILITIES_OPTIONS,
} from '../constants';
import { InterfaceContext } from '../components/InterfaceContext';
import { Step1 } from '../components/steps/Step1';
import { Step2 } from '../components/steps/Step2';
import { Step3 } from '../components/steps/Step3';
import { Step4 } from '../components/steps/Step4';
import { StepProps } from '../components/steps/StepShared';
import { SurveyPreview } from '../components/SurveyPreview';
import {
    formatAccessLandAddress,
    formatCentimeters,
    formatMeters,
    normalizePreviewData,
} from '../components/preview/PreviewShared';
import { getSectionErrorIds, validateForm } from '../utils/validators';
import { migrateSurveyData } from '../utils/surveyMigration';
import {
    DRAFT_PROMPT_MAX_AGE_MS,
    isDataDirty,
    shouldPromptDraftRecovery,
} from '../hooks/useSurveyDrafts';
import { buildGoogleMapsSearchUrl } from '../components/sections/EnvironmentSection';
import {
    computeDailyVersionFromTimestamps,
    computeNextDailyVersion,
    formatSystemLastUpdated,
    formatVersionTag,
} from '../utils/dailyVersion';

// ---------------------------------------------------------------------------
// Shared Test Helpers
// ---------------------------------------------------------------------------

const noop = () => {};

const makeParkingLogic = (data: SurveyData, type: SurveyType) => {
    const isNoParking = data.q10_noParking === true;
    const isOtherPt = data.q10_hasParkTypeOther === true;
    const pts = data.q10_parkTypes || [];
    const hasCarMethod = pts.length > 0 || isOtherPt;
    const isFactoryType = type === 'factory';
    const isPlaneType =
        pts.includes('坡道平面') ||
        pts.includes('一樓平面') ||
        pts.includes('法定空地／自家門前');
    const isVacantLand = pts.includes('法定空地／自家門前');

    return {
        isNoParking,
        disableCarMethod: isNoParking,
        disableNumber: isNoParking || isOtherPt || !hasCarMethod,
        disableCarUsage: isNoParking || isOtherPt || !hasCarMethod,
        disableDim: isNoParking || isOtherPt || !hasCarMethod || isVacantLand,
        disableWeight:
            isNoParking ||
            isOtherPt ||
            !hasCarMethod ||
            isPlaneType ||
            isFactoryType ||
            data.q10_measureType === '無法測量也無相關資訊',
        disableHeight: isNoParking || isOtherPt || !hasCarMethod || isVacantLand,
        disableLane: isNoParking || !hasCarMethod,
        disableCharging: isNoParking,
        disableAbnormal: isNoParking,
        disableNote: isNoParking,
        allowMultiParkType: false,
        handleParkTypeToggle: noop,
    };
};

const makeStepProps = (data: SurveyData, type: SurveyType): StepProps => ({
    data,
    setData: noop,
    update: noop,
    toggleArr: noop,
    type,
    highlightedField: null,
    themeText: 'text-sky-700',
    themeBorder: 'border-sky-300',
    parkingLogic: makeParkingLogic(data, type),
    sectionErrorIds: getSectionErrorIds(data, type),
});

const renderAllStepsHtml = (data: SurveyData, type: SurveyType): string => {
    const props = makeStepProps(data, type);
    const element = React.createElement(
        InterfaceContext.Provider,
        { value: 'friendly' },
        React.createElement(
            React.Fragment,
            null,
            React.createElement(Step1, props),
            React.createElement(Step2, props),
            React.createElement(Step3, props),
            type !== 'parking' ? React.createElement(Step4, props) : null
        )
    );
    return renderToStaticMarkup(element);
};

const renderPreviewA4Html = (
    data: SurveyData,
    type: SurveyType,
    mode: 'friendly' | 'standard' = 'friendly'
): string => {
    const ref1: React.RefObject<HTMLDivElement | null> = { current: null };
    const ref2: React.RefObject<HTMLDivElement | null> = { current: null };
    const element = React.createElement(
        InterfaceContext.Provider,
        { value: mode },
        React.createElement(SurveyPreview, {
            data,
            type,
            exporting: true,
            previewScale: 1,
            previewPage: 1,
            setPreviewPage: noop,
            page1Ref: ref1,
            page2Ref: ref2,
        })
    );
    const fullHtml = renderToStaticMarkup(element);
    const a4Idx = fullHtml.indexOf('<div class="a4-page relative"');
    return a4Idx >= 0 ? fullHtml.slice(a4Idx) : fullHtml;
};

const decodeHtmlEntities = (s: string): string =>
    s
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#x27;/g, "'");

const stripTags = (html: string): string =>
    decodeHtmlEntities(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());

/** Extract numbered survey question titles rendered in Form steps (excluding signature card, which Preview renders in Footer) */
const extractFormSectionTitles = (html: string): string[] => {
    const titles: string[] = [];
    const regex = /<p class="[^"]*font-black text-left leading-tight tracking-tight[^"]*">([\s\S]*?)<\/p>/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(html)) !== null) {
        const text = stripTags(match[1]);
        if (/^\d+\.\s/.test(text) && !text.includes('調查人員簽章')) {
            titles.push(text);
        }
    }
    return titles;
};

/** Extract numbered SectionHeader titles rendered in A4 Preview */
const extractPreviewSectionHeaders = (a4Html: string): string[] => {
    const headers: string[] = [];
    const regex = /<span class="font-bold text-slate-800 [^"]*tracking-widest[^"]*">([\s\S]*?)<\/span>/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(a4Html)) !== null) {
        const text = stripTags(match[1]);
        if (/^\d+\.\s/.test(text)) {
            headers.push(text);
        }
    }
    return headers;
};

/** Parse every SurveySection card's rendered status lamp from step HTML */
const extractSectionStatuses = (html: string): Array<{ id: string; status: 'complete' | 'incomplete' | 'neutral' }> => {
    const results: Array<{ id: string; status: 'complete' | 'incomplete' | 'neutral' }> = [];
    const regex = /<div id="(section-[^"]+)" class="warm-card ([^"]+)">/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(html)) !== null) {
        const id = match[1];
        const cls = match[2];
        const status = cls.includes('bg-[#ECFDF5]')
            ? 'complete'
            : cls.includes('bg-[#FFF1F2]')
              ? 'incomplete'
              : 'neutral';
        results.push({ id, status });
    }
    return results;
};

// ---------------------------------------------------------------------------
// Valid Complete Data Builders (One per Survey Category)
// ---------------------------------------------------------------------------

const makeValidBase = (propertyType: string): SurveyData => ({
    ...createInitialState(),
    caseName: '幸福示範案',
    storeName: '幸福台南店',
    agentName: '王小明',
    address: '台南市東區中華東路一段88號',
    propertyType,
    access: '可進入',
});

const makeValidParkingPart = (): Partial<SurveyData> => ({
    q10_noParking: false,
    q10_motoUsage: ['固定位置使用'],
    q10_parkTypes: ['坡道平面'],
    q10_parkingNumberType: 'number',
    q10_parkingNumberVal: 'B1-12',
    q10_carUsage: ['固定位置使用'],
    q10_measureType: '實際測量',
    q10_dimL: '5.5',
    q10_dimW: '2.5',
    q10_dimH: '2.1',
    q10_entryHeight: '2.1',
    q10_laneSection: '仁愛',
    q10_laneSubSection: '一',
    q10_laneNumber: '123',
    q10_charging: '無',
    q11_hasIssue: '否',
    q12_hasNote: '否',
});

const makeValidHouseData = (propertyType = '透天／別墅／獨棟店面'): SurveyData => ({
    ...makeValidBase(propertyType),
    q1_hasExt: '否',
    q2_hasOccupancy: '否',
    q2_other_occupancy: '否',
    q6_hasIssue: '實測相符',
    q3_hasLeak: '否',
    q3_repairHistory: '無修繕紀錄',
    q4_hasIssue: '否',
    q5_hasTilt: '否',
    q7_gasType: GAS_SUPPLY_OPTIONS[0],
    house_solar_status: '無設置',
    water_booster: '無設置',
    q7_hasIssue: '否',
    publicFacilities: '有',
    q8_stairIssue: '否',
    q9_hasIssue: '否',
    ...makeValidParkingPart(),
    q14_access: '通行順暢',
    q14_ownership: '公有',
    q14_protection: '現狀通行',
    q14_roadWidth: '8',
    q14_section: '仁愛',
    q14_number: '100',
    q16_noFacilities: true,
    q16_2_noFacilities: true,
    q17_homicide: '無',
    q17_issue: '否',
});

const makeValidLandData = (propertyType = '建地'): SurveyData => ({
    ...makeValidBase(propertyType),
    land_q1_elec: '否',
    land_q1_water: '否',
    land_q1_other_new: '否',
    land_q3_survey: '否',
    land_q3_dispute: '否',
    land_q4_expro: '否',
    land_q4_resurvey: '否',
    land_q5_encroached: '否',
    land_q5_encroaching: '否',
    land_q6_limit: '否',
    land_q7_user: '空地／無使用',
    land_q7_crops: '無農作物／植栽',
    land_q7_build: '無建築物／工作物',
    land_q7_solar: '無設置',
    land_water_booster: '無設置',
    land_q7_fire_setback: '符合法規',
    land_q7_road_opened: '已開闢',
    land_q7_facilities: '否',
    land_q2_access: '通行順暢',
    land_q2_owner: '公有',
    land_q2_protection: '現狀通行',
    land_q2_material: '柏油',
    land_q2_roadWidth: '10',
    land_q2_buildingLine: '已核定',
    land_q2_ditch: DRAINAGE_OPTIONS[0],
    land_q2_access_section: '安平',
    land_q2_access_number: '200',
    soil_q1_status: '無',
    q16_noFacilities: true,
    q16_2_noFacilities: true,
    land_q8_special: '否',
});

const makeValidFactoryData = (propertyType = '獨棟自建廠房'): SurveyData => ({
    ...makeValidBase(propertyType),
    q1_hasExt: '否',
    q2_hasOccupancy: '否',
    q2_other_occupancy: '否',
    q6_hasIssue: '實測相符',
    q3_hasLeak: '否',
    q3_repairHistory: '無修繕紀錄',
    q4_hasIssue: '否',
    q5_hasTilt: '否',
    factory_height: '9',
    factory_width: '20',
    factory_depth: '30',
    factory_floor_height: '4.5',
    factory_floor_condition: ['一般水泥'],
    factory_fire_inspection: '有',
    factory_fire_safety: ['滅火器'],
    land_q1_elec: '無電力（尚未申請）',
    land_q1_water: '否',
    land_q1_gas: '無瓦斯',
    house_solar_status: '無設置',
    water_booster: '無設置',
    land_q1_other_new: '否',
    factory_elevator: '無',
    factory_crane: '無',
    factory_waste: '無',
    factory_loading_dock: '無',
    factory_truck_access: '40呎貨櫃車',
    factory_parking_desc: '廠區前庭可停放6部小客車',
    ...makeValidParkingPart(),
    q9_hasIssue: '否',
    land_q2_access: '通行順暢',
    land_q2_owner: '公有',
    land_q2_protection: '現狀通行',
    land_q2_roadWidth: '12',
    land_q2_access_section: '永康',
    land_q2_access_number: '88',
    land_q3_survey: '否',
    land_q3_dispute: '否',
    land_q4_expro: '否',
    land_q4_resurvey: '否',
    soil_q1_status: '無',
    q16_noFacilities: true,
    q16_2_noFacilities: true,
    q17_homicide: '無',
    q17_issue: '否',
});

const makeValidParkingData = (): SurveyData => ({
    ...makeValidBase(''),
    ...makeValidParkingPart(),
    q16_noFacilities: true,
    q16_2_noFacilities: true,
    q17_issue: '否',
});

// ---------------------------------------------------------------------------
// 1. 4 Categories x 15 Property Types: Titles, Numbering & DOM Anchor Coverage
// ---------------------------------------------------------------------------

describe('1. 4 類別 × 15 型態：題號、標題與錯誤跳轉錨點一致性', () => {
    const all15Combinations: Array<{ type: SurveyType; propertyType: string; label: string }> = [
        ...HOUSE_PROPERTY_TYPE_OPTIONS.map((pt) => ({
            type: 'house' as const,
            propertyType: pt,
            label: `成屋 / ${pt}`,
        })),
        ...LAND_PROPERTY_TYPE_OPTIONS.map((pt) => ({
            type: 'land' as const,
            propertyType: pt,
            label: `土地 / ${pt}`,
        })),
        ...FACTORY_PROPERTY_TYPE_OPTIONS.map((pt) => ({
            type: 'factory' as const,
            propertyType: pt,
            label: `廠房 / ${pt}`,
        })),
        { type: 'parking' as const, propertyType: '', label: '車位 / 獨立車位' },
    ];

    it('應完整涵蓋 4 類別共 15 種物件型態組合', () => {
        expect(all15Combinations).toHaveLength(15);
    });

    for (const combo of all15Combinations) {
        it(`[${combo.label}] 填寫畫面題號與標題應與 A4 預覽表單 100% 一致`, () => {
            const data: SurveyData = {
                ...createInitialState(),
                propertyType: combo.propertyType,
            };
            const formHtml = renderAllStepsHtml(data, combo.type);
            const previewA4Html = renderPreviewA4Html(data, combo.type);

            const formTitles = extractFormSectionTitles(formHtml);
            const previewHeaders = extractPreviewSectionHeaders(previewA4Html);

            expect(formTitles.length).toBeGreaterThan(0);
            expect(previewHeaders).toEqual(formTitles);
        });

        it(`[${combo.label}] validateForm() 所有錯誤錨點 ID 均應存在於填寫畫面 DOM 中`, () => {
            const emptyData: SurveyData = {
                ...createInitialState(),
                propertyType: combo.propertyType,
            };
            const formHtml = renderAllStepsHtml(emptyData, combo.type);
            const errors = validateForm(emptyData, combo.type);
            const uniqueIds = Array.from(new Set(errors.map((e) => e.id)));

            expect(uniqueIds.length).toBeGreaterThan(0);
            for (const id of uniqueIds) {
                expect(formHtml).toContain(`id="${id}"`);
            }
        });
    }
});

// ---------------------------------------------------------------------------
// 2. Verbatim Option Parity (Form Options -> A4 Preview Text)
// ---------------------------------------------------------------------------

describe('2. 全類別選項逐字同步一致（填寫端 → 預覽端）', () => {
    it('成屋（Group A 與 Group B）：所有選項文字皆應逐字呈現於 A4 預覽', () => {
        const houseGroupA: SurveyData = {
            ...makeValidHouseData('透天／別墅／獨棟店面'),
            access: '不可進入',
            accessType: [...ACCESS_SUB_OPTIONS],
            accessOther: '屋主出國',
            q1_hasExt: '是',
            q1_items: [...EXT_LIST],
            q3_hasLeak: '是',
            q3_leakType: '滲漏水與壁癌',
            q3_locations: [...LEAK_LOCATIONS],
            q4_hasIssue: '是',
            q4_items: [...STRUCTURAL_ISSUES],
            water_booster: '有設置',
            water_booster_items: [...WATER_BOOSTER_ITEMS_A],
            q7_hasIssue: '是',
            q7_items: [...UTILITY_ISSUES],
            q8_stairIssue: '是',
            q8_stairItems: [...STAIR_ISSUES],
            q9_hasIssue: '是',
            q9_items: [...FACILITIES_GROUP_A],
            q10_parkTypes: [...PARK_TYPES],
            q10_carUsage: [...CAR_USAGE_OPTS],
            q11_hasIssue: '是',
            q11_items: [...Q11_OPTS],
            q16_noFacilities: false,
            q16_items: ENV_CATEGORIES.flatMap((c) => c.items),
            q16_2_noFacilities: false,
            q16_2_items: [...RESISTANCE_FACILITIES_OPTIONS],
        };

        const previewA = stripTags(renderPreviewA4Html(houseGroupA, 'house'));

        const expectedGroupA = [
            ...ACCESS_SUB_OPTIONS.filter((o) => o !== '其他未列項目'),
            ...EXT_LIST,
            ...LEAK_LOCATIONS,
            ...STRUCTURAL_ISSUES,
            ...WATER_BOOSTER_ITEMS_A,
            ...UTILITY_ISSUES,
            ...STAIR_ISSUES,
            ...FACILITIES_GROUP_A,
            ...PARK_TYPES,
            ...CAR_USAGE_OPTS,
            ...Q11_OPTS,
            ...ENV_CATEGORIES.flatMap((c) => c.items),
            ...RESISTANCE_FACILITIES_OPTIONS,
        ];
        for (const opt of expectedGroupA) {
            expect(previewA).toContain(opt);
        }

        // Check every GAS_SUPPLY_OPTIONS verbatim
        for (const gas of GAS_SUPPLY_OPTIONS) {
            const html = stripTags(
                renderPreviewA4Html({ ...makeValidHouseData(), q7_gasType: gas }, 'house')
            );
            expect(html).toContain(gas);
        }

        // Check Group B options (FACILITY_OPTIONS + WATER_BOOSTER_ITEMS_B)
        const houseGroupB: SurveyData = {
            ...makeValidHouseData('大樓（10樓以上有電梯）'),
            q9_hasIssue: '是',
            q9_items: [...FACILITY_OPTIONS],
            q9_solar_maintenance: '管委會維護',
            q9_water_booster_items: [...WATER_BOOSTER_ITEMS_B],
        };
        const previewB = stripTags(renderPreviewA4Html(houseGroupB, 'house'));
        for (const opt of [...FACILITY_OPTIONS, ...WATER_BOOSTER_ITEMS_B]) {
            expect(previewB).toContain(opt);
        }
    });

    it('土地（農地、建地、工業地）：所有選項文字皆應逐字呈現於 A4 預覽', () => {
        const landFarm: SurveyData = {
            ...makeValidLandData('農地'),
            access: '不可進入',
            accessType: [...ACCESS_SUB_OPTIONS_LAND],
            accessOther: '山路坍方',
            land_water_booster: '有設置',
            land_water_booster_items: [...LAND_WATER_BOOSTER_ITEMS],
            land_q7_facilities: '是',
            land_q7_facilities_items: [
                ...FACILITIES_LAND_BASE,
                ...FACILITIES_LAND_FARM_EXTRA,
                ...FACILITIES_LAND_BUILD_IND_EXTRA,
            ],
        };
        const previewLand = stripTags(renderPreviewA4Html(landFarm, 'land'));

        for (const opt of [
            ...ACCESS_SUB_OPTIONS_LAND.filter((o) => o !== '其他未列項目'),
            ...LAND_WATER_BOOSTER_ITEMS,
            ...FACILITIES_LAND_BASE,
            ...FACILITIES_LAND_FARM_EXTRA,
            ...FACILITIES_LAND_BUILD_IND_EXTRA,
        ]) {
            expect(previewLand).toContain(opt);
        }

        for (const bl of BUILDING_LINE_OPTIONS) {
            const html = stripTags(
                renderPreviewA4Html(
                    {
                        ...makeValidLandData('建地'),
                        land_q2_buildingLine: bl,
                        land_q2_buildingLine_other: '申請中',
                    },
                    'land'
                )
            );
            expect(html).toContain(bl === '其他未列項目' ? '其他未列項目：申請中' : bl);
        }

        for (const drain of DRAINAGE_OPTIONS) {
            const html = stripTags(
                renderPreviewA4Html({ ...makeValidLandData('建地'), land_q2_ditch: drain }, 'land')
            );
            expect(html).toContain(drain);
        }

        for (const pub of PROTECTION_OPTS_PUBLIC) {
            const html = stripTags(
                renderPreviewA4Html(
                    { ...makeValidLandData('建地'), land_q2_owner: '公有', land_q2_protection: pub },
                    'land'
                )
            );
            expect(html).toContain(pub);
        }

        for (const priv of PROTECTION_OPTS_PRIVATE) {
            const html = stripTags(
                renderPreviewA4Html(
                    {
                        ...makeValidLandData('建地'),
                        land_q2_owner: '私人',
                        land_q2_protection: priv,
                        land_q2_protectionDesc: '已留存佐證',
                    },
                    'land'
                )
            );
            expect(html).toContain(priv);
        }
    });

    it('廠房與獨立車位：專屬選項文字皆應逐字呈現於 A4 預覽', () => {
        const factoryData: SurveyData = {
            ...makeValidFactoryData('獨棟自建廠房'),
            access: '不可進入',
            accessType: [...ACCESS_SUB_OPTIONS_FACTORY],
            accessOther: '警衛管制',
            factory_floor_condition: [...FACTORY_FLOOR_OPTS],
            factory_floor_condition_other: '防靜電地板',
            factory_fire_safety: [...FACTORY_FIRE_OPTS],
        };
        const previewFactory = stripTags(renderPreviewA4Html(factoryData, 'factory'));

        for (const opt of [
            ...ACCESS_SUB_OPTIONS_FACTORY.filter((o) => o !== '其他未列項目'),
            ...FACTORY_FLOOR_OPTS.filter((o) => o !== '其他未列項目'),
            ...FACTORY_FIRE_OPTS,
        ]) {
            expect(previewFactory).toContain(opt);
        }

        for (const dock of FACTORY_DOCK_OPTS) {
            const html = stripTags(
                renderPreviewA4Html(
                    { ...makeValidFactoryData(), factory_loading_dock: dock },
                    'factory'
                )
            );
            expect(html).toContain(dock);
        }

        for (const truck of FACTORY_TRUCK_OPTS) {
            const html = stripTags(
                renderPreviewA4Html(
                    { ...makeValidFactoryData(), factory_truck_access: truck },
                    'factory'
                )
            );
            expect(html).toContain(truck);
        }

        for (const waste of FACTORY_WASTE_OPTS) {
            const html = stripTags(
                renderPreviewA4Html(
                    {
                        ...makeValidFactoryData(),
                        factory_waste: waste,
                        factory_waste_has_detail: '合法納管',
                        factory_waste_desc: '委外清運',
                    },
                    'factory'
                )
            );
            if (waste === '其他未列項目') {
                expect(html).toContain('委外清運');
            } else {
                expect(html).toContain(waste);
            }
        }

        const parkingData: SurveyData = {
            ...makeValidParkingData(),
            access: '不可進入',
            accessType: [...ACCESS_SUB_OPTIONS_PARKING],
            accessOther: '機械維修中',
        };
        const previewParking = stripTags(renderPreviewA4Html(parkingData, 'parking'));
        expect(previewParking).toContain('塔式車位');
        expect(previewParking).toContain('機械維修中');
    });
});

// ---------------------------------------------------------------------------
// 3. Free-Text Canary Sync & Whitespace-Only Guard
// ---------------------------------------------------------------------------

describe('3. 自由輸入文字同步與純空白防呆檢查', () => {
    it('自由填寫說明文字應完整同步顯示於預覽頁面', () => {
        const canary = 'CANARY_現場確認紀錄_2026';
        const data: SurveyData = {
            ...makeValidHouseData(),
            q1_hasExt: '是',
            q1_hasOther: true,
            q1_other: `${canary}_Q1`,
            q12_hasNote: '是',
            q12_note: `${canary}_Q12`,
            q17_issue: '是',
            q17_desc: `${canary}_Q17`,
        };
        const preview = stripTags(renderPreviewA4Html(data, 'house'));
        expect(preview).toContain(`${canary}_Q1`);
        expect(preview).toContain(`${canary}_Q12`);
        expect(preview).toContain(`${canary}_Q17`);
    });

    it('僅輸入空白字元不應通過驗證，且預覽不可出現懸空冒號', () => {
        const wsData: SurveyData = {
            ...makeValidHouseData(),
            caseName: '   ',
            q12_hasNote: '是',
            q12_note: '   ',
            q17_issue: '是',
            q17_desc: '   ',
            q17_homicide: '有',
            q17_homicide_desc: '   ',
        };
        const errorIds = getSectionErrorIds(wsData, 'house');
        expect(errorIds.has('field-caseName')).toBe(true);
        expect(errorIds.has('section-house-parking-main')).toBe(true);
        expect(errorIds.has('section-q17')).toBe(true);

        const preview = stripTags(renderPreviewA4Html(wsData, 'house'));
        expect(preview).not.toContain('有： ');
        expect(preview).not.toContain('有：');
    });
});

// ---------------------------------------------------------------------------
// 4. Unit-Duplication Guards
// ---------------------------------------------------------------------------

describe('4. 單位防重複保護（m / 米 / 公分 / kg / 段 / 小段 / 號 / 個月）', () => {
    it('格式化工具函式在輸入已含單位時不應重複附加單位', () => {
        expect(formatMeters('12')).toBe('12m');
        expect(formatMeters('12m')).toBe('12m');
        expect(formatMeters('12M')).toBe('12M');
        expect(formatMeters('12米')).toBe('12米');
        expect(formatMeters('12公尺')).toBe('12公尺');

        expect(formatCentimeters('210')).toBe('210公分');
        expect(formatCentimeters('210公分')).toBe('210公分');
        expect(formatCentimeters('210cm')).toBe('210cm');

        expect(formatAccessLandAddress('仁愛', '二', '123')).toBe('地號：仁愛段 二小段 123號');
        expect(formatAccessLandAddress('仁愛段', '二小段', '123號')).toBe(
            '地號：仁愛段 二小段 123號'
        );
    });

    it('預覽畫面面對使用者手打單位（12m、200公分、2000kg、仁愛段、6個月）應完全零重複單位', () => {
        const data: SurveyData = {
            ...makeValidHouseData(),
            q10_parkTypes: ['坡道機械'],
            q10_rampMechLoc: '上層',
            q10_carUsage: ['須固定抽籤'],
            q10_carLotteryMonth: '6個月',
            q10_dimL: '5.5m',
            q10_dimW: '2.5米',
            q10_dimH: '1.8公尺',
            q10_mechWeight: '2000kg',
            q10_entryHeight: '210公分',
            q10_laneSection: '仁愛段',
            q10_laneSubSection: '二小段',
            q10_laneNumber: '123號',
            q14_roadWidth: '8米',
            q14_section: '成功段',
            q14_subSection: '三小段',
            q14_number: '456號',
        };

        const preview = stripTags(renderPreviewA4Html(data, 'house'));
        expect(preview).not.toMatch(/mm(?!\w)/);
        expect(preview).not.toContain('米m');
        expect(preview).not.toContain('公尺m');
        expect(preview).not.toContain('公分公分');
        expect(preview).not.toContain('kgkg');
        expect(preview).not.toContain('段段');
        expect(preview).not.toContain('小段小段');
        expect(preview).not.toContain('號號');
        expect(preview).not.toContain('個月個月');
        expect(preview).toContain('每6個月');
        expect(preview).toContain('2000kg');
        expect(preview).toContain('210公分');
    });
});

// ---------------------------------------------------------------------------
// 5. Single Source of Truth: Status Lamps === validateForm()
// ---------------------------------------------------------------------------

describe('5. 單一真相來源：每一題紅／綠完成燈與 validateForm() 100% 同步', () => {
    const scenarios: Array<{ label: string; type: SurveyType; validData: SurveyData }> = [
        { label: '成屋（Group A 透天）', type: 'house', validData: makeValidHouseData('透天／別墅／獨棟店面') },
        { label: '成屋（Group B 大樓）', type: 'house', validData: makeValidHouseData('大樓（10樓以上有電梯）') },
        { label: '土地（建地）', type: 'land', validData: makeValidLandData('建地') },
        { label: '土地（工業地）', type: 'land', validData: makeValidLandData('工業地') },
        { label: '土地（農地）', type: 'land', validData: makeValidLandData('農地') },
        { label: '廠房（獨棟自建廠房）', type: 'factory', validData: makeValidFactoryData('獨棟自建廠房') },
        { label: '廠房（立體化廠辦大樓）', type: 'factory', validData: makeValidFactoryData('立體化廠辦大樓') },
        { label: '獨立車位', type: 'parking', validData: makeValidParkingData() },
    ];

    for (const s of scenarios) {
        it(`[${s.label}] 空白表單時所有必填題目燈號皆為紅燈（incomplete）`, () => {
            const emptyData: SurveyData = {
                ...createInitialState(),
                propertyType: s.validData.propertyType,
            };
            const errorIds = getSectionErrorIds(emptyData, s.type);
            const html = renderAllStepsHtml(emptyData, s.type);
            const sections = extractSectionStatuses(html);

            expect(sections.length).toBeGreaterThan(0);
            for (const sec of sections) {
                if (sec.id === 'section-signature') {
                    expect(sec.status).toBe('neutral');
                    continue;
                }
                const expectedIncomplete =
                    sec.id === 'section-access'
                        ? errorIds.has('section-access') || errorIds.has('section-propertyType')
                        : errorIds.has(sec.id);
                expect(sec.status).toBe(expectedIncomplete ? 'incomplete' : 'complete');
            }
        });

        it(`[${s.label}] 完整填寫時 validateForm() 為 0 錯誤且所有必填題目燈號全轉綠燈（complete）`, () => {
            const errors = validateForm(s.validData, s.type);
            expect(errors).toEqual([]);

            const html = renderAllStepsHtml(s.validData, s.type);
            const sections = extractSectionStatuses(html);

            expect(sections.length).toBeGreaterThan(0);
            for (const sec of sections) {
                if (sec.id === 'section-signature') {
                    expect(sec.status).toBe('neutral');
                    continue;
                }
                expect(sec.status).toBe('complete');
            }
        });
    }

    it('僅缺單一細項（例如成屋漏選物件型態或漏填車位抽籤月數）時，僅該題紅燈且其餘皆綠燈', () => {
        const partialData: SurveyData = {
            ...makeValidHouseData('透天／別墅／獨棟店面'),
            propertyType: '',
            q10_carUsage: ['須固定抽籤'],
            q10_carLotteryMonth: '   ',
        };
        const errorIds = getSectionErrorIds(partialData, 'house');
        expect(errorIds.has('section-propertyType')).toBe(true);
        expect(errorIds.has('section-house-parking-main')).toBe(true);

        const sections = extractSectionStatuses(renderAllStepsHtml(partialData, 'house'));
        const byId = Object.fromEntries(sections.map((s) => [s.id, s.status]));

        expect(byId['section-access']).toBe('incomplete');
        expect(byId['section-house-parking-main']).toBe('incomplete');
        expect(byId['section-q1']).toBe('complete');
        expect(byId['section-q3']).toBe('complete');
        expect(byId['section-q14']).toBe('complete');
        expect(byId['section-q16']).toBe('complete');
        expect(byId['section-q17']).toBe('complete');
    });
});

// ---------------------------------------------------------------------------
// 6. Stale-Child Isolation in Preview
// ---------------------------------------------------------------------------

describe('6. 父選項改選後，子欄位殘留資料不得外洩至預覽表單', () => {
    it('成屋與土地改選「否／通行受限／無車位／無設施」後，舊子欄位文字不應出現在預覽中', () => {
        const houseStale: SurveyData = {
            ...makeValidHouseData(),
            q1_hasExt: '否',
            q1_items: ['頂樓增建'],
            q1_hasOther: true,
            q1_other: 'STALE_Q1_EXT',
            q3_hasLeak: '否',
            q3_locations: ['屋頂'],
            q3_other: 'STALE_Q3_LEAK',
            q10_noParking: true,
            q10_parkTypes: ['坡道平面'],
            q10_parkingNumberVal: 'STALE_PARK_B9',
            q14_access: '通行受限',
            q14_abnormalDesc: '鐵門阻擋',
            q14_ownership: '公有',
            q14_roadWidth: '99',
            q14_section: 'STALE_SECTION',
            q16_noFacilities: true,
            q16_items: ['機場'],
            q16_2_noFacilities: true,
            q16_2_items: ['屠宰場'],
        };

        const housePreview = stripTags(renderPreviewA4Html(houseStale, 'house'));
        expect(housePreview).not.toContain('STALE_Q1_EXT');
        expect(housePreview).not.toContain('STALE_Q3_LEAK');
        expect(housePreview).not.toContain('STALE_PARK_B9');
        expect(housePreview).not.toContain('STALE_SECTION');
        expect(housePreview).not.toContain('機場');
        expect(housePreview).not.toContain('屠宰場');
        expect(housePreview).toContain('鐵門阻擋');

        const landStale: SurveyData = {
            ...makeValidLandData('建地'),
            land_q2_access: '通行受限',
            land_q2_access_desc: '道路狹窄',
            land_q2_owner: '公有',
            land_q2_roadWidth: '88',
            land_q2_access_section: 'STALE_LAND_SEC',
        };
        const landPreview = stripTags(renderPreviewA4Html(landStale, 'land'));
        expect(landPreview).not.toContain('STALE_LAND_SEC');
        expect(landPreview).toContain('道路狹窄');
    });
});

// ---------------------------------------------------------------------------
// 7. Centralized schemaVersion Migration Layer & isDataDirty
// ---------------------------------------------------------------------------

describe('7. schemaVersion 集中遷移層（migrateSurveyData）與髒狀態偵測（isDataDirty）', () => {
    it('應將舊版無版本號草稿升級至最新 schemaVersion 並自動轉換所有舊版選項字眼與異常型別', () => {
        const legacyRaw = {
            caseName: '老草稿測試',
            q2_hasOccupancy: '疑似',
            q2_other_occupancy: '疑似',
            q5_hasTilt: '疑似',
            q6_hasIssue: '相符 (無明顯差異)',
            q3_leakType: '全屋天花板包覆',
            land_q1_elec: '動力用電(三相 220V/380V，供機械設備)',
            land_q1_elec_detail: '共用電錶',
            land_q1_elec_meter: '共用電錶',
            land_q1_elec_capacity: '99馬力(HP)以下(無須設置配電室)',
            land_q1_water_tap_detail: '共用水錶',
            land_q1_gas: '一般瓦斯 (如桶裝瓦斯、天然瓦斯)',
            land_q7_build_unreg_ownership: '擁有稅籍(有稅籍證明)',
            land_q7_solar: '無',
            water_booster: '有',
            land_water_booster: '無',
            q10_carLotteryMonth: '12個月',
            // Corrupted legacy string stored where string[] is expected
            land_q1_water_cat: '自來水' as unknown as string[],
            q1_items: null as unknown as string[],
        } as Partial<SurveyData>;

        const migrated = migrateSurveyData(legacyRaw);

        expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
        expect(migrated.caseName).toBe('老草稿測試');
        expect(migrated.q2_hasOccupancy).toBe('待查證');
        expect(migrated.q2_other_occupancy).toBe('待查證');
        expect(migrated.q5_hasTilt).toBe('待查證');
        expect(migrated.q6_hasIssue).toBe('實測相符');
        expect(migrated.q3_leakType).toBe('全屋天花板包覆（無法檢查）');
        expect(migrated.land_q1_elec).toBe('動力用電（三相 220V／380V，供機械設備）');
        expect(migrated.land_q1_elec_detail).toBe('共有電錶');
        expect(migrated.land_q1_elec_meter).toBe('共有電錶');
        expect(migrated.land_q1_elec_capacity).toBe('99馬力（HP）以下（無須設置配電室）');
        expect(migrated.land_q1_water_tap_detail).toBe('共有水錶');
        expect(migrated.land_q1_gas).toBe('一般瓦斯（如桶裝瓦斯、天然瓦斯）');
        expect(migrated.land_q7_build_unreg_ownership).toBe('擁有稅籍（有稅籍證明）');
        expect(migrated.land_q7_solar).toBe('無設置');
        expect(migrated.water_booster).toBe('有設置');
        expect(migrated.land_water_booster).toBe('無設置');
        expect(migrated.q10_carLotteryMonth).toBe('12');
        expect(migrated.land_q1_water_cat).toEqual(['自來水']);
        expect(migrated.q1_items).toEqual([]);

        // Also ensure normalizePreviewData shares the exact same normalization
        const normalizedForPreview = normalizePreviewData(legacyRaw as SurveyData);
        expect(normalizedForPreview.land_q1_elec).toBe(migrated.land_q1_elec);
        expect(normalizedForPreview.q10_carLotteryMonth).toBe('12');
    });

    it('isDataDirty 應忽略 fillDate 與 schemaVersion 差異，但偵測實質欄位異動', () => {
        const init = createInitialState();
        const sameWithDifferentMeta: SurveyData = {
            ...init,
            fillDate: '2020-01-01',
            schemaVersion: 1,
        };
        expect(isDataDirty(sameWithDifferentMeta, init)).toBe(false);

        const whitespaceOnly: SurveyData = {
            ...init,
            caseName: '   ',
            address: '  \t ',
            q1_items: ['   '],
        };
        expect(isDataDirty(whitespaceOnly, init)).toBe(false);

        const modified: SurveyData = {
            ...init,
            caseName: '新案名',
        };
        expect(isDataDirty(modified, init)).toBe(true);
    });

    it('shouldPromptDraftRecovery 應僅於 7 天內主動跳窗提示，超過 7 天或無時間戳時不主動打擾', () => {
        const now = new Date('2026-11-30T12:00:00+08:00').getTime();
        expect(shouldPromptDraftRecovery(now - 60_000, now)).toBe(true);
        expect(shouldPromptDraftRecovery(now - DRAFT_PROMPT_MAX_AGE_MS, now)).toBe(true);
        expect(shouldPromptDraftRecovery(now - DRAFT_PROMPT_MAX_AGE_MS - 1, now)).toBe(false);
        expect(shouldPromptDraftRecovery(0, now)).toBe(false);
        expect(shouldPromptDraftRecovery(Number.NaN, now)).toBe(false);
    });
});

// ---------------------------------------------------------------------------
// 8. EnvironmentSection Google Maps Quick-Open Button
// ---------------------------------------------------------------------------

describe('8. 環境設施區塊 Google 地圖快速查詢按鈕', () => {
    it('已填寫標的地址／坐落位置時，應渲染另開分頁的 Google 地圖連結並正確 URL 編碼', () => {
        const addr = '台南市東區中華東路一段88號';
        const expectedUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`;
        expect(buildGoogleMapsSearchUrl(addr)).toBe(expectedUrl);
        expect(buildGoogleMapsSearchUrl('   ')).toBe('');

        const houseHtml = decodeHtmlEntities(renderAllStepsHtml(makeValidHouseData(), 'house'));
        expect(houseHtml).toContain(`href="${expectedUrl}"`);
        expect(houseHtml).toContain('target="_blank"');
        expect(houseHtml).toContain('rel="noopener noreferrer"');
        expect(houseHtml).toContain('開啟 Google 地圖確認周邊 300 公尺設施');
        expect(houseHtml).toContain(`標的地址：${addr}`);

        const landHtml = decodeHtmlEntities(renderAllStepsHtml(makeValidLandData('建地'), 'land'));
        expect(landHtml).toContain(`href="${expectedUrl}"`);
        expect(landHtml).toContain(`坐落位置：${addr}`);

        const parkingHtml = decodeHtmlEntities(renderAllStepsHtml(makeValidParkingData(), 'parking'));
        expect(parkingHtml).toContain(`href="${expectedUrl}"`);
        expect(parkingHtml).toContain(`標的位置：${addr}`);
    });

    it('尚未填寫地址時應顯示溫和提示而非空連結', () => {
        const emptyHouse = createInitialState();
        const html = renderAllStepsHtml(emptyHouse, 'house');
        expect(html).not.toContain('https://www.google.com/maps/search/');
        expect(html).toContain('請先於第一步填寫「標的地址」');

        const emptyLand = { ...createInitialState(), propertyType: '農地' };
        const landHtml = renderAllStepsHtml(emptyLand, 'land');
        expect(landHtml).toContain('請先於第一步填寫「坐落位置」');
    });
});

// ---------------------------------------------------------------------------
// 9. Daily Version Logic (3-Hour Rule: V1.0 -> V1.1 within 3h, V2.0 -> V3.0 > 3h)
// ---------------------------------------------------------------------------

describe('9. 首頁每日更新版本號邏輯（3 小時內次版號 +0.1，超過 3 小時主版號 +1.0）', () => {
    const t = (iso: string) => new Date(iso).getTime();

    it('同一天（台灣時區）多次更新應依 3 小時門檻正確演進版本號', () => {
        const dateKey = '2026-11-30';

        // Single update -> V1.0
        expect(
            computeDailyVersionFromTimestamps([t('2026-11-30T09:00:00+08:00')], dateKey).tag
        ).toBe('V1.0');

        // Within 3 hours (including exact 3h boundary) -> V1.1, V1.2
        expect(
            computeDailyVersionFromTimestamps(
                [t('2026-11-30T09:00:00+08:00'), t('2026-11-30T11:30:00+08:00')],
                dateKey
            ).tag
        ).toBe('V1.1');

        expect(
            computeDailyVersionFromTimestamps(
                [
                    t('2026-11-30T09:00:00+08:00'),
                    t('2026-11-30T11:00:00+08:00'),
                    t('2026-11-30T14:00:00+08:00'), // exactly 3h after 11:00
                ],
                dateKey
            ).tag
        ).toBe('V1.2');

        // Over 3 hours (> 3h) -> V2.0, then over 3 hours again -> V3.0
        expect(
            computeDailyVersionFromTimestamps(
                [t('2026-11-30T09:00:00+08:00'), t('2026-11-30T12:01:00+08:00')],
                dateKey
            ).tag
        ).toBe('V2.0');

        expect(
            computeDailyVersionFromTimestamps(
                [
                    t('2026-11-30T09:00:00+08:00'), // V1.0
                    t('2026-11-30T10:30:00+08:00'), // V1.1 (+1.5h)
                    t('2026-11-30T14:00:00+08:00'), // V2.0 (+3.5h)
                    t('2026-11-30T15:00:00+08:00'), // V2.1 (+1.0h)
                    t('2026-11-30T19:00:00+08:00'), // V3.0 (+4.0h)
                ],
                dateKey
            ).tag
        ).toBe('V3.0');
    });

    it('computeNextDailyVersion 應於跨日後歸零為 V1.0，並於同日依 3 小時門檻遞增', () => {
        const s1 = computeNextDailyVersion(null, t('2026-11-30T09:00:00+08:00'));
        expect(formatVersionTag(s1.major, s1.minor)).toBe('V1.0');

        // Debounce within 30s does not double-bump
        const sDebounced = computeNextDailyVersion(s1, t('2026-11-30T09:00:10+08:00'));
        expect(formatVersionTag(sDebounced.major, sDebounced.minor)).toBe('V1.0');

        // +1h -> V1.1
        const s2 = computeNextDailyVersion(s1, t('2026-11-30T10:00:00+08:00'));
        expect(formatVersionTag(s2.major, s2.minor)).toBe('V1.1');

        // +3.5h -> V2.0
        const s3 = computeNextDailyVersion(s2, t('2026-11-30T13:30:00+08:00'));
        expect(formatVersionTag(s3.major, s3.minor)).toBe('V2.0');

        // +4h -> V3.0
        const s4 = computeNextDailyVersion(s3, t('2026-11-30T17:30:00+08:00'));
        expect(formatVersionTag(s4.major, s4.minor)).toBe('V3.0');

        // Next Taiwan calendar day -> resets to V1.0
        const nextDay = computeNextDailyVersion(s4, t('2026-12-01T00:05:00+08:00'));
        expect(formatVersionTag(nextDay.major, nextDay.minor)).toBe('V1.0');
        expect(formatSystemLastUpdated(new Date('2026-12-01T00:05:00+08:00'), 'V1.0')).toBe(
            '系統於 115 年 12 月 01 日更新 V1.0'
        );
    });
});

