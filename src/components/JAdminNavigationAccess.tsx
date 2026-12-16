import {createContext,useContext} from "react";
import type {readJAdminAccess} from "../lib/jadmin-mfa";
import type {Review} from "../lib/jadmin-core";

export const JAdminNavigationAccess=createContext<Pick<Awaited<ReturnType<typeof readJAdminAccess>>,Review>|null>(null);
export function useJAdminNavigationAccess(){return useContext(JAdminNavigationAccess);}
