import React from 'react';
import {
    FACILITY_OPTIONS, FACTORY_FLOOR_OPTS, FACTORY_FIRE_OPTS,
    FACTORY_WASTE_OPTS, FACTORY_DOCK_OPTS, FACTORY_TRUCK_OPTS,
    WATER_BOOSTER_ITEMS_B, FACILITIES_GROUP_A, GROUP_A_TYPES
} from '../../constants';
import {
    CheckBox, SurveySection, SubItemHighlight, DetailInput,
    AccordionRadio, QuestionBlock, BooleanReveal, UnitInput
} from '../SharedUI';
import { UtilitiesSection, ParkingSection } from '../ComplexSections';
import { StepProps, StepContainer, getFactoryHeightLabel, useSectionStatus } from './StepShared';

export const Step3Factory = React.memo<StepProps>(({ data, setData, update, toggleArr, type, highlightedField, themeText, parkingLogic, sectionErrorIds }) => {
    const isGroupA = GROUP_A_TYPES.includes(data.propertyType);
    const simpleParking = ['獨棟自建廠房', '倉儲物流廠房', '其他特殊工業設施'].includes(data.propertyType);
    const getStatus = useSectionStatus(data, type, sectionErrorIds);

    return (
        <StepContainer title="第三步：設備現況" type={type} themeText={themeText}>
            {/* 5. Structure */}
            <SurveySection id="section-factory-struct" highlighted={highlightedField === 'section-factory-struct'} title="5. 廠房結構與消防安全" status={getStatus('section-factory-struct')}>
                <div className="space-y-8">
                    <QuestionBlock>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-start gap-4 mb-6">
                            <p className="dynamic-text-h2 font-black text-slate-700 m-0 leading-none">廠房規格</p>
                            <div className="mt-2 sm:mt-0">
                                <CheckBox
                                    checked={data.factory_spec_unknown || false}
                                    label="無法確認／依使照為準"
                                    onClick={() => {
                                        const newVal = !data.factory_spec_unknown;
                                        setData(p => ({
                                            ...p,
                                            factory_spec_unknown: newVal,
                                            factory_height: newVal ? '' : p.factory_height,
                                            factory_width: newVal ? '' : p.factory_width,
                                            factory_depth: newVal ? '' : p.factory_depth,
                                            factory_floor_height: newVal ? '' : p.factory_floor_height
                                        }));
                                    }}
                                />
                            </div>
                        </div>
                        <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start transition-opacity duration-300 ${data.factory_spec_unknown ? 'opacity-40 pointer-events-none' : ''}`}>
                            <div className="w-full">
                                <UnitInput
                                    unit="m"
                                    value={data.factory_height || ''}
                                    onChange={v => update('factory_height', v)}
                                    placeholder={getFactoryHeightLabel(data.propertyType)}
                                    disabled={data.factory_spec_unknown}
                                />
                                {getFactoryHeightLabel(data.propertyType) === '滴水高度' && (
                                    <p className="text-red-500 text-sm mt-1 font-bold">※滴水高度：屋頂最低處至地面之垂直高度</p>
                                )}
                            </div>
                            <UnitInput
                                unit="m"
                                value={data.factory_width || ''}
                                onChange={v => update('factory_width', v)}
                                placeholder="面寬"
                                disabled={data.factory_spec_unknown}
                            />
                            <UnitInput
                                unit="m"
                                value={data.factory_depth || ''}
                                onChange={v => update('factory_depth', v)}
                                placeholder="深度"
                                disabled={data.factory_spec_unknown}
                            />
                            <UnitInput
                                unit="m"
                                value={data.factory_floor_height || ''}
                                onChange={v => update('factory_floor_height', v)}
                                placeholder="樓板高度"
                                disabled={data.factory_spec_unknown}
                            />
                        </div>

                        <div className="mt-8 space-y-4">
                            <p className="dynamic-text-h2 font-black text-slate-700 dark:text-slate-200">地板狀況</p>
                            <div className="space-y-3 pt-2">
                                {FACTORY_FLOOR_OPTS.map(opt => (
                                    <div key={opt} className="space-y-3">
                                        <CheckBox
                                            checked={data.factory_floor_condition?.includes(opt) || false}
                                            label={opt}
                                            onClick={() => { if (opt === '其他未列項目' && data.factory_floor_condition?.includes(opt)) update('factory_floor_condition_other', ''); toggleArr('factory_floor_condition', opt); }}
                                        />
                                        {opt === '其他未列項目' && data.factory_floor_condition?.includes(opt) && (
                                            <div className="pl-6 md:pl-8 animate-in fade-in zoom-in-95 duration-200">
                                                <DetailInput value={data.factory_floor_condition_other || ''} onChange={v => update('factory_floor_condition_other', v)} placeholder="說明現況" />
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </QuestionBlock>

                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black text-slate-700 mb-6">定期做消防檢測</p>
                        <AccordionRadio
                            options={['是', '否']}
                            value={data.factory_fire_inspection || ''}
                            onChange={v => setData(p => ({
                                ...p,
                                factory_fire_inspection: v,
                                factory_fire_inspection_date: v === '是' ? p.factory_fire_inspection_date : ''
                            }))}
                            renderDetail={(opt) => opt === '是' ? (
                                <SubItemHighlight>
                                    <p className="font-bold text-slate-700 dark:text-slate-200 mb-2">最近檢測日期或檢測紀錄</p>
                                    <DetailInput
                                        value={data.factory_fire_inspection_date || ''}
                                        onChange={v => update('factory_fire_inspection_date', v)}
                                        placeholder="輸入日期"
                                    />
                                </SubItemHighlight>
                            ) : null}
                        />
                    </QuestionBlock>

                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black text-slate-700 mb-6">消防設施</p>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {FACTORY_FIRE_OPTS.map(opt => <CheckBox key={opt} checked={data.factory_fire_safety?.includes(opt) || false} label={opt} onClick={() => toggleArr('factory_fire_safety', opt)} />)}
                        </div>
                        <div className="mt-4">
                            <CheckBox checked={data.factory_fire_safety?.includes('其他未列項目') || false} label="其他未列項目" onClick={() => { if (data.factory_fire_safety?.includes('其他未列項目')) update('factory_fire_safety_other', ''); toggleArr('factory_fire_safety', '其他未列項目'); }} />
                            {data.factory_fire_safety?.includes('其他未列項目') && <SubItemHighlight><DetailInput value={data.factory_fire_safety_other || ''} onChange={v => update('factory_fire_safety_other', v)} placeholder="說明現況" /></SubItemHighlight>}
                        </div>
                    </QuestionBlock>
                </div>
            </SurveySection>

            {/* 6. Utilities */}
            <UtilitiesSection data={data} setData={setData} title="6. 電、水、瓦斯與其他設施現況" type={type} id="section-factory-q6" highlightedId={highlightedField} status={getStatus('section-factory-q6')} />

            {/* 7. Hardware */}
            <SurveySection id="section-factory-hardware" highlighted={highlightedField === 'section-factory-hardware'} title="7. 廠房硬體設施" status={getStatus('section-factory-hardware')}>
                <div className="space-y-8">
                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black text-slate-700 mb-6">貨梯設施</p>
                        <AccordionRadio
                            options={['無', '純貨梯', '客貨兩用梯', '客貨梯分離']}
                            value={data.factory_elevator || ''}
                            onChange={v => {
                                const hasElevator = v === '純貨梯' || v === '客貨兩用梯' || v === '客貨梯分離';
                                setData(p => ({
                                    ...p,
                                    factory_elevator: v,
                                    factory_elevator_status: hasElevator ? p.factory_elevator_status : '',
                                    factory_elevator_capacity: hasElevator ? p.factory_elevator_capacity : '',
                                    factory_elevator_dim: hasElevator ? p.factory_elevator_dim : '',
                                    factory_elevator_door_dim: hasElevator ? p.factory_elevator_door_dim : ''
                                }));
                            }}
                            renderDetail={(opt) => (opt === '純貨梯' || opt === '客貨兩用梯' || opt === '客貨梯分離') ? (
                                <SubItemHighlight>
                                    <div className="space-y-6">
                                        <AccordionRadio options={['可運作', '故障／停用']} value={data.factory_elevator_status || ''} onChange={v => update('factory_elevator_status', v)} />
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                            <div>
                                                <span className="font-bold mb-2 block text-slate-700">載重</span>
                                                <UnitInput unit="kg" value={data.factory_elevator_capacity || ''} onChange={v => update('factory_elevator_capacity', v)} placeholder="輸入公斤數（如：2000）" />
                                            </div>
                                            <div>
                                                <span className="font-bold mb-2 block text-slate-700">車廂尺寸</span>
                                                <UnitInput unit="公分" value={data.factory_elevator_dim || ''} onChange={v => update('factory_elevator_dim', v)} placeholder="長×寬×高" />
                                            </div>
                                            <div>
                                                <span className="font-bold mb-2 block text-slate-700">開門尺寸</span>
                                                <UnitInput unit="公分" value={data.factory_elevator_door_dim || ''} onChange={v => update('factory_elevator_door_dim', v)} placeholder="寬×高" />
                                            </div>
                                        </div>
                                    </div>
                                </SubItemHighlight>
                            ) : null}
                        />
                    </QuestionBlock>

                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black text-slate-700 mb-6">天車設施</p>
                        <AccordionRadio
                            options={['無', '有']}
                            value={data.factory_crane || ''}
                            onChange={v => setData(p => ({ ...p, factory_crane: v, factory_crane_desc: v === '有' ? p.factory_crane_desc : '' }))}
                            renderDetail={(opt) => {
                                if (opt === '有') return (
                                    <SubItemHighlight>
                                        <DetailInput value={data.factory_crane_desc || ''} onChange={v => update('factory_crane_desc', v)} placeholder="如：天車噸數" />
                                    </SubItemHighlight>
                                );
                                return null;
                            }}
                        />
                    </QuestionBlock>

                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black text-slate-700 mb-6">廢水／廢氣排放</p>
                        <AccordionRadio
                            options={FACTORY_WASTE_OPTS}
                            value={data.factory_waste || ''}
                            onChange={v => setData(p => ({
                                ...p,
                                factory_waste: v,
                                factory_waste_has_detail: v === '有' ? p.factory_waste_has_detail : '',
                                factory_waste_desc: v === '其他未列項目' ? p.factory_waste_desc : ''
                            }))}
                            renderDetail={(opt) => {
                                if (opt === '有') {
                                    return (
                                        <SubItemHighlight>
                                            <AccordionRadio
                                                options={['已納管', '自有處理']}
                                                value={data.factory_waste_has_detail || ''}
                                                onChange={v => update('factory_waste_has_detail', v)}
                                            />
                                        </SubItemHighlight>
                                    );
                                }
                                if (opt === '其他未列項目') {
                                    return (
                                        <SubItemHighlight>
                                            <DetailInput value={data.factory_waste_desc || ''} onChange={v => update('factory_waste_desc', v)} placeholder="說明現況" />
                                        </SubItemHighlight>
                                    );
                                }
                                return null;
                            }}
                        />
                    </QuestionBlock>
                </div>
            </SurveySection>

            {/* 8. Logistics */}
            <SurveySection id="section-factory-logistics" highlighted={highlightedField === 'section-factory-logistics'} title="8. 物流動線" status={getStatus('section-factory-logistics')}>
                <div className="space-y-8">
                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black text-slate-700 mb-6">卸貨碼頭</p>
                        <AccordionRadio options={FACTORY_DOCK_OPTS} value={data.factory_loading_dock || ''} onChange={v => update('factory_loading_dock', v)} />
                    </QuestionBlock>
                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black text-slate-700 mb-6">大車進出</p>
                        <AccordionRadio options={FACTORY_TRUCK_OPTS} value={data.factory_truck_access || ''} onChange={v => update('factory_truck_access', v)} />
                        <div className="mt-4">
                            <p className="dynamic-text-h2 font-black text-slate-700 mb-4 dark:text-slate-200">迴轉空間／緩衝區（選填）</p>
                            <DetailInput value={data.factory_truck_buffer || ''} onChange={v => update('factory_truck_buffer', v)} placeholder="說明現況" />
                        </div>
                    </QuestionBlock>
                </div>
            </SurveySection>

            {/* 9. Parking */}
            {simpleParking ? (
                <SurveySection id="section-factory-parking" highlighted={highlightedField === 'section-factory-parking'} title="9. 車位資訊" status={getStatus('section-factory-parking')}>
                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black text-slate-700 mb-4">停車資訊說明</p>
                        <DetailInput value={data.factory_parking_desc || ''} onChange={v => update('factory_parking_desc', v)} placeholder="如：門口可停3台車" />
                    </QuestionBlock>
                </SurveySection>
            ) : (
                <ParkingSection
                    data={data}
                    setData={setData}
                    update={update}
                    toggleArr={toggleArr}
                    parkingLogic={parkingLogic}
                    startNum={9}
                    ids={{ main: 'section-factory-parking', abnormal: 'section-factory-parking-abn', supplement: 'section-factory-parking-sup' }}
                    highlightedId={highlightedField}
                    includeExtras={true}
                    isFactory={true}
                    status={getStatus('section-factory-parking')}
                />
            )}

            {/* 10. Facilities (Similar to House Q9) */}
            <SurveySection id="section-factory-q10" highlighted={highlightedField === 'section-factory-q10'} title="10. 本案或周圍須注意設施" status={getStatus('section-factory-q10')}>
                <BooleanReveal label="" value={data?.q9_hasIssue === '否' ? '無' : (data?.q9_hasIssue === '是' ? '有' : '')} onChange={v => { const val = v === '無' ? '否' : (v === '有' ? '是' : v); setData(p => ({ ...p, q9_hasIssue: val, q9_items: val === '是' ? p.q9_items : [], q9_solar_maintenance: val === '是' ? p.q9_solar_maintenance : '', q9_water_booster_maintenance: val === '是' ? p.q9_water_booster_maintenance : '', q9_water_booster_items: val === '是' ? p.q9_water_booster_items : [], q9_hasOther: val === '是' ? p.q9_hasOther : false, q9_otherDesc: val === '是' ? p.q9_otherDesc : '' })); }} options={['無', '有']} trigger="有">
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-6">
                            {(isGroupA ? FACILITIES_GROUP_A : FACILITY_OPTIONS).map(i => (
                                <div key={i} className={`flex flex-col ${(i === '太陽能光電發電設備' || i === '加壓受水設備') && data?.q9_items?.includes(i) ? 'col-span-1 md:col-span-2' : ''}`}>
                                    <div className="h-full">
                                        <CheckBox checked={data?.q9_items?.includes(i) || false} label={i} onClick={() => { if (i === '太陽能光電發電設備' && data?.q9_items?.includes(i)) update('q9_solar_maintenance', ''); if (i === '加壓受水設備' && data?.q9_items?.includes(i)) { update('q9_water_booster_items', []); update('q9_water_booster_maintenance', ''); } toggleArr('q9_items', i); }} />
                                    </div>
                                    {i === '太陽能光電發電設備' && data?.q9_items?.includes(i) && (
                                        <div className="mt-4 animate-in fade-in slide-in-from-top-2">
                                            <SubItemHighlight>
                                                <p className="font-bold text-xl text-slate-700 mb-3 dark:text-slate-200">
                                                    維護方式：
                                                </p>
                                                <AccordionRadio
                                                    options={['管委會維護', '全體住戶維護', '使用者自行管理維護']}
                                                    value={data.q9_solar_maintenance || ''}
                                                    onChange={v => update('q9_solar_maintenance', v)}
                                                />
                                            </SubItemHighlight>
                                        </div>
                                    )}
                                    {i === '加壓受水設備' && data?.q9_items?.includes(i) && (
                                        <div className="mt-4 animate-in fade-in slide-in-from-top-2">
                                            <SubItemHighlight>
                                                <p className="font-bold text-xl text-slate-700 mb-3 dark:text-slate-200">維護方式：</p>
                                                <AccordionRadio
                                                    options={['管委會維護', '全體住戶維護', '使用者自行管理維護']}
                                                    value={data.q9_water_booster_maintenance || ''}
                                                    onChange={v => update('q9_water_booster_maintenance', v)}
                                                />

                                                <div className="mt-8">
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
                                                </div>
                                            </SubItemHighlight>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                        <div className="space-y-3 text-left"><CheckBox checked={data?.q9_hasOther || false} label="其他未列項目" onClick={() => setData(prev => ({ ...prev, q9_hasOther: !prev.q9_hasOther, q9_otherDesc: prev.q9_hasOther ? '' : prev.q9_otherDesc }))} />{data?.q9_hasOther && <SubItemHighlight><DetailInput value={data.q9_otherDesc || ''} onChange={v => update('q9_otherDesc', v)} placeholder={isGroupA ? "說明現況" : "如：發電機"} /></SubItemHighlight>}</div>
                    </div>
                </BooleanReveal>
            </SurveySection>
        </StepContainer>
    );
});
