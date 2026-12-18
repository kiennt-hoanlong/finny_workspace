/** The one route every form uploads its files to, before the form is saved (FIN-21 QT-22). */
export const STORED_FILES_PATH = '/files';

/** The multipart field the backend reads the file from. */
export const STORED_FILE_FIELD = 'file';

/**
 * How long the browser waits for the upload of one file: 20 MB takes longer than the wait of an
 * ordinary call.
 */
export const STORED_FILE_UPLOAD_TIMEOUT_MS = 120_000;
