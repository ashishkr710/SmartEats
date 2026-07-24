import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { RecommendationsService } from './recommendations.service';
import { GetRecommendationsDto } from './dto/recommendations.dto';
import { JwtAuthGuard } from '../shared/guards/jwt-auth.guard';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('ai')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/ai')
export class RecommendationsController {
  constructor(private readonly recommendationsService: RecommendationsService) {}

  @Post('recommendations')
  @ApiOperation({ summary: 'Get personalized meal recommendations based on order history' })
  getRecommendations(@Body() dto: GetRecommendationsDto) {
    return this.recommendationsService.getRecommendations(dto);
  }
}
