import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { HealthService } from "./health.service";
@Controller()
export class HealthController {
  constructor(private readonly health: HealthService) {}
  @Get("health")
  live() { return { status: "UP" }; }
  @Get("ready")
  async ready() {
    const report = await this.health.ready();
    if (report.status !== "READY") throw new ServiceUnavailableException(report);
    return report;
  }
}
