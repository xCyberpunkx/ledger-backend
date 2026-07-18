import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';

// No Cloudinary SDK dependency — this is the entire signing recipe by
// hand: sort the params to be signed alphabetically, join as
// key=value&key=value, append the API secret directly (not as a
// separate HMAC key, that's a common mistake), SHA-1 hex. This is
// Cloudinary's documented algorithm, not a guess.
@Injectable()
export class CloudinaryService {
  private readonly cloudName = process.env.CLOUDINARY_CLOUD_NAME ?? '';
  private readonly apiKey = process.env.CLOUDINARY_API_KEY ?? '';
  private readonly apiSecret = process.env.CLOUDINARY_API_SECRET ?? '';

  // Called before the browser talks to Cloudinary directly — the
  // backend never sees the file bytes. `folder` is what actually
  // enforces "this upload belongs to this project": it gets baked into
  // the signature, so a client can't reuse a signature meant for one
  // project's folder to upload into another's.
  signUpload(folder: string) {
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = this.sign({ folder, timestamp });
    return {
      timestamp,
      signature,
      apiKey: this.apiKey,
      cloudName: this.cloudName,
      folder,
    };
  }

  // Best-effort remote cleanup. Deliberately never throws — the thing
  // the user is watching is the FileAsset row disappearing from the
  // app; a Cloudinary-side failure here becomes an orphaned blob, not
  // a failed delete from the user's perspective. Logged so it's not
  // silent, but not allowed to block the DB delete that follows it.
  async destroy(publicId: string, resourceType: 'image' | 'raw' | 'video') {
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = this.sign({ public_id: publicId, timestamp });
    const body = new URLSearchParams({
      public_id: publicId,
      timestamp: String(timestamp),
      api_key: this.apiKey,
      signature,
    });

    try {
      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${this.cloudName}/${resourceType}/destroy`,
        { method: 'POST', body },
      );
      if (!res.ok) {
        console.error(
          `Cloudinary destroy failed for ${publicId}: ${res.status} ${await res.text()}`,
        );
      }
    } catch (err) {
      console.error(`Cloudinary destroy threw for ${publicId}:`, err);
    }
  }

  private sign(params: Record<string, string | number>): string {
    const sorted = Object.keys(params)
      .sort()
      .map((k) => `${k}=${params[k]}`)
      .join('&');
    return crypto
      .createHash('sha1')
      .update(sorted + this.apiSecret)
      .digest('hex');
  }
}
