import { SurveyData } from "../../types";
import { GROUP_A_TYPES } from "../../constants";
import {
  PreviewResult,
  CheckRow,
  SectionHeader,
  ParkingContent,
  PreviewBlock,
} from "./PreviewShared";
import {
  getHouseLabels,
  getBuildingCoreBlocks,
  getCommonExtraBlocks,
} from "./PreviewCommonBlocks";

const HouseUtilitiesSection = ({ data }: { data: SurveyData }) => {
  const labels = getHouseLabels(data);
  const isGroupA = GROUP_A_TYPES.includes(data.propertyType);
  const showSolar = isGroupA;
  const isGasNone = data?.q7_gasType === "完全無設置";

  return (
    <>
      <SectionHeader title="5. 電、水、瓦斯與其他設施使用現況" />

      <CheckRow checked={!!data?.q7_gasType && !isGasNone}>
        <span className="font-bold mr-2">瓦斯供應類型</span>
        <PreviewResult
          checked={!!data?.q7_gasType}
          label={data.q7_gasType}
          isWarning={isGasNone}
          forceSafe={!isGasNone}
        />
      </CheckRow>

      <CheckRow checked={data?.q7_hasIssue === "否"}>
        <span className="font-bold mr-2">電、水、瓦斯與其他設施使用現況</span>
        <PreviewResult checked={data?.q7_hasIssue === "否"} label="無異常" />
        <PreviewResult
          checked={data?.q7_hasIssue === "是"}
          label={labels.q7() || "有異常"}
          isWarning={true}
        />
      </CheckRow>

      {showSolar && (
        <CheckRow
          checked={
            data?.house_solar_status === "無設置" ||
            data?.house_solar_status === "無" ||
            data?.house_solar_status === "合法設置"
          }
        >
          <span className="font-bold mr-2">太陽能光電發電設備</span>
          <PreviewResult
            checked={data?.house_solar_status === "合法設置"}
            label="合法設置"
            forceSafe={true}
          />
          <PreviewResult
            checked={data?.house_solar_status === "私人設置"}
            label="私人設置"
            isWarning={true}
          />
          <PreviewResult
            checked={
              data?.house_solar_status === "無設置" ||
              data?.house_solar_status === "無"
            }
            label="無設置"
          />
        </CheckRow>
      )}

      {isGroupA && (
        <CheckRow
          checked={
            data?.water_booster === "無" || data?.water_booster === "無設置"
          }
        >
          <span className="font-bold mr-2">加壓受水設備</span>
          <PreviewResult
            checked={
              data.water_booster === "有設置" || data.water_booster === "有"
            }
            label={`有設置${data.water_booster_items && data.water_booster_items.length > 0 ? `（${data.water_booster_items.join("、")}）` : ""}`}
            isWarning={true}
          />
          <PreviewResult
            checked={
              data?.water_booster === "無" || data?.water_booster === "無設置"
            }
            label="無設置"
          />
        </CheckRow>
      )}
    </>
  );
};


export const getHousePreviewBlocks = (
  data: SurveyData,
  parkingSummary: any,
  activeMode: "a4" | "mobile",
): PreviewBlock[] => {
  const labels = getHouseLabels(data);
  return [
    ...getBuildingCoreBlocks(data),
    {
      id: "house-q5",
      node: <HouseUtilitiesSection data={data} />,
    },
    {
      id: "house-q6",
      node: (
        <>
          <SectionHeader title="6. 大樓與社區公共設施（可否進入／使用）" />
          <CheckRow
            checked={
              data?.publicFacilities === "有公共設施" ||
              data?.publicFacilities === "無公共設施"
            }
          >
            <span className="font-bold mr-2">公共設施</span>
            <PreviewResult
              checked={data?.publicFacilities === "有公共設施"}
              label="有公共設施"
            />
            <PreviewResult
              checked={data?.publicFacilities === "無公共設施"}
              label="無公共設施"
            />
            <PreviewResult
              checked={data?.publicFacilities === "無法進入"}
              label={
                data.publicFacilitiesReason
                  ? `無法進入（${data.publicFacilitiesReason}）`
                  : "無法進入"
              }
              isWarning={true}
            />
          </CheckRow>
        </>
      ),
    },
    {
      id: "house-q7",
      node: (
        <>
          <SectionHeader title="7. 公設空間（梯間／地下室）" />
          <CheckRow
            checked={
              data?.q8_stairIssue === "否" ||
              data?.q8_stairIssue === "無異常" ||
              data?.q8_stairIssue === "無公共設施" ||
              data?.q8_stairIssue === "有公共設施"
            }
          >
            <span className="font-bold mr-2">公設空間（梯間／地下室）</span>
            <PreviewResult
              checked={
                data?.q8_stairIssue === "是" || data?.q8_stairIssue === "有異常"
              }
              label={labels.q6() || "有異常"}
              isWarning={true}
            />
            <PreviewResult
              checked={data?.q8_stairIssue === "無公共設施"}
              label="無公共設施"
            />
            <PreviewResult
              checked={data?.q8_stairIssue === "有公共設施"}
              label="有公共設施"
            />
            <PreviewResult
              checked={
                data?.q8_stairIssue === "否" || data?.q8_stairIssue === "無異常"
              }
              label="無異常"
            />
          </CheckRow>
        </>
      ),
    },
    {
      id: "house-q8",
      node: (
        <>
          <SectionHeader title="8. 物件與社區內須注意的設施" />
          <CheckRow checked={data?.q9_hasIssue === "否"}>
            <span className="font-bold mr-2">須注意設施</span>
            <PreviewResult checked={data?.q9_hasIssue === "否"} label="無" />
            <PreviewResult
              checked={data?.q9_hasIssue === "是"}
              label={labels.q9() || "有"}
              isWarning={true}
            />
          </CheckRow>
        </>
      ),
    },
    {
      id: "house-q9",
      node: (
        <>
          <SectionHeader title="9. 車位資訊" />
          <CheckRow
            checked={
              !!data?.q10_noParking ||
              (data?.q10_parkTypes && data.q10_parkTypes.length > 0) ||
              !!data?.q10_hasParkTypeOther
            }
          >
            <ParkingContent
              data={data}
              parkingSummary={parkingSummary}
              activeMode={activeMode}
            />
          </CheckRow>
          {!data?.q10_noParking && (
            <>
              <CheckRow
                checked={
                  data?.q11_hasIssue === "否" ||
                  data?.q11_hasIssue === "無異常"
                }
              >
                <span className="font-bold mr-2">車位使用現況</span>
                <PreviewResult
                  checked={
                    data?.q11_hasIssue === "否" || data?.q11_hasIssue === "無異常"
                  }
                  label="無異常"
                />
                <PreviewResult
                  checked={
                    data?.q11_hasIssue === "是" || data?.q11_hasIssue === "有異常"
                  }
                  label={
                    [
                      ...(data?.q11_items || []),
                      data?.q11_hasOther
                        ? data.q11_other
                          ? `其他未列項目：${data.q11_other}`
                          : "其他未列項目"
                        : "",
                    ]
                      .filter(Boolean)
                      .join("、") || "有異常"
                  }
                  isWarning={true}
                />
              </CheckRow>
              <CheckRow checked={data?.q12_hasNote === "否"}>
                <span className="font-bold mr-2">車位與車道其他備註</span>
                <PreviewResult checked={data?.q12_hasNote === "否"} label="無" />
                <PreviewResult
                  checked={data?.q12_hasNote === "是"}
                  label={
                    data?.q12_note?.trim()
                      ? `有：${data.q12_note.trim()}`
                      : "有"
                  }
                  isWarning={true}
                />
              </CheckRow>
            </>
          )}
        </>
      ),
    },
    ...getCommonExtraBlocks(data, 10, "house"),
  ];
};

