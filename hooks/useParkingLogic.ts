import React, { useMemo, useEffect } from 'react';
import { SurveyData } from '../types';

export interface ParkingLogic {
    isNoParking: boolean;
    isOtherPt: boolean;
    hasCarMethod: boolean;
    disableMethod: boolean;
    disableNumber: boolean;
    disableCarStatus: boolean;
    disableCarSize: boolean;
    disableWeight: boolean;
    disableHeight: boolean;
    disableCharging: boolean;
    disableAbnormal: boolean;
    disableSupplement: boolean;
    disableMoto: boolean;
}

export const useParkingLogic = (
    data: SurveyData,
    setData: React.Dispatch<React.SetStateAction<SurveyData>>,
    dataRef: React.MutableRefObject<SurveyData>
): ParkingLogic => {
    const parkingLogic = useMemo<ParkingLogic>(() => {
        const isNoParking = data?.q10_noParking === true;
        const pts = data?.q10_parkTypes || [];
        const isOtherPt = data?.q10_hasParkTypeOther === true;
        const hasCarMethod = pts.length > 0 || isOtherPt;

        // Defines types that don't need weight
        const isPlaneType = pts.includes("坡道平面") || pts.includes("一樓平面") || pts.includes("法定空地／自家門前");

        // Only disable size/height for Legal Vacant Land (Front of House),
        // User requested Ramp Plane and 1F Plane to SHOW dimensions and height.
        const isVacantLand = pts.includes("法定空地／自家門前");

        // Check if 'Unable to measure' is selected to disable weight
        const isUnableToMeasure = data.q10_measureType === '無法測量也無相關資訊';

        return {
            isNoParking,
            isOtherPt,
            hasCarMethod,
            disableMethod: isNoParking,
            disableNumber: isNoParking || isOtherPt,
            disableCarStatus: isNoParking || isOtherPt,
            disableCarSize: isNoParking || isOtherPt || isVacantLand,
            disableWeight: isNoParking || isOtherPt || isPlaneType || isUnableToMeasure,
            disableHeight: isNoParking || isOtherPt || isVacantLand,
            disableCharging: isNoParking,
            disableAbnormal: isNoParking,
            disableSupplement: isNoParking,
            disableMoto: false
        };
    }, [data.q10_noParking, data.q10_parkTypes, data.q10_hasParkTypeOther, data.q10_measureType]);

    useEffect(() => {
        const updates: Partial<SurveyData> = {};
        const d = dataRef.current;
        const shouldUpdate = (key: keyof SurveyData, newValue: any) => {
            if (Array.isArray(newValue)) return ((d[key] as any[]) || []).length > 0;
            return d[key] !== newValue;
        };

        if (parkingLogic.isNoParking) {
            if (shouldUpdate('q10_parkTypes', [])) updates.q10_parkTypes = [];
            if (shouldUpdate('q10_hasParkTypeOther', false)) updates.q10_hasParkTypeOther = false;
            if (shouldUpdate('q10_parkTypeOther', '')) updates.q10_parkTypeOther = '';
            if (shouldUpdate('q10_rampMechLoc', '')) updates.q10_rampMechLoc = '';
            if (shouldUpdate('q10_liftMechLoc', '')) updates.q10_liftMechLoc = '';
            if (shouldUpdate('q10_parkingNumberType', '')) updates.q10_parkingNumberType = '';
            if (shouldUpdate('q10_parkingNumberVal', '')) updates.q10_parkingNumberVal = '';
            if (shouldUpdate('q10_carUsage', [])) updates.q10_carUsage = [];
            if (shouldUpdate('q10_carLotteryMonth', '')) updates.q10_carLotteryMonth = '';
            if (shouldUpdate('q10_hasCarUsageOther', false)) updates.q10_hasCarUsageOther = false;
            if (shouldUpdate('q10_carUsageOther', '')) updates.q10_carUsageOther = '';
            if (shouldUpdate('q10_measureType', '')) updates.q10_measureType = '';
            if (shouldUpdate('q10_dimL', '')) updates.q10_dimL = '';
            if (shouldUpdate('q10_dimW', '')) updates.q10_dimW = '';
            if (shouldUpdate('q10_dimH', '')) updates.q10_dimH = '';
            if (shouldUpdate('q10_mechWeight', '')) updates.q10_mechWeight = '';
            if (shouldUpdate('q10_entryHeight', '')) updates.q10_entryHeight = '';
            if (shouldUpdate('q10_entryHeight_desc', '')) updates.q10_entryHeight_desc = '';
            if (shouldUpdate('q10_laneSection', '')) updates.q10_laneSection = '';
            if (shouldUpdate('q10_laneSubSection', '')) updates.q10_laneSubSection = '';
            if (shouldUpdate('q10_laneNumber', '')) updates.q10_laneNumber = '';
            if (shouldUpdate('q10_charging', '')) updates.q10_charging = '';
            if (shouldUpdate('q10_chargingOther', '')) updates.q10_chargingOther = '';
            if (shouldUpdate('q11_hasIssue', '')) updates.q11_hasIssue = '';
            if (shouldUpdate('q11_items', [])) updates.q11_items = [];
            if (shouldUpdate('q11_hasOther', false)) updates.q11_hasOther = false;
            if (shouldUpdate('q11_other', '')) updates.q11_other = '';
            if (shouldUpdate('q12_hasNote', '')) updates.q12_hasNote = '';
            if (shouldUpdate('q12_note', '')) updates.q12_note = '';
        } else if (!parkingLogic.hasCarMethod) {
            if (shouldUpdate('q10_rampMechLoc', '')) updates.q10_rampMechLoc = '';
            if (shouldUpdate('q10_liftMechLoc', '')) updates.q10_liftMechLoc = '';
            if (shouldUpdate('q10_parkingNumberType', '')) updates.q10_parkingNumberType = '';
            if (shouldUpdate('q10_parkingNumberVal', '')) updates.q10_parkingNumberVal = '';
            if (shouldUpdate('q10_carUsage', [])) updates.q10_carUsage = [];
            if (shouldUpdate('q10_carLotteryMonth', '')) updates.q10_carLotteryMonth = '';
            if (shouldUpdate('q10_hasCarUsageOther', false)) updates.q10_hasCarUsageOther = false;
            if (shouldUpdate('q10_carUsageOther', '')) updates.q10_carUsageOther = '';
            if (shouldUpdate('q10_measureType', '')) updates.q10_measureType = '';
            if (shouldUpdate('q10_dimL', '')) updates.q10_dimL = '';
            if (shouldUpdate('q10_dimW', '')) updates.q10_dimW = '';
            if (shouldUpdate('q10_dimH', '')) updates.q10_dimH = '';
            if (shouldUpdate('q10_mechWeight', '')) updates.q10_mechWeight = '';
            if (shouldUpdate('q10_entryHeight', '')) updates.q10_entryHeight = '';
            if (shouldUpdate('q10_entryHeight_desc', '')) updates.q10_entryHeight_desc = '';
            if (shouldUpdate('q10_laneSection', '')) updates.q10_laneSection = '';
            if (shouldUpdate('q10_laneSubSection', '')) updates.q10_laneSubSection = '';
            if (shouldUpdate('q10_laneNumber', '')) updates.q10_laneNumber = '';
        } else if (parkingLogic.isOtherPt) {
            if (shouldUpdate('q10_parkingNumberType', '')) updates.q10_parkingNumberType = '';
            if (shouldUpdate('q10_parkingNumberVal', '')) updates.q10_parkingNumberVal = '';
            if (shouldUpdate('q10_carUsage', [])) updates.q10_carUsage = [];
            if (shouldUpdate('q10_carLotteryMonth', '')) updates.q10_carLotteryMonth = '';
            if (shouldUpdate('q10_hasCarUsageOther', false)) updates.q10_hasCarUsageOther = false;
            if (shouldUpdate('q10_carUsageOther', '')) updates.q10_carUsageOther = '';
            if (shouldUpdate('q10_measureType', '')) updates.q10_measureType = '';
            if (shouldUpdate('q10_dimL', '')) updates.q10_dimL = '';
            if (shouldUpdate('q10_dimW', '')) updates.q10_dimW = '';
            if (shouldUpdate('q10_dimH', '')) updates.q10_dimH = '';
            if (shouldUpdate('q10_mechWeight', '')) updates.q10_mechWeight = '';
            if (shouldUpdate('q10_entryHeight', '')) updates.q10_entryHeight = '';
            if (shouldUpdate('q10_entryHeight_desc', '')) updates.q10_entryHeight_desc = '';
        } else {
            if (parkingLogic.disableCarSize) {
                if (shouldUpdate('q10_measureType', '')) updates.q10_measureType = '';
                if (shouldUpdate('q10_dimL', '')) updates.q10_dimL = '';
                if (shouldUpdate('q10_dimW', '')) updates.q10_dimW = '';
                if (shouldUpdate('q10_dimH', '')) updates.q10_dimH = '';
            }
            if (parkingLogic.disableWeight && shouldUpdate('q10_mechWeight', '')) updates.q10_mechWeight = '';
            if (parkingLogic.disableHeight) {
                if (shouldUpdate('q10_entryHeight', '')) updates.q10_entryHeight = '';
                if (shouldUpdate('q10_entryHeight_desc', '')) updates.q10_entryHeight_desc = '';
            }
        }
        if (Object.keys(updates).length > 0) setData(prev => ({ ...prev, ...updates }));
    }, [
        parkingLogic.isNoParking,
        parkingLogic.hasCarMethod,
        parkingLogic.isOtherPt,
        parkingLogic.disableWeight,
        parkingLogic.disableHeight,
        parkingLogic.disableCarSize,
        dataRef,
        setData
    ]);

    return parkingLogic;
};
