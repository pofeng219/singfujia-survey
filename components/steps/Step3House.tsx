import React from 'react';
import {
    FACILITY_OPTIONS, STAIR_ISSUES, WATER_BOOSTER_ITEMS_B,
    FACILITIES_GROUP_A, GROUP_A_TYPES
} from '../../constants';
import {
    CheckBox, SurveySection, SubItemHighlight, DetailInput,
    AccordionRadio, BooleanReveal
} from '../SharedUI';
import { ParkingSection } from '../ComplexSections';
import { StepProps, StepContainer, useSectionStatus } from './StepShared';

export const Step3House = React.memo<StepProps>(({ data, setData, update, toggleArr, type, highlightedField, themeText, parkingLogic, sectionErrorIds }) => {
    const isGroupA = GROUP_A_TYPES.includes(data.propertyType);
    const getStatus = useSectionStatus(data, type, sectionErrorIds);

    return (
        <StepContainer title="第三步：公設／車位" type={type} themeText={themeText}>
            <SurveySection id="section-publicFacilities" highlighted={highlightedField === 'section-publicFacilities'} title="6. 大樓與社區公共設施（可否進入／使用）" status={getStatus('section-publicFacilities')}>
                <AccordionRadio
                    options={['無公共設施', '有公共設施', '無法進入']}
                    value={data?.publicFacilities || ''}
                    onChange={(v) => { setData(prev => ({ ...prev, publicFacilities: v, publicFacilitiesReason: v === '無法進入' ? prev.publicFacilitiesReason : '' })); }}
                    renderDetail={(opt) => {
                        if (opt === '無法進入') {
                            return (
                                <SubItemHighlight>
                                    <DetailInput
                                        value={data.publicFacilitiesReason || ''}
                                        onChange={v => update('publicFacilitiesReason', v)}
                                        placeholder="如：需磁扣感應"
                                    />
                                </SubItemHighlight>
                            );
                        }
                        return null;
                    }}
                />
            </SurveySection>

            <SurveySection id="section-q8" highlighted={highlightedField === 'section-q8'} title="7. 公設空間（梯間／地下室）" status={getStatus('section-q8')}>
                <BooleanReveal
                    label=""
                    value={data?.q8_stairIssue === '否' ? '無異常' : (data?.q8_stairIssue === '是' ? '有異常' : '')}
                    onChange={v => { const val = v === '無異常' ? '否' : (v === '有異常' ? '是' : v); setData(p => ({ ...p, q8_stairIssue: val, q8_stairItems: val === '是' ? p.q8_stairItems : [], q8_stairOther: val === '是' ? p.q8_stairOther : '' })); }}
                    options={['無異常', '有異常']}
                    trigger="有異常"
                >
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-6">
                            {STAIR_ISSUES.map(i => <CheckBox key={i} checked={data?.q8_stairItems?.includes(i) || false} label={i} onClick={() => toggleArr('q8_stairItems', i)} />)}
                        </div>
                        <div className="space-y-3 text-left">
                            <CheckBox checked={data?.q8_stairItems?.includes('其他未列項目') || false} label="其他未列項目" onClick={() => { if (data?.q8_stairItems?.includes('其他未列項目')) update('q8_stairOther', ''); toggleArr('q8_stairItems', '其他未列項目'); }} />
                            {data?.q8_stairItems?.includes('其他未列項目') && <SubItemHighlight><DetailInput value={data.q8_stairOther || ''} onChange={v => update('q8_stairOther', v)} placeholder="說明現況與位置" /></SubItemHighlight>}
                        </div>
                    </div>
                </BooleanReveal>
            </SurveySection>

            <SurveySection id="section-q9" highlighted={highlightedField === 'section-q9'} title="8. 物件與社區內須注意的設施" status={getStatus('section-q9')}>
                <BooleanReveal label="" value={data?.q9_hasIssue === '否' ? '無' : (data?.q9_hasIssue === '是' ? '有' : '')} onChange={v => { const val = v === '無' ? '否' : (v === '有' ? '是' : v); setData(p => ({ ...p, q9_hasIssue: val, q9_items: val === '是' ? p.q9_items : [], q9_solar_maintenance: val === '是' ? p.q9_solar_maintenance : '', q9_water_booster_maintenance: val === '是' ? p.q9_water_booster_maintenance : '', q9_water_booster_items: val === '是' ? p.q9_water_booster_items : [], q9_hasOther: val === '是' ? p.q9_hasOther : false, q9_otherDesc: val === '是' ? p.q9_otherDesc : '' })); }} options={['無', '有']} trigger="有">
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-6">
                            {(isGroupA ? FACILITIES_GROUP_A : FACILITY_OPTIONS).map(i => (
                                <div key={i} className={`flex flex-col ${(i === '太陽能光電發電設備' || i === '加壓受水設備') && data?.q9_items?.includes(i) ? 'col-span-1 md:col-span-2' : ''}`}>
                                    <div className="h-full">
                                        <CheckBox checked={data?.q9_items?.includes(i) || false} label={i} onClick={() => { if (i === '太陽能光電發電設備' && data?.q9_items?.includes(i)) update('q9_solar_maintenance', ''); if (i === '加壓受水設備' && data?.q9_items?.includes(i)) { update('q9_water_booster_items', []); update('q9_water_booster_maintenance', ''); } toggleArr('q9_items', i); }} />
                                    </div>
                                    {/* Original Logic for Solar/Water Booster maintenance (Group B/Apartments) */}
                                    {i === '太陽能光電發電設備' && data?.q9_items?.includes(i) && (
                                        <div className="mt-4 animate-in fade-in slide-in-from-top-2">
                                            <SubItemHighlight>
                                                <p className="font-bold text-xl text-slate-700 mb-3 dark:text-slate-200">
                                                    維護方式：
                                                </p>
                                                <AccordionRadio
                                                    options={['管委會維護', '全體住戶維護']}
                                                    value={data.q9_solar_maintenance || ''}
                                                    onChange={v => update('q9_solar_maintenance', v)}
                                                />
                                            </SubItemHighlight>
                                        </div>
                                    )}
                                    {i === '加壓受水設備' && data?.q9_items?.includes(i) && (
                                        <div className="mt-4 animate-in fade-in slide-in-from-top-2">
                                            <SubItemHighlight>
                                                <div className="mb-4">
                                                    <div className="w-full py-4 px-5 md:py-5 md:px-6 bg-[#FDE047] rounded-xl md:rounded-2xl flex items-start gap-3 shadow-sm dark:bg-yellow-900/40">
                                                        <p className="text-xl md:text-2xl text-red-700 font-bold leading-normal dark:text-red-300 w-full text-left">
                                                            ※加壓受水設備由管委會／全體住戶共同管理維護
                                                        </p>
                                                    </div>
                                                </div>
                                                <p className="font-bold text-xl text-slate-700 mb-3 dark:text-slate-200">設置現況：</p>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    {WATER_BOOSTER_ITEMS_B.map(item => (
                                                        <CheckBox
                                                            key={item}
                                                            checked={data.q9_water_booster_items?.includes(item) || false}
                                                            label={item}
                                                            onClick={() => toggleArr('q9_water_booster_items', item)}
                                                        />
                                                    ))}
                                                </div>
                                            </SubItemHighlight>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                        <div className="space-y-3 text-left">
                            <CheckBox checked={data?.q9_hasOther || false} label="其他未列項目" onClick={() => setData(prev => ({ ...prev, q9_hasOther: !prev.q9_hasOther, q9_otherDesc: prev.q9_hasOther ? '' : prev.q9_otherDesc }))} />
                            {data?.q9_hasOther && <SubItemHighlight><DetailInput value={data.q9_otherDesc || ''} onChange={v => update('q9_otherDesc', v)} placeholder={isGroupA ? "說明現況" : "如：發電機"} /></SubItemHighlight>}
                        </div>
                    </div>
                </BooleanReveal>
            </SurveySection>

            <ParkingSection
                data={data}
                setData={setData}
                update={update}
                toggleArr={toggleArr}
                parkingLogic={parkingLogic}
                startNum={9}
                ids={{ main: 'section-house-parking-main', abnormal: 'section-house-parking-abnormal', supplement: 'section-house-parking-supplement' }}
                highlightedId={highlightedField}
                includeExtras={true}
                status={getStatus('section-house-parking-main')}
            />
        </StepContainer>
    );
});
