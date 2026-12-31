export type PublicUser = { id: string; email: string; name: string };
export type User = { _id: string; email: string; name: string; passwordHash: string };
export type Session = { _id: string; userId: string; expiresAt: Date };
export const AUTH_STORE = Symbol("AUTH_STORE");
export interface AuthStore {
  createUser(user: User): Promise<boolean>;
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  saveSession(session: Session): Promise<void>;
  findSession(digest: string): Promise<Session | null>;
  deleteSession(digest: string): Promise<void>;
}
