import { useMutation } from '@tanstack/react-query';

import { uploadFile } from './api';

/** One upload: a write, so never sent again by itself (no `retry`). */
export const useUploadFileMutation = () => useMutation({ mutationFn: uploadFile });
