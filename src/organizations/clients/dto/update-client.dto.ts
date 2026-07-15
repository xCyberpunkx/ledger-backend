import { IsEmail, IsOptional, IsString, Length } from 'class-validator';

// Not using PartialType(CreateClientDto) here to avoid a dependency on
// @nestjs/mapped-types that I can't currently confirm is installed
// (my sandbox's tooling is down mid-session) — this is the same three
// fields, just all optional, no functional difference either way.
export class UpdateClientDto {
  @IsOptional()
  @IsString()
  @Length(1, 200)
  name?: string;

  @IsOptional()
  @IsString()
  @Length(0, 200)
  company?: string;

  @IsOptional()
  @IsEmail()
  email?: string;
}
