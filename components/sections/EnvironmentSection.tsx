import { MapPin, ExternalLink } from 'lucide-react';
import { ENV_CATEGORIES, RESISTANCE_FACILITIES_OPTIONS } from '../../constants';
import {
    CheckBox, SurveySection, SubItemHighlight, DetailInput, InlineWarning
} from '../SharedUI';
import { useInterface } from '../InterfaceContext';

export const buildGoogleMapsSearchUrl = (address?: string): string => {
    const trimmed = (address || '').trim();
    if (!trimmed) return '';
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`;
};

export const EnvironmentSection = ({ data, update, toggleArr, id, title, highlightedId, warningText, status = 'neutral', type }: any) => {
    const mode = useInterface();
    const isStandard = mode === 'standard';
    const trimmedAddress = (data?.address || '').trim();
    const googleMapsUrl = buildGoogleMapsSearchUrl(trimmedAddress);
    const addressLabel = type === 'land' ? '坐落位置' : (type === 'parking' ? '標的位置' : '標的地址');

    return (
        <SurveySection id={id} highlighted={highlightedId === id} title={title} status={status}>
            {warningText && <InlineWarning>{warningText}</InlineWarning>}

            {/* Google Maps Quick-Open Button for 300m Surrounding Facilities */}
            <div className="w-full">
                {googleMapsUrl ? (
                    <a
                        href={googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`w-full flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3 ${isStandard ? 'py-2.5 px-4 rounded-xl text-base md:text-lg' : 'py-4 px-5 rounded-2xl text-xl md:text-2xl'} bg-sky-600 hover:bg-sky-700 text-white font-black shadow-md border-b-4 border-sky-800 active:border-b-0 active:translate-y-1 transition-all dark:bg-sky-700 dark:hover:bg-sky-600 dark:border-sky-900`}
                    >
                        <span className="flex items-center gap-2">
                            <MapPin className={isStandard ? 'w-5 h-5 shrink-0' : 'w-6 h-6 md:w-7 md:h-7 shrink-0'} strokeWidth={2.5} />
                            <span>開啟 Google 地圖確認周邊 300 公尺設施</span>
                            <ExternalLink className={isStandard ? 'w-4 h-4 shrink-0 opacity-90' : 'w-5 h-5 shrink-0 opacity-90'} strokeWidth={2.5} />
                        </span>
                        <span className={`${isStandard ? 'text-xs md:text-sm' : 'text-base md:text-lg'} font-bold text-sky-100 bg-sky-800/40 px-3 py-0.5 rounded-lg max-w-full truncate`}>
                            {addressLabel}：{trimmedAddress}
                        </span>
                    </a>
                ) : (
                    <div
                        className={`w-full flex items-center justify-center gap-2 ${isStandard ? 'py-2.5 px-4 rounded-xl text-base' : 'py-4 px-5 rounded-2xl text-lg md:text-xl'} bg-slate-100 text-slate-500 border-2 border-dashed border-slate-300 font-bold dark:bg-slate-800/80 dark:text-slate-400 dark:border-slate-600`}
                    >
                        <MapPin className={isStandard ? 'w-5 h-5 shrink-0' : 'w-6 h-6 shrink-0'} strokeWidth={2.5} />
                        <span>請先於第一步填寫「{addressLabel}」，即可一鍵開啟 Google 地圖確認周邊 300 公尺設施</span>
                    </div>
                )}
            </div>

            <div className={`space-y-12 transition-all duration-500 ${data?.q16_noFacilities ? '!bg-slate-100 !text-slate-500 pointer-events-none dark:!bg-slate-800 dark:!text-slate-400 p-4 rounded-2xl' : ''}`}>
                {ENV_CATEGORIES.map((cat: any) => (
                    <div key={cat.title}>
                        <p className="dynamic-text-h2 font-black text-slate-700 mb-6 dark:text-slate-200 leading-normal">{cat.title}</p>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-6">{cat.items.map((i: string) => <CheckBox key={i} checked={data?.q16_items?.includes(i) || false} label={i} onClick={() => toggleArr('q16_items', i)} disabled={data?.q16_noFacilities} />)}</div>
                    </div>
                ))}

                <div className="space-y-3">
                    <CheckBox
                        checked={data?.q16_hasOther || false}
                        label="其他未列項目"
                        onClick={() => { if (data.q16_hasOther) update('q16_other', ''); update('q16_hasOther', !data.q16_hasOther); }}
                        disabled={data?.q16_noFacilities}
                    />
                    {data?.q16_hasOther && (
                        <SubItemHighlight disabled={data?.q16_noFacilities}>
                            <DetailInput
                                value={data.q16_other || ''}
                                onChange={v => update('q16_other', v)}
                                placeholder="說明現況"
                                disabled={data?.q16_noFacilities}
                            />
                        </SubItemHighlight>
                    )}
                </div>
            </div>

            <div className="mt-8 mb-8 flex flex-col items-center w-full">
                <div className="w-full text-center mb-4">
                    <span className="inline-block px-4 py-2 bg-yellow-300 text-xl md:text-2xl text-slate-900 font-bold leading-normal dark:bg-yellow-800 dark:text-slate-100 rounded text-center">
                        物件已確認周邊半徑300公尺內
                        <br />
                        無重要環境設施
                        <br />
                        可點選以下按鈕完成此題<span className="text-red-600 ml-1">⬇</span>
                    </span>
                </div>
                <div className="w-full">
                    <CheckBox checked={data?.q16_noFacilities || false} label="無重要環境設施" onClick={() => { if (!data.q16_noFacilities) { update('q16_items', []); update('q16_hasOther', false); update('q16_other', ''); } update('q16_noFacilities', !data.q16_noFacilities); }} />
                </div>
            </div>

            {/* New Section for Resistance Facilities */}
            <div className="mt-12 pt-8 border-t-2 border-slate-200">
                <p className="dynamic-text-h2 font-black text-slate-700 mb-4 dark:text-slate-200 leading-normal">常見環境抗性設施</p>
                <div className="mb-6">
                    <div className="w-full py-4 px-5 md:py-5 md:px-6 bg-[#FDE047] rounded-xl md:rounded-2xl flex items-start gap-3 shadow-sm dark:bg-yellow-900/40">
                        <p className="text-xl md:text-2xl text-red-700 font-bold leading-normal dark:text-red-300 w-full text-left">
                            ※未在重要環境設施內，但仍會影響房價的設施
                        </p>
                    </div>
                </div>

                <div className={`grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-6 transition-all duration-500 ${data?.q16_2_noFacilities ? '!bg-slate-100 !text-slate-500 pointer-events-none dark:!bg-slate-800 dark:!text-slate-400 p-4 rounded-2xl' : ''}`}>
                    {RESISTANCE_FACILITIES_OPTIONS.map((i: string) => (
                        <CheckBox key={i} checked={data?.q16_2_items?.includes(i) || false} label={i} onClick={() => toggleArr('q16_2_items', i)} disabled={data?.q16_2_noFacilities} />
                    ))}
                    <div className="col-span-1 lg:col-span-2">
                        <CheckBox
                            checked={data?.q16_2_hasOther || false}
                            label="其他未列項目"
                            onClick={() => { if (data.q16_2_hasOther) update('q16_2_other', ''); update('q16_2_hasOther', !data.q16_2_hasOther); }}
                            disabled={data?.q16_2_noFacilities}
                        />
                        {data?.q16_2_hasOther && (
                            <SubItemHighlight disabled={data?.q16_2_noFacilities}>
                                <DetailInput
                                    value={data.q16_2_other || ''}
                                    onChange={v => update('q16_2_other', v)}
                                    placeholder="說明現況"
                                    disabled={data?.q16_2_noFacilities}
                                />
                            </SubItemHighlight>
                        )}
                    </div>
                </div>

                <div className="mt-8 flex flex-col items-center w-full">
                    <div className="w-full text-center mb-4">
                        <span className="inline-block px-4 py-2 bg-yellow-300 text-xl md:text-2xl text-slate-900 font-bold leading-normal dark:bg-yellow-800 dark:text-slate-100 rounded text-center">
                            物件已確認周邊半徑300公尺內
                            <br />
                            無常見環境抗性設施
                            <br />
                            可點選以下按鈕完成此題<span className="text-red-600 ml-1">⬇</span>
                        </span>
                    </div>
                    <div className="w-full">
                        <CheckBox checked={data?.q16_2_noFacilities || false} label="無常見環境抗性設施" onClick={() => { if (!data.q16_2_noFacilities) { update('q16_2_items', []); update('q16_2_hasOther', false); update('q16_2_other', ''); } update('q16_2_noFacilities', !data.q16_2_noFacilities); }} />
                    </div>
                </div>
            </div>
        </SurveySection>
    );
};
