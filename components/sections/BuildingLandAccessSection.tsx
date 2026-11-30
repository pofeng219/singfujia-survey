import {
    PROTECTION_OPTS_PUBLIC, PROTECTION_OPTS_PRIVATE,
    BUILDING_LINE_OPTIONS, DRAINAGE_OPTIONS
} from '../../constants';
import {
    SurveySection, SubItemHighlight, DetailInput,
    AccordionRadio, UnitInput, QuestionBlock, LandNumberInputs
} from '../SharedUI';

export const BuildingLandAccessSection = ({ data, setData, update, title, id, highlightedId, type, status = 'neutral' }: any) => {
    const isHouse = type === 'house';
    const accessKey = isHouse ? 'q14_access' : 'land_q2_access';
    const abnormalDescKey = isHouse ? 'q14_abnormalDesc' : 'land_q2_access_desc';
    const ownerKey = isHouse ? 'q14_ownership' : 'land_q2_owner';
    const protectionKey = isHouse ? 'q14_protection' : 'land_q2_protection';
    const protectionDescKey = isHouse ? 'q14_protectionDesc' : 'land_q2_protectionDesc';
    const materialKey = isHouse ? 'q14_roadMaterial' : 'land_q2_material';
    const materialOtherKey = isHouse ? 'q14_roadMaterialOther' : 'land_q2_material_other';
    const roadWidthKey = isHouse ? 'q14_roadWidth' : 'land_q2_roadWidth';
    const buildingLineKey = isHouse ? 'q14_buildingLine' : 'land_q2_buildingLine';
    const buildingLineOtherKey = isHouse ? 'q14_buildingLineOther' : 'land_q2_buildingLine_other';
    const ditchKey = isHouse ? 'q14_ditch' : 'land_q2_ditch';
    const ditchOtherKey = isHouse ? 'q14_ditchOther' : 'land_q2_ditch_other';

    // Land Address Keys
    const sectionKey = isHouse ? 'q14_section' : 'land_q2_access_section';
    const subSectionKey = isHouse ? 'q14_subSection' : 'land_q2_access_subSection';
    const numberKey = isHouse ? 'q14_number' : 'land_q2_access_number';

    // Hiding Logic
    const hideBuildingLine = type === 'factory' ? ['立體化廠辦大樓', '連棟／分組式標準廠房'].includes(data.propertyType) : (type === 'house' ? ['大樓（10樓以上有電梯）', '華廈（10樓以下有電梯）', '公寓（5樓以下無電梯）'].includes(data.propertyType) : (type === 'land' && data.propertyType === '農地'));
    const hideDitch = type === 'factory' ? ['立體化廠辦大樓'].includes(data.propertyType) : (type === 'house' ? ['大樓（10樓以上有電梯）', '華廈（10樓以下有電梯）', '公寓（5樓以下無電梯）'].includes(data.propertyType) : false);

    return (
        <SurveySection id={id} highlighted={highlightedId === id} title={title} status={status}>
            <div className="space-y-10">
                <QuestionBlock>
                    <p className="dynamic-text-h2 font-black text-slate-700 mb-6 leading-normal">進出通行現況</p>
                    <AccordionRadio
                        options={type === 'land' ? ['通行順暢', '通行受限（如狹窄、有障礙物）', '袋地（無合法出入口）'] : ['通行順暢', '通行受限（如狹窄、有障礙物）', '其他未列項目']}
                        value={data[accessKey]?.includes('順暢') ? '通行順暢' : (data[accessKey]?.includes('受限') ? '通行受限（如狹窄、有障礙物）' : (data[accessKey]?.includes('袋地') ? '袋地（無合法出入口）' : (data[accessKey] === '其他未列項目' ? '其他未列項目' : '')))}
                        onChange={v => {
                            const val = v.includes('順暢') ? '通行順暢' : (v.includes('受限') ? '通行受限' : (v.includes('袋地') ? '袋地' : v));
                            const isSmooth = val === '通行順暢';
                            const needsAbnormalDesc = val === '通行受限' || val === '袋地' || val === '其他未列項目';
                            setData((prev: any) => ({
                                ...prev,
                                [accessKey]: val,
                                [abnormalDescKey]: needsAbnormalDesc ? prev[abnormalDescKey] : '',
                                [ownerKey]: isSmooth ? prev[ownerKey] : '',
                                [protectionKey]: isSmooth ? prev[protectionKey] : '',
                                [protectionDescKey]: isSmooth ? prev[protectionDescKey] : '',
                                [sectionKey]: isSmooth ? prev[sectionKey] : '',
                                [subSectionKey]: isSmooth ? prev[subSectionKey] : '',
                                [numberKey]: isSmooth ? prev[numberKey] : '',
                                [materialKey]: isSmooth ? prev[materialKey] : '',
                                [materialOtherKey]: isSmooth ? prev[materialOtherKey] : '',
                                [roadWidthKey]: isSmooth ? prev[roadWidthKey] : '',
                                [buildingLineKey]: isSmooth ? prev[buildingLineKey] : '',
                                [buildingLineOtherKey]: isSmooth ? prev[buildingLineOtherKey] : '',
                                [ditchKey]: isSmooth ? prev[ditchKey] : '',
                                [ditchOtherKey]: isSmooth ? prev[ditchOtherKey] : ''
                            }));
                        }}
                        renderDetail={(opt) => {
                            if (opt === '其他未列項目') {
                                return (
                                    <SubItemHighlight>
                                        <DetailInput value={data[abnormalDescKey] || ''} onChange={v => update(abnormalDescKey, v)} placeholder="如：袋地等" />
                                    </SubItemHighlight>
                                );
                            }
                            if (opt === '通行順暢') {
                                return (
                                    <SubItemHighlight>
                                        <div className="space-y-8">
                                            <div>
                                                <p className="font-bold text-xl text-slate-700 mb-4 dark:text-slate-200">通行權屬與保障</p>
                                                <AccordionRadio
                                                    options={['公有', '私人']}
                                                    value={data[ownerKey] || ''}
                                                    onChange={v => {
                                                        setData((prev: any) => ({ ...prev, [ownerKey]: v, [protectionKey]: '', [protectionDescKey]: '' }));
                                                    }}
                                                    renderDetail={(opt2) => {
                                                        if (opt2 === '公有') return <div className="mt-4"><AccordionRadio options={PROTECTION_OPTS_PUBLIC} value={data[protectionKey] || ''} onChange={v => update(protectionKey, v)} /></div>;
                                                        if (opt2 === '私人') return <div className="mt-4 space-y-4"><AccordionRadio options={PROTECTION_OPTS_PRIVATE} value={data[protectionKey] || ''} onChange={v => { update(protectionKey, v); update(protectionDescKey, ''); }} renderDetail={(opt3) => { if (['分管協議約定', '取得地主同意書', '現狀通行／既成道路'].includes(opt3)) return <DetailInput value={data[protectionDescKey] || ''} onChange={v => update(protectionDescKey, v)} placeholder="是否已取得相關書面證明文件" />; if (opt3 === '法院判決通行') return <DetailInput value={data[protectionDescKey] || ''} onChange={v => update(protectionDescKey, v)} placeholder="是否已取得相關書面證明文件／判決書" />; if (['現況未明／無保障'].includes(opt3)) return <DetailInput value={data[protectionDescKey] || ''} onChange={v => update(protectionDescKey, v)} placeholder="填寫目前的通行狀況" />; return null; }} /></div>;
                                                        return null;
                                                    }}
                                                />
                                            </div>

                                            <div className="pt-6 border-t-2 border-slate-200">
                                                <p className="dynamic-text-h2 font-black text-slate-700 mb-4 dark:text-slate-200 leading-normal">通行進出地號</p>
                                                <LandNumberInputs section={data[sectionKey] || ''} subSection={data[subSectionKey] || ''} number={data[numberKey] || ''} onChangeSection={v => update(sectionKey, v)} onChangeSubSection={v => update(subSectionKey, v)} onChangeNumber={v => update(numberKey, v)} />
                                            </div>

                                            {type === 'land' && (
                                                <div className="pt-6 border-t-2 border-slate-200">
                                                    <p className="dynamic-text-h2 font-black text-slate-700 mb-4 dark:text-slate-200 leading-normal">路面材質</p>
                                                    <AccordionRadio options={['柏油', '水泥', '泥土／石子', '其他未列項目']} value={data[materialKey] || ''} onChange={v => setData((prev: any) => ({ ...prev, [materialKey]: v, [materialOtherKey]: v === '其他未列項目' ? prev[materialOtherKey] : '' }))} renderDetail={(opt2) => opt2 === '其他未列項目' ? <DetailInput value={data[materialOtherKey] || ''} onChange={v => update(materialOtherKey, v)} placeholder="說明現況" /> : null} />
                                                </div>
                                            )}

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                                                <div className="bg-white p-4 rounded-xl border-2 border-slate-200">
                                                    <p className="font-bold text-lg mb-2 text-slate-600">現況路寬</p>
                                                    <UnitInput unit="m" value={data[roadWidthKey] || ''} onChange={v => update(roadWidthKey, v)} placeholder="輸入寬度" />
                                                </div>
                                                {type === 'land' && !hideBuildingLine && (
                                                    <div className="bg-white p-4 rounded-xl border-2 border-slate-200">
                                                        <p className="font-bold text-lg mb-2 text-slate-600">建築線指定狀況</p>
                                                        <AccordionRadio options={BUILDING_LINE_OPTIONS} value={data[buildingLineKey] || ''} onChange={v => setData((prev: any) => ({ ...prev, [buildingLineKey]: v, [buildingLineOtherKey]: v === '其他未列項目' ? prev[buildingLineOtherKey] : '' }))} renderDetail={(opt2) => opt2 === '其他未列項目' ? <DetailInput value={data[buildingLineOtherKey] || ''} onChange={v => update(buildingLineOtherKey, v)} placeholder="如：申請中、未核定" /> : null} />
                                                    </div>
                                                )}
                                            </div>

                                            {type === 'land' && !hideDitch && (
                                                <div className="pt-6 border-t-2 border-slate-200">
                                                    <p className="dynamic-text-h2 font-black text-slate-700 mb-4 dark:text-slate-200 leading-normal">臨路排水溝現況</p>
                                                    <AccordionRadio options={DRAINAGE_OPTIONS} value={data[ditchKey] || ''} onChange={v => setData((prev: any) => ({ ...prev, [ditchKey]: v, [ditchOtherKey]: v === '其他未列項目' ? prev[ditchOtherKey] : '' }))} renderDetail={(opt2) => opt2 === '其他未列項目' ? <DetailInput value={data[ditchOtherKey] || ''} onChange={v => update(ditchOtherKey, v)} placeholder="說明現況" /> : null} />
                                                </div>
                                            )}
                                        </div>
                                    </SubItemHighlight>
                                );
                            }

                            if (opt === '通行受限（如狹窄、有障礙物）' || opt === '袋地（無合法出入口）') {
                                return (
                                    <SubItemHighlight>
                                        <DetailInput value={data[abnormalDescKey] || ''} onChange={v => update(abnormalDescKey, v)} placeholder={opt === '袋地（無合法出入口）' ? "說明現況（如：目前仍由鄰地通行）" : "如：遭他人阻擋、路寬不足"} />
                                    </SubItemHighlight>
                                );
                            }

                            return null;
                        }}
                    />
                </QuestionBlock>
            </div>
        </SurveySection>
    );
};
