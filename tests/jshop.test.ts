import assert from "node:assert/strict";
import test from "node:test";
import {DEFAULT_JSHOP_FILTERS,JSHOP_CATEGORIES,filterJShopListings,formatJShopPrice,jshopFilterError,parseJShopPrice,type JShopListing} from "../src/lib/jshop-model.ts";
const listing=(id:string,price:number,category:JShopListing["category"],city:string,createdAt:number):JShopListing=>({
 id,title:"Artículo "+id,description:"Artículo profesional",category,condition:"Usado",price,currency:"USD",location:city,
 photos:[],createdAt,updatedAt:createdAt,sellerId:"owner",sellerName:"Tienda",sellerHandle:"tienda",status:"published"
});
test("JShop filters listings by category, product and seller",()=>{
 const list=[listing("A",120,"Herramientas","Lima",2),listing("B",70,"Tecnología","Miami",1)];
 assert.equal(filterJShopListings(list,{...DEFAULT_JSHOP_FILTERS,category:"Herramientas"}).length,1);
 assert.deepEqual(filterJShopListings(list,{...DEFAULT_JSHOP_FILTERS,query:"TIENDA"}).map(x=>x.id),["A","B"]);
 assert.equal(filterJShopListings(list,{...DEFAULT_JSHOP_FILTERS,query:"artículo a"})[0].id,"A");
 assert.equal(JSHOP_CATEGORIES[0],"Todo");
});
test("JShop sorts non-mutatively by recent or price",()=>{
 const list=[listing("B",70,"Tecnología","Miami",1),listing("A",120,"Herramientas","Lima",2)];
 assert.deepEqual(filterJShopListings(list,DEFAULT_JSHOP_FILTERS).map(x=>x.id),["A","B"]);
 assert.deepEqual(filterJShopListings(list,{...DEFAULT_JSHOP_FILTERS,order:"price_low",currency:"USD"}).map(x=>x.id),["B","A"]);
 assert.equal(list[0].id,"B");
});
test("JShop prices do not fabricate missing values",()=>{
 assert.equal(formatJShopPrice(null,"USD"),"Precio sin definir");
 assert.equal(parseJShopPrice(""),null);
 assert.equal(parseJShopPrice("13,50"),13.5);
 assert.equal(parseJShopPrice("1.200"),1200);
 assert.equal(parseJShopPrice("1,200"),1200);
 assert.equal(parseJShopPrice("1.200,50"),1200.5);
 assert.equal(parseJShopPrice("1,200.50"),1200.5);
 assert.equal(parseJShopPrice("-1"),null);
});
test("Price range and ordering require one explicitly selected currency",()=>{
 const list=[
  listing("A",40,"Herramientas","Lima",1),
  {...listing("B",20,"Herramientas","Lima",3),currency:"PEN" as const},
  listing("C",10,"Herramientas","Lima",2),
 ];
 const price={...DEFAULT_JSHOP_FILTERS,order:"price_low" as const,minPrice:"8"};
 assert.match(jshopFilterError(price)??"",/moneda/);
 assert.deepEqual(filterJShopListings(list,price).map(x=>x.id),["B","C","A"]);
 const dollars={...price,currency:"USD" as const};
 assert.deepEqual(filterJShopListings(list,dollars).map(x=>x.id),["C","A"]);
 assert.equal(jshopFilterError(dollars),null);
 assert.ok(jshopFilterError({...dollars,maxPrice:"5"}));
 assert.ok(jshopFilterError({...dollars,minPrice:"0"}));
 assert.ok(jshopFilterError({...dollars,minPrice:"12 pesos"}));
});
