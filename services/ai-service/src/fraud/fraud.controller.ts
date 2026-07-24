import { Body, Controller, Headers, Post, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FraudService } from './fraud.service';
import { FraudCheckDto } from './dto/fraud.dto';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('ai')
@Controller('api/v1/ai')
export class FraudController {
  constructor(
    private readonly fraudService: FraudService,
    private readonly configService: ConfigService,
  ) {}

  @Post('fraud-check')
  @ApiOperation({ summary: 'Internal: Score an order for fraud risk' })
  async checkFraud(
    @Body() dto: FraudCheckDto,
    @Headers('x-internal-api-key') apiKey: string,
  ) {
    const expectedKey = this.configService.get<string>('app.internalApiKey');
    if (apiKey !== expectedKey) {
      throw new UnauthorizedException('Invalid internal API key');
    }
    return this.fraudService.checkFraud(dto);
  }
}
