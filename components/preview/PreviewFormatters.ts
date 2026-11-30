import React from "react";
import { SurveyData } from "../../types";
import { normalizeLegacySurveyValues } from "../../utils/surveyMigration";

export interface PreviewBlock {
  id: string;
  node: React.ReactNode;
}

export const formatAccessLandAddress = (
  section?: string,
  subSection?: string,
  number?: string,
) => {
  const rawSec = (section || "").trim();
  const rawSub = (subSection || "").trim();
  const rawNum = (number || "").trim();
  if (!rawSec && !rawSub && !rawNum) return "";
  const sec = rawSec ? (rawSec.endsWith("段") ? rawSec : `${rawSec}段`) : "";
  const sub = rawSub
    ? `${sec ? " " : ""}${rawSub.endsWith("小段") ? rawSub : `${rawSub}小段`}`
    : "";
  const num = rawNum
    ? `${sec || sub ? " " : ""}${rawNum.endsWith("號") ? rawNum : `${rawNum}號`}`
    : "";
  return `地號：${sec}${sub}${num}`;
};

export const formatMechWeight = (weight?: string) => {
  const raw = (weight || "").trim();
  if (!raw) return "_";
  if (raw === "無" || /(kg|公斤|噸|t)$/i.test(raw)) return raw;
  return `${raw}kg`;
};

export const formatMeters = (val?: string, emptyFallback = "") => {
  const raw = (val || "").trim();
  if (!raw) return emptyFallback;
  if (/(m|米|公尺)$/i.test(raw)) return raw;
  return `${raw}m`;
};

export const formatCentimeters = (val?: string) => {
  const raw = (val || "").trim();
  if (!raw) return "";
  if (/(公分|cm)$/i.test(raw)) return raw;
  return `${raw}公分`;
};

export const normalizePreviewData = (raw: SurveyData): SurveyData => {
  if (!raw) return raw;
  const out: Record<string, any> = { ...raw };
  for (const key of Object.keys(out)) {
    if (key !== "signatureImage" && typeof out[key] === "string") {
      out[key] = out[key].trim();
    }
  }

  return normalizeLegacySurveyValues(out) as SurveyData;
};
