export const ADMIN_EMAILS: readonly string[] = [
  'admin@example.com',
  'admin2@example.com',
  'admin@ourpregnancy.in'
];

export const isSuperAdminEmail = (email?: string | null): boolean => {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.toLowerCase().trim());
};
