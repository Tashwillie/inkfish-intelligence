// T-111. NFR-3. k6 threshold for a save. Run this against a UK environment, not from a laptop to production.
import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  vus: 5,
  duration: "30s",
  thresholds: {
    http_req_duration: ["p(95)<500"],
  },
};

const base = __ENV.API_URL || "http://127.0.0.1:4000";

export default function () {
  const response = http.get(`${base}/health`);
  check(response, { "health responds": (result) => result.status === 200 });
  sleep(1);
}
