import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { NlSearchService } from './nl-search.service';
import { NlSearchDto } from './dto/nl-search.dto';
import { JwtAuthGuard } from '../shared/guards/jwt-auth.guard';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('ai')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/ai')
export class NlSearchController {
  constructor(private readonly nlSearchService: NlSearchService) {}

  @Post('nl-search')
  @ApiOperation({ summary: 'Parse a natural language food search query' })
  parseQuery(@Body() dto: NlSearchDto) {
    return this.nlSearchService.parseQuery(dto);
  }
}
