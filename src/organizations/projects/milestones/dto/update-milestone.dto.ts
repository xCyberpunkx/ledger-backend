import { IsDateString, IsOptional, IsString, Length } from 'class-validator';

export class UpdateMilestoneDto {
  @IsOptional()
  @IsString()
  @Length(1, 200)
  title?: string;

  @IsOptional()
  @IsDateString()
  dueDate?: string;
}
