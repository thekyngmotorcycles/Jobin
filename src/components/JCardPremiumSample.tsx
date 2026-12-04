import {JobinCard} from "./JobinCard";
import {ProfileFollowCounts} from "./ProfileFollowCounts";
import {ProfileTypographyScope} from "../theme/ProfileTypographyScope";
import type {CardData} from "../lib/jcard";
import type {MessageScope} from "../lib/message-session";
import type {JCardVisibility} from "../lib/jcard-visibility";
import type {JCardPremiumBackgroundId} from "../theme/jcard-premium-backgrounds";
import type {JCardEngraving} from "../theme/jcard-engraving";
import {View} from "react-native";
/** Exact profile renderer, not a second imitation. Selection never writes or navigates. */
export function JCardPremiumSample({id,card,scope,side,visibility,engraving}:{id:JCardPremiumBackgroundId;card:CardData;scope:MessageScope;engraving?:JCardEngraving;side:"personal"|"business";visibility:JCardVisibility}){
 return <ProfileTypographyScope><ProfileFollowCounts userId={scope.owner} countsInCard expectedScope={scope}>
  <View pointerEvents="none" accessible accessibilityLabel="Vista previa de tu JCard" style={{width:"100%"}}>
   <JobinCard card={card} ownerId={scope.owner} publicScope={scope} publicVisibility={visibility} showOwnerActions awardsInAbout profileInset={16} initialSide={side} selectedSide={side} previewOnly previewAppearance={id} previewEngraving={engraving}/>
  </View>
 </ProfileFollowCounts></ProfileTypographyScope>;
}
