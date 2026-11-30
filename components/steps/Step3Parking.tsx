import React from 'react';
import { SurveySection, SignaturePad } from '../SharedUI';
import { EnvironmentSection, NotesSection } from '../ComplexSections';
import { StepProps, StepContainer, useSectionStatus } from './StepShared';

export const Step3Parking = React.memo<StepProps>(({ data, setData, update, toggleArr, type, highlightedField, themeText, sectionErrorIds }) => {
    const getStatus = useSectionStatus(data, type, sectionErrorIds);

    return (
        <StepContainer title="第三步：環境與其他" type={type} themeText={themeText}>
            <EnvironmentSection
                data={data}
                update={update}
                toggleArr={toggleArr}
                id="section-q16"
                title="2. 重要環境設施與常見環境抗性設施"
                highlightedId={highlightedField}
                warningText="※內政部於 104 年 10 月新版不動產說明書中，房仲業者須對於受託銷售之不動產，應調查周邊半徑 300 公尺範圍內之重要環境設施"
                status={getStatus('section-q16')}
                type={type}
            />
            <NotesSection
                data={data}
                setData={setData}
                update={update}
                id="section-q17"
                title="3. 本案或本社區須注意的事項"
                highlightedId={highlightedField}
                type={type}
                warningText="※車道出入周圍有菜市場／夜市須注意、危險建築、新聞事件、糾紛等"
                status={getStatus('section-q17')}
            />
            <SurveySection
                id="section-signature"
                highlighted={highlightedField === 'section-signature'}
                title="4. 調查人員簽章"
                status={data.signatureImage ? 'complete' : 'neutral'}
            >
                <SignaturePad value={data.signatureImage} onChange={(v) => update('signatureImage', v)} />
            </SurveySection>
        </StepContainer>
    );
});
