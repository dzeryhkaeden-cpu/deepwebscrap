import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';

@Injectable()
export class TokenHashService {
  hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  generateApiKey(): { plaintext: string; hash: string } {
    const plaintext = `dws_${randomBytes(32).toString('base64url')}`;
    return { plaintext, hash: this.hash(plaintext) };
  }
}
