export const SINK_REPORT_STATUS = Object.freeze({
  NONE: "none",
  VALID: "valid",
  INVALID: "invalid",
});

export function classifySinkReport(reportedCupId, activeCupIds) {
  if (!reportedCupId) {
    return {
      status: SINK_REPORT_STATUS.NONE,
      cupId: null,
    };
  }

  if (
    Array.isArray(activeCupIds)
    && activeCupIds.includes(reportedCupId)
  ) {
    return {
      status: SINK_REPORT_STATUS.VALID,
      cupId: reportedCupId,
    };
  }

  return {
    status: SINK_REPORT_STATUS.INVALID,
    cupId: null,
  };
}
