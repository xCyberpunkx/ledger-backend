import { IsInt, IsNotEmpty, IsString, IsUrl, Min } from 'class-validator';

// Shape matches exactly what the browser gets back from Cloudinary's
// direct-upload response after the signed upload — the backend never
// touches the file bytes, only records the resulting metadata.
export class CreateFileAssetDto {
  @IsString()
  @IsNotEmpty()
  cloudinaryPublicId: string;

  @IsUrl()
  url: string;

  @IsString()
  @IsNotEmpty()
  originalName: string;

  @IsString()
  @IsNotEmpty()
  mimeType: string;

  @IsInt()
  @Min(1)
  sizeBytes: number;
}
