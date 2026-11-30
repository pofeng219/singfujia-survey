import { useState } from 'react';
import { ImageIcon } from 'lucide-react';
import {
    SurveySection, SubItemHighlight, DetailInput,
    AccordionRadio, QuestionBlock, ImageModal
} from '../SharedUI';
import { normalizeVoiceNumeric } from '../../utils/inputNormalization';

export const LandQuestionsGroup = ({ data, setData, update, titles, ids, highlightedId, hideQ2, statusQ3 = 'neutral', statusQ4 = 'neutral' }: any) => {
    const [showLandQ3Guide, setShowLandQ3Guide] = useState(false);

    return (
        <>
            {!hideQ2 && (
                <SurveySection id={ids.q2} highlighted={highlightedId === ids.q2} title={titles.q2}>
                    {/* Implementation for Land Q2 if needed separately, currently mostly handled in Access Section or suppressed */}
                    <div />
                </SurveySection>
            )}

            <SurveySection id={ids.q3} highlighted={highlightedId === ids.q3} title={titles.q3} status={statusQ3}>
                <div className="space-y-8">
                    <div className="mb-4 flex flex-col items-start gap-2">
                        <button
                            onClick={(e) => {
                                e.preventDefault();
                                setShowLandQ3Guide(true);
                            }}
                            className="flex items-center gap-2 px-4 py-2 bg-sky-100 text-sky-700 rounded-lg hover:bg-sky-200 transition-colors text-base font-bold shrink-0 shadow-sm border border-sky-200 w-fit"
                            type="button"
                        >
                            <ImageIcon className="w-5 h-5" />
                            真實案例
                        </button>
                    </div>
                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black mb-6 leading-normal">近兩年內土地鑑界與界標現況</p>
                        <AccordionRadio
                            options={['近期已鑑界（附土地複丈成果圖）', '待查證（標位不明／須重測）', '否（或年代久遠）']}

                            value={
                                data?.land_q3_survey === '否' ? '否（或年代久遠）' :
                                (data?.land_q3_survey === '是' ? '近期已鑑界（附土地複丈成果圖）' :
                                (data?.land_q3_survey === '待查證' ? '待查證（標位不明／須重測）' :
                                (data?.land_q3_survey || '')))
                            }
                            onChange={v => {
                                const val = v === '否（或年代久遠）' ? '否' : (v === '近期已鑑界（附土地複丈成果圖）' ? '是' : (v === '待查證（標位不明／須重測）' ? '待查證' : v));
                                setData((prev: any) => ({
                                    ...prev,
                                    land_q3_survey: val,
                                    land_q3_survey_detail: val === '是' ? prev.land_q3_survey_detail : '',
                                    land_q3_survey_date: val === '是' ? prev.land_q3_survey_date : '',
                                    land_q3_survey_other: val === '待查證' ? prev.land_q3_survey_other : ''
                                }));
                            }}
                            renderDetail={(opt) => {
                                if (opt === '近期已鑑界（附土地複丈成果圖）') return (
                                    <SubItemHighlight>
                                        <div className="space-y-4">
                                            <DetailInput value={data.land_q3_survey_detail || ''} onChange={v => update('land_q3_survey_detail', v)} placeholder="如：界標完整" />
                                            <div className="bg-white p-4 rounded-xl border-2 border-slate-200">
                                                <p className="font-bold text-lg mb-2">最近一次鑑界時間（年份）：</p>
                                                <input
                                                    type="text"
                                                    className="full-width-input !text-xl"
                                                    value={data.land_q3_survey_date || ''}
                                                    onChange={e => update('land_q3_survey_date', e.target.value)}
                                                    onBlur={() => {
                                                        const normalized = normalizeVoiceNumeric(data.land_q3_survey_date || '');
                                                        if (normalized !== (data.land_q3_survey_date || '')) update('land_q3_survey_date', normalized);
                                                    }}
                                                    placeholder="如：112年（若不確定可填不詳）"
                                                />
                                            </div>
                                        </div>
                                    </SubItemHighlight>
                                );
                                if (opt === '待查證（標位不明／須重測）') return <SubItemHighlight><DetailInput value={data.land_q3_survey_other || ''} onChange={v => update('land_q3_survey_other', v)} placeholder="如：不確定界標位置" /></SubItemHighlight>;
                                return null;
                            }}
                        />
                    </QuestionBlock>

                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black mb-6 leading-normal">產權與使用糾紛現況</p>
                        <AccordionRadio
                            options={['無', '有', '待查證']}
                            value={data?.land_q3_dispute === '否' ? '無' : (data?.land_q3_dispute === '是' ? '有' : (data?.land_q3_dispute || ''))}
                            onChange={v => {
                                const val = v === '無' ? '否' : (v === '有' ? '是' : v);
                                setData((prev: any) => ({
                                    ...prev,
                                    land_q3_dispute: val,
                                    land_q3_dispute_desc: val === '是' ? prev.land_q3_dispute_desc : '',
                                    land_q3_dispute_other: val === '待查證' ? prev.land_q3_dispute_other : ''
                                }));
                            }}
                            renderDetail={(opt) => {
                                if (opt === '有') return <SubItemHighlight><DetailInput value={data.land_q3_dispute_desc || ''} onChange={v => update('land_q3_dispute_desc', v)} placeholder="說明現況" /></SubItemHighlight>;
                                if (opt === '待查證') return <SubItemHighlight><DetailInput value={data.land_q3_dispute_other || ''} onChange={v => update('land_q3_dispute_other', v)} placeholder="說明現況" /></SubItemHighlight>;
                                return null;
                            }}
                        />
                    </QuestionBlock>
                </div>
            </SurveySection>

            <SurveySection id={ids.q4} highlighted={highlightedId === ids.q4} title={titles.q4} status={statusQ4}>
                <div className="space-y-8">
                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black text-slate-700 mb-6 leading-normal">位於政府徵收預定地</p>
                        <AccordionRadio
                            options={['非範圍內', '屬範圍內', '待查證']}
                            value={data?.land_q4_expro === '否' ? '非範圍內' : (data?.land_q4_expro === '是' ? '屬範圍內' : (data?.land_q4_expro || ''))}
                            onChange={v => {
                                const val = v === '非範圍內' ? '否' : (v === '屬範圍內' ? '是' : v);
                                setData((prev: any) => ({
                                    ...prev,
                                    land_q4_expro: val,
                                    land_q4_expro_other: (val === '是' || val === '待查證') ? prev.land_q4_expro_other : ''
                                }));
                            }}
                            renderDetail={(opt) => {
                                if (opt === '屬範圍內' || opt === '待查證') return <SubItemHighlight><DetailInput value={data.land_q4_expro_other || ''} onChange={v => update('land_q4_expro_other', v)} placeholder="說明現況" /></SubItemHighlight>;
                                return null;
                            }}
                        />
                    </QuestionBlock>

                    <QuestionBlock>
                        <p className="dynamic-text-h2 font-black mb-6 leading-normal">位於重測區域範圍</p>
                        <AccordionRadio
                            options={['非範圍內', '屬範圍內', '待查證']}
                            value={data?.land_q4_resurvey === '否' ? '非範圍內' : (data?.land_q4_resurvey === '是' ? '屬範圍內' : (data?.land_q4_resurvey || ''))}
                            onChange={v => {
                                const val = v === '非範圍內' ? '否' : (v === '屬範圍內' ? '是' : v);
                                setData((prev: any) => ({
                                    ...prev,
                                    land_q4_resurvey: val,
                                    land_q4_resurvey_other: (val === '是' || val === '待查證') ? prev.land_q4_resurvey_other : ''
                                }));
                            }}
                            renderDetail={(opt) => {
                                if (opt === '屬範圍內' || opt === '待查證') return <SubItemHighlight><DetailInput value={data.land_q4_resurvey_other || ''} onChange={v => update('land_q4_resurvey_other', v)} placeholder="說明現況" /></SubItemHighlight>;
                                return null;
                            }}
                        />
                    </QuestionBlock>
                </div>
            </SurveySection>
            <ImageModal
                isOpen={showLandQ3Guide}
                onClose={() => setShowLandQ3Guide(false)}
                imageSrc="https://lh3.googleusercontent.com/d/1t44fX-PvFxEuwwTAi7hgf-IvGlSDUGJc"
                title="土地鑑界與界標現況與產權與使用糾紛現況真實案例"
            />
        </>
    );
};
