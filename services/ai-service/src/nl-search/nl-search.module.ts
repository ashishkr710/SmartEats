import { Module } from '@nestjs/common';
import { NlSearchService } from './nl-search.service';
import { NlSearchController } from './nl-search.controller';

@Module({
  providers: [NlSearchService],
  controllers: [NlSearchController],
  exports: [NlSearchService],
})
export class NlSearchModule {}
