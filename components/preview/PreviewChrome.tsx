import React from "react";
import { Check } from "lucide-react";
import { useInterface } from "../InterfaceContext";

// Local PreviewResult: High contrast, larger text, less vibrant
export const PreviewResult: React.FC<{
  checked: boolean;
  label: string;
  suffix?: string;
  variant?: string;
  isWarning?: boolean;
  forceSafe?: boolean;
}> = ({ checked, label, suffix, isWarning, forceSafe }) => {
  const isStandard = useInterface() === "standard";
  if (!checked) return null;
  if (!label) return null;

  // Highlight "有" (Yes/Has issue) or "是" options in red for quick scanning
  // Also include common issue keywords to ensure they are caught even without "有/是" prefix
  const warningKeywords = [
    "滲漏水",
    "壁癌",
    "瑕疵",
    "異常",
    "不符",
    "占用",
    "剝落",
    "外露",
    "龜裂",
    "傾斜",
    "待查證",
    "受限",
    "袋地",
    "糾紛",
    "越界",
    "海砂",
    "輻射",
    "非自然",
    "事故",
    "違建",
    "私下",
    "不明",
    "不確定",
    "無法",
    "外推",
    "加蓋",
    "夾層",
    "增建",
    "改建",
    "損壞",
    "危險",
    "破壞",
    "漏水",
    "阻塞",
    "不通",
  ];

  // Check if the label explicitly negates the warning
  const safeKeywords = [
    "無異常",
    "無瑕疵",
    "無滲漏水",
    "無壁癌",
    "未發現",
    "無增建",
    "無外推",
    "無占用",
    "無破壞",
    "無損壞",
  ];
  const hasSafeKeyword = safeKeywords.some((kw) => label.includes(kw));

  const hasWarningKeyword =
    !hasSafeKeyword && warningKeywords.some((kw) => label.includes(kw));

  const isWarningOption =
    !forceSafe && (Boolean(isWarning) || hasWarningKeyword);

  return (
    <div
      className={`flex items-start min-w-0 max-w-full ${isStandard ? "gap-1 pr-3 my-0.5" : "gap-1.5 pr-3 my-0.5"}`}
    >
      <div
        className={`${isStandard ? "w-4 h-4 mt-0.5" : "w-5 h-5 mt-1"} rounded-sm border flex items-center justify-center shrink-0 shadow-sm ${isWarningOption ? "border-rose-500 bg-rose-500" : "border-sky-600 bg-sky-600"}`}
      >
        <Check size={isStandard ? 12 : 14} strokeWidth={4} className="text-white" />
      </div>
      <span
        className={`${isStandard ? "text-[15px]" : "text-[18px]"} font-bold leading-snug tracking-wide min-w-0 break-words [word-break:break-word] [overflow-wrap:anywhere] ${isWarningOption ? "text-rose-600" : "text-slate-800"}`}
      >
        {label}
        {suffix}
      </span>
    </div>
  );
};

// Modernized CheckRow: Clean, high readability with card-like row, highlights abnormal fields
export const CheckRow: React.FC<{ checked: boolean; children: React.ReactNode }> = ({
  checked,
  children,
}) => {
  const isStandard = useInterface() === "standard";
  // If NOT checked, it means there's an abnormality (needs explanation)
  const isAbnormal = !checked;

  return (
    <div
      className={`flex border-b border-slate-200 last:border-0 transition-colors shrink-0 max-w-full ${isAbnormal ? "bg-rose-50/80 hover:bg-rose-100/80" : "bg-white hover:bg-slate-50"}`}
    >
      <div
        className={`w-[85px] md:w-[100px] shrink-0 flex justify-center items-start ${isStandard ? "pt-2" : "pt-2.5"} border-r ${isAbnormal ? "border-rose-200 bg-rose-100/50" : "border-slate-100 bg-slate-50/50"}`}
      >
        <div
          className={`${isStandard ? "w-3.5 h-3.5" : "w-4 h-4"} shrink-0 rounded-full border-2 flex items-center justify-center transition-all ${checked ? "border-sky-500 bg-sky-500 shadow-sm" : "border-slate-300 bg-white"}`}
        >
          {checked && (
            <Check size={isStandard ? 10 : 12} strokeWidth={3} className="text-white shrink-0" />
          )}
        </div>
      </div>
      <div
        className={`flex-grow min-w-0 ${isStandard ? "py-1 text-[15px]" : "py-1.5 text-[18px]"} px-2 text-left`}
      >
        <div
          className={`flex flex-col md:flex-row md:flex-wrap items-start min-w-0 max-w-full ${isStandard ? "gap-x-1 gap-y-1" : "gap-x-2 gap-y-1"}`}
        >
          {/* Apply question label style to the first span child */}
          <div
            className={`${isStandard ? "[&>span:first-child]:text-[14px]" : "[&>span:first-child]:text-[18px]"} [&>span:first-child]:font-bold [&>span:first-child]:text-slate-800 [&>span:first-child]:block [&>span:first-child]:mb-0 md:[&>span:first-child]:mb-0 md:[&>span:first-child]:inline-block flex flex-wrap items-start min-w-0 max-w-full [&>*]:min-w-0 [&>*]:max-w-full break-words [word-break:break-word] [overflow-wrap:anywhere] ${isStandard ? "gap-x-1 gap-y-1" : "gap-x-2 gap-y-1"} w-full leading-normal text-slate-800`}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};

// Professional Section Header: Card Header Style
export const SectionHeader: React.FC<{ title: string }> = ({ title }) => {
  const isStandard = useInterface() === "standard";
  return (
    <div
      className={`shrink-0 mt-1 first:mt-0 bg-slate-100 border-b border-slate-200 rounded-t-xl overflow-hidden shadow-sm ${isStandard ? "" : "py-0.5"}`}
    >
      <div
        className={`px-2 ${isStandard ? "py-1 gap-1.5" : "py-1 gap-2"} flex items-start`}
      >
        <div
          className={`bg-sky-500 rounded-full shrink-0 ${isStandard ? "w-1 h-3 mt-1.5" : "w-1.5 h-4 mt-1.5"}`}
        ></div>
        <span
          className={`font-bold text-slate-800 ${isStandard ? "text-[16px]" : "text-[19px]"} tracking-widest leading-snug whitespace-normal break-words`}
        >
          {title}
        </span>
      </div>
    </div>
  );
};

// Clean Table Header
export const TableHeaderRow: React.FC = () => {
  const isStandard = useInterface() === "standard";
  return (
    <div className="flex border-b-2 border-sky-300 bg-sky-50 rounded-t-xl overflow-hidden shadow-sm shrink-0">
      <div
        className={`w-[85px] md:w-[100px] shrink-0 text-center font-bold text-sky-800 ${isStandard ? "py-1 text-[14px]" : "py-1.5 text-[16px]"} whitespace-nowrap tracking-wider border-r border-sky-200`}
      >
        確認無須
        <br />
        新增說明
      </div>
      <div
        className={`flex-grow ${isStandard ? "py-1 text-[15px]" : "py-1.5 text-[18px]"} px-2 font-bold text-left text-sky-800 tracking-[0.2em] flex items-center`}
      >
        說明／檢查項目
      </div>
    </div>
  );
};

export const SingfujiaLogo = ({
  className = "",
  textClassName = "",
  subTextClassName = "",
}: {
  className?: string;
  textClassName?: string;
  subTextClassName?: string;
}) => (
  <div className={`flex flex-col items-center justify-center ${className}`}>
    <div
      className={`font-bold tracking-widest text-[#009FE3] leading-tight whitespace-nowrap ${textClassName}`}
      style={{ fontFamily: '"Microsoft JhengHei", "Heiti TC", sans-serif' }}
    >
      幸福家不動產
    </div>
    <div
      className={`font-bold tracking-[0.1em] text-[#009FE3] leading-tight whitespace-nowrap ${subTextClassName}`}
    >
      SINGFUJIA REALTY INC.
    </div>
  </div>
);

export const Watermark = () => (
  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20 select-none overflow-hidden mix-blend-multiply">
    <div className="transform -rotate-45 opacity-[0.06] grayscale-0">
      <SingfujiaLogo
        className="scale-150"
        textClassName="text-[100px]"
        subTextClassName="text-[32px] mt-6"
      />
    </div>
  </div>
);

export const Footer = ({
  showSignature,
  hideBranding = false,
  signatureImage,
}: {
  showSignature: boolean;
  hideBranding?: boolean;
  signatureImage?: string;
}) => {
  const isStandard = useInterface() === "standard";
  const timestamp = new Date().toLocaleString("zh-TW", {
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="mt-auto pt-2 pb-1 border-t-4 border-[#009FE3] flex flex-col text-slate-900 z-50 bg-white relative w-full shrink-0">
      <div className={`flex flex-row justify-between items-end w-full ${!hideBranding ? "mb-2" : ""}`}>
        {showSignature ? (
          <div className="flex flex-col items-start shrink-0">
            <span className={`text-slate-900 font-bold mb-1 ${isStandard ? "text-[14px]" : "text-[16px]"}`}>
              調查業務人員簽章：
            </span>
            <div className="w-[240px] border-b-2 border-slate-800 flex items-end relative h-[4rem]">
              {signatureImage ? (
                <img
                  src={signatureImage}
                  alt="Signature"
                  className="absolute bottom-1 left-0 max-h-[4rem] max-w-full object-contain"
                />
              ) : null}
            </div>
          </div>
        ) : (
          <div className="w-10 shrink-0"></div>
        )}
        {!hideBranding && (
          <div className="flex flex-col items-center select-none opacity-100 shrink-0">
            <SingfujiaLogo
              className="h-8"
              textClassName="text-[1.5rem]"
              subTextClassName="text-[0.6rem] mt-1"
            />
          </div>
        )}
      </div>
      {!hideBranding && (
        <div className="flex flex-col items-end text-right w-full">
          <span className={`${isStandard ? "text-[14px]" : "text-[15px]"} font-bold text-red-600 tracking-wider block leading-tight whitespace-nowrap`}>
            ※本資訊僅供評估參考，所有細節請以權責機關所核發之文件與現場所見實況為最終依據。
          </span>
          <span className="text-[10px] text-gray-500 font-mono tracking-tighter mt-1 leading-none">
            產出日期與時間： {timestamp}
          </span>
        </div>
      )}
    </div>
  );
};
