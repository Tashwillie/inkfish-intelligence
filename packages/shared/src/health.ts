export interface HealthResponse {
  status: "ok";
  service: string;
  rulePackVersion?: string;
}

export function healthResponse(service: string, rulePackVersion?: string): HealthResponse {
  if (rulePackVersion === undefined) {
    return { status: "ok", service };
  }
  return { status: "ok", service, rulePackVersion };
}
