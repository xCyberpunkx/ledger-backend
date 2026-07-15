import { IsOptional, IsString, Length } from 'class-validator';

// No clientId here on purpose — reassigning a project to a different
// client is a bigger structural decision than an edit, and isn't part
// of PROJECT-01's scope. If that's ever needed, it should be its own
// deliberate action, not a side effect of a generic PATCH.
export class UpdateProjectDto {
  @IsOptional()
  @IsString()
  @Length(1, 200)
  name?: string;

  @IsOptional()
  @IsString()
  @Length(0, 2000)
  description?: string;
}
