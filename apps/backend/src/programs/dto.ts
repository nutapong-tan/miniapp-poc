import { DEFAULT_PROGRAMS_LIMIT, MAX_PROGRAMS_LIMIT, type ProgramQuery } from '@miniapp/shared';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class GetProgramsQueryDto implements ProgramQuery {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') {
      return DEFAULT_PROGRAMS_LIMIT;
    }

    return Number.parseInt(String(value), 10);
  })
  @IsInt()
  @Min(1)
  @Max(MAX_PROGRAMS_LIMIT)
  limit = DEFAULT_PROGRAMS_LIMIT;
}
