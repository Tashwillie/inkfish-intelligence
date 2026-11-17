import { Controller, Get } from "@nestjs/common";
import { loadRulePack } from "@inkfish/rules";
import { healthResponse } from "@inkfish/shared";
import type { HealthResponse } from "@inkfish/shared";

@Controller()
export class HealthController {
  @Get("health")
  health(): HealthResponse {
    return healthResponse("api", loadRulePack().version);
  }
}
