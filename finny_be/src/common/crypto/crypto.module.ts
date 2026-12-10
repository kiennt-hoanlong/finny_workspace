import { Module } from '@nestjs/common';
import { PiiCipherService } from './pii-cipher.service';

@Module({
  providers: [PiiCipherService],
  exports: [PiiCipherService],
})
export class CryptoModule {}
