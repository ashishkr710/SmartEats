import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get('ping')
  ping() {
    return { status: 'ok', service: 'ai-service' };
  }
}
