import {haversineMiles,insideJShopRadius} from "./jshop-geo.ts";
import {pointToTile,tileToPoint,WEB_MERCATOR_LAT,type JShopPlace,type MapPoint} from "./jshop-location-core.ts";
import {formatJShopPrice,type JShopListing} from "./jshop-model.ts";

export type JShopMapSize={width:number;height:number};
export type JShopMapViewport=JShopMapSize&{center:MapPoint;zoom:number};
export type JShopProductPin={id:string;point:MapPoint;label:string;items:JShopListing[]};

export function publicJShopMapPoint(item:JShopListing):MapPoint|null{
 const {locationLat:lat,locationLon:lon}=item;
 // Current publishing rounds opted-in listing coordinates. Exclude legacy precise rows.
 if(item.status!=="published"||typeof lat!=="number"||typeof lon!=="number"||
  !Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>WEB_MERCATOR_LAT||Math.abs(lon)>180||
  lat!==Number(lat.toFixed(2))||lon!==Number(lon.toFixed(2)))return null;
 return {lat,lon};
}

export function jshopMapPixel(point:MapPoint,{center,zoom,width,height}:JShopMapViewport){
 const position=pointToTile(point,zoom),origin=pointToTile(center,zoom),world=2**zoom;
 const x=((position.x-origin.x+world/2+world)%world)-world/2;
 return {x:width/2+x*256,y:height/2+(position.y-origin.y)*256};
}

export function jshopMapQuery(area:JShopPlace,viewport:JShopMapViewport):JShopPlace|null{
 const {center,zoom,width,height}=viewport,areaRadius=area.radiusMiles??10;
 if(width<=0||height<=0)return null;
 const origin=pointToTile(center,zoom);
 const corners=[[-1,-1],[-1,1],[1,-1],[1,1]];
 const radius=Math.max(...corners.map(([dx,dy])=>haversineMiles(center,tileToPoint(
  origin.x+dx*width/512,origin.y+dy*height/512,zoom,
 ))));
 if(haversineMiles(center,area)>radius+areaRadius)return null;
 if(radius>=areaRadius)return {...area,radiusMiles:areaRadius};
 // A circle enclosing the viewport; the projected rectangle is enforced before showing any pin.
 return {...area,...center,zoom,radiusMiles:Math.max(0.05,radius)};
}

export function jshopProductPins(items:JShopListing[],area:JShopPlace,viewport:JShopMapViewport):JShopProductPin[]{
 const cells:{x:number;y:number;pin:JShopProductPin}[]=[];
 for(const item of items){
  const point=publicJShopMapPoint(item);
  if(!point||!insideJShopRadius(area,point,area.radiusMiles??10))continue;
  const {x,y}=jshopMapPixel(point,viewport);
  if(x<0||y<0||x>viewport.width||y>viewport.height)continue;
  const match=cells.find(cell=>Math.abs(cell.x-x)<96&&Math.abs(cell.y-y)<48);
  if(match){
   match.pin.items.push(item);
   match.pin.label=match.pin.items.length+" artículos";
  }else{
   cells.push({x,y,pin:{id:item.id,point,label:formatJShopPrice(item.price,item.currency),items:[item]}});
  }
 }
 return cells.map(cell=>cell.pin);
}
