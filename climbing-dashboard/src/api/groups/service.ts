import { api } from "../api";

export type Person = {
  id: string;
  firstName: string;
  lastName: string | null;
  username: string | null;
  photoUrl: string | null;
};

export type CoachedGroup = {
  id: string;
  name: string;
  inviteCode: string;
  memberCount: number;
  members: Person[];
};

export type JoinedGroup = {
  id: string;
  name: string;
  trainer: Person;
  memberCount: number;
};

export type GroupDetail =
  | { role: "TRAINER"; id: string; name: string; inviteCode: string; trainer: Person; members: (Person & { joinedAt: string })[] }
  | { role: "MEMBER"; id: string; name: string; trainer: Person; memberCount: number };

export type InvitePreview = {
  group: { id: string; name: string; memberCount: number };
  trainer: Person;
  alreadyMember: boolean;
};

const groupPath = (groupId: string) => `/groups/${encodeURIComponent(groupId)}`;
const invitePath = (code: string) => `/invites/${encodeURIComponent(code)}`;

export const personName = ({ firstName, lastName }: Pick<Person, "firstName" | "lastName">) =>
  [firstName, lastName].filter(Boolean).join(" ");

const botUrl = (import.meta.env.VITE_TELEGRAM_BOT_URL as string | undefined)?.replace(/\/$/, "");

/** Ссылка открывает мини-приложение в Telegram и передаёт код через start_param. */
export const inviteLink = (code: string) =>
  botUrl ? `${botUrl}?startapp=join_${code}` : `${window.location.origin}/join/${code}`;

export const groupsApi = {
  async list(): Promise<{ coached: CoachedGroup[]; joined: JoinedGroup[] }> {
    const { data } = await api.get("/groups");
    return data;
  },
  async get(groupId: string): Promise<GroupDetail> {
    const { data } = await api.get(groupPath(groupId));
    return data;
  },
  async create(name: string): Promise<{ id: string }> {
    const { data } = await api.post("/groups", { name });
    return data;
  },
  async rename(groupId: string, name: string) {
    await api.put(groupPath(groupId), { name });
  },
  async regenerateInvite(groupId: string): Promise<{ inviteCode: string }> {
    const { data } = await api.post(`${groupPath(groupId)}/invite`);
    return data;
  },
  async delete(groupId: string) {
    await api.delete(groupPath(groupId));
  },
  async removeMember(groupId: string, userId: string) {
    await api.delete(`${groupPath(groupId)}/members/${encodeURIComponent(userId)}`);
  },
  async previewInvite(code: string): Promise<InvitePreview> {
    const { data } = await api.get(invitePath(code));
    return data;
  },
  async join(code: string): Promise<{ id: string; name: string }> {
    const { data } = await api.post(`${invitePath(code)}/join`);
    return data;
  },
};
