import React from 'react';
import { SurveyData, SurveyType } from '../../types';
import { GROUP_A_TYPES, WATER_BOOSTER_ITEMS_A } from '../../constants';
import {
    CheckBox, SurveySection, SubItemHighlight, DetailInput,
    InlineWarning, AccordionRadio, QuestionBlock, SectionStatus
} from '../SharedUI';

export const UtilitiesSection = ({
    data,
    setData,
    title,
    type,
    id,
    highlightedId,
    status = 'neutral'
}: {
    data: SurveyData;
    setData: React.Dispatch<React.SetStateAction<SurveyData>>;
    title: string;
    type: SurveyType;
    id: string;
    highlightedId: string | null;
    status?: SectionStatus;
}) => {
    const update = (key: keyof SurveyData, val: any) => setData(p => ({ ...p, [key]: val }));

    // Helper for toggling array items (New needed for Water Booster items)
    const toggleArr = (key: keyof SurveyData, val: string) => setData(p => {
        const arr = Array.isArray(p[key]) ? p[key] as string[] : [];
        return { ...p, [key]: arr.includes(val) ? arr.filter(i => i !== val) : [...arr, val] };
    });

    const waterOptions = ['自來水', '地下水', '水利溝渠', '湖水／池塘'];
    const filteredWaterOptions = type === 'factory'
        ? waterOptions.filter(o => o !== '水利溝渠' && o !== '湖水／池塘')
        : waterOptions;

    const getOtherFacilityPlaceholder = () => {
        if (type === 'land') {
            if (data.propertyType === '農地') return "如：化糞池、抽水馬達等";
            if (data.propertyType === '建地') return "如：瓦斯、電信箱等";
            if (data.propertyType === '工業地') return "如：高壓電、工業排水等";
        }
        return "如：監視器、熱水器等";
    };

    // Determine if we show Water Booster in Step 2 (Group A)
    // UPDATE: Explicitly exclude 'land' type because Land Survey has its own Water Booster section in Step 3
    const showWaterBooster = type !== 'land' && GROUP_A_TYPES.includes(data.propertyType);

    return (
        <SurveySection id={id} highlighted={highlightedId === id} title={title} status={status}>
            <div className="space-y-8">
                <QuestionBlock>
                    <p className="dynamic-text-h2 font-black mb-2 text-slate-800 dark:text-slate-100 leading-normal">
                        {type === 'factory' ? '供電類型' : '電力供應現況'}
                    </p>
                    {type === 'factory' ? (
                        <div className="mb-6"><InlineWarning>※請務必拍照電費單或電盤再行確認</InlineWarning></div>
                    ) : type === 'land' ? null : (
                        <p className="text-xl font-bold text-rose-600 mb-6 dark:text-rose-400">（請務必索取並詳見台電電費單）</p>
                    )}

                    {type === 'factory' ? (
                        <div className="space-y-6">
                            <AccordionRadio
                                options={['無電力（需自行申請）', '一般用電（單相 110V／220V，僅供照明冷氣）', '動力用電（三相電）', '現場無法判斷（需詳閱電費單）', '其他未列項目']}
                                value={
                                    data?.land_q1_elec === '無電力(需自行申請)' ? '無電力（需自行申請）' :
                                    data?.land_q1_elec === '一般用電(單相 110V／220V，僅供照明冷氣)' ? '一般用電（單相 110V／220V，僅供照明冷氣）' :
                                    data?.land_q1_elec === '動力用電(三相電)' ? '動力用電（三相電）' :
                                    data?.land_q1_elec === '現場無法判斷 (需詳閱電費單)' ? '現場無法判斷（需詳閱電費單）' :
                                    (data?.land_q1_elec || '')
                                }
                                onChange={v => {
                                    setData(prev => {
                                        const isPower = v.includes('一般用電') || v.includes('動力用電');
                                        const needsVoltage = v.includes('動力用電');
                                        return {
                                            ...prev,
                                            land_q1_elec: v,
                                            land_q1_elec_other: v === '其他未列項目' ? prev.land_q1_elec_other : '',
                                            land_q1_elec_meter: isPower ? prev.land_q1_elec_meter : '',
                                            land_q1_elec_voltage: needsVoltage ? prev.land_q1_elec_voltage : '',
                                            land_q1_elec_capacity: isPower ? prev.land_q1_elec_capacity : '',
                                            land_q1_elec_capacity_other: isPower ? prev.land_q1_elec_capacity_other : ''
                                        };
                                    });
                                }}
                                renderDetail={(opt) => {
                                    if (opt === '其他未列項目') {
                                        return <SubItemHighlight><DetailInput value={data.land_q1_elec_other || ''} onChange={v => update('land_q1_elec_other', v)} placeholder="如：發電機、太陽能" /></SubItemHighlight>;
                                    }
                                    if (opt.includes('一般用電') || opt.includes('動力用電')) {
                                        return (
                                            <div className="mt-4 animate-in fade-in slide-in-from-top-4 duration-500">
                                                <SubItemHighlight>
                                                    <div className="space-y-8">
                                                        <div>
                                                            <p className="dynamic-text-h2 font-black text-slate-700 mb-3 dark:text-slate-200 leading-normal">電錶型態</p>
                                                            <AccordionRadio
                                                                options={['獨立電錶', '共有電錶']}
                                                                value={data.land_q1_elec_meter === '共用電錶' ? '共有電錶' : (data.land_q1_elec_meter || '')}
                                                                onChange={v => update('land_q1_elec_meter', v)}
                                                            />
                                                        </div>

                                                        {(opt.includes('動力用電')) && (
                                                            <div>
                                                                <p className="dynamic-text-h2 font-black text-slate-700 mb-3 dark:text-slate-200 leading-normal">電壓規格</p>
                                                                <AccordionRadio
                                                                    options={['三相 220V', '三相 380V', '三相四線式', '其他／待查證']}
                                                                    value={data.land_q1_elec_voltage || ''}
                                                                    onChange={v => update('land_q1_elec_voltage', v)}
                                                                />
                                                            </div>
                                                        )}

                                                        <div>
                                                            <p className="dynamic-text-h2 font-black text-slate-700 mb-2 dark:text-slate-200 leading-normal">契約容量（馬力數）</p>
                                                            <p className="text-slate-600 text-xl font-bold mb-4 dark:text-slate-300">提示：若看到變壓器通常為高壓電；若電錶有倍數標示通常為大馬力</p>
                                                            <AccordionRadio
                                                                options={['一般用電（無契約容量）', '99馬力（HP）以下（無須設置配電室）', '100馬力（HP）以上（可能需設置高壓變電站）', '現場無法判斷（需詳閱電費單）', '其他未列項目']}
                                                                value={
                                                                    data.land_q1_elec_capacity === '一般用電(無契約容量)' ? '一般用電（無契約容量）' :
                                                                    data.land_q1_elec_capacity === '99馬力(HP)以下(無須設置配電室)' ? '99馬力（HP）以下（無須設置配電室）' :
                                                                    data.land_q1_elec_capacity === '100馬力(HP)以上(可能需設置高壓變電站)' ? '100馬力（HP）以上（可能需設置高壓變電站）' :
                                                                    data.land_q1_elec_capacity === '現場無法判斷 (需詳閱電費單)' ? '現場無法判斷（需詳閱電費單）' :
                                                                    (data.land_q1_elec_capacity || '')
                                                                }
                                                                onChange={v => setData(prev => ({
                                                                    ...prev,
                                                                    land_q1_elec_capacity: v,
                                                                    land_q1_elec_capacity_other: v === '其他未列項目' ? prev.land_q1_elec_capacity_other : ''
                                                                }))}
                                                                renderDetail={(capOpt) => capOpt === '其他未列項目' ? (
                                                                    <DetailInput value={data.land_q1_elec_capacity_other || ''} onChange={v => update('land_q1_elec_capacity_other', v)} placeholder="說明契約容量／馬力數" />
                                                                ) : null}
                                                            />
                                                        </div>
                                                    </div>
                                                </SubItemHighlight>
                                            </div>
                                        );
                                    }
                                    return null;
                                }}
                            />
                        </div>
                    ) : (
                        <AccordionRadio
                            options={['無', '有', '其他未列項目']}
                            value={data?.land_q1_elec === '否' ? '無' : (data?.land_q1_elec === '是' ? '有' : (data?.land_q1_elec || ''))}
                            onChange={v => {
                                const val = v === '無' ? '否' : (v === '有' ? '是' : v);
                                setData(prev => ({
                                    ...prev,
                                    land_q1_elec: val,
                                    land_q1_elec_detail: val === '是' ? prev.land_q1_elec_detail : '',
                                    land_q1_elec_detail_other: val === '是' ? prev.land_q1_elec_detail_other : '',
                                    land_q1_elec_other: val === '其他未列項目' ? prev.land_q1_elec_other : ''
                                }));
                            }}
                            renderDetail={(opt) => (
                                <>
                                    {opt === '有' && (
                                        <SubItemHighlight>
                                            <div className="p-4 md:p-6 bg-white rounded-[1.5rem] border-3 border-slate-200 dark:bg-slate-900/50 dark:border-slate-600">
                                                <AccordionRadio
                                                    options={data.propertyType === '農地' ? ['民生用電', '農業用電', '其他未列項目'] : ['獨立電錶', '共有電錶']}
                                                    value={data.land_q1_elec_detail === '共用電錶' ? '共有電錶' : (data.land_q1_elec_detail || '')}
                                                    onChange={v => { update('land_q1_elec_detail', v); if (v !== '其他未列項目') update('land_q1_elec_detail_other', ''); }}
                                                    renderDetail={
                                                        data.propertyType === '農地' ? (opt2) => (
                                                            opt2 === '其他未列項目' ? <DetailInput value={data.land_q1_elec_detail_other || ''} onChange={v => update('land_q1_elec_detail_other', v)} placeholder="說明現況" /> : null
                                                        ) : undefined
                                                    }
                                                />
                                            </div>
                                        </SubItemHighlight>
                                    )}
                                    {opt === '其他未列項目' && <SubItemHighlight><DetailInput value={data.land_q1_elec_other || ''} onChange={v => update('land_q1_elec_other', v)} placeholder="如：發電機、太陽能" /></SubItemHighlight>}
                                </>
                            )}

                        />
                    )}
                </QuestionBlock>

                <QuestionBlock>
                    <p className="dynamic-text-h2 font-black mb-6 text-slate-800 dark:text-slate-100 leading-normal">水源供應現況</p>
                    <AccordionRadio
                        options={['無', '有', '其他未列項目']}
                        value={data?.land_q1_water === '否' ? '無' : (data?.land_q1_water === '是' ? '有' : (data?.land_q1_water || ''))}
                        onChange={v => {
                            const val = v === '無' ? '否' : (v === '有' ? '是' : v);
                            setData(prev => ({
                                ...prev,
                                land_q1_water: val,
                                land_q1_water_cat: val === '是' ? prev.land_q1_water_cat : [],
                                land_q1_water_tap_detail: val === '是' ? prev.land_q1_water_tap_detail : '',
                                land_q1_water_tap_other: val === '是' ? prev.land_q1_water_tap_other : '',
                                land_q1_water_ground_detail: val === '是' ? prev.land_q1_water_ground_detail : '',
                                land_q1_water_irr_detail: val === '是' ? prev.land_q1_water_irr_detail : '',
                                land_q1_water_other: val === '其他未列項目' ? prev.land_q1_water_other : ''
                            }));
                        }}
                        renderDetail={(opt) => (
                            <>
                                {opt === '有' && (
                                    <SubItemHighlight>
                                        <div className="space-y-6">
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                {filteredWaterOptions.map(opt2 => (
                                                    <CheckBox
                                                        key={opt2}
                                                        checked={data.land_q1_water_cat?.includes(opt2) || false}
                                                        label={opt2}
                                                        onClick={() => {
                                                            const arr = Array.isArray(data.land_q1_water_cat) ? data.land_q1_water_cat : [];
                                                            if (arr.includes(opt2)) {
                                                                setData(prev => ({
                                                                    ...prev,
                                                                    land_q1_water_cat: arr.filter(i => i !== opt2),
                                                                    land_q1_water_tap_detail: opt2 === '自來水' ? '' : prev.land_q1_water_tap_detail,
                                                                    land_q1_water_tap_other: opt2 === '自來水' ? '' : prev.land_q1_water_tap_other,
                                                                    land_q1_water_ground_detail: opt2 === '地下水' ? '' : prev.land_q1_water_ground_detail,
                                                                    land_q1_water_irr_detail: opt2 === '水利溝渠' ? '' : prev.land_q1_water_irr_detail
                                                                }));
                                                            } else {
                                                                setData(prev => ({ ...prev, land_q1_water_cat: [...arr, opt2] }));
                                                            }
                                                        }}
                                                    />
                                                ))}
                                            </div>
                                            {data.land_q1_water_cat?.includes('自來水') && (
                                                <div className="p-4 md:p-6 bg-white rounded-[1.5rem] border-3 border-slate-200 dark:bg-slate-900/50 dark:border-slate-600 space-y-4">
                                                    <p className="font-bold">自來水：</p>
                                                    <AccordionRadio
                                                        options={['獨立水錶', '共有水錶', '其他未列項目']}
                                                        value={data.land_q1_water_tap_detail === '共用水錶' ? '共有水錶' : (data.land_q1_water_tap_detail || '')}
                                                        onChange={v => { update('land_q1_water_tap_detail', v); if (v !== '其他未列項目') update('land_q1_water_tap_other', ''); }}
                                                        renderDetail={o => o === '其他未列項目' ? <DetailInput value={data.land_q1_water_tap_other || ''} onChange={v => update('land_q1_water_tap_other', v)} placeholder="說明現況" /> : null}
                                                    />
                                                </div>
                                            )}
                                            {data.land_q1_water_cat?.includes('地下水') && (
                                                <div className="p-4 md:p-6 bg-white rounded-[1.5rem] border-3 border-slate-200 dark:bg-slate-900/50 dark:border-slate-600 space-y-4">
                                                    <p className="font-bold">地下水：</p>
                                                    <AccordionRadio options={['自然湧出流動', '合法水井', '私設水井']} value={data.land_q1_water_ground_detail || ''} onChange={v => update('land_q1_water_ground_detail', v)} />
                                                </div>
                                            )}
                                            {data.land_q1_water_cat?.includes('水利溝渠') && (
                                                <div className="p-4 md:p-6 bg-white rounded-[1.5rem] border-3 border-slate-200 dark:bg-slate-900/50 dark:border-slate-600 space-y-4">
                                                    <p className="font-bold">水利溝渠：</p>
                                                    <AccordionRadio options={['公有', '私人']} value={data.land_q1_water_irr_detail || ''} onChange={v => update('land_q1_water_irr_detail', v)} />
                                                </div>
                                            )}
                                        </div>
                                    </SubItemHighlight>
                                )}
                                {opt === '其他未列項目' && <SubItemHighlight><DetailInput value={data.land_q1_water_other || ''} onChange={v => update('land_q1_water_other', v)} placeholder="說明現況" /></SubItemHighlight>}
                            </>
                        )}

                    />
                </QuestionBlock>

                {type !== 'land' && (
                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black mb-6 text-slate-800 dark:text-slate-100 leading-normal">瓦斯供應現況</p>
                        <AccordionRadio
                            options={type === 'factory' ? ['一般瓦斯（如桶裝瓦斯、天然瓦斯）', '工業用氣（如大容量儲氣槽）', '完全無設置'] : ['無', '有', '其他未列項目']}
                            value={
                                data.land_q1_gas === '一般瓦斯 (如桶裝瓦斯、天然瓦斯)' ? '一般瓦斯（如桶裝瓦斯、天然瓦斯）' :
                                data.land_q1_gas === '工業用氣 (如大容量儲氣槽)' ? '工業用氣（如大容量儲氣槽）' :
                                (data.land_q1_gas || '')
                            }
                            onChange={v => update('land_q1_gas', v)}
                        />
                    </QuestionBlock>
                )}

                {/* Solar Equipment for Factory - Hide for Group B (multistory buildings) as they move to section 10 */}
                {type === 'factory' && GROUP_A_TYPES.includes(data.propertyType) && (
                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black mb-4 text-slate-800 dark:text-slate-100 leading-normal">太陽能光電發電設備</p>
                        <div className="mb-6"><InlineWarning>※本項由使用者自行管理維護</InlineWarning></div>
                        <AccordionRadio
                            options={['無設置', '合法設置', '私人設置']}
                            value={data.house_solar_status || ''}
                            onChange={v => update('house_solar_status', v)}

                        />
                    </QuestionBlock>
                )}

                {showWaterBooster && (
                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black mb-4 text-slate-800 dark:text-slate-100 leading-normal">加壓受水設備</p>
                        <div className="mb-6">
                            <InlineWarning>※本項由使用者自行管理維護</InlineWarning>
                        </div>

                        <AccordionRadio
                            options={['無設置', '有設置']}
                            value={data.water_booster === '無設置' || data.water_booster === '無' ? '無設置' : (data.water_booster === '有設置' || data.water_booster === '有' ? '有設置' : '')}
                            onChange={v => {
                                const val = v === '無設置' ? '無設置' : (v === '有設置' ? '有設置' : '');
                                setData(prev => ({
                                    ...prev,
                                    water_booster: val,
                                    water_booster_items: val === '有設置' ? prev.water_booster_items : []
                                }));
                            }}
                            renderDetail={(opt) => opt === '有設置' ? (
                                <SubItemHighlight>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {WATER_BOOSTER_ITEMS_A.map(item => (
                                            <CheckBox
                                                key={item}
                                                checked={data.water_booster_items?.includes(item) || false}
                                                label={item}
                                                onClick={() => toggleArr('water_booster_items', item)}
                                            />
                                        ))}
                                    </div>
                                </SubItemHighlight>
                            ) : null}
                        />
                    </QuestionBlock>
                )}

                <QuestionBlock>
                    <p className="dynamic-text-h2 font-black mb-6 text-slate-800 dark:text-slate-100 leading-normal">其他設施現況</p>
                    <AccordionRadio
                        options={['無', '有']}
                        value={data?.land_q1_other_new === '否' ? '無' : (data?.land_q1_other_new === '是' ? '有' : '')}
                        onChange={v => {
                            // Fix: Use ternary to allow empty string (deselect)
                            const val = v === '無' ? '否' : (v === '有' ? '是' : '');
                            setData(prev => ({ ...prev, land_q1_other_new: val, land_q1_other_desc: val === '是' ? prev.land_q1_other_desc : '' }));
                        }}
                        renderDetail={(opt) => (opt === '有' ? <SubItemHighlight><DetailInput value={data.land_q1_other_desc || ''} onChange={v => update('land_q1_other_desc', v)} placeholder={getOtherFacilityPlaceholder()} /></SubItemHighlight> : null)}

                    />
                </QuestionBlock>
            </div>
        </SurveySection>
    );
};
