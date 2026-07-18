import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';

// staleDays lets a demo or a test force "stale" without waiting a real
// week — same idea as any other threshold that shouldn't be hardcoded
// into the query itself.
export class DashboardQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  staleDays?: number;
}
