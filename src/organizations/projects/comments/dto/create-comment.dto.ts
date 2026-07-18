import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

// Exactly one of taskId/fileAssetId, or neither (a direct project
// comment) — that "exactly one of three" rule is a cross-field business
// rule, not a shape check, so it's enforced in CommentsService rather
// than here, consistent with how TasksService checks assignee validity
// rather than a DTO validator.
export class CreateCommentDto {
  @IsOptional()
  @IsString()
  taskId?: string;

  @IsOptional()
  @IsString()
  fileAssetId?: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(5000)
  body: string;
}
