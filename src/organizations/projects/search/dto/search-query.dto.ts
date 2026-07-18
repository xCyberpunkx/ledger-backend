import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';

// MinLength(2): a 1-character query matches almost every row on any
// non-trivial dataset and isn't meaningful to a user anyway — better to
// reject it here than let the frontend decide not to send it.
export class SearchQueryDto {
  @IsString()
  @MinLength(2)
  q: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}
