import { Module } from '@nestjs/common';
import { PiiCipherService } from './pii-cipher.service';
import { PiiHashService } from './pii-hash.service';

@Module({
  providers: [PiiCipherService, PiiHashService],
  exports: [PiiCipherService, PiiHashService],
})
export class CryptoModule {}
