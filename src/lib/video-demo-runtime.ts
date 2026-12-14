import {Platform} from "react-native";
import * as Updates from "expo-updates";
import {videoDemoAllowed} from "./video-demo-policy";
/** Development APK/OTA channel or explicitly allowlisted development web export. */
export const videoDemoEnabled=videoDemoAllowed(__DEV__,Platform.OS,Updates.channel,process.env.EXPO_PUBLIC_JOBIN_VIDEO_DEMO);
/** Locally generated synthetic 4-second H.264 test pattern, not user content. */
export const videoDemoAsset:number=require("../../assets/demo/flash-test.mp4");
