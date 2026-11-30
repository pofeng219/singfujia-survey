import {
    SurveySection, SubItemHighlight, DetailInput,
    InlineWarning, AccordionRadio, QuestionBlock
} from '../SharedUI';

export const NotesSection = ({ data, setData, update, id, title, highlightedId, warningText, status = 'neutral' }: any) => {
    return (
        <SurveySection id={id} highlighted={highlightedId === id} title={title} status={status}>
            {warningText && <InlineWarning>{warningText}</InlineWarning>}

            <QuestionBlock>
                <AccordionRadio
                    options={['無', '有', '待查證']}
                    value={data?.q17_issue === '否' ? '無' : (data?.q17_issue === '是' ? '有' : (data?.q17_issue || ''))}
                    onChange={v => {
                        const val = v === '無' ? '否' : (v === '有' ? '是' : v);
                        const needsDesc = val === '是' || val === '待查證';
                        setData((p: any) => ({
                            ...p,
                            q17_issue: val,
                            q17_desc: needsDesc ? p.q17_desc : ''
                        }));
                    }}
                    renderDetail={(opt) => (opt === '有' || opt === '待查證') ? (
                        <SubItemHighlight>
                            <DetailInput
                                value={data.q17_desc || ''}
                                onChange={v => update('q17_desc', v)}
                                placeholder="說明現況"
                            />
                        </SubItemHighlight>
                    ) : null}
                />
            </QuestionBlock>
        </SurveySection>
    );
};
