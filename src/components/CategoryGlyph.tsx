import {Ionicons,MaterialCommunityIcons} from "@expo/vector-icons";
import {resolveCategory,type CatalogCategory,type CategoryGlyphName} from "../lib/category-icons";
export function CategoryGlyph({value,catalog,icon,motorcycle,size,color}:{value?:string;catalog?:readonly CatalogCategory[];icon?:CategoryGlyphName;motorcycle?:boolean;size:number;color:string}){
 const category=resolveCategory(value??"",catalog);
 return motorcycle||category.motorcycle?<MaterialCommunityIcons name="motorbike" size={size} color={color}/>:<Ionicons name={icon??category.icon} size={size} color={color}/>;
}
