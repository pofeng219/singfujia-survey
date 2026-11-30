import React from 'react';
import {
    FACILITIES_LAND_BASE, FACILITIES_LAND_FARM_EXTRA, FACILITIES_LAND_BUILD_IND_EXTRA,
    LAND_WATER_BOOSTER_ITEMS
} from '../../constants';
import {
    CheckBox, SurveySection, SubItemHighlight, DetailInput, InlineWarning,
    AccordionRadio, QuestionBlock, BooleanReveal
} from '../SharedUI';
import { StepProps, StepContainer, useSectionStatus } from './StepShared';

export const Step3Land = React.memo<StepProps>(({ data, setData, update, toggleArr, type, highlightedField, themeText, sectionErrorIds }) => {
    const getStatus = useSectionStatus(data, type, sectionErrorIds);

    // Construct Facilities options dynamically for Land
    let landFacilitiesOptions = [...FACILITIES_LAND_BASE];
    if (data.propertyType === '農地') {
        landFacilitiesOptions = [...landFacilitiesOptions, ...FACILITIES_LAND_FARM_EXTRA];
    } else if (data.propertyType === '建地' || data.propertyType === '工業地') {
        landFacilitiesOptions = [...landFacilitiesOptions, ...FACILITIES_LAND_BUILD_IND_EXTRA];
    }

    return (
        <StepContainer title="第三步：使用現況-2" type={type} themeText={themeText}>
            <SurveySection id="section-land-q6" highlighted={highlightedField === 'section-land-q6'} title="5. 土地禁建、限建現況" status={getStatus('section-land-q6')}>
                <QuestionBlock>
                    <p className="dynamic-text-h2 font-black mb-6 leading-normal">土地禁建、限建現況</p>
                    <AccordionRadio
                        options={['無', '有']}
                        value={data.land_q6_limit === '否' ? '無' : (data.land_q6_limit === '是' ? '有' : '')}
                        onChange={v => {
                            // Fix: Use ternary to allow empty string (deselect)
                            const val = v === '無' ? '否' : (v === '有' ? '是' : '');
                            setData(p => ({ ...p, land_q6_limit: val, land_q6_limit_desc: val === '是' ? p.land_q6_limit_desc : '' }));
                        }}
                        renderDetail={(opt) => opt === '有' ? (
                            <SubItemHighlight>
                                <DetailInput value={data.land_q6_limit_desc || ''} onChange={v => update('land_q6_limit_desc', v)} placeholder="說明現況" />
                            </SubItemHighlight>
                        ) : null}
                    />
                </QuestionBlock>
            </SurveySection>

            <SurveySection id="section-land-q7" highlighted={highlightedField === 'section-land-q7'} title="6. 土地使用現況與地上物" status={getStatus('section-land-q7')}>
                <div className="space-y-8">
                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black text-slate-700 mb-6 leading-normal">現況使用人</p>
                        <AccordionRadio
                            options={['無', '所有權人自用', '非所有權人使用']}
                            value={data.land_q7_user === '無' ? '無' : (data.land_q7_user || '')}
                            onChange={v => setData(p => ({ ...p, land_q7_user: v === '無' ? '無' : v, land_q7_user_detail: v === '非所有權人使用' ? p.land_q7_user_detail : '', land_q7_user_desc: v === '非所有權人使用' ? p.land_q7_user_desc : '' }))}
                            renderDetail={(opt) => opt === '非所有權人使用' ? (
                                <SubItemHighlight>
                                    <div className="space-y-4">
                                        <AccordionRadio
                                            options={['承租中', '無償借用', '被占用', '共有分管', '其他未列項目']}
                                            value={data.land_q7_user_detail || ''}
                                            onChange={v => {
                                                setData(prev => ({ ...prev, land_q7_user_detail: v, land_q7_user_desc: '' })); // Reset desc on change
                                            }}
                                            renderDetail={(opt2) => {
                                                if (['承租中', '無償借用', '被占用', '其他未列項目'].includes(opt2)) {
                                                    return (
                                                        <DetailInput
                                                            value={data.land_q7_user_desc || ''}
                                                            onChange={v => update('land_q7_user_desc', v)}
                                                            placeholder={
                                                                opt2 === '承租中' ? "如：租金／押金、期限等" :
                                                                opt2 === '無償借用' ? "如：借用對象、約定事項等" :
                                                                opt2 === '被占用' ? "說明現況" :
                                                                "說明現況"
                                                            }
                                                        />
                                                    );
                                                }
                                                return null;
                                            }}
                                        />
                                    </div>
                                </SubItemHighlight>
                            ) : null}
                        />
                    </QuestionBlock>

                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black text-slate-700 mb-6 leading-normal">地上定著物-農作物</p>
                        <AccordionRadio
                            options={['無', '有農作物／植栽']}
                            value={data.land_q7_crops === '無' ? '無' : (data.land_q7_crops || '')}
                            onChange={v => setData(p => ({
                                ...p,
                                land_q7_crops: v === '無' ? '無' : v,
                                land_q7_crops_type: v === '有農作物／植栽' ? p.land_q7_crops_type : [],
                                land_q7_crops_econ_detail: v === '有農作物／植栽' ? p.land_q7_crops_econ_detail : '',
                                land_q7_crops_econ_detail_other: v === '有農作物／植栽' ? p.land_q7_crops_econ_detail_other : '',
                                land_q7_crops_land_detail: v === '有農作物／植栽' ? p.land_q7_crops_land_detail : '',
                                land_q7_crops_land_detail_other: v === '有農作物／植栽' ? p.land_q7_crops_land_detail_other : '',
                                land_q7_crops_other: v === '有農作物／植栽' ? p.land_q7_crops_other : ''
                            }))}
                            renderDetail={(opt) => opt === '有農作物／植栽' ? (
                                <SubItemHighlight>
                                    <div className="space-y-6">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            {['經濟作物', '景觀植栽', '雜樹／荒廢', '其他未列項目'].map(opt2 => (
                                                <CheckBox
                                                    key={opt2}
                                                    checked={data.land_q7_crops_type?.includes(opt2) || false}
                                                    label={opt2}
                                                    onClick={() => {
                                                        const arr = Array.isArray(data.land_q7_crops_type) ? data.land_q7_crops_type : [];
                                                        if (arr.includes(opt2)) {
                                                            setData(prev => ({
                                                                ...prev,
                                                                land_q7_crops_type: arr.filter(i => i !== opt2),
                                                                land_q7_crops_econ_detail: opt2 === '經濟作物' ? '' : prev.land_q7_crops_econ_detail,
                                                                land_q7_crops_econ_detail_other: opt2 === '經濟作物' ? '' : prev.land_q7_crops_econ_detail_other,
                                                                land_q7_crops_land_detail: opt2 === '景觀植栽' ? '' : prev.land_q7_crops_land_detail,
                                                                land_q7_crops_land_detail_other: opt2 === '景觀植栽' ? '' : prev.land_q7_crops_land_detail_other,
                                                                land_q7_crops_other: opt2 === '其他未列項目' ? '' : prev.land_q7_crops_other
                                                            }));
                                                        } else {
                                                            setData(prev => ({ ...prev, land_q7_crops_type: [...arr, opt2] }));
                                                        }
                                                    }}
                                                />
                                            ))}
                                        </div>

                                        {data.land_q7_crops_type?.includes('經濟作物') && (
                                            <div className="p-4 bg-white rounded-xl border-2 border-slate-200">
                                                <p className="font-bold text-xl mb-3">經濟作物處理方式：</p>
                                                <AccordionRadio
                                                    options={['隨同移轉', '賣方清除', '其他未列項目']}
                                                    value={data.land_q7_crops_econ_detail || ''}
                                                    onChange={v => { update('land_q7_crops_econ_detail', v); if (v !== '其他未列項目') update('land_q7_crops_econ_detail_other', ''); }}
                                                    renderDetail={o => o === '其他未列項目' ? <DetailInput value={data.land_q7_crops_econ_detail_other || ''} onChange={v => update('land_q7_crops_econ_detail_other', v)} placeholder="說明現況" /> : null}
                                                />
                                            </div>
                                        )}

                                        {data.land_q7_crops_type?.includes('景觀植栽') && (
                                            <div className="p-4 bg-white rounded-xl border-2 border-slate-200">
                                                <p className="font-bold text-xl mb-3">景觀植栽處理方式：</p>
                                                <AccordionRadio
                                                    options={['隨同移轉', '賣方清除', '其他未列項目']}
                                                    value={data.land_q7_crops_land_detail || ''}
                                                    onChange={v => { update('land_q7_crops_land_detail', v); if (v !== '其他未列項目') update('land_q7_crops_land_detail_other', ''); }}
                                                    renderDetail={o => o === '其他未列項目' ? <DetailInput value={data.land_q7_crops_land_detail_other || ''} onChange={v => update('land_q7_crops_land_detail_other', v)} placeholder="說明現況" /> : null}
                                                />
                                            </div>
                                        )}

                                        {data.land_q7_crops_type?.includes('其他未列項目') && (
                                            <SubItemHighlight><DetailInput value={data.land_q7_crops_other || ''} onChange={v => update('land_q7_crops_other', v)} placeholder="說明現況" /></SubItemHighlight>
                                        )}
                                    </div>
                                </SubItemHighlight>
                            ) : null}
                        />
                    </QuestionBlock>

                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black text-slate-700 mb-6 leading-normal">地上定著物-建築物／工作物</p>
                        <AccordionRadio
                            options={['無', '有建築物／工作物']}
                            value={data.land_q7_build === '無' ? '無' : (data.land_q7_build || '')}
                            onChange={v => setData(p => ({
                                ...p,
                                land_q7_build: v === '無' ? '無' : v,
                                land_q7_build_type: v === '有建築物／工作物' ? p.land_q7_build_type : [],
                                land_q7_build_reg_ownership: v === '有建築物／工作物' ? p.land_q7_build_reg_ownership : '',
                                land_q7_build_reg_detail: v === '有建築物／工作物' ? p.land_q7_build_reg_detail : '',
                                land_q7_build_unreg_ownership: v === '有建築物／工作物' ? p.land_q7_build_unreg_ownership : '',
                                land_q7_build_unreg_detail: v === '有建築物／工作物' ? p.land_q7_build_unreg_detail : '',
                                land_q7_build_other: v === '有建築物／工作物' ? p.land_q7_build_other : ''
                            }))}
                            renderDetail={(opt) => opt === '有建築物／工作物' ? (
                                <SubItemHighlight>
                                    <div className="space-y-4">
                                        {['有保存登記', '未保存登記', '小廟', '墳墓', '其他未列項目'].map(bType => (
                                            <div key={bType} className="space-y-3">
                                                <CheckBox
                                                    checked={data.land_q7_build_type?.includes(bType) || false}
                                                    label={bType}
                                                    onClick={() => {
                                                        const arr = Array.isArray(data.land_q7_build_type) ? data.land_q7_build_type : [];
                                                        if (arr.includes(bType)) {
                                                            setData(prev => ({
                                                                ...prev,
                                                                land_q7_build_type: arr.filter(i => i !== bType),
                                                                land_q7_build_reg_ownership: bType === '有保存登記' ? '' : prev.land_q7_build_reg_ownership,
                                                                land_q7_build_reg_detail: bType === '有保存登記' ? '' : prev.land_q7_build_reg_detail,
                                                                land_q7_build_unreg_ownership: bType === '未保存登記' ? '' : prev.land_q7_build_unreg_ownership,
                                                                land_q7_build_unreg_detail: bType === '未保存登記' ? '' : prev.land_q7_build_unreg_detail,
                                                                land_q7_build_other: bType === '其他未列項目' ? '' : prev.land_q7_build_other
                                                            }));
                                                        } else {
                                                            setData(prev => ({ ...prev, land_q7_build_type: [...arr, bType] }));
                                                        }
                                                    }}
                                                />
                                                {data.land_q7_build_type?.includes(bType) && (
                                                    <div className="pl-6 md:pl-8 animate-in fade-in zoom-in-95 duration-200">
                                                        {bType === '有保存登記' && (
                                                            <div className="p-4 bg-white rounded-xl border-2 border-slate-200"><AccordionRadio options={['所有權人擁有', '出租中', '其他未列項目']} value={data.land_q7_build_reg_ownership || ''} onChange={v => setData(prev => ({ ...prev, land_q7_build_reg_ownership: v, land_q7_build_reg_detail: v === '其他未列項目' ? prev.land_q7_build_reg_detail : '' }))} renderDetail={(opt3) => opt3 === '其他未列項目' ? <DetailInput value={data.land_q7_build_reg_detail || ''} onChange={v => update('land_q7_build_reg_detail', v)} placeholder="說明現況" /> : null} /></div>
                                                        )}
                                                        {bType === '未保存登記' && (
                                                            <div className="p-4 bg-white rounded-xl border-2 border-slate-200"><AccordionRadio options={['擁有稅籍（有稅籍證明）', '出租中', '其他未列項目']} value={data.land_q7_build_unreg_ownership === '擁有稅籍(有稅籍證明)' ? '擁有稅籍（有稅籍證明）' : (data.land_q7_build_unreg_ownership || '')} onChange={v => setData(prev => ({ ...prev, land_q7_build_unreg_ownership: v, land_q7_build_unreg_detail: v === '其他未列項目' ? prev.land_q7_build_unreg_detail : '' }))} renderDetail={(opt3) => opt3 === '其他未列項目' ? <DetailInput value={data.land_q7_build_unreg_detail || ''} onChange={v => update('land_q7_build_unreg_detail', v)} placeholder="說明現況" /> : null} /></div>
                                                        )}
                                                        {bType === '其他未列項目' && (
                                                            <DetailInput value={data.land_q7_build_other || ''} onChange={v => update('land_q7_build_other', v)} placeholder="說明現況" />
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </SubItemHighlight>
                            ) : null}
                        />
                    </QuestionBlock>

                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black text-slate-700 mb-6 leading-normal">太陽能光電發電設備</p>
                        <AccordionRadio
                            options={['無設置', '合法設置', '私人設置']}
                            value={data.land_q7_solar === '無' || data.land_q7_solar === '無設置' ? '無設置' : (data.land_q7_solar || '')}
                            onChange={v => setData(p => ({ ...p, land_q7_solar: v }))}

                        />
                    </QuestionBlock>

                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black mb-4 text-slate-800 dark:text-slate-100 leading-normal">加壓受水設備</p>
                        <div className="mb-6">
                            <InlineWarning>※本項由使用者自行管理維護，若物件型態為道路用地／公設地，確認是否為自來水公司之公共設施，或鄰地非法占用</InlineWarning>
                        </div>
                        <AccordionRadio
                            options={['無設置', '有設置']}
                            value={data.land_water_booster === '無設置' || data.land_water_booster === '無' ? '無設置' : (data.land_water_booster === '有設置' || data.land_water_booster === '有' ? '有設置' : '')}
                            onChange={v => {
                                setData(prev => ({
                                    ...prev,
                                    land_water_booster: v,
                                    land_water_booster_items: (v === '無設置' || v === '') ? [] : prev.land_water_booster_items
                                }));
                            }}
                            renderDetail={(opt) => opt === '有設置' ? (
                                <SubItemHighlight>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {LAND_WATER_BOOSTER_ITEMS.map(item => (
                                            <CheckBox
                                                key={item}
                                                checked={data.land_water_booster_items?.includes(item) || false}
                                                label={item}
                                                onClick={() => toggleArr('land_water_booster_items', item)}
                                            />
                                        ))}
                                    </div>
                                </SubItemHighlight>
                            ) : null}
                        />
                    </QuestionBlock>

                    {data.propertyType === '工業地' && (
                        <QuestionBlock>
                            <p className="dynamic-text-h2 font-black text-slate-700 mb-2 leading-normal">防火間隔與區劃現況</p>
                            <div className="mb-4"><InlineWarning>※須符合消防法規，更直接關係到這塊地能否合法進行「工廠登記」以及未來的營運安全</InlineWarning></div>
                            <AccordionRadio
                                options={['無', '有']}
                                value={data.land_q7_fire_setback === '否' ? '無' : (data.land_q7_fire_setback === '是' ? '有' : '')}
                                onChange={v => {
                                    // Fix: Use ternary to allow empty string (deselect)
                                    const val = v === '無' ? '否' : (v === '有' ? '是' : '');
                                    update('land_q7_fire_setback', val);
                                }}

                            />
                        </QuestionBlock>
                    )}

                    {data.propertyType === '其他未列項目' && (
                        <QuestionBlock>
                            <p className="dynamic-text-h2 font-black text-slate-700 mb-4 leading-normal">計畫道路開闢現況</p>
                            <AccordionRadio
                                options={['無', '有']}
                                value={data.land_q7_road_opened === '否' ? '無' : (data.land_q7_road_opened === '是' ? '有' : '')}
                                onChange={v => {
                                    // Fix: Use ternary to allow empty string (deselect)
                                    const val = v === '無' ? '否' : (v === '有' ? '是' : '');
                                    update('land_q7_road_opened', val);
                                }}

                            />
                        </QuestionBlock>
                    )}
                </div>
            </SurveySection>

            {/* NEW Q7 for Land */}
            <SurveySection id="section-land-q7-facilities" highlighted={highlightedField === 'section-land-q7-facilities'} title="7. 本案或周圍須注意設施" status={getStatus('section-land-q7-facilities')}>
                <BooleanReveal label="" value={data?.land_q7_facilities === '否' ? '無' : (data?.land_q7_facilities === '是' ? '有' : '')} onChange={v => { const val = v === '無' ? '否' : (v === '有' ? '是' : v); setData(p => ({ ...p, land_q7_facilities: val, land_q7_facilities_items: val === '是' ? p.land_q7_facilities_items : [], land_q7_facilities_other: val === '是' ? p.land_q7_facilities_other : '' })); }} options={['無', '有']} trigger="有">
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-6">
                            {landFacilitiesOptions.map(i => (
                                <div key={i} className="flex flex-col">
                                    <div className="h-full">
                                        <CheckBox checked={data?.land_q7_facilities_items?.includes(i) || false} label={i} onClick={() => toggleArr('land_q7_facilities_items', i)} />
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="space-y-3 text-left">
                            <CheckBox checked={data?.land_q7_facilities_items?.includes('其他未列項目') || false} label="其他未列項目" onClick={() => { if (data?.land_q7_facilities_items?.includes('其他未列項目')) update('land_q7_facilities_other', ''); toggleArr('land_q7_facilities_items', '其他未列項目'); }} />
                            {data?.land_q7_facilities_items?.includes('其他未列項目') && <SubItemHighlight><DetailInput value={data.land_q7_facilities_other || ''} onChange={v => update('land_q7_facilities_other', v)} placeholder="說明現況" /></SubItemHighlight>}
                        </div>
                    </div>
                </BooleanReveal>
            </SurveySection>
        </StepContainer>
    );
});
