import type { Auth, User } from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import type { Functions } from "firebase/functions";

export const db: Firestore;
export const auth: Auth;
export const functions: Functions;
export function ensureAnonymousAuth(): Promise<User>;
