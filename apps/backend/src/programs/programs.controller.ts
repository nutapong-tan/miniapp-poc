import { PROGRAMS_CONTROLLER_PATH, type ProgramDetail, type ProgramListResponse } from '@miniapp/shared';
import { Controller, Get, Param, Query } from '@nestjs/common';

import { GetProgramsQueryDto } from './dto';
import { ProgramsService } from './programs.service';

@Controller(PROGRAMS_CONTROLLER_PATH)
export class ProgramsController {
  constructor(private readonly programsService: ProgramsService) {}

  @Get()
  async listPrograms(@Query() query: GetProgramsQueryDto): Promise<ProgramListResponse> {
    return this.programsService.listPrograms(query);
  }

  @Get(':id')
  async getProgram(@Param('id') id: string): Promise<ProgramDetail> {
    return this.programsService.getProgramById(id);
  }
}
