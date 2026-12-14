import {cardMaterial} from "../theme/jcard-material-finish.ts";
import {JCARD_BACKGROUND_GROUPS,getPremiumBackground,type JCardPremiumBackgroundId} from "../theme/jcard-premium-backgrounds.ts";
import type {JCardEngraving} from "../theme/jcard-engraving.ts";
import type {AppearanceSide} from "./jcard-appearance";

export type AppearanceSelection={id:JCardPremiumBackgroundId;engraving:JCardEngraving};
export type AppearanceFamily=typeof JCARD_BACKGROUND_GROUPS[number]["id"];
type FinishOption={id:string;label:string;background:JCardPremiumBackgroundId};
type ColorOption={
 id:JCardPremiumBackgroundId;label:string;swatch:string;finishes:readonly FinishOption[];
};

// A color can point to several approved backgrounds as finishes are added.
// The existing catalog currently combines each color and finish in one ID.
const finishLabels:Record<string,string>={
 "metal-brushed":"Metal cepillado",
 "metal-satin":"Metal satinado",
 "metal-edge":"Canto pulido",
 "plastic-brushed":"Cepillado",
 "plastic-frost":"Esmerilado",
 "plastic-gloss":"Brillante",
 "plastic-satin":"Satinado",
};
const typographyBySide:Record<AppearanceSide,readonly {id:string;label:string}[]>={
 personal:[{id:"current",label:"Tipografía actual"}],
 business:[{id:"current",label:"Tipografía actual"}],
};

function editorColor(item:NonNullable<ReturnType<typeof getPremiumBackground>>):ColorOption{
 const label=item.id==="original"?"Royal Hive":item.name;
 return {id:item.id,label,swatch:item.base,
  finishes:[{id:item.pattern,label:finishLabels[item.pattern]??label,background:item.id}]};
}

export function appearanceFamily(id:JCardPremiumBackgroundId):AppearanceFamily{
 return JCARD_BACKGROUND_GROUPS.find(group=>group.items.some(item=>item.id===id))?.id??cardMaterial(id)??"paper";
}

export function appearanceEditorOptions(id:JCardPremiumBackgroundId,side:AppearanceSide){
 const family=appearanceFamily(id);
 const group=JCARD_BACKGROUND_GROUPS.find(group=>group.id===family)!;
 const colors=group.items.map(editorColor);
 // Keep a previously saved legacy variant visible until a new choice is applied.
 const legacy=getPremiumBackground(id);
 const color=colors.find(option=>option.finishes.some(finish=>finish.background===id))??(legacy?editorColor(legacy):colors[0]);
 if(!colors.some(option=>option.id===color.id))colors.unshift(color);
 return {family,color:color.id,colors,finishes:color.finishes,typography:typographyBySide[side]};
}

export function appearanceFamilyBackground(family:AppearanceFamily,saved:JCardPremiumBackgroundId){
 if(appearanceFamily(saved)===family)return saved;
 return JCARD_BACKGROUND_GROUPS.find(group=>group.id===family)!.items[0].id;
}
