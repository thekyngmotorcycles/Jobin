import { useSafeAreaInsets } from "react-native-safe-area-context";
import {NAVIGATION_SATIN} from "./navigation-fade";
export const NAVIGATION_ROW_HEIGHT=NAVIGATION_SATIN.rowHeight;
export const NAVIGATION_BOTTOM_HEIGHT=NAVIGATION_ROW_HEIGHT+NAVIGATION_SATIN.bottomGap;
export function useTabClearance(){const inset=useSafeAreaInsets();return {barHeight:NAVIGATION_BOTTOM_HEIGHT+inset.bottom,contentBottom:NAVIGATION_BOTTOM_HEIGHT+inset.bottom+20};}

/** Flash controls use the same fixed navigation clearance as other tabs. */
export function useFlashNavigationClearance(){return useTabClearance().barHeight;}
