
import { SurveyData, SurveyType, ValidationError } from '../types';
import { GROUP_A_TYPES } from '../constants';

class SurveyValidator {
    private errors: ValidationError[] = [];

    // Generic check: adds error if condition is true
    check(condition: boolean, id: string, message: string, step: number) {
        if (condition) this.errors.push({ id, message, step });
    }

    // Required check: adds error if value is empty/null
    require(value: any, id: string, message: string, step: number) {
        const isEmpty = !value || (typeof value === 'string' && !value.trim());
        if (isEmpty) this.errors.push({ id, message, step });
    }

    // Conditional required: adds error if trigger is true AND value is empty
    requireIf(trigger: boolean, value: any, id: string, message: string, step: number) {
        if (trigger) this.require(value, id, message, step);
    }

    // Checkbox Group: adds error if trigger is true AND (items empty AND hasOther is false)
    requireCheckboxGroup(trigger: boolean, items: string[] | undefined, hasOther: boolean | undefined, id: string, message: string, step: number) {
        if (trigger) {
            const noItems = (items?.length || 0) === 0;
            if (noItems && !hasOther) this.errors.push({ id, message, step });
        }
    }

    // Other description: adds error if hasOther is true AND description is empty
    requireOther(hasOther: boolean | undefined, desc: string | undefined, id: string, message: string, step: number) {
        if (hasOther) this.require(desc, id, message, step);
    }

    getErrors() {
        return this.errors;
    }
}

export const validateForm = (d: SurveyData, type: SurveyType): ValidationError[] => {
    const v = new SurveyValidator();
    const isGroupA = GROUP_A_TYPES.includes(d.propertyType);

    // --- STEP 1: Basic Info (All Types) ---
    const s1Prefix = "第一步：基本資料";
    v.require(d.caseName, "field-caseName", `${s1Prefix} - 物件案名`, 1);
    v.require(d.storeName, "field-storeName", `${s1Prefix} - 所屬店名`, 1);
    v.require(d.agentName, "field-agentName", `${s1Prefix} - 調查業務`, 1);
    v.require(d.address, "field-address", `${s1Prefix} - ${type === 'land' ? '坐落位置' : (type === 'parking' ? '標的位置' : '標的地址')}`, 1);
    
    // Step 1: Property Type (Factory Only)
    if (type === 'factory') {
        v.require(d.propertyType, "section-propertyType", "本物件型態與現況 - 請選擇物件型態", 1);
        v.requireIf(d.propertyType === '其他特殊工業設施', d.propertyTypeOther, "section-propertyType", "本物件型態與現況（請填寫說明）", 1);
    }

    // Step 1: Property Type (House Only)
    if (type === 'house') {
        v.require(d.propertyType, "section-propertyType", "本物件型態與現況 - 請選擇物件型態", 1);
        v.requireIf(d.propertyType === '其他未列項目', d.propertyTypeOther, "section-propertyType", "本物件型態與現況（請填寫說明）", 1);
    }

    // Step 1: Property Type (Land Only)
    if (type === 'land') {
        v.require(d.propertyType, "section-propertyType", "本物件型態與現況 - 請選擇物件型態", 1);
        v.requireIf(d.propertyType === '其他未列項目', d.propertyTypeOther, "section-propertyType", "本物件型態與現況（請填寫說明）", 1);
    }

    // Step 1: Access
    const accessTitle = (type === 'factory' || type === 'house' || type === 'land') ? "本物件型態與現況" : "本物件現況";
    v.require(d.access, "section-access", `${accessTitle}（可進入／不可進入）`, 1);
    
    if (d.access === '不可進入') {
        const noAccessType = (!d.accessType || d.accessType.length === 0);
        v.check(noAccessType, "section-access", `${accessTitle}（請勾選不可進入原因）`, 1);
        v.requireIf(d.accessType?.includes('其他未列項目') || false, d.accessOther, "section-access", `${accessTitle}（請填寫不可進入之「其他」詳細內容）`, 1);
    }
    
    // --- Shared Helper: Parking Validation ---
    const validateParkingPart = (baseNum: number, startStep: number, sMain: string) => {
        const qInfo = `${baseNum}. 車位資訊`;

        // Moto
        const motoEmpty = (d.q10_motoUsage?.length || 0) === 0;
        v.check(motoEmpty && !d.q10_hasMotoUsageOther, sMain, `${qInfo}：機車車位-請至少勾選一項使用現況`, startStep);
        v.requireOther(d.q10_hasMotoUsageOther, d.q10_motoUsageOther, sMain, `${qInfo}：機車使用-請填寫「其他」說明內容`, startStep);

        if (!d.q10_noParking) {
            const typeEmpty = (d.q10_parkTypes?.length || 0) === 0;
            const hasCarMethod = !typeEmpty || d.q10_hasParkTypeOther === true;
            v.check(!hasCarMethod, sMain, `${qInfo}：停車方式未填寫`, startStep);
            v.requireOther(d.q10_hasParkTypeOther, d.q10_parkTypeOther, sMain, `${qInfo}：停車方式-請填寫「其他」說明內容`, startStep);
            
            // Validate Ramp/Lift Location
            v.check(d.q10_parkTypes?.includes("坡道機械") && !d.q10_rampMechLoc, sMain, `${qInfo}：請選擇「坡道機械」之層位`, startStep);
            v.check(d.q10_parkTypes?.includes("升降機械") && !d.q10_liftMechLoc, sMain, `${qInfo}：請選擇「升降機械」之層位`, startStep);

            if (hasCarMethod) {
                const isOtherPt = d.q10_hasParkTypeOther === true; 
                const pts = d.q10_parkTypes || [];
                
                // Only skip dimensions validation for Legal Vacant Land (Front of House)
                // Ramp Plane and 1F Plane now require dimensions/height validation
                const isVacantLand = pts.includes("法定空地／自家門前");

                if (!isOtherPt) {
                    // Validate Numbering
                    v.require(d.q10_parkingNumberType, sMain, `${qInfo}：車位編號未填寫`, startStep);
                    v.requireIf(d.q10_parkingNumberType === 'number', d.q10_parkingNumberVal, sMain, `${qInfo}：車位編號-請填寫編號內容`, startStep);
            
                    // Validate Car Usage
                    const carUsageEmpty = (d.q10_carUsage?.length || 0) === 0;
                    v.check(carUsageEmpty && !d.q10_hasCarUsageOther, sMain, `${qInfo}：汽車使用現況未填寫`, startStep);
                    v.requireIf(d.q10_carUsage?.includes("須固定抽籤") || false, d.q10_carLotteryMonth, sMain, `${qInfo}：汽車使用-請填寫抽籤月數`, startStep);
                    v.requireOther(d.q10_hasCarUsageOther, d.q10_carUsageOther, sMain, `${qInfo}：汽車使用-請填寫「其他」說明內容`, startStep);

                    // Dimensions - Updated logic: Require measureType unless Vacant Land; require non-empty L/W/H unless 'Unable' or 'Unable and no info'
                    if (!isVacantLand) {
                        v.require(d.q10_measureType, sMain, `${qInfo}：請選擇汽車車位尺寸測量方式`, startStep);
                        if (d.q10_measureType === '實際測量' || d.q10_measureType === '依車位資訊告示牌') {
                            const dimMissing = !d.q10_dimL?.trim() || !d.q10_dimW?.trim() || !d.q10_dimH?.trim();
                            v.check(dimMissing, sMain, `${qInfo}：請填寫長寬高或選擇無法測量`, startStep);
                        }
                    }

                    // Mechanical Weight
                    const isFactoryType = type === 'factory';
                    const isPlaneType = pts.some(t => ["坡道平面", "一樓平面", "法定空地／自家門前"].includes(t));
                    const isUnableToMeasure = d.q10_measureType === '無法測量也無相關資訊';
                    
                    if (!isFactoryType && !isPlaneType && !isUnableToMeasure) {
                         v.require(d.q10_mechWeight, sMain, `${qInfo}：機械載重未填寫`, startStep);
                    }

                    // Entry Height
                    if (!isVacantLand) {
                        v.require(d.q10_entryHeight, sMain, `${qInfo}：車道出入口高度未填寫`, startStep);
                        v.requireIf(d.q10_entryHeight === '無資訊告示牌', d.q10_entryHeight_desc, sMain, `${qInfo}：車道出入口高度-請填寫說明`, startStep);
                    }
                }

                // Lane Land Number (enabled for both standard parking types and 其他未列項目)
                v.require(d.q10_laneSection, sMain, `${qInfo}：車道經過地號-段號未填寫`, startStep);
                v.require(d.q10_laneNumber, sMain, `${qInfo}：車道經過地號-地號未填寫`, startStep);
            }

            // Charging
            v.require(d.q10_charging, sMain, `${qInfo}：車位充電設備配置未填寫`, startStep);

            // Abnormal
            v.require(d.q11_hasIssue, sMain, `${qInfo}：車位使用現況未填寫`, startStep);
            if (d.q11_hasIssue === '是') {
                v.requireCheckboxGroup(true, d.q11_items, d.q11_hasOther, sMain, `${qInfo}：請勾選異常現況`, startStep);
                v.requireOther(d.q11_hasOther, d.q11_other, sMain, `${qInfo}：請填寫異常之「其他」說明`, startStep);
            }

            // Parking Note
            v.require(d.q12_hasNote, sMain, `${qInfo}：車位與車道其他備註未填寫`, startStep);
            v.requireIf(d.q12_hasNote === '是', d.q12_note, sMain, `${qInfo}：請填寫車位與車道其他備註說明`, startStep);
        }
    };

    // --- Shared Helper: Environment & Resistance Facilities Validation ---
    const validateEnvSection = (qNum: number, step: number) => {
        const noEnv = !d.q16_noFacilities && (d.q16_items?.length || 0) === 0 && !d.q16_hasOther;
        v.check(noEnv, "section-q16", `${qNum}. 重要環境設施未勾選（若無請勾選無重要環境設施）`, step);
        v.requireOther(d.q16_hasOther, d.q16_other, "section-q16", `${qNum}. 請填寫重要環境設施「其他」說明`, step);

        const noEnv2 = !d.q16_2_noFacilities && (d.q16_2_items?.length || 0) === 0 && !d.q16_2_hasOther;
        v.check(noEnv2, "section-q16", `${qNum}. 常見環境抗性設施未勾選（若無請勾選無常見環境抗性設施）`, step);
        v.requireOther(d.q16_2_hasOther, d.q16_2_other, "section-q16", `${qNum}. 請填寫常見環境抗性設施「其他」說明`, step);
    };

    // --- HOUSE VALIDATION ---
    if (type === 'house') {
        const s2 = 2;
        v.require(d.q1_hasExt, "section-q1", "1. 增建現況未填寫", s2);
        v.requireCheckboxGroup(d.q1_hasExt === '是', d.q1_items, d.q1_hasOther, "section-q1", "1. 請勾選增建項目", s2);
        v.requireOther(d.q1_hasOther, d.q1_other, "section-q1", "1. 請填寫增建之「其他」說明", s2);

        v.require(d.q2_hasOccupancy, "section-q1", "1. 建物占用鄰地現況未填寫", s2);
        v.requireIf(!!d.q2_hasOccupancy && d.q2_hasOccupancy !== '否', d.q2_desc, "section-q1", "1. 請填寫占用鄰地說明", s2);
        
        v.require(d.q2_other_occupancy, "section-q1", "1. 他戶建物占用本案現況未填寫", s2);
        v.requireIf(!!d.q2_other_occupancy && d.q2_other_occupancy !== '否', d.q2_other_occupancy_desc, "section-q1", "1. 請填寫他戶占用說明", s2);

        v.require(d.q6_hasIssue, "section-q6", "2. 面積測量現況未填寫", s2);
        const q6Issue = d.q6_hasIssue && d.q6_hasIssue !== '相符 (無明顯差異)' && d.q6_hasIssue !== '實測相符';
        v.requireIf(!!q6Issue, d.q6_desc, "section-q6", "2. 請填寫面積差異／無法測量說明", s2);

        v.check(!d.q3_hasLeak && !d.q3_ceilingWrapped, "section-q3", "3. 滲漏水現況未填寫", s2);
        if (d.q3_hasLeak === '是' && !d.q3_ceilingWrapped) {
            v.require(d.q3_leakType, "section-q3", "3. 請選擇滲漏水／壁癌類別", s2);
            if (!d.q3_leakType?.includes('全屋天花板包覆')) {
                const locEmpty = (d.q3_locations?.length || 0) === 0;
                v.check(locEmpty && !d.q3_hasOther && !d.q3_suspected, "section-q3", "3. 請勾選或填寫發生位置", s2);
                v.requireOther(d.q3_hasOther, d.q3_other, "section-q3", "3. 請填寫「其他」位置說明", s2);
                v.requireOther(d.q3_suspected, d.q3_suspectedDesc, "section-q3", "3. 請填寫「疑似」位置說明", s2);
            }
        }
        // Repair History Validation (Always displayed in Q3, required unconditionally)
        v.require(d.q3_repairHistory, "section-q3", "3. 請選擇是否有修繕紀錄", s2);
        v.requireIf(d.q3_repairHistory === '有修繕紀錄', d.q3_repairDesc, "section-q3", "3. 請填寫修繕現況說明", s2);

        v.check(!d.q4_hasIssue && !d.q4_ceilingWrapped, "section-q4", "4. 結構瑕疵未填寫", s2);
        if (d.q4_hasIssue === '是' && !d.q4_ceilingWrapped) {
            const q4Empty = (d.q4_items?.length || 0) === 0;
            v.check(q4Empty && !d.q4_hasOther && !d.q4_suspected, "section-q4", "4. 請勾選或填寫結構瑕疵項目", s2);
            v.requireOther(d.q4_hasOther, d.q4_otherDesc, "section-q4", "4. 請填寫結構瑕疵「其他」說明", s2);
            v.requireOther(d.q4_suspected, d.q4_suspectedDesc, "section-q4", "4. 請填寫結構瑕疵「現況需待查證」說明", s2);
        }
        
        v.require(d.q5_hasTilt, "section-q4", "4. 傾斜現況未填寫", s2);
        v.requireIf(d.q5_hasTilt === '是', d.q5_desc, "section-q4", "4. 請填寫傾斜說明", s2);
        v.requireIf(d.q5_hasTilt === '待查證' || d.q5_hasTilt === '待查證（待測量）' || d.q5_hasTilt === '疑似', d.q5_suspectedDesc, "section-q4", "4. 請填寫待查證說明", s2);

        v.require(d.q7_gasType, "section-q7", "5. 瓦斯類型未填寫", s2);
        
        // Added Solar Validation for Group A
        if (isGroupA) {
            v.require(d.house_solar_status, "section-q7", "5. 太陽能光電發電設備現況未填寫", s2);
        }

        // Added Water Booster Validation
        if (isGroupA) {
            v.require(d.water_booster, "section-q7", "5. 加壓受水設備現況未填寫", s2);
            if (d.water_booster === '有設置' || d.water_booster === '有') {
                v.check((d.water_booster_items?.length || 0) === 0, "section-q7", "5. 請勾選加壓受水設備細項", s2);
            }
        }

        // Updated Validation Message for Equipment Status
        v.require(d.q7_hasIssue, "section-q7", "5. 其他設施現況未填寫", s2);
        if (d.q7_hasIssue === '是') {
             v.requireCheckboxGroup(true, d.q7_items, d.q7_hasOther, "section-q7", "5. 請勾選異常項目", s2);
             v.requireOther(d.q7_hasOther, d.q7_otherDesc, "section-q7", "5. 請填寫「其他」說明", s2);
        }

        const s3 = 3;
        v.require(d.publicFacilities, "section-publicFacilities", "6. 公共設施現況未填寫", s3);
        v.requireIf(d.publicFacilities === '無法進入', d.publicFacilitiesReason, "section-publicFacilities", "6. 請填寫無法進入公設之原因", s3);

        v.require(d.q8_stairIssue, "section-q8", "7. 梯間／地下室異常未填寫", s3);
        if (d.q8_stairIssue === '是') {
            const stairEmpty = (d.q8_stairItems?.length || 0) === 0;
            v.check(stairEmpty, "section-q8", "7. 請勾選或填寫異常現況", s3);
            v.requireIf(d.q8_stairItems?.includes('其他未列項目') || false, d.q8_stairOther, "section-q8", "7. 請填寫梯間／地下室「其他」說明", s3);
        }

        v.require(d.q9_hasIssue, "section-q9", "8. 物件與社區內須注意的設施未填寫", s3);
        if (d.q9_hasIssue === '是') {
            v.requireCheckboxGroup(true, d.q9_items, d.q9_hasOther, "section-q9", "8. 請勾選或填寫設施", s3);
            v.requireOther(d.q9_hasOther, d.q9_otherDesc, "section-q9", "8. 請填寫「其他」設施說明", s3);
            // Solar PV Maintenance Validation (Group B only if selected in list)
            if (d.q9_items?.includes("太陽能光電發電設備")) {
                v.require(d.q9_solar_maintenance, "section-q9", "8. 請選擇太陽能光電發電設備維護方式", s3);
            }
            // Water Booster Maintenance Validation (Group B)
            if (d.q9_items?.includes("加壓受水設備")) {
                v.check((d.q9_water_booster_items?.length || 0) === 0, "section-q9", "8. 請勾選加壓受水設備細項", s3);
            }
        }

        validateParkingPart(9, s3, 'section-house-parking-main');

        const s4 = 4;
        
        v.require(d.q14_access, "section-q14", "10. 進出通行與臨路未填寫", s4);
        if (d.q14_access === '通行順暢' || d.q14_access?.includes('順暢')) {
             v.require(d.q14_ownership, "section-q14", "10. 請選擇通行權屬（公有／私人）", s4);
             v.require(d.q14_protection, "section-q14", "10. 請選擇保障類型", s4);
             const protectionNeedsDesc = ['分管協議約定', '取得地主同意書', '法院判決通行', '現狀通行／既成道路', '現況未明／無保障'].includes(d.q14_protection);
             v.requireIf(protectionNeedsDesc, d.q14_protectionDesc, "section-q14", "10. 請填寫保障類型說明", s4);
             v.require(d.q14_roadWidth, "section-q14", "10. 現況路寬未填寫", s4);
             v.require(d.q14_section, "section-q14", "10. 通行進出地號-段號未填寫", s4);
             v.require(d.q14_number, "section-q14", "10. 通行進出地號-地號未填寫", s4);
        } else if (
            d.q14_access === '通行受限' ||
            d.q14_access?.includes('受限') ||
            d.q14_access === '袋地' ||
            d.q14_access?.includes('袋地') ||
            d.q14_access === '其他未列項目'
        ) {
             v.require(d.q14_abnormalDesc, "section-q14", "10. 請填寫進出通行說明", s4);
        }
        
        validateEnvSection(11, s4);

        v.require(d.q17_homicide, "section-q17", "12. 重大事故與非自然身故紀錄未填寫", s4);
        v.requireIf(d.q17_homicide === '有' || d.q17_homicide === '是' || d.q17_homicide === '待查證', d.q17_homicide_desc, "section-q17", "12. 請填寫重大事故與非自然身故說明", s4);

        v.require(d.q17_issue, "section-q17", "12. 注意事項未填寫", s4);
        v.requireIf(d.q17_issue === '是' || d.q17_issue === '待查證', d.q17_desc, "section-q17", "12. 請填寫注意事項說明", s4);
    }
    
    // --- LAND VALIDATION ---
    else if (type === 'land') {
        const s2 = 2;
        v.require(d.land_q1_elec, "section-land-q1", "1. 電力供應未填寫", s2);
        if (d.land_q1_elec === '是') {
             v.require(d.land_q1_elec_detail, "section-land-q1", "1. 請選擇電力詳細現況", s2);
             v.requireIf(d.land_q1_elec_detail === '其他未列項目', d.land_q1_elec_detail_other, "section-land-q1", "1. 請填寫電力「其他」說明", s2);
        }
        v.requireIf(d.land_q1_elec === '其他未列項目', d.land_q1_elec_other, "section-land-q1", "1. 請填寫電力「其他」說明", s2);
        
        v.require(d.land_q1_water, "section-land-q1", "1. 水源供應未填寫", s2);
        if (d.land_q1_water === '是') {
             const hasWaterCat = (Array.isArray(d.land_q1_water_cat) && d.land_q1_water_cat.length > 0) || (!Array.isArray(d.land_q1_water_cat) && !!d.land_q1_water_cat);
             v.check(!hasWaterCat, "section-land-q1", "1. 請選擇水源類別", s2);
             if (Array.isArray(d.land_q1_water_cat) ? d.land_q1_water_cat.includes('自來水') : d.land_q1_water_cat === '自來水') {
                 v.require(d.land_q1_water_tap_detail, "section-land-q1", "1. 請選擇自來水詳細現況", s2);
                 v.requireIf(d.land_q1_water_tap_detail === '其他未列項目', d.land_q1_water_tap_other, "section-land-q1", "1. 請填寫自來水「其他」說明", s2);
             }
             if (Array.isArray(d.land_q1_water_cat) ? d.land_q1_water_cat.includes('地下水') : d.land_q1_water_cat === '地下水') {
                 v.require(d.land_q1_water_ground_detail, "section-land-q1", "1. 請選擇地下水詳細現況", s2);
             }
             if (Array.isArray(d.land_q1_water_cat) ? d.land_q1_water_cat.includes('水利溝渠') : d.land_q1_water_cat === '水利溝渠') {
                 v.require(d.land_q1_water_irr_detail, "section-land-q1", "1. 請選擇水利溝渠詳細現況", s2);
             }
        }
        v.requireIf(d.land_q1_water === '其他未列項目', d.land_q1_water_other, "section-land-q1", "1. 請填寫水源「其他」說明", s2);
        v.require(d.land_q1_other_new, "section-land-q1", "1. 其他設施現況未填寫", s2);
        v.requireIf(d.land_q1_other_new === '是', d.land_q1_other_desc, "section-land-q1", "1. 請填寫其他設施說明", s2);

        // Old Q2 moved to Step 4, so here we validate old Q3 (now Q2)
        v.require(d.land_q3_survey, "section-land-q3", "2. 鑑界紀錄未填寫", s2);
        v.requireIf(d.land_q3_survey === '是', d.land_q3_survey_detail, "section-land-q3", "2. 請填寫鑑界與界標現況說明", s2);
        v.requireIf(d.land_q3_survey === '是', d.land_q3_survey_date, "section-land-q3", "2. 請填寫最近一次鑑界時間（年份）", s2);
        v.requireIf(d.land_q3_survey === '待查證', d.land_q3_survey_other, "section-land-q3", "2. 請填寫鑑界待查證說明", s2);
        v.require(d.land_q3_dispute, "section-land-q3", "2. 糾紛現況未填寫", s2);
        v.requireIf(d.land_q3_dispute === '是', d.land_q3_dispute_desc, "section-land-q3", "2. 請填寫糾紛現況說明", s2);
        v.requireIf(d.land_q3_dispute === '待查證', d.land_q3_dispute_other, "section-land-q3", "2. 請填寫糾紛待查證說明", s2);

        // Old Q4 (now Q3)
        v.require(d.land_q4_expro, "section-land-q4", "3. 位於政府徵收預定地未填寫", s2);
        v.requireIf(d.land_q4_expro === '是' || d.land_q4_expro === '待查證', d.land_q4_expro_other, "section-land-q4", "3. 請填寫政府徵收預定地說明", s2);
        v.require(d.land_q4_resurvey, "section-land-q4", "3. 位於重測區域範圍未填寫", s2);
        v.requireIf(d.land_q4_resurvey === '是' || d.land_q4_resurvey === '待查證', d.land_q4_resurvey_other, "section-land-q4", "3. 請填寫重測區域範圍說明", s2);

        // Old Q5 (now Q4 in Step 2)
        v.require(d.land_q5_encroached, "section-land-q5", "4. 被占用現況未填寫", s2);
        v.requireIf(d.land_q5_encroached === '是', d.land_q5_encroached_desc, "section-land-q5", "4. 請填寫被占用說明", s2);
        
        v.require(d.land_q5_encroaching, "section-land-q5", "4. 占用鄰地現況未填寫", s2);
        v.requireIf(d.land_q5_encroaching === '是', d.land_q5_encroaching_desc, "section-land-q5", "4. 請填寫占用鄰地說明", s2);

        const s3 = 3;

        // Old Q6 (now Q5)
        v.require(d.land_q6_limit, "section-land-q6", "5. 土地禁建、限建現況未填寫", s3);
        v.requireIf(d.land_q6_limit === '是', d.land_q6_limit_desc, "section-land-q6", "5. 請填寫土地禁建、限建現況說明", s3);

        // Old Q7 (now Q6)
        v.require(d.land_q7_user, "section-land-q7", "6. 現況使用人未填寫", s3);
        v.requireIf(d.land_q7_user === '非所有權人使用', d.land_q7_user_detail, "section-land-q7", "6. 請選擇非所有權人使用現況", s3);
        v.requireIf(
            d.land_q7_user === '非所有權人使用' && ['承租中', '無償借用', '被占用', '其他未列項目'].includes(d.land_q7_user_detail),
            d.land_q7_user_desc,
            "section-land-q7",
            "6. 請填寫非所有權人使用說明",
            s3
        );

        v.require(d.land_q7_crops, "section-land-q7", "6. 農作物現況未填寫", s3);
        if (d.land_q7_crops === '有農作物／植栽') {
            v.requireCheckboxGroup(true, d.land_q7_crops_type, false, "section-land-q7", "6. 請勾選農作物／植栽類型", s3);
            if (d.land_q7_crops_type?.includes('經濟作物')) {
                v.require(d.land_q7_crops_econ_detail, "section-land-q7", "6. 請選擇經濟作物處理方式", s3);
                v.requireIf(d.land_q7_crops_econ_detail === '其他未列項目', d.land_q7_crops_econ_detail_other, "section-land-q7", "6. 請填寫經濟作物「其他」說明", s3);
            }
            if (d.land_q7_crops_type?.includes('景觀植栽')) {
                v.require(d.land_q7_crops_land_detail, "section-land-q7", "6. 請選擇景觀植栽處理方式", s3);
                v.requireIf(d.land_q7_crops_land_detail === '其他未列項目', d.land_q7_crops_land_detail_other, "section-land-q7", "6. 請填寫景觀植栽「其他」說明", s3);
            }
            if (d.land_q7_crops_type?.includes('其他未列項目')) {
                v.require(d.land_q7_crops_other, "section-land-q7", "6. 請填寫農作物「其他」說明", s3);
            }
        }
        v.require(d.land_q7_build, "section-land-q7", "6. 地上建物現況未填寫", s3);
        if (d.land_q7_build === '有建築物／工作物') {
            v.requireCheckboxGroup(true, d.land_q7_build_type, false, "section-land-q7", "6. 請勾選地上建物類型", s3);
            if (d.land_q7_build_type?.includes('有保存登記')) {
                v.require(d.land_q7_build_reg_ownership, "section-land-q7", "6. 請選擇有保存登記產權狀況", s3);
                v.requireIf(d.land_q7_build_reg_ownership === '其他未列項目', d.land_q7_build_reg_detail, "section-land-q7", "6. 請說明有保存登記現況", s3);
            }
            if (d.land_q7_build_type?.includes('未保存登記')) {
                v.require(d.land_q7_build_unreg_ownership, "section-land-q7", "6. 請選擇未保存登記產權狀況", s3);
                v.requireIf(d.land_q7_build_unreg_ownership === '其他未列項目', d.land_q7_build_unreg_detail, "section-land-q7", "6. 請說明未保存登記現況", s3);
            }
            if (d.land_q7_build_type?.includes('其他未列項目')) {
                v.require(d.land_q7_build_other, "section-land-q7", "6. 請說明地上建物其他未列項目", s3);
            }
        }
        v.require(d.land_q7_solar, "section-land-q7", "6. 太陽能光電發電設備現況未填寫", s3);

        // Added Water Booster Validation for Land (Step 3 Q6)
        v.require(d.land_water_booster, "section-land-q7", "6. 加壓受水設備現況未填寫", s3);
        if (d.land_water_booster === '有設置' || d.land_water_booster === '有') {
            v.check((d.land_water_booster_items?.length || 0) === 0, "section-land-q7", "6. 請勾選加壓受水設備細項", s3);
        }

        if (d.propertyType === '工業地') {
            v.require(d.land_q7_fire_setback, "section-land-q7", "6. 防火間隔與區劃現況未填寫", s3);
        }
        if (d.propertyType === '其他未列項目') {
            v.require(d.land_q7_road_opened, "section-land-q7", "6. 計畫道路開闢現況未填寫", s3);
        }

        // New Q7 (Facilities)
        v.require(d.land_q7_facilities, "section-land-q7-facilities", "7. 本案或周圍須注意設施未填寫", s3);
        if (d.land_q7_facilities === '是' || d.land_q7_facilities === '有') {
            v.requireCheckboxGroup(true, d.land_q7_facilities_items, false, "section-land-q7-facilities", "7. 請勾選設施項目", s3);
            const hasOther = d.land_q7_facilities_items?.includes('其他未列項目');
            v.requireIf(hasOther || false, d.land_q7_facilities_other, "section-land-q7-facilities", "7. 請填寫設施「其他」說明", s3);
        }
        
        const s4 = 4;
        // Access becomes Q8
        v.require(d.land_q2_access, "section-land-q2", "8. 進出通行與臨路現況未填寫", s4);
        if (d.land_q2_access === '通行順暢' || d.land_q2_access?.includes('順暢')) {
             v.require(d.land_q2_owner, "section-land-q2", "8. 請選擇臨路歸屬權", s4);
             v.require(d.land_q2_protection, "section-land-q2", "8. 請選擇保障類型", s4); // Added Protection Validation
             const protectionNeedsDesc = ['分管協議約定', '取得地主同意書', '法院判決通行', '現狀通行／既成道路', '現況未明／無保障'].includes(d.land_q2_protection);
             v.requireIf(protectionNeedsDesc, d.land_q2_protectionDesc, "section-land-q2", "8. 請填寫保障類型說明", s4);
             v.require(d.land_q2_material, "section-land-q2", "8. 路面材質未填寫", s4);
             v.requireIf(d.land_q2_material === '其他未列項目', d.land_q2_material_other, "section-land-q2", "8. 請填寫路面材質「其他」說明", s4);
             v.require(d.land_q2_roadWidth, "section-land-q2", "8. 現況路寬未填寫", s4);
             if (d.propertyType !== '農地') {
                 v.require(d.land_q2_buildingLine, "section-land-q2", "8. 建築線指定狀況未填寫", s4);
                 v.requireIf(d.land_q2_buildingLine === '其他未列項目', d.land_q2_buildingLine_other, "section-land-q2", "8. 請填寫建築線「其他」說明", s4);
             }
             v.require(d.land_q2_ditch, "section-land-q2", "8. 臨路排水溝現況未填寫", s4);
             v.require(d.land_q2_access_section, "section-land-q2", "8. 通行進出地號-段號未填寫", s4);
             v.require(d.land_q2_access_number, "section-land-q2", "8. 通行進出地號-地號未填寫", s4);
        } else if (
            d.land_q2_access === '通行受限' ||
            d.land_q2_access?.includes('受限') ||
            d.land_q2_access === '袋地' ||
            d.land_q2_access?.includes('袋地') ||
            d.land_q2_access === '其他未列項目'
        ) {
             v.require(d.land_q2_access_desc, "section-land-q2", "8. 請填寫進出通行說明", s4);
        }

        // Soil becomes Q9
        v.require(d.soil_q1_status, "section-soil", "9. 土壤污染與地下掩埋物現況未填寫", s4);
        v.requireIf(d.soil_q1_status === '有' || d.soil_q1_status === '待查證', d.soil_q1_desc, "section-soil", "9. 請填寫土壤污染與地下掩埋物說明", s4);

        // Env becomes Q10
        validateEnvSection(10, s4);
        
        // Notes becomes Q11
        v.require(d.land_q8_special, "section-q17", "11. 注意事項未填寫", s4);
        v.requireIf(d.land_q8_special === '是' || d.land_q8_special === '待查證', d.land_q8_special_desc, "section-q17", "11. 請填寫注意事項說明", s4);
    }

    // --- FACTORY VALIDATION ---
    else if (type === 'factory') {
        const s2 = 2;
        
        // Q1 Extension
        v.require(d.q1_hasExt, "section-q1", "1. 增建現況未填寫", s2);
        v.requireCheckboxGroup(d.q1_hasExt === '是', d.q1_items, d.q1_hasOther, "section-q1", "1. 請勾選增建項目", s2);
        v.requireOther(d.q1_hasOther, d.q1_other, "section-q1", "1. 請填寫增建之「其他」說明", s2);

        v.require(d.q2_hasOccupancy, "section-q1", "1. 建物占用鄰地現況未填寫", s2);
        v.requireIf(!!d.q2_hasOccupancy && d.q2_hasOccupancy !== '否', d.q2_desc, "section-q1", "1. 請填寫占用鄰地說明", s2);
        
        v.require(d.q2_other_occupancy, "section-q1", "1. 他戶建物占用本案現況未填寫", s2);
        v.requireIf(!!d.q2_other_occupancy && d.q2_other_occupancy !== '否', d.q2_other_occupancy_desc, "section-q1", "1. 請填寫他戶占用說明", s2);

        // Q2 Area (Stored as q6)
        v.require(d.q6_hasIssue, "section-q6", "2. 面積測量現況未填寫", s2);
        const q6Issue = d.q6_hasIssue && d.q6_hasIssue !== '相符 (無明顯差異)' && d.q6_hasIssue !== '實測相符';
        v.requireIf(!!q6Issue, d.q6_desc, "section-q6", "2. 請填寫面積差異／無法測量說明", s2);

        // Q3 Leakage
        v.check(!d.q3_hasLeak && !d.q3_ceilingWrapped, "section-q3", "3. 滲漏水現況未填寫", s2);
        if (d.q3_hasLeak === '是' && !d.q3_ceilingWrapped) {
            v.require(d.q3_leakType, "section-q3", "3. 請選擇滲漏水／壁癌類別", s2);
            if (!d.q3_leakType?.includes('全屋天花板包覆')) {
                const locEmpty = (d.q3_locations?.length || 0) === 0;
                v.check(locEmpty && !d.q3_hasOther && !d.q3_suspected, "section-q3", "3. 請勾選或填寫發生位置", s2);
                v.requireOther(d.q3_hasOther, d.q3_other, "section-q3", "3. 請填寫「其他」位置說明", s2);
                v.requireOther(d.q3_suspected, d.q3_suspectedDesc, "section-q3", "3. 請填寫「疑似」位置說明", s2);
            }
        }
        // Repair History Validation (Always displayed in Q3, required unconditionally)
        v.require(d.q3_repairHistory, "section-q3", "3. 請選擇是否有修繕紀錄", s2);
        v.requireIf(d.q3_repairHistory === '有修繕紀錄', d.q3_repairDesc, "section-q3", "3. 請填寫修繕現況說明", s2);

        // Q4 Structure
        v.check(!d.q4_hasIssue && !d.q4_ceilingWrapped, "section-q4", "4. 結構瑕疵未填寫", s2);
        if (d.q4_hasIssue === '是' && !d.q4_ceilingWrapped) {
            const q4Empty = (d.q4_items?.length || 0) === 0;
            v.check(q4Empty && !d.q4_hasOther && !d.q4_suspected, "section-q4", "4. 請勾選或填寫結構瑕疵項目", s2);
            v.requireOther(d.q4_hasOther, d.q4_otherDesc, "section-q4", "4. 請填寫結構瑕疵「其他」說明", s2);
            v.requireOther(d.q4_suspected, d.q4_suspectedDesc, "section-q4", "4. 請填寫結構瑕疵「現況需待查證」說明", s2);
        }
        
        v.require(d.q5_hasTilt, "section-q4", "4. 傾斜現況未填寫", s2);
        v.requireIf(d.q5_hasTilt === '是', d.q5_desc, "section-q4", "4. 請填寫傾斜說明", s2);
        v.requireIf(d.q5_hasTilt === '待查證' || d.q5_hasTilt === '待查證（待測量）' || d.q5_hasTilt === '疑似', d.q5_suspectedDesc, "section-q4", "4. 請填寫待查證說明", s2);

        const s3 = 3;
        if (!d.factory_spec_unknown) {
            const heightLabel = (d.propertyType === '立體化廠辦大樓' || d.propertyType === '連棟／分組式標準廠房') ? '樑下淨高／樓層高度' : '滴水高度';
            v.require(d.factory_height, "section-factory-struct", `5. ${heightLabel}未填寫`, s3);
            v.require(d.factory_width, "section-factory-struct", "5. 面寬未填寫", s3);
            v.require(d.factory_depth, "section-factory-struct", "5. 深度未填寫", s3);
            v.require(d.factory_floor_height, "section-factory-struct", "5. 樓板高度未填寫", s3);
        }
        
        v.requireCheckboxGroup(true, d.factory_floor_condition, false, "section-factory-struct", "5. 地板狀況未填寫", s3);
        const hasOtherFloor = d.factory_floor_condition?.includes('其他未列項目');
        v.requireIf(hasOtherFloor || false, d.factory_floor_condition_other, "section-factory-struct", "5. 請填寫地板狀況「其他」說明", s3);
        v.require(d.factory_fire_inspection, "section-factory-struct", "5. 定期做消防檢測未填寫", s3);
        v.requireIf(d.factory_fire_inspection === '是', d.factory_fire_inspection_date, "section-factory-struct", "5. 請填寫最近檢測日期或檢測紀錄", s3);
        v.requireCheckboxGroup(true, d.factory_fire_safety, false, "section-factory-struct", "5. 消防設施未填寫", s3);
        v.requireIf(d.factory_fire_safety?.includes('其他未列項目') || false, d.factory_fire_safety_other, "section-factory-struct", "5. 請填寫消防設施「其他」說明", s3);
        
        // Factory Utilities
        v.require(d.land_q1_elec, "section-factory-q6", "6. 供電類型未填寫", s3);
        if (d.land_q1_elec?.includes('一般用電') || d.land_q1_elec?.includes('動力用電')) {
            v.require(d.land_q1_elec_meter, "section-factory-q6", "6. 請選擇電錶型態", s3);
            v.requireIf(d.land_q1_elec.includes('動力用電'), d.land_q1_elec_voltage, "section-factory-q6", "6. 請選擇電壓規格", s3);
            v.require(d.land_q1_elec_capacity, "section-factory-q6", "6. 請選擇契約容量（馬力數）", s3);
            v.requireIf(d.land_q1_elec_capacity === '其他未列項目', d.land_q1_elec_capacity_other, "section-factory-q6", "6. 請填寫契約容量「其他」說明", s3);
        }
        v.requireIf(d.land_q1_elec === '其他未列項目', d.land_q1_elec_other, "section-factory-q6", "6. 請填寫供電類型「其他」說明", s3);

        v.require(d.land_q1_water, "section-factory-q6", "6. 水源供應現況未填寫", s3);
        if (d.land_q1_water === '是') {
            const hasWaterCat = (Array.isArray(d.land_q1_water_cat) && d.land_q1_water_cat.length > 0) || (!Array.isArray(d.land_q1_water_cat) && !!d.land_q1_water_cat);
            v.check(!hasWaterCat, "section-factory-q6", "6. 請選擇水源類別", s3);
            if (Array.isArray(d.land_q1_water_cat) ? d.land_q1_water_cat.includes('自來水') : d.land_q1_water_cat === '自來水') {
                v.require(d.land_q1_water_tap_detail, "section-factory-q6", "6. 請選擇自來水詳細現況", s3);
                v.requireIf(d.land_q1_water_tap_detail === '其他未列項目', d.land_q1_water_tap_other, "section-factory-q6", "6. 請填寫自來水「其他」說明", s3);
            }
            if (Array.isArray(d.land_q1_water_cat) ? d.land_q1_water_cat.includes('地下水') : d.land_q1_water_cat === '地下水') {
                v.require(d.land_q1_water_ground_detail, "section-factory-q6", "6. 請選擇地下水詳細現況", s3);
            }
        }
        v.requireIf(d.land_q1_water === '其他未列項目', d.land_q1_water_other, "section-factory-q6", "6. 請填寫水源「其他」說明", s3);
        v.require(d.land_q1_gas, "section-factory-q6", "6. 瓦斯供應現況未填寫", s3);

        // Added Solar & Water Booster Validation for Factory (Group A only)
        if (isGroupA) {
            v.require(d.house_solar_status, "section-factory-q6", "6. 太陽能光電發電設備現況未填寫", s3);
            v.require(d.water_booster, "section-factory-q6", "6. 加壓受水設備現況未填寫", s3);
            if (d.water_booster === '有設置' || d.water_booster === '有') {
                v.check((d.water_booster_items?.length || 0) === 0, "section-factory-q6", "6. 請勾選加壓受水設備細項", s3);
            }
        }
        v.require(d.land_q1_other_new, "section-factory-q6", "6. 其他設施現況未填寫", s3);
        v.requireIf(d.land_q1_other_new === '是', d.land_q1_other_desc, "section-factory-q6", "6. 請填寫其他設施說明", s3);

        // Hardware
        v.require(d.factory_elevator, "section-factory-hardware", "7. 貨梯資訊未填寫", s3);
        if (d.factory_elevator && d.factory_elevator !== '無') {
            v.require(d.factory_elevator_status, "section-factory-hardware", "7. 請選擇貨梯運作狀態", s3);
            v.require(d.factory_elevator_capacity, "section-factory-hardware", "7. 請填寫貨梯載重", s3);
            v.require(d.factory_elevator_dim, "section-factory-hardware", "7. 請填寫貨梯車廂尺寸", s3);
            v.require(d.factory_elevator_door_dim, "section-factory-hardware", "7. 請填寫貨梯開門尺寸", s3);
        }
        v.require(d.factory_crane, "section-factory-hardware", "7. 天車資訊未填寫", s3);
        v.requireIf(d.factory_crane === '有', d.factory_crane_desc, "section-factory-hardware", "7. 請填寫天車設施說明", s3);
        v.require(d.factory_waste, "section-factory-hardware", "7. 廢水／廢氣資訊未填寫", s3);
        v.requireIf(d.factory_waste === '有', d.factory_waste_has_detail, "section-factory-hardware", "7. 請選擇廢水／廢氣處理方式", s3);
        v.requireIf(d.factory_waste === '其他未列項目', d.factory_waste_desc, "section-factory-hardware", "7. 請填寫廢水／廢氣「其他」說明", s3);

        // Logistics
        v.require(d.factory_loading_dock, "section-factory-logistics", "8. 卸貨碼頭資訊未填寫", s3);
        v.require(d.factory_truck_access, "section-factory-logistics", "8. 大車進出資訊未填寫", s3);

        const simpleParking = ['獨棟自建廠房', '倉儲物流廠房', '其他特殊工業設施'].includes(d.propertyType);
        if (simpleParking) {
             v.require(d.factory_parking_desc, "section-factory-parking", "9. 車位資訊說明未填寫", s3);
        } else {
             validateParkingPart(9, s3, 'section-factory-parking');
        }

        // Q10 Facilities (New)
        v.require(d.q9_hasIssue, "section-factory-q10", "10. 本案或周圍須注意設施未填寫", s3);
        if (d.q9_hasIssue === '是') {
            v.requireCheckboxGroup(true, d.q9_items, d.q9_hasOther, "section-factory-q10", "10. 請勾選或填寫設施", s3);
            v.requireOther(d.q9_hasOther, d.q9_otherDesc, "section-factory-q10", "10. 請填寫「其他」設施說明", s3);
            // Solar PV Maintenance Validation
            if (d.q9_items?.includes("太陽能光電發電設備")) {
                v.require(d.q9_solar_maintenance, "section-factory-q10", "10. 請選擇太陽能光電發電設備維護方式", s3);
            }
            if (d.q9_items?.includes("加壓受水設備")) {
                v.check((d.q9_water_booster_items?.length || 0) === 0, "section-factory-q10", "10. 請勾選加壓受水設備細項", s3);
                if (!isGroupA) {
                    v.require(d.q9_water_booster_maintenance, "section-factory-q10", "10. 請選擇加壓受水設備維護方式", s3);
                }
            }
        }

        const s4 = 4;
        
        // Hiding Logic for Validation
        const isHiRise = (d.propertyType === "立體化廠辦大樓"); 
        const hideLandDetails = (d.propertyType === "立體化廠辦大樓" || d.propertyType === "連棟／分組式標準廠房");
        const hideSoil = isHiRise;
        
        // Numbering variables to match FormSteps
        let accessNum = 11;
        let landQ3Num = 12;
        let landQ4Num = 13;
        let soilNum = hideLandDetails ? 12 : 14;
        let envNum = hideSoil ? 12 : (hideLandDetails ? 13 : 15);
        let noteNum = envNum + 1;

        // Always validate Land Access (User Request: Do not hide access)
        v.require(d.land_q2_access, "section-land-q2", `${accessNum}. 進出通行現況未填寫`, s4);
        if (d.land_q2_access === '通行順暢' || d.land_q2_access?.includes('順暢')) {
             v.require(d.land_q2_owner, "section-land-q2", `${accessNum}. 請選擇臨路歸屬權`, s4);
             v.require(d.land_q2_protection, "section-land-q2", `${accessNum}. 請選擇保障類型`, s4); // Added
             const protectionNeedsDesc = ['分管協議約定', '取得地主同意書', '法院判決通行', '現狀通行／既成道路', '現況未明／無保障'].includes(d.land_q2_protection);
             v.requireIf(protectionNeedsDesc, d.land_q2_protectionDesc, "section-land-q2", `${accessNum}. 請填寫保障類型說明`, s4);
             v.require(d.land_q2_roadWidth, "section-land-q2", `${accessNum}. 現況路寬未填寫`, s4);
             v.require(d.land_q2_access_section, "section-land-q2", `${accessNum}. 通行進出地號-段號未填寫`, s4);
             v.require(d.land_q2_access_number, "section-land-q2", `${accessNum}. 通行進出地號-地號未填寫`, s4);
        } else if (
            d.land_q2_access === '通行受限' ||
            d.land_q2_access?.includes('受限') ||
            d.land_q2_access === '袋地' ||
            d.land_q2_access?.includes('袋地') ||
            d.land_q2_access === '其他未列項目'
        ) {
             v.require(d.land_q2_access_desc, "section-land-q2", `${accessNum}. 請填寫進出通行說明`, s4);
        }
        
        if (!hideLandDetails) {
             v.require(d.land_q3_survey, "section-land-q3", `${landQ3Num}. 鑑界紀錄未填寫`, s4);
             v.requireIf(d.land_q3_survey === '是', d.land_q3_survey_detail, "section-land-q3", `${landQ3Num}. 請填寫鑑界與界標現況說明`, s4);
             v.requireIf(d.land_q3_survey === '是', d.land_q3_survey_date, "section-land-q3", `${landQ3Num}. 請填寫最近一次鑑界時間（年份）`, s4);
             v.requireIf(d.land_q3_survey === '待查證', d.land_q3_survey_other, "section-land-q3", `${landQ3Num}. 請填寫鑑界待查證說明`, s4);
             v.require(d.land_q3_dispute, "section-land-q3", `${landQ3Num}. 糾紛現況未填寫`, s4);
             v.requireIf(d.land_q3_dispute === '是', d.land_q3_dispute_desc, "section-land-q3", `${landQ3Num}. 請填寫糾紛現況說明`, s4);
             v.requireIf(d.land_q3_dispute === '待查證', d.land_q3_dispute_other, "section-land-q3", `${landQ3Num}. 請填寫糾紛待查證說明`, s4);
             v.require(d.land_q4_expro, "section-land-q4", `${landQ4Num}. 位於政府徵收預定地未填寫`, s4);
             v.requireIf(d.land_q4_expro === '是' || d.land_q4_expro === '待查證', d.land_q4_expro_other, "section-land-q4", `${landQ4Num}. 請填寫政府徵收預定地說明`, s4);
             v.require(d.land_q4_resurvey, "section-land-q4", `${landQ4Num}. 位於重測區域範圍未填寫`, s4);
             v.requireIf(d.land_q4_resurvey === '是' || d.land_q4_resurvey === '待查證', d.land_q4_resurvey_other, "section-land-q4", `${landQ4Num}. 請填寫重測區域範圍說明`, s4);
        }

        // Numbering adjusts based on hidden sections, but logic remains attached to keys
        // Soil - Validate if NOT hidden
        if (!hideSoil) {
             v.require(d.soil_q1_status, "section-soil", `${soilNum}. 土壤污染與地下掩埋物現況未填寫`, s4);
             v.requireIf(d.soil_q1_status === '有' || d.soil_q1_status === '待查證', d.soil_q1_desc, "section-soil", `${soilNum}. 請填寫土壤污染與地下掩埋物說明`, s4);
        }

        validateEnvSection(envNum, s4);
        
        v.require(d.q17_homicide, "section-q17", `${noteNum}. 重大事故與非自然身故紀錄未填寫`, s4);
        v.requireIf(d.q17_homicide === '有' || d.q17_homicide === '是' || d.q17_homicide === '待查證', d.q17_homicide_desc, "section-q17", `${noteNum}. 請填寫重大事故與非自然身故說明`, s4);

        v.require(d.q17_issue, "section-q17", `${noteNum}. 注意事項未填寫`, s4);
        v.requireIf(d.q17_issue === '是' || d.q17_issue === '待查證', d.q17_desc, "section-q17", `${noteNum}. 請填寫注意事項說明`, s4);
    }

    // --- PARKING VALIDATION ---
    else if (type === 'parking') {
        const s2 = 2;
        validateParkingPart(1, s2, 'section-parking-main');
        
        const s3 = 3;
        validateEnvSection(2, s3);
        
        v.require(d.q17_issue, "section-q17", "3. 注意事項未填寫", s3);
        v.requireIf(d.q17_issue === '是' || d.q17_issue === '待查證', d.q17_desc, "section-q17", "3. 請填寫注意事項說明", s3);
    }

    return v.getErrors();
};

/**
 * Returns the set of field/section IDs that currently have validation errors.
 * Used as the Single Source of Truth for every section's red/green completion lamp.
 */
export const getSectionErrorIds = (d: SurveyData, type: SurveyType): Set<string> => {
    const errors = validateForm(d, type);
    return new Set(errors.map(err => err.id));
};

/**
 * Derives a section's completion status ('complete' | 'incomplete') directly from
 * the validation error ID set. Accepts one or more IDs (e.g. a wrapper section that
 * contains a nested validated block such as 'section-access' + 'section-propertyType').
 */
export const getSectionStatus = (
    errorIds: ReadonlySet<string>,
    ...sectionIds: string[]
): 'complete' | 'incomplete' => {
    return sectionIds.some(id => errorIds.has(id)) ? 'incomplete' : 'complete';
};

