/** Company paths are explicitly marked, never inferred from the selected account. */
export const COMPANY_JSHOP_BUCKET="jobeen-company-jshop-photos";
export function companyJShopPhotoPath(seller:string,path:string):boolean{
 return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(seller)
 &&path.startsWith(seller+"/jshop/")&&/^[0-9a-f-]{36}\/jshop\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/.test(path);
}
