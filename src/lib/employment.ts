import type { EmploymentEntry } from "./me";
export function employmentMonths(entries:readonly EmploymentEntry[],profession?:string,now=new Date()):number{
 const months=new Set<number>();
 for(const e of entries){
  if(profession && !(e.professions?.includes(profession) || (!e.professions?.length && e.role.toLowerCase().includes(profession.toLowerCase()))))continue;
  const start=e.from*12+(e.fromMonth??1)-1;
  const end=e.to===null?now.getFullYear()*12+now.getMonth():e.to*12+(e.toMonth??12)-1;
  for(let m=start;m<=Math.min(end,now.getFullYear()*12+now.getMonth());m++)months.add(m);
 }
 return months.size;
}
export function experienceLabel(months:number):string{
 const years=Math.floor(months/12),remaining=months%12;
 if(years===0)return remaining+"M";
 return years+" "+(years===1?"Año":"Años")+(remaining?" + "+remaining+" M":"");
}

/** Empty or unknown history has no experience column. */
export function primaryExperienceDisplay(months:number|undefined|null){
 if(typeof months!=="number"||!Number.isSafeInteger(months)||months<=0)return null;
 const years=Math.floor(months/12);
 if(years>0)return {value:String(years)+(months%12?"+":""),label:years===1?"Año de experiencia":"Años de experiencia"};
 return {value:String(months),label:months===1?"Mes de experiencia":"Meses de experiencia"};
}

export function primaryExperiencePillLabel(months:number|undefined|null):string|null{
 const experience=primaryExperienceDisplay(months);
 return experience?experience.value+" "+experience.label:null;
}
