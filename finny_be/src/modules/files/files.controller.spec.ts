import { BadRequestException } from '@nestjs/common';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { UploadedFilesService } from '../../storage/uploaded-files.service';
import { FilesController } from './files.controller';

describe('FilesController', () => {
  const upload = jest.fn();
  const controller = new FilesController({ upload } as unknown as UploadedFilesService);
  const user = { id: 'user-1' } as IAuthUser;

  beforeEach(() => upload.mockReset());

  it('refuses a file sent without a name', () => {
    expect(() =>
      controller.upload({ originalname: '', buffer: Buffer.from('x'), size: 1 }, user),
    ).toThrow(BadRequestException);
    expect(upload).not.toHaveBeenCalled();
  });

  it('refuses a request without a file', () => {
    expect(() => controller.upload(undefined, user)).toThrow(BadRequestException);
  });

  it('stores the file under the name the browser sent', async () => {
    upload.mockResolvedValue({ id: 'file-1', fileName: 'a.pdf' });
    await controller.upload({ originalname: 'a.pdf', buffer: Buffer.from('x'), size: 1 }, user);
    expect(upload).toHaveBeenCalledWith('user-1', { fileName: 'a.pdf', bytes: Buffer.from('x') });
  });
});
