import React from "react";
import { SurveyData } from "../../types";
import {
  formatAccessLandAddress,
  formatMechWeight,
  formatMeters,
} from "./PreviewFormatters";
import { PreviewResult, CheckRow, SectionHeader } from "./PreviewChrome";

export const ParkingContent: React.FC<{
  data: SurveyData;
  parkingSummary: any;
  activeMode: "a4" | "mobile";
  isFactory?: boolean;
}> = ({ data, parkingSummary, activeMode, isFactory }) => {
  const prVariant = activeMode === "mobile" ? "mobile" : "default";
  const textColor =
    activeMode === "mobile"
      ? "text-slate-800 dark:text-slate-200"
      : "text-black";

  if (
    isFactory &&
    data.propertyType &&
    ["獨棟自建廠房", "倉儲物流廠房", "其他特殊工業設施"].includes(
      data.propertyType,
    )
  ) {
    return (
      <div className={`space-y-1 min-w-0 max-w-full break-words [word-break:break-word] [overflow-wrap:anywhere] ${textColor}`}>
        <span className="font-bold mr-2">停車資訊說明</span>
        {data.factory_parking_desc || ""}
      </div>
    );
  }

  const getParkingTypeLabel = (pt: string) => {
    if (pt === "坡道機械" && data?.q10_rampMechLoc)
      return `${pt}（${data.q10_rampMechLoc}）`;
    if (pt === "升降機械" && data?.q10_liftMechLoc)
      return `${pt}（${data.q10_liftMechLoc}）`;
    return pt;
  };

  const getParkingCarUsageLabel = () => {
    let labels = (data?.q10_carUsage || []).map((u) =>
      u === "須固定抽籤"
        ? `須固定抽籤${data.q10_carLotteryMonth ? `（每${data.q10_carLotteryMonth}個月）` : ""}`
        : u,
    );
    if (data?.q10_hasCarUsageOther)
      labels.push(
        data.q10_carUsageOther
          ? `其他未列項目：${data.q10_carUsageOther}`
          : "其他未列項目",
      );
    return labels.join("、");
  };
  const getParkingMotoUsageLabel = () => {
    let labels = [...(data?.q10_motoUsage || [])];
    if (data?.q10_hasMotoUsageOther)
      labels.push(
        data.q10_motoUsageOther
          ? `其他未列項目：${data.q10_motoUsageOther}`
          : "其他未列項目",
      );
    return labels.join("、");
  };

  const motoUsageLabel = getParkingMotoUsageLabel();
  const formattedLaneAddress = formatAccessLandAddress(
    data?.q10_laneSection,
    data?.q10_laneSubSection,
    data?.q10_laneNumber,
  ).replace(/^地號[:：]\s*/, "");
  const hasAnyParkingContent =
    parkingSummary.isNoParking ||
    parkingSummary.showMethod ||
    parkingSummary.showNumber ||
    (parkingSummary.showCarStatus && Boolean(getParkingCarUsageLabel())) ||
    Boolean(motoUsageLabel) ||
    parkingSummary.showCarSize ||
    (parkingSummary.showWeight && !isFactory) ||
    parkingSummary.showHeight ||
    (parkingSummary.showLane && Boolean(formattedLaneAddress)) ||
    parkingSummary.showCharging;

  return (
    <div className={`flex flex-col gap-y-1.5 min-w-0 max-w-full break-words [word-break:break-word] [overflow-wrap:anywhere] ${textColor}`}>
      {!hasAnyParkingContent && (
        <div>
          <span className="font-bold mr-2">車位資訊</span>
        </div>
      )}
      {parkingSummary.isNoParking && (
        <div>
          <span className="font-bold mr-2">停車方式</span>
          <PreviewResult checked={true} label="無車位" variant={prVariant} />
        </div>
      )}
      {parkingSummary.showMethod && (
        <div>
          <span className="font-bold mr-2">停車方式</span>
          {(data?.q10_parkTypes || []).map((pt) => (
            <PreviewResult
              key={pt}
              checked={true}
              label={getParkingTypeLabel(pt)}
              variant={prVariant}
            />
          ))}
          <PreviewResult
            checked={data?.q10_hasParkTypeOther}
            label="其他未列項目"
            suffix={data?.q10_parkTypeOther ? "：" + data.q10_parkTypeOther : ""}
            variant={prVariant}
          />
        </div>
      )}
      {parkingSummary.showNumber && (
        <div>
          <span className="font-bold mr-2">車位編號</span>
          <PreviewResult
            checked={data?.q10_parkingNumberType === "number"}
            label="有車位編號"
            suffix={
              data?.q10_parkingNumberVal ? "：" + data.q10_parkingNumberVal : ""
            }
            variant={prVariant}
          />
          <PreviewResult
            checked={data?.q10_parkingNumberType === "none"}
            label="無車位編號"
            variant={prVariant}
          />
        </div>
      )}
      {parkingSummary.showCarStatus && getParkingCarUsageLabel() && (
        <div>
          <span className="font-bold mr-2">汽車車位使用現況</span>
          <span className="font-medium">{getParkingCarUsageLabel()}</span>
        </div>
      )}
      {getParkingMotoUsageLabel() && (
        <div>
          <span className="font-bold mr-2">機車車位使用現況</span>
          <span className="font-medium">{getParkingMotoUsageLabel()}</span>
        </div>
      )}
      {(parkingSummary.showCarSize ||
        (parkingSummary.showWeight && !isFactory) ||
        parkingSummary.showHeight) && (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {parkingSummary.showCarSize && (
            <span className="font-bold">汽車車位尺寸</span>
          )}
          {/* NEW TYPES */}
          {data?.q10_measureType === "實際測量" && (
            <span className="font-medium">[實際測量]</span>
          )}
          {data?.q10_measureType === "依謄本登記" && (
            <span className="font-medium">[依謄本登記]</span>
          )}
          {data?.q10_measureType === "依車位資訊告示牌" && (
            <span className="font-medium">[依車位資訊告示牌]</span>
          )}
          {(data?.q10_measureType === "無法測量" ||
            data?.q10_measureType === "無法測量也無相關資訊") && (
            <span className="font-medium">[無法測量也無相關資訊]</span>
          )}

          {(data?.q10_measureType === "實際測量" ||
            data?.q10_measureType === "依車位資訊告示牌") &&
            parkingSummary.showCarSize && (
              <>
                <span>長：{formatMeters(data?.q10_dimL, "_m")}</span>
                <span>寬：{formatMeters(data?.q10_dimW, "_m")}</span>
                <span>高：{formatMeters(data?.q10_dimH, "_m")}</span>
              </>
            )}
          {parkingSummary.showWeight && !isFactory && (
            <span>機械載重：{formatMechWeight(data?.q10_mechWeight)}</span>
          )}
          {parkingSummary.showHeight && (
            <span>
              車道出入口高度：{data?.q10_entryHeight || "_"}
              {data?.q10_entryHeight === "無資訊告示牌" && data?.q10_entryHeight_desc
                ? `（${data.q10_entryHeight_desc}）`
                : ""}
            </span>
          )}
        </div>
      )}
      {parkingSummary.showLane && Boolean(formattedLaneAddress) && (
        <div>
          <span className="font-bold mr-2">車道經過地號</span>
          <span className="font-medium">{formattedLaneAddress}</span>
        </div>
      )}
      {parkingSummary.showCharging && (
        <div>
          <span className="font-bold mr-2">車位充電設備配置</span>
          <PreviewResult
            checked={data?.q10_charging === "有" || data?.q10_charging === "是"}
            label="有"
            variant={prVariant}
          />
          <PreviewResult
            checked={data?.q10_charging === "無" || data?.q10_charging === "否"}
            label="無"
            variant={prVariant}
          />
          <PreviewResult
            checked={data?.q10_charging === "僅預留管線／孔位"}
            label="僅預留管線／孔位"
            variant={prVariant}
          />
          <PreviewResult
            checked={data?.q10_charging === "須經管委會同意"}
            label="須經管委會同意"
            variant={prVariant}
          />
          <PreviewResult
            checked={
              data?.q10_charging === "其他" ||
              data?.q10_charging === "其他未列項目"
            }
            label="其他未列項目"
            suffix={data?.q10_chargingOther ? "：" + data.q10_chargingOther : ""}
            variant={prVariant}
          />
        </div>
      )}
    </div>
  );
};

export const LandDisputeBlock = ({
  data,
  title,
}: {
  data: SurveyData;
  title: string;
}) => (
  <>
    <SectionHeader title={title} />
    <CheckRow
      checked={
        data?.land_q3_survey === "已鑑界 (標完好)" ||
        data?.land_q3_survey === "是" ||
        data?.land_q3_survey === "界標完整"
      }
    >
      <span className="font-bold mr-2">近兩年內土地鑑界與界標現況</span>

      <PreviewResult
        checked={
          data?.land_q3_survey === "已鑑界 (標完好)" ||
          data?.land_q3_survey === "是" ||
          data?.land_q3_survey === "界標完整"
        }
        label={`近期已鑑界（附土地複丈成果圖）${data.land_q3_survey_detail ? "（" + data.land_q3_survey_detail + "）" : ""}${(() => {
          const d = (data.land_q3_survey_date || "").trim();
          if (!d) return "";
          return `，最近一次鑑界時間（年份）：${/^\d+$/.test(d) ? `${d}年` : d}`;
        })()}`}
        forceSafe={true}
      />

      <PreviewResult
        checked={
          data?.land_q3_survey === "待查證" ||
          data?.land_q3_survey === "不確定／不知道"
        }
        label={`待查證（標位不明／須重測）${data?.land_q3_survey_other ? "（" + data.land_q3_survey_other + "）" : ""}`}
        isWarning={true}
      />

      <PreviewResult
        checked={
          data?.land_q3_survey === "標位不明 (需重測)" ||
          data?.land_q3_survey === "須重新鑑界" ||
          data?.land_q3_survey === "是 (但界釘已不明顯／須重新鑑界)"
        }
        label="標位不明（需重測）"
        isWarning={true}
      />

      <PreviewResult
        checked={
          data?.land_q3_survey === "從未鑑界" || data?.land_q3_survey === "否"
        }
        label={data?.land_q3_survey === "否" ? "否（或年代久遠）" : "從未鑑界"}
        isWarning={true}
      />
    </CheckRow>
    <CheckRow
      checked={data?.land_q3_dispute === "否" || data?.land_q3_dispute === "無"}
    >
      <span className="font-bold mr-2">產權與使用糾紛現況</span>
      <PreviewResult
        checked={data?.land_q3_dispute === "否" || data?.land_q3_dispute === "無"}
        label="無"
      />
      <PreviewResult
        checked={
          data?.land_q3_dispute === "是" || data?.land_q3_dispute === "有"
        }
        label={data.land_q3_dispute_desc ? `有（${data.land_q3_dispute_desc}）` : "有"}
        isWarning={true}
      />
      <PreviewResult
        checked={
          data?.land_q3_dispute === "待查證" ||
          data?.land_q3_dispute === "疑似／處理中"
        }
        label={data.land_q3_dispute_other ? `待查證（${data.land_q3_dispute_other}）` : "待查證"}
        isWarning={true}
      />
    </CheckRow>
  </>
);

export const LandExproBlock = ({
  data,
  title,
}: {
  data: SurveyData;
  title: string;
}) => (
  <>
    <SectionHeader title={title} />
    <CheckRow
      checked={
        data?.land_q4_expro === "否" || data?.land_q4_expro === "非範圍內"
      }
    >
      <span className="font-bold mr-2">位於政府徵收預定地</span>
      <PreviewResult
        checked={
          data?.land_q4_expro === "否" || data?.land_q4_expro === "非範圍內"
        }
        label="非範圍內"
      />
      <PreviewResult
        checked={
          data?.land_q4_expro === "是" || data?.land_q4_expro === "屬範圍內"
        }
        label={`屬範圍內${data?.land_q4_expro_other ? `（${data.land_q4_expro_other}）` : ""}`}
        isWarning={true}
      />
      <PreviewResult
        checked={
          data?.land_q4_expro === "待查證" ||
          data?.land_q4_expro === "查詢中／不確定"
        }
        label={`待查證${data?.land_q4_expro_other ? `（${data.land_q4_expro_other}）` : ""}`}
        isWarning={true}
      />
    </CheckRow>
    <CheckRow
      checked={
        data?.land_q4_resurvey === "否" || data?.land_q4_resurvey === "非範圍內"
      }
    >
      <span className="font-bold mr-2">位於重測區域範圍</span>
      <PreviewResult
        checked={
          data?.land_q4_resurvey === "否" || data?.land_q4_resurvey === "非範圍內"
        }
        label="非範圍內"
      />
      <PreviewResult
        checked={
          data?.land_q4_resurvey === "是" ||
          data?.land_q4_resurvey === "屬範圍內"
        }
        label={`屬範圍內${data?.land_q4_resurvey_other ? `（${data.land_q4_resurvey_other}）` : ""}`}
        isWarning={true}
      />
      <PreviewResult
        checked={
          data?.land_q4_resurvey === "待查證" ||
          data?.land_q4_resurvey === "查詢中／不確定"
        }
        label={`待查證${data?.land_q4_resurvey_other ? `（${data.land_q4_resurvey_other}）` : ""}`}
        isWarning={true}
      />
    </CheckRow>
  </>
);

export const LandAccessPreviewBuildingStyle = ({
  data,
  title,
}: {
  data: SurveyData;
  title: string;
}) => {
  // New Logic: Check for '正常' instead of '正常 (可自由通行)'
  const access = data?.land_q2_access;
  const ownership = data?.land_q2_owner;
  const protection = data?.land_q2_protection;
  const protectionDesc = data?.land_q2_protectionDesc;
  const abnormalDesc = data?.land_q2_access_desc;

  const roadMat = data?.land_q2_material;
  const roadMatOther = data?.land_q2_material_other;
  const roadWidth = data?.land_q2_roadWidth;
  const buildingLine = data?.land_q2_buildingLine;
  const buildingLineOther = data?.land_q2_buildingLine_other;
  const ditch = data?.land_q2_ditch;
  const ditchOther = data?.land_q2_ditch_other;

  const isNormal = access === "通行順暢" || access?.includes("順暢");
  const isAbnormal = access === "通行受限" || access?.includes("受限");
  const isLandlocked = access === "袋地" || access?.includes("袋地");
  const isPrivateRoad = ownership === "私人" || ownership === "私有";
  const hasRoadWarning =
    ["未核定", "申請中", "須申請", "其他未列項目"].includes(buildingLine || "") ||
    ditch === "無排水系統";

  return (
    <>
      <SectionHeader title={title} />
      <CheckRow checked={isNormal && !isPrivateRoad}>
        <span className="font-bold mr-2">進出通行現況</span>
        <PreviewResult
          checked={isNormal}
          label={`通行順暢${ownership || protection || protectionDesc ? ` [${ownership || ""}${protection ? "／" + protection : ""}${protectionDesc ? `（${protectionDesc}）` : ""}]` : ""}${formatAccessLandAddress(data.land_q2_access_section, data.land_q2_access_subSection, data.land_q2_access_number) ? ` ${formatAccessLandAddress(data.land_q2_access_section, data.land_q2_access_subSection, data.land_q2_access_number)}` : ""}`}
          isWarning={isPrivateRoad}
          forceSafe={!isPrivateRoad}
        />
        <PreviewResult
          checked={isAbnormal}
          label={
            abnormalDesc
              ? `通行受限（如狹窄、有障礙物）：${abnormalDesc}`
              : "通行受限（如狹窄、有障礙物）"
          }
          isWarning={true}
        />
        <PreviewResult
          checked={isLandlocked}
          label={
            abnormalDesc
              ? `袋地（無合法出入口）：${abnormalDesc}`
              : "袋地（無合法出入口）"
          }
          isWarning={true}
        />
        <PreviewResult
          checked={access === "其他未列項目"}
          label={
            abnormalDesc
              ? `其他未列項目：${abnormalDesc}`
              : "其他未列項目"
          }
          isWarning={true}
        />
      </CheckRow>
      {isNormal && (roadMat || roadWidth?.trim() || buildingLine || ditch) && (
        <CheckRow checked={!hasRoadWarning}>
          {(() => {
            const items = [];
            if (roadMat) {
              items.push(
                <PreviewResult
                  checked={!!roadMat}
                  label="路面材質"
                  suffix={
                    roadMat === "其他未列項目" || roadMat === "其他"
                      ? `：${roadMatOther ? `其他未列項目：${roadMatOther}` : "其他未列項目"}`
                      : `：${roadMat}`
                  }
                  forceSafe={true}
                />
              );
            }
            if (roadWidth?.trim()) items.push(<span className="font-bold border-l-0">路寬：{formatMeters(roadWidth)}</span>);
            if (buildingLine) {
              const buildingLineLabel =
                buildingLine === "其他未列項目"
                  ? buildingLineOther
                    ? `其他未列項目：${buildingLineOther}`
                    : "其他未列項目"
                  : buildingLine;
              const isBLWarning = ['未核定', '申請中', '須申請'].includes(buildingLine) || buildingLine === '其他未列項目';
              items.push(
                <PreviewResult
                  checked={true}
                  label={`建築線：${buildingLineLabel}`}
                  isWarning={isBLWarning}
                  forceSafe={!isBLWarning}
                />
              );
            }
            if (ditch) {
              const isDitchWarning = ditch === "無排水系統";
              items.push(
                <PreviewResult
                  checked={!!ditch}
                  label="排水溝"
                  suffix={
                    ditch === "其他未列項目" || ditch === "其他"
                      ? `：${ditchOther ? `其他未列項目：${ditchOther}` : "其他未列項目"}`
                      : `：${ditch}`
                  }
                  isWarning={isDitchWarning}
                  forceSafe={!isDitchWarning}
                />
              );
            }
            return items.map((item, index) => (
              <React.Fragment key={index}>
                {item}
                {index < items.length - 1 && <span className="mx-2">／</span>}
              </React.Fragment>
            ));
          })()}
        </CheckRow>
      )}
    </>
  );
};
