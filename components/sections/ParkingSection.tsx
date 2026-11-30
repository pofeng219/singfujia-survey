import React, { useState } from 'react';
import { ImageIcon } from 'lucide-react';
import { SurveyData } from '../../types';
import { PARK_TYPES, CAR_USAGE_OPTS, Q11_OPTS } from '../../constants';
import {
    CheckBox, SurveySection, SubItemHighlight, DetailInput,
    InlineWarning, AccordionRadio, UnitInput, QuestionBlock, BooleanReveal, LandNumberInputs,
    SectionStatus, ImageModal
} from '../SharedUI';
import { normalizeVoiceNumeric } from '../../utils/inputNormalization';

export const ParkingSection = ({
    data,
    setData,
    update,
    toggleArr,
    parkingLogic,
    startNum = 10,
    ids,
    highlightedId,
    includeExtras = true,
    isFactory = false,
    status = 'neutral'
}: {
    data: SurveyData;
    setData: React.Dispatch<React.SetStateAction<SurveyData>>;
    update: (key: keyof SurveyData, val: any) => void;
    toggleArr: (key: keyof SurveyData, val: string) => void;
    parkingLogic: any;
    startNum?: number;
    ids: { main: string; abnormal: string; supplement: string };
    highlightedId: string | null;
    includeExtras?: boolean;
    isFactory?: boolean;
    status?: SectionStatus;
}) => {
    const [showParkingGuide, setShowParkingGuide] = useState(false);
    const [showParkingUsageGuide, setShowParkingUsageGuide] = useState(false);
    const [showEntryHeightGuide, setShowEntryHeightGuide] = useState(false);
    const handleCarUsageToggle = (val: string) => {
        setData(prev => {
            let arr: string[] = prev.q10_carUsage || [];
            const isRemoving = arr.includes(val);
            if (!isRemoving) {
                if (val === "固定位置使用") { arr = arr.filter(x => x !== "每日先到先停" && x !== "須固定抽籤"); }
                else if (val === "每日先到先停" || val === "須固定抽籤") { arr = arr.filter(x => x !== "固定位置使用"); }
            }
            const nextArr = isRemoving ? arr.filter(i => i !== val) : [...arr, val];
            return {
                ...prev,
                q10_carUsage: nextArr,
                q10_carLotteryMonth: nextArr.includes("須固定抽籤") ? prev.q10_carLotteryMonth : ''
            };
        });
    };

    const hasCarMethod = (data.q10_parkTypes && data.q10_parkTypes.length > 0) || data.q10_hasParkTypeOther;

    return (
        <SurveySection id={ids.main} title={`${startNum}. 車位資訊`} highlighted={highlightedId === ids.main} status={status}>
            {startNum !== 1 && <div className="mb-8"><CheckBox checked={data?.q10_noParking || false} label="無車位" onClick={() => update('q10_noParking', !data.q10_noParking)} /></div>}

            <div className="space-y-12">
                <QuestionBlock className={parkingLogic.disableMethod ? '!bg-slate-100 !text-slate-500 pointer-events-none dark:!bg-slate-800 dark:!text-slate-400' : ''}>
                    <p className="dynamic-text-h2 font-black text-slate-700 mb-6 text-left dark:text-slate-200 leading-normal">停車方式（單選）</p>
                    <AccordionRadio
                        options={PARK_TYPES}
                        value={data?.q10_parkTypes?.[0] || ''}
                        onChange={(v) => {
                            setData(prev => {
                                const isCleared = !v || prev.q10_parkTypes?.[0] === v;
                                return {
                                    ...prev,
                                    q10_parkTypes: isCleared ? [] : [v],
                                    q10_rampMechLoc: (isCleared || v !== '坡道機械') ? '' : prev.q10_rampMechLoc,
                                    q10_liftMechLoc: (isCleared || v !== '升降機械') ? '' : prev.q10_liftMechLoc,
                                    q10_hasParkTypeOther: isCleared ? prev.q10_hasParkTypeOther : false,
                                    q10_parkTypeOther: isCleared ? prev.q10_parkTypeOther : ''
                                };
                            });
                        }}
                        renderDetail={(opt) => {
                            if (opt === '坡道機械' || opt === '升降機械') {
                                return (
                                    <div className="p-2 md:p-4 pt-0">
                                        <p className="text-lg md:text-xl font-bold text-slate-600 mb-3 text-center dark:text-slate-300">請選擇所在層位：</p>
                                        <AccordionRadio
                                            options={['上層', '中層', '下層']}
                                            value={opt === '坡道機械' ? data.q10_rampMechLoc || '' : data.q10_liftMechLoc || ''}
                                            onChange={(v) => {
                                                const targetKey = opt === '坡道機械' ? 'q10_rampMechLoc' : 'q10_liftMechLoc';
                                                update(targetKey, v);
                                            }}
                                        />
                                    </div>
                                );
                            }
                            return null;
                        }}

                        disabled={parkingLogic.disableMethod}
                    />
                    <div className={`space-y-3 col-span-1 lg:col-span-2 mt-6`}><CheckBox checked={data?.q10_hasParkTypeOther || false} label="其他未列項目" onClick={() => setData(prev => { const nextOther = !prev.q10_hasParkTypeOther; return { ...prev, q10_hasParkTypeOther: nextOther, q10_parkTypeOther: nextOther ? prev.q10_parkTypeOther : '', q10_parkTypes: nextOther ? [] : prev.q10_parkTypes, q10_rampMechLoc: nextOther ? '' : prev.q10_rampMechLoc, q10_liftMechLoc: nextOther ? '' : prev.q10_liftMechLoc }; })} disabled={parkingLogic.disableMethod} />{data?.q10_hasParkTypeOther && (<SubItemHighlight disabled={parkingLogic.disableMethod}><DetailInput value={data.q10_parkTypeOther || ''} onChange={v => update('q10_parkTypeOther', v)} placeholder="如：騎樓停車" disabled={parkingLogic.disableMethod} /></SubItemHighlight>)}</div>
                </QuestionBlock>

                {hasCarMethod && (
                    <div className="animate-in fade-in slide-in-from-top-4 duration-500 space-y-12">
                        <QuestionBlock className={`transition-all duration-500 ${parkingLogic.disableNumber ? '!bg-slate-100 !text-slate-500 pointer-events-none dark:!bg-slate-800 dark:!text-slate-400' : ''}`}>
                            <p className="dynamic-text-h2 font-black text-slate-700 mb-6 text-left dark:text-slate-200 leading-normal">車位編號</p>
                            <AccordionRadio
                                options={['無車位編號', '有車位編號']}
                                value={data?.q10_parkingNumberType === 'number' ? '有車位編號' : (data?.q10_parkingNumberType === 'none' ? '無車位編號' : '')}
                                onChange={(v) => {
                                    if (v === '有車位編號') update('q10_parkingNumberType', 'number');
                                    else if (v === '無車位編號') { update('q10_parkingNumberType', 'none'); update('q10_parkingNumberVal', ''); }
                                    else { update('q10_parkingNumberType', ''); update('q10_parkingNumberVal', ''); } // Deselect logic
                                }}
                                disabled={parkingLogic.disableNumber}
                                renderDetail={(opt) => {
                                    if (opt === '有車位編號') return <SubItemHighlight disabled={parkingLogic.disableNumber}><DetailInput value={data.q10_parkingNumberVal || ''} onChange={v => update('q10_parkingNumberVal', v)} placeholder="如：B1-123" disabled={parkingLogic.disableNumber} /></SubItemHighlight>;
                                    return null;
                                }}
                            />
                        </QuestionBlock>

                        <QuestionBlock className={`transition-all duration-500 ${parkingLogic.disableCarStatus ? '!bg-slate-100 !text-slate-500 pointer-events-none dark:!bg-slate-800 dark:!text-slate-400' : ''}`}>
                            <p className="dynamic-text-h2 font-black text-slate-700 mb-6 text-left dark:text-slate-200 leading-normal">汽車車位使用現況</p>
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-4">
                                {CAR_USAGE_OPTS.map(u => <CheckBox key={u} checked={data?.q10_carUsage?.includes(u) || false} label={u} onClick={() => handleCarUsageToggle(u)} disabled={parkingLogic.disableCarStatus} />)}
                                <div className="col-span-1 lg:col-span-2 space-y-3">
                                    <CheckBox checked={data?.q10_carUsage?.includes("須固定抽籤") || false} label="須固定抽籤" onClick={() => handleCarUsageToggle("須固定抽籤")} disabled={parkingLogic.disableCarStatus} />
                                    {data?.q10_carUsage?.includes("須固定抽籤") && (<SubItemHighlight disabled={parkingLogic.disableCarStatus}><div className="ml-0 md:ml-4 flex items-center justify-center gap-4 mt-2 font-black text-xl md:text-2xl text-slate-700 dark:text-slate-200">每幾 <input type="text" inputMode="numeric" disabled={parkingLogic.disableCarStatus} className="w-20 md:w-28 border-3 rounded-2xl p-2 md:p-4 text-center bg-white shadow-inner dark:bg-slate-900 dark:border-slate-600" value={data.q10_carLotteryMonth || ''} onChange={e => update('q10_carLotteryMonth', e.target.value)} onBlur={() => { const normalized = normalizeVoiceNumeric(data.q10_carLotteryMonth || ''); if (normalized !== (data.q10_carLotteryMonth || '')) update('q10_carLotteryMonth', normalized); }} /> 個月抽籤一次</div></SubItemHighlight>)}
                                </div>
                                <div className="col-span-1 lg:col-span-2 text-center space-y-3">
                                    <CheckBox checked={data?.q10_hasCarUsageOther || false} label="其他未列項目" onClick={() => setData(prev => ({ ...prev, q10_hasCarUsageOther: !prev.q10_hasCarUsageOther, q10_carUsageOther: prev.q10_hasCarUsageOther ? '' : prev.q10_carUsageOther }))} disabled={parkingLogic.disableCarStatus} />
                                    {data?.q10_hasCarUsageOther && (<SubItemHighlight disabled={parkingLogic.disableCarStatus}><DetailInput value={data.q10_carUsageOther || ''} onChange={v => update('q10_carUsageOther', v)} placeholder="說明現況" disabled={parkingLogic.disableCarStatus} /></SubItemHighlight>)}
                                </div>
                            </div>
                        </QuestionBlock>

                        <div className={`bg-blue-50 p-6 md:p-10 rounded-[2.5rem] space-y-8 border-4 border-blue-100 transition-all duration-500 shadow-sm dark:bg-blue-900/20 dark:border-blue-800 ${parkingLogic.disableCarSize ? '!bg-slate-100 !text-slate-500 pointer-events-none dark:!bg-slate-800 dark:!text-slate-400' : ''}`}>
                            <p className="font-black dynamic-text-h2 text-slate-800 text-left dark:text-blue-100 leading-normal">汽車車位尺寸（m）</p>

                            <div className="mb-4">
                                <AccordionRadio
                                    options={['實際測量', '依車位資訊告示牌', '無法測量也無相關資訊']}
                                    value={data?.q10_measureType || ''}
                                    onChange={v => setData(prev => ({ ...prev, q10_measureType: v, q10_dimL: (v === '實際測量' || v === '依車位資訊告示牌') ? prev.q10_dimL : '', q10_dimW: (v === '實際測量' || v === '依車位資訊告示牌') ? prev.q10_dimW : '', q10_dimH: (v === '實際測量' || v === '依車位資訊告示牌') ? prev.q10_dimH : '' }))}
                                    disabled={parkingLogic.disableCarSize}
                                    spanFullOption="無法測量也無相關資訊"
                                    renderDetail={(opt) => {
                                        if (opt === '實際測量' || opt === '依車位資訊告示牌') {
                                            return (
                                                <SubItemHighlight>
                                                    <div className="flex gap-4 md:gap-6 flex-wrap md:flex-nowrap">
                                                        <UnitInput unit="m" placeholder="長" value={data?.q10_dimL || ''} onChange={v => update('q10_dimL', v)} disabled={parkingLogic.disableCarSize} />
                                                        <UnitInput unit="m" placeholder="寬" value={data?.q10_dimW || ''} onChange={v => update('q10_dimW', v)} disabled={parkingLogic.disableCarSize} />
                                                        <UnitInput unit="m" placeholder="高" value={data?.q10_dimH || ''} onChange={v => update('q10_dimH', v)} disabled={parkingLogic.disableCarSize} />
                                                    </div>
                                                </SubItemHighlight>
                                            );
                                        }
                                        return null;
                                    }}
                                />
                            </div>

                            {!isFactory && !parkingLogic.disableWeight && (
                                <div className="border-t-2 border-blue-200/50 pt-4 dark:border-blue-700/50">
                                    <p className="font-black dynamic-text-h2 text-slate-800 mt-4 text-left mb-4 dark:text-blue-100 leading-normal">機械載重（kg）</p>
                                    <UnitInput unit="kg" value={data?.q10_mechWeight || ''} onChange={v => update('q10_mechWeight', v)} placeholder={"若無標示填『無』"} />
                                </div>
                            )}
                            <div className={`border-t-2 border-blue-200/50 pt-4 dark:border-blue-700/50 transition-all duration-500 ${parkingLogic.disableHeight ? 'opacity-60 pointer-events-none' : ''}`}>
                                <p className={`font-black dynamic-text-h2 mt-4 text-left mb-4 leading-normal ${parkingLogic.disableHeight ? 'text-slate-400 dark:text-slate-500' : 'text-slate-800 dark:text-blue-100'}`}>車道出入口高度</p>
                                <div className="mb-4 flex flex-col items-start gap-2">
                                    <InlineWarning>※如目視可供大型／七人座休旅車（高度約1.75m～1.9m）通行</InlineWarning>
                                    <button
                                        onClick={(e) => {
                                            e.preventDefault();
                                            setShowEntryHeightGuide(true);
                                        }}
                                        disabled={parkingLogic.disableHeight}
                                        className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors text-base font-bold shrink-0 shadow-sm border w-fit ${parkingLogic.disableHeight ? 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed dark:bg-slate-700 dark:text-slate-500 dark:border-slate-600' : 'bg-sky-100 text-sky-700 hover:bg-sky-200 border-sky-200'}`}
                                        type="button"
                                    >
                                        <ImageIcon className="w-5 h-5" />
                                        參考圖例
                                    </button>
                                </div>
                                <AccordionRadio
                                    options={['有資訊告示牌', '無資訊告示牌']}
                                    value={data?.q10_entryHeight || ''}
                                    onChange={v => setData(prev => ({ ...prev, q10_entryHeight: v, q10_entryHeight_desc: v === '無資訊告示牌' ? prev.q10_entryHeight_desc : '' }))}
                                    disabled={parkingLogic.disableHeight}
                                    renderDetail={(opt) =>
                                        opt === '無資訊告示牌' ? (
                                            <DetailInput
                                                value={data?.q10_entryHeight_desc || ''}
                                                onChange={v => update('q10_entryHeight_desc', v)}
                                                placeholder="說明現況"
                                                disabled={parkingLogic.disableHeight}
                                            />
                                        ) : null
                                    }
                                />
                            </div>
                        </div>

                        <QuestionBlock className="space-y-4 md:space-y-6">
                            <p className="dynamic-text-h2 font-black text-slate-700 mb-4 dark:text-slate-200 leading-normal">車道經過地號</p>
                            <LandNumberInputs section={data.q10_laneSection || ''} subSection={data.q10_laneSubSection || ''} number={data.q10_laneNumber || ''} onChangeSection={v => update('q10_laneSection', v)} onChangeSubSection={v => update('q10_laneSubSection', v)} onChangeNumber={v => update('q10_laneNumber', v)} />
                        </QuestionBlock>
                    </div>
                )}

                <QuestionBlock className="space-y-4 md:space-y-6">
                    <p className="dynamic-text-h2 font-black text-slate-700 mb-4 dark:text-slate-200 leading-normal">機車車位使用現況</p>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-4">
                        <CheckBox checked={data?.q10_motoUsage?.includes("固定位置使用") || false} label="固定位置使用" onClick={() => {
                            setData(p => {
                                let arr = Array.isArray(p.q10_motoUsage) ? [...p.q10_motoUsage] : [];
                                if (arr.includes("固定位置使用")) arr = arr.filter(i => i !== "固定位置使用");
                                else {
                                    arr.push("固定位置使用");
                                    arr = arr.filter(i => i !== "無機車車位");
                                }
                                return { ...p, q10_motoUsage: arr };
                            });
                        }} />
                        <CheckBox checked={data?.q10_motoUsage?.includes("無機車車位") || false} label="無機車車位" onClick={() => {
                            setData(p => {
                                let arr = Array.isArray(p.q10_motoUsage) ? [...p.q10_motoUsage] : [];
                                const isRemoving = arr.includes("無機車車位");
                                if (isRemoving) {
                                    arr = arr.filter(i => i !== "無機車車位");
                                    return { ...p, q10_motoUsage: arr };
                                } else {
                                    arr.push("無機車車位");
                                    arr = arr.filter(i => i !== "固定位置使用");
                                    return { ...p, q10_motoUsage: arr, q10_hasMotoUsageOther: false, q10_motoUsageOther: '' };
                                }
                            });
                        }} />
                        <div className="col-span-1 lg:col-span-2 text-left space-y-3">
                            <CheckBox checked={data?.q10_hasMotoUsageOther || false} label="其他未列項目" onClick={() => setData(prev => {
                                const nextHasOther = !prev.q10_hasMotoUsageOther;
                                const nextArr = nextHasOther
                                    ? (Array.isArray(prev.q10_motoUsage) ? prev.q10_motoUsage.filter(i => i !== "無機車車位") : [])
                                    : prev.q10_motoUsage;
                                return { ...prev, q10_motoUsage: nextArr, q10_hasMotoUsageOther: nextHasOther, q10_motoUsageOther: nextHasOther ? prev.q10_motoUsageOther : '' };
                            })} />
                            {data?.q10_hasMotoUsageOther && (<SubItemHighlight><DetailInput value={data.q10_motoUsageOther || ''} onChange={v => update('q10_motoUsageOther', v)} placeholder="如：隨到隨停、一年一抽" /></SubItemHighlight>)}
                        </div>
                    </div>
                </QuestionBlock>

                <div className={`space-y-10 ${parkingLogic.disableCharging ? '!bg-slate-100 !text-slate-500 pointer-events-none dark:!bg-slate-800 dark:!text-slate-400' : ''}`}>
                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black text-slate-700 mb-8 dark:text-slate-200 leading-normal">車位充電設備配置</p>
                        <AccordionRadio options={['無', '有', '僅預留管線／孔位', '須經管委會同意']} value={data?.q10_charging === '否' ? '無' : (data?.q10_charging === '是' ? '有' : (data?.q10_charging || ''))} onChange={(v) => { const val = v === '無' ? '否' : (v === '有' ? '是' : v); if (val === '僅預留管線／孔位' || val === '須經管委會同意') { update('q10_charging', val); update('q10_chargingOther', ''); } else { setData(p => ({ ...p, q10_charging: val, q10_chargingOther: '' })); } }} disabled={parkingLogic.disableCharging} />
                    </QuestionBlock>
                </div>

                {includeExtras && (
                    <>
                        <div className={`${parkingLogic.disableAbnormal ? '!bg-slate-100 !text-slate-500 pointer-events-none dark:!bg-slate-800 dark:!text-slate-400 p-4 rounded-2xl' : ''}`}>
                            <BooleanReveal
                                label={
                                    <>
                                        <p className="dynamic-text-h2 font-black text-slate-800 mb-4 text-left dark:text-slate-200 leading-normal">車位使用現況</p>
                                        <div className="mb-4 flex flex-col gap-3">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setShowParkingUsageGuide(true);
                                                }}
                                                className="flex items-center gap-2 px-4 py-2 bg-sky-100 text-sky-700 rounded-lg hover:bg-sky-200 transition-colors text-base font-bold shrink-0 shadow-sm border border-sky-200 w-fit"
                                            >
                                                <ImageIcon size={20} />
                                                真實案例
                                            </button>
                                        </div>
                                    </>
                                }
                                value={data?.q11_hasIssue === '否' ? '無異常' : (data?.q11_hasIssue === '是' ? '有異常' : '')}
                                onChange={(v) => {
                                    // Fix: Allow deselection by preserving empty string
                                    const val = v === '無異常' ? '否' : (v === '有異常' ? '是' : '');
                                    if (val === '否' || val === '') setData(p => ({ ...p, q11_hasIssue: val, q11_items: [], q11_hasOther: false, q11_other: '' }));
                                    else update('q11_hasIssue', val);
                                }}
                                disabled={parkingLogic.disableAbnormal}
                                options={['無異常', '有異常']}
                                trigger="有異常"
                            >
                                <div className="space-y-6 pt-2">
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-6">{Q11_OPTS.map(i => <CheckBox key={i} checked={data?.q11_items?.includes(i) || false} label={i} onClick={() => toggleArr('q11_items', i)} disabled={parkingLogic.disableAbnormal} />)}</div>
                                    <div className="space-y-3">
                                        <CheckBox checked={data?.q11_hasOther || false} label="其他未列項目" onClick={() => setData(prev => ({ ...prev, q11_hasOther: !prev.q11_hasOther, q11_other: prev.q11_hasOther ? '' : prev.q11_other }))} disabled={parkingLogic.disableAbnormal} />
                                        {data?.q11_hasOther && <SubItemHighlight disabled={parkingLogic.disableAbnormal}><DetailInput value={data.q11_other || ''} onChange={v => update('q11_other', v)} disabled={parkingLogic.disableAbnormal} placeholder="如：機械故障、高度受限" /></SubItemHighlight>}
                                    </div>
                                </div>
                            </BooleanReveal>
                        </div>

                        <div className={`${parkingLogic.disableSupplement ? '!bg-slate-100 !text-slate-500 pointer-events-none dark:!bg-slate-800 dark:!text-slate-400 p-4 rounded-2xl' : ''}`}>
                            <BooleanReveal
                                label={
                                    <>
                                        <p className="dynamic-text-h2 font-black text-slate-800 mb-4 text-left dark:text-slate-200 leading-normal">車位與車道其他備註</p>
                                        <div className="mb-4 flex flex-col gap-3">
                                            <InlineWarning>※如車格位置有其他孔蓋、排風機、消防管道、租期租金、車道出入外通道狹窄等</InlineWarning>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setShowParkingGuide(true);
                                                }}
                                                className="flex items-center gap-2 px-4 py-2 bg-sky-100 text-sky-700 rounded-lg hover:bg-sky-200 transition-colors text-base font-bold shrink-0 shadow-sm border border-sky-200 w-fit"
                                            >
                                                <ImageIcon size={20} />
                                                真實案例
                                            </button>
                                        </div>
                                    </>
                                }
                                value={data?.q12_hasNote === '否' ? '無' : (data?.q12_hasNote === '是' ? '有' : '')}
                                onChange={(v) => {
                                    // Fix: Allow deselection by preserving empty string
                                    const val = v === '無' ? '否' : (v === '有' ? '是' : '');
                                    if (val === '否' || val === '') setData(p => ({ ...p, q12_hasNote: val, q12_note: '' }));
                                    else update('q12_hasNote', val);
                                }}
                                disabled={parkingLogic.disableSupplement}
                                options={['無', '有']}
                                trigger="有"
                            >
                                <DetailInput value={data.q12_note || ''} onChange={v => update('q12_note', v)} disabled={parkingLogic.disableSupplement} placeholder="說明現況" />
                            </BooleanReveal>
                        </div>
                    </>
                )}
            </div>

            <ImageModal
                isOpen={showParkingGuide}
                onClose={() => setShowParkingGuide(false)}
                imageSrc="https://lh3.googleusercontent.com/d/1uGe_fPzNK1QTat5PSR6SmkHEtMIF39lo"
                title="車位與車道其他備註真實案例"
            />
            <ImageModal
                isOpen={showParkingUsageGuide}
                onClose={() => setShowParkingUsageGuide(false)}
                imageSrc="https://lh3.googleusercontent.com/d/12nlowzk-k3qp8KtfVbh7lDsjIQhhNPjV"
                title="車位使用現況真實案例"
            />
            <ImageModal
                isOpen={showEntryHeightGuide}
                onClose={() => setShowEntryHeightGuide(false)}
                imageSrc="https://lh3.googleusercontent.com/d/1dhQVMQeDo1kIEq5z_mGKrwlWsC-WHEbm"
                title="車道出入口高度參考圖例"
            />
        </SurveySection>
    );
};
