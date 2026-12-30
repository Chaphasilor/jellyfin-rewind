import type { User } from "$lib/types.ts";

export const authState = $state<{
  baseurl: string | undefined;
  user: User | undefined;
  targetUser: User | undefined;
  lastLoginUsedQuickConnect: boolean;
}>({
  baseurl: undefined,
  user: undefined,
  targetUser: undefined,
  lastLoginUsedQuickConnect: false,
});
