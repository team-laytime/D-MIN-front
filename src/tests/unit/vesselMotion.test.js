import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { poseAt } from "../../utils/vesselMotion.js";
import { BERTH_GEO } from "../../utils/seaRoutes.js";
import { MAP_CONTEXT } from "../../utils/vesselState.js";
test('모든 선석·정박지·입출항 경계 3456개 위치/방향은 최적화 전 결과와 같다', () => {
  const out = [];
  for (const [id, geo] of Object.entries(BERTH_GEO)) for (const anch of MAP_CONTEXT.anchorages) for (const spot of anch.spots) {
    for (const t of [-46, -45, -1, 0, 30, 59, 60, 120, 299, 300, 344, 345]) {
      out.push(poseAt({
        v: {
          eta: 0
        },
        p: {
          eta: 0,
          etb: 60,
          etu: 300
        }
      }, t, spot, anch.id, {
        id,
        ...geo
      }));
    }
  }
  assert.equal(out.length, 3456);
  // Recorded from 6658dd7 before editing vesselMotion.js. Includes exact coordinates, headings and movement phases.
  assert.equal(createHash('sha256').update(JSON.stringify(out)).digest('hex'), '980541523dc6bccfadf9809dd0215646aa0f219a2106b37ff71bb858f0a7d399');
});
