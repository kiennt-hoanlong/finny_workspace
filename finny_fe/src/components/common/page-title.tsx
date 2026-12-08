import { APP_NAME } from '@/constants';

/** React 19 hoists <title> into <head>. */
export const PageTitle = ({ title }: { title?: string }) => (
  <title>{title ? `${title} | ${APP_NAME}` : APP_NAME}</title>
);
