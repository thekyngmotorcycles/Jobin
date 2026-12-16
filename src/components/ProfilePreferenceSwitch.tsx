import {Switch,type SwitchProps} from "react-native";
/** The existing Profile/Wallet switch, shared without size or color overrides.
 * Native and web retain the same platform rendering as the Profile reference.
 */
export function ProfilePreferenceSwitch(props:Pick<SwitchProps,"accessibilityLabel"|"value"|"disabled"|"onValueChange">){
 return <Switch {...props}/>;
}
