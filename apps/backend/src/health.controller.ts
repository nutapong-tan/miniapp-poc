import { Controller, Get } from '@nestjs/common';
import { HEALTH_CONTROLLER_PATH } from '@miniapp/shared';

@Controller(HEALTH_CONTROLLER_PATH)
export class HealthController {
  @Get()
  check() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}
