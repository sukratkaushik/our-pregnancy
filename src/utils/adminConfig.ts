export const ADMIN_EMAILS: readonly string[] =
  typeof __NATIVE_MOBILE__ !== 'undefined' && __NATIVE_MOBILE__
    ? []
    : [
        'admin@example.com',
        'admin@ourpregnancy.in'
      ];

export const isSuperAdminEmail = (email?: string | null): boolean => {
  if ((typeof __NATIVE_MOBILE__ !== 'undefined' && __NATIVE_MOBILE__) || !email) return false;
  return ADMIN_EMAILS.includes(email.toLowerCase().trim());
};
