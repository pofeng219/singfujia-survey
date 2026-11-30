import React from 'react';
import { StepProps } from './StepShared';
import { Step3Parking } from './Step3Parking';
import { Step3House } from './Step3House';
import { Step3Land } from './Step3Land';
import { Step3Factory } from './Step3Factory';

export const Step3 = React.memo<StepProps>((props) => {
    switch (props.type) {
        case 'parking':
            return <Step3Parking {...props} />;
        case 'house':
            return <Step3House {...props} />;
        case 'land':
            return <Step3Land {...props} />;
        case 'factory':
            return <Step3Factory {...props} />;
        default:
            return null;
    }
});
