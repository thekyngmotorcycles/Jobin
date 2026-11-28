/** Opening year is owner-declared; a separate documentary review is required for any medal. */
export function declaredOpeningYear(value:unknown,currentYear=new Date().getFullYear()):number|null{
 if(typeof value!=="string"||!/^\d{4}$/.test(value.trim()))return null;
 const year=Number(value.trim());return year>=1800&&year<=currentYear?year:null;
}
/** Only use a date supplied by a trusted documentary projection. Not connected to a client-editable year. */
export function verifiedTenureTier(verifiedStart:string|null,now:Date):"verified"|"bronze"|"silver"|"gold"|null{
 if(!verifiedStart||!/^\d{4}-\d{2}-\d{2}$/.test(verifiedStart)||!Number.isFinite(now.getTime()))return null;
 const start=new Date(verifiedStart+"T00:00:00Z");
 if(!Number.isFinite(start.getTime())||start.toISOString().slice(0,10)!==verifiedStart||start>now)return null;
 const anniversary=(n:number)=>{const d=new Date(start);d.setUTCFullYear(d.getUTCFullYear()+n);return d;};
 return now>anniversary(5)?"gold":now>=anniversary(3)?"silver":now>=anniversary(1)?"bronze":"verified";
}
