import type { JellyfinResponse_SystemInfoPublic, User } from "$lib/types.ts";

export const authState = $state<{
  baseurl: string | undefined;
  serverInfo: JellyfinResponse_SystemInfoPublic | undefined;
  user: User | undefined;
  targetUser: User | undefined;
  lastLoginUsedQuickConnect: boolean;
}>({
  baseurl: undefined,
  serverInfo: undefined,
  user: undefined,
  targetUser: undefined,
  lastLoginUsedQuickConnect: false,
});
