export const DEVELOPER_USER_ID = '915d781a-6afb-44f0-a868-0a283a8af751';

export function isDeveloperAccount(user) {
  return Boolean(user && (
    user.id === DEVELOPER_USER_ID ||
    user.app_metadata?.role === 'developer'
  ));
}

export function hasPrivateBetaAccess(user) {
  return isDeveloperAccount(user) || user?.app_metadata?.role === 'tester';
}
