const choices=[
 {id:"none",name:"Sin grabado"},
 {id:"a2",name:"A2 Baroque Signature"},
 {id:"b1",name:"B1 Circuito industrial"},
 {id:"c1",name:"C1 Facetas geométricas"},
 {id:"d3",name:"D3 Obsidian Rose"},
 {id:"e1",name:"E1 Microperforado"},
 {id:"f",name:"F Vital Heart"},
 {id:"g",name:"G Hive Dimension"},
 {id:"h1",name:"H1 Architect"},
 {id:"i",name:"I Plasma Frequency"},
 {id:"j1",name:"J1 Plasma Edge"},
] as const;
export const JCARD_ENGRAVINGS=choices;
export type JCardEngraving=typeof choices[number]["id"];
export type JCardEngravingSide="personal"|"business";

export function normalizeJCardEngraving(value:unknown):JCardEngraving{
 return choices.find(({id})=>id===value)?.id??"none";
}
