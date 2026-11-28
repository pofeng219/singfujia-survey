import React from 'react';
import { 
    ACCESS_SUB_OPTIONS, ACCESS_SUB_OPTIONS_LAND, ACCESS_SUB_OPTIONS_PARKING, ACCESS_SUB_OPTIONS_FACTORY, 
    HOUSE_PROPERTY_TYPE_OPTIONS, LAND_PROPERTY_TYPE_OPTIONS, FACTORY_PROPERTY_TYPE_OPTIONS, GROUP_A_TYPES,
    FACILITIES_GROUP_A, FACILITY_OPTIONS, FACILITIES_LAND_BASE, FACILITIES_LAND_FARM_EXTRA, FACILITIES_LAND_BUILD_IND_EXTRA
} from '../../constants';
import { 
    CheckBox, SurveySection, SubItemHighlight, DetailInput, InlineWarning, 
    AccordionRadio, QuestionBlock, BooleanReveal, FormInput, SectionStatus
} from '../SharedUI';
import { ROCDatePicker } from '../ROCDatePicker';
import { StepProps, StepContainer } from './StepShared';

export const Step1 = React.memo<StepProps>(({ data, setData, update, type, highlightedField, themeText, themeBorder }) => {
    const hasText = (v?: string) => !!(v && v.trim());

    // Status Logic for Step 1
    const getAccessStatus = (): SectionStatus => {
        if (type !== 'parking') {
            if (!data.propertyType) return 'incomplete';
            if (type === 'factory' && data.propertyType === '其他特殊工業設施' && !hasText(data.propertyTypeOther)) return 'incomplete';
            if (type === 'house' && data.propertyType === '其他未列項目' && !hasText(data.propertyTypeOther)) return 'incomplete';
            if (type === 'land' && data.propertyType === '其他未列項目' && !hasText(data.propertyTypeOther)) return 'incomplete';
        }

        if (!data.access) return 'incomplete';
        if (data.access === '不可進入') {
            if (!data.accessType || data.accessType.length === 0) return 'incomplete';
            if (data.accessType.includes('其他未列項目') && !hasText(data.accessOther)) return 'incomplete';
        }
        return 'complete';
    };

    const handleAccessTypeToggle = (opt: string) => {
        setData(prev => {
            const arr = Array.isArray(prev.accessType) ? prev.accessType : [];
            const isRemoving = arr.includes(opt);
            const nextArr = isRemoving ? arr.filter(i => i !== opt) : [...arr, opt];
            return {
                ...prev,
                accessType: nextArr,
                accessOther: (opt === '其他未列項目' && isRemoving) ? '' : prev.accessOther
            };
        });
    };

    return (
        <StepContainer title="第一步：基本資料" type={type} themeText={themeText}>
            <div className={`space-y-4 md:space-y-6 warm-card p-4 md:p-8 rounded-2xl md:rounded-[2rem] shadow-sm ${themeBorder}`}>
                <FormInput id="field-caseName" label="物件案名" value={data?.caseName || ''} onChange={v => update('caseName', v)} placeholder="輸入案名" highlighted={highlightedField === 'field-caseName'} />
                <FormInput id="field-address" label={type === 'land' ? '坐落位置' : (type === 'parking' ? '標的位置' : '標的地址')} value={data?.address || ''} onChange={v => update('address', v)} placeholder={type === 'land' ? "輸入坐落位置或相關位置" : "輸入地址／位置"} highlighted={highlightedField === 'field-address'} />
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
                    <FormInput id="field-storeName" label="所屬店名" value={data?.storeName || ''} onChange={v => update('storeName', v)} placeholder="輸入店名" highlighted={highlightedField === 'field-storeName'} />
                    <FormInput id="field-agentName" label="調查業務" value={data?.agentName || ''} onChange={v => update('agentName', v)} placeholder="輸入姓名" highlighted={highlightedField === 'field-agentName'} />
                </div>
                <div className="space-y-3"><label className="block text-slate-800 font-black mb-2 dynamic-text-h2 text-left leading-normal">填寫日期</label><div className="mt-1"><ROCDatePicker value={data?.fillDate || ''} onChange={(d) => update('fillDate', d)} /></div></div>
            </div>
            <SurveySection id="section-access" highlighted={highlightedField === 'section-access'} title={type === 'factory' || type === 'house' || type === 'land' ? "本物件型態與現況" : "本物件現況"} className={themeBorder} status={getAccessStatus()}>
                {type === 'factory' && (
                    <>
                        <QuestionBlock id="section-propertyType" className={`flex flex-col gap-4 md:gap-6 mb-6 md:mb-8 animate-in fade-in slide-in-from-top-2 ${highlightedField === 'section-propertyType' ? 'error-highlight-anim transition-all duration-500' : 'transition-all duration-500'}`}>
                            <p className="dynamic-text-h2 font-black text-slate-700 text-left leading-normal">本物件型態</p>
                            <AccordionRadio options={FACTORY_PROPERTY_TYPE_OPTIONS} value={data?.propertyType || ''} onChange={(v) => { setData(prev => { const nextIsGroupA = GROUP_A_TYPES.includes(v); const nextSimpleParking = ['獨棟自建廠房', '倉儲物流廠房', '其他特殊工業設施'].includes(v); const nextHideLandDetails = v === '立體化廠辦大樓' || v === '連棟／分組式標準廠房'; const nextHideSoil = v === '立體化廠辦大樓'; const allowedQ9 = nextIsGroupA ? FACILITIES_GROUP_A : FACILITY_OPTIONS; const prevQ9Items = prev.q9_items || []; const nextQ9Items = prevQ9Items.filter(item => allowedQ9.includes(item)); const resetQ9 = prev.q9_hasIssue === '是' && prevQ9Items.length > 0 && nextQ9Items.length === 0 && !prev.q9_hasOther; const keepSolar = nextQ9Items.includes('太陽能光電發電設備'); const keepBooster = nextQ9Items.includes('加壓受水設備'); return { ...prev, propertyType: v, propertyTypeOther: v === '其他特殊工業設施' ? prev.propertyTypeOther : '', house_solar_status: nextIsGroupA ? prev.house_solar_status : '', water_booster: nextIsGroupA ? prev.water_booster : '', water_booster_items: nextIsGroupA ? prev.water_booster_items : [], water_booster_desc: nextIsGroupA ? prev.water_booster_desc : '', q9_hasIssue: resetQ9 ? '' : prev.q9_hasIssue, q9_items: nextQ9Items, q9_solar_maintenance: keepSolar ? prev.q9_solar_maintenance : '', q9_water_booster_items: keepBooster ? prev.q9_water_booster_items : [], q9_water_booster_maintenance: keepBooster ? prev.q9_water_booster_maintenance : '', factory_parking_desc: nextSimpleParking ? prev.factory_parking_desc : '', ...(nextSimpleParking ? { q10_noParking: false, q10_parkTypes: [], q10_rampMechLoc: '', q10_liftMechLoc: '', q10_hasParkTypeOther: false, q10_parkTypeOther: '', q10_parkingNumberType: '', q10_parkingNumberVal: '', q10_carUsage: [], q10_carLotteryMonth: '', q10_hasCarUsageOther: false, q10_carUsageOther: '', q10_measureType: '', q10_dimL: '', q10_dimW: '', q10_dimH: '', q10_mechWeight: '', q10_entryHeight: '', q10_entryHeight_desc: '', q10_laneSection: '', q10_laneSubSection: '', q10_laneNumber: '', q10_motoUsage: [], q10_hasMotoUsageOther: false, q10_motoUsageOther: '', q10_charging: '', q10_chargingOther: '', q11_hasIssue: '', q11_items: [], q11_hasOther: false, q11_other: '', q12_hasNote: '', q12_note: '' } : {}), ...(nextHideLandDetails ? { land_q3_survey: '', land_q3_survey_detail: '', land_q3_survey_other: '', land_q3_survey_date: '', land_q3_dispute: '', land_q3_dispute_desc: '', land_q3_dispute_other: '', land_q4_expro: '', land_q4_expro_other: '', land_q4_resurvey: '', land_q4_resurvey_other: '' } : {}), ...(nextHideSoil ? { soil_q1_status: '', soil_q1_desc: '' } : {}) }; }); }} renderDetail={opt => opt === '其他特殊工業設施' ? <SubItemHighlight><DetailInput value={data.propertyTypeOther || ''} onChange={v => update('propertyTypeOther', v)} placeholder="說明物件型態" /></SubItemHighlight> : null} />
                        </QuestionBlock>
                        <div className="animate-in fade-in slide-in-from-top-2">
                            <BooleanReveal 
                                label="本物件現況"
                                value={data?.access || ''}
                                onChange={(v) => { setData(prev => ({ ...prev, access: v, accessType: v === '不可進入' ? prev.accessType : [], accessOther: v === '不可進入' ? prev.accessOther : '' })); }}
                                options={['可進入', '不可進入']}
                                trigger="不可進入"
                            >
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-6 mb-6 place-items-stretch">{ACCESS_SUB_OPTIONS_FACTORY.map(opt => (<CheckBox key={opt} checked={data?.accessType?.includes(opt) || false} label={opt} onClick={() => handleAccessTypeToggle(opt)} />))}</div>
                                {data?.accessType?.includes('其他未列項目') && (<SubItemHighlight className="w-full"><DetailInput value={data?.accessOther || ''} onChange={v => update('accessOther', v)} placeholder="說明現況" /></SubItemHighlight>)}
                                <div className="mt-4 md:mt-6"><InlineWarning>若為上述現況，建議待整屋搬空／清空後再進行完整調查</InlineWarning></div>
                            </BooleanReveal>
                        </div>
                    </>
                )}
                {type === 'house' && (
                     <QuestionBlock id="section-propertyType" className={`flex flex-col gap-4 md:gap-6 mb-6 md:mb-8 animate-in fade-in slide-in-from-top-2 ${highlightedField === 'section-propertyType' ? 'error-highlight-anim transition-all duration-500' : 'transition-all duration-500'}`}>
                        <p className="dynamic-text-h2 font-black text-slate-700 text-left leading-normal">本物件型態</p>
                        <AccordionRadio options={HOUSE_PROPERTY_TYPE_OPTIONS} value={data?.propertyType || ''} onChange={(v) => { setData(prev => { const nextIsGroupA = GROUP_A_TYPES.includes(v); const allowedQ9 = nextIsGroupA ? FACILITIES_GROUP_A : FACILITY_OPTIONS; const prevQ9Items = prev.q9_items || []; const nextQ9Items = prevQ9Items.filter(item => allowedQ9.includes(item)); const resetQ9 = prev.q9_hasIssue === '是' && prevQ9Items.length > 0 && nextQ9Items.length === 0 && !prev.q9_hasOther; const keepSolar = nextQ9Items.includes('太陽能光電發電設備'); const keepBooster = nextQ9Items.includes('加壓受水設備'); return { ...prev, propertyType: v, propertyTypeOther: v === '其他未列項目' ? prev.propertyTypeOther : '', house_solar_status: nextIsGroupA ? prev.house_solar_status : '', water_booster: nextIsGroupA ? prev.water_booster : '', water_booster_items: nextIsGroupA ? prev.water_booster_items : [], water_booster_desc: nextIsGroupA ? prev.water_booster_desc : '', q9_hasIssue: resetQ9 ? '' : prev.q9_hasIssue, q9_items: nextQ9Items, q9_solar_maintenance: keepSolar ? prev.q9_solar_maintenance : '', q9_water_booster_items: keepBooster ? prev.q9_water_booster_items : [], q9_water_booster_maintenance: keepBooster ? prev.q9_water_booster_maintenance : '' }; }); }} renderDetail={opt => opt === '其他未列項目' ? (
                             <SubItemHighlight>
                                 <DetailInput value={data.propertyTypeOther || ''} onChange={v => update('propertyTypeOther', v)} placeholder="說明現況" />
                             </SubItemHighlight>
                        ) : null} />
                    </QuestionBlock>
                )}
                {type === 'land' && (
                     <QuestionBlock id="section-propertyType" className={`flex flex-col gap-4 md:gap-6 mb-6 md:mb-8 animate-in fade-in slide-in-from-top-2 ${highlightedField === 'section-propertyType' ? 'error-highlight-anim transition-all duration-500' : 'transition-all duration-500'}`}>
                        <p className="dynamic-text-h2 font-black text-slate-700 text-left leading-normal">本物件型態</p>
                        <AccordionRadio options={LAND_PROPERTY_TYPE_OPTIONS} value={data?.propertyType || ''} onChange={(v) => { setData(prev => { const isFarm = v === '農地'; const allowedElecDetails = isFarm ? ['民生用電', '農業用電', '其他未列項目'] : ['獨立電錶', '共有電錶']; const keepElecDetail = allowedElecDetails.includes(prev.land_q1_elec_detail || ''); const allowedLandFac = [...FACILITIES_LAND_BASE, ...(isFarm ? FACILITIES_LAND_FARM_EXTRA : ((v === '建地' || v === '工業地') ? FACILITIES_LAND_BUILD_IND_EXTRA : [])), '其他未列項目']; const prevLandFacItems = prev.land_q7_facilities_items || []; const nextLandFacItems = prevLandFacItems.filter(item => allowedLandFac.includes(item)); const resetLandFac = prev.land_q7_facilities === '是' && prevLandFacItems.length > 0 && nextLandFacItems.length === 0; return { ...prev, propertyType: v, propertyTypeOther: v === '其他未列項目' ? prev.propertyTypeOther : '', land_q1_elec_detail: keepElecDetail ? prev.land_q1_elec_detail : '', land_q1_elec_detail_other: (isFarm && prev.land_q1_elec_detail === '其他未列項目') ? prev.land_q1_elec_detail_other : '', land_q7_fire_setback: v === '工業地' ? prev.land_q7_fire_setback : '', land_q7_road_opened: v === '其他未列項目' ? prev.land_q7_road_opened : '', land_q7_facilities: resetLandFac ? '' : prev.land_q7_facilities, land_q7_facilities_items: nextLandFacItems, land_q7_facilities_other: nextLandFacItems.includes('其他未列項目') ? prev.land_q7_facilities_other : '', land_q2_buildingLine: isFarm ? '' : prev.land_q2_buildingLine, land_q2_buildingLine_other: isFarm ? '' : prev.land_q2_buildingLine_other }; }); }} renderDetail={opt => opt === '其他未列項目' ? (
                             <SubItemHighlight>
                                 <DetailInput value={data.propertyTypeOther || ''} onChange={v => update('propertyTypeOther', v)} placeholder="如：道路用地、公設地" />
                             </SubItemHighlight>
                        ) : null} />
                    </QuestionBlock>
                )}
                {type !== 'factory' && (
                    <BooleanReveal 
                        label={type === 'house' || type === 'land' ? "本物件現況" : ""}
                        value={data?.access || ''}
                        onChange={(v) => { setData(prev => ({ ...prev, access: v, accessType: v === '不可進入' ? prev.accessType : [], accessOther: v === '不可進入' ? prev.accessOther : '' })); }}
                        options={['可進入', '不可進入']}
                        trigger="不可進入"
                    >
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-6 mb-6 place-items-stretch">{(type === 'land' ? ACCESS_SUB_OPTIONS_LAND : (type === 'parking' ? ACCESS_SUB_OPTIONS_PARKING : ACCESS_SUB_OPTIONS)).map(opt => (<CheckBox key={opt} checked={data?.accessType?.includes(opt) || false} label={opt} onClick={() => handleAccessTypeToggle(opt)} />))}</div>
                        {data?.accessType?.includes('其他未列項目') && (<SubItemHighlight className="w-full"><DetailInput value={data?.accessOther || ''} onChange={v => update('accessOther', v)} placeholder="說明現況" /></SubItemHighlight>)}
                        {type !== 'parking' && <div className="mt-4 md:mt-6"><InlineWarning>{type === 'land' ? '若為上述現況，建議待找可進行調查時間點時再進行完整調查' : '若為上述現況，建議待整屋搬空／清空後再進行完整調查'}</InlineWarning></div>}
                    </BooleanReveal>
                )}
            </SurveySection>
        </StepContainer>
    );
});
