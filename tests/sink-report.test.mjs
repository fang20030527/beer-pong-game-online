import assert from "node:assert/strict";
import test from "node:test";
import {
  SINK_REPORT_STATUS,
  classifySinkReport,
} from "../assets/js/game/sink-report.js";

test("sink reports distinguish none, valid, and invalid cup ids", () => {
  const activeCupIds = ["cup-0", "cup-2"];

  assert.deepEqual(classifySinkReport(null, activeCupIds), {
    status: SINK_REPORT_STATUS.NONE,
    cupId: null,
  });
  assert.deepEqual(classifySinkReport("cup-2", activeCupIds), {
    status: SINK_REPORT_STATUS.VALID,
    cupId: "cup-2",
  });
  assert.deepEqual(classifySinkReport("cup-1", activeCupIds), {
    status: SINK_REPORT_STATUS.INVALID,
    cupId: null,
  });
  assert.deepEqual(classifySinkReport("cup-0", null), {
    status: SINK_REPORT_STATUS.INVALID,
    cupId: null,
  });
});
