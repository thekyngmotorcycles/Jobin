/** Closed RPC set for the company editor; no caller-selected actor or company
 * in payloads. Personal JQuote APIs are not used as fallback. */
export const COMPANY_QUOTE_EDITOR_RPC={
 draftRead:"jobin_company_quote_draft_read",draftSave:"jobin_company_quote_draft_save",
 draftDelete:"jobin_company_quote_draft_delete",draftList:"jobin_company_quote_draft_list",
 libraryRead:"jobin_company_quote_library_read",librarySave:"jobin_company_quote_library_save",
 libraryList:"jobin_company_quote_library_list",libraryRemove:"jobin_company_quote_library_remove",
 bind:"jobin_company_quote_draft_save_for_case",picker:"jobin_company_quote_draft_list_for_case",
 send:"jobin_company_quote_version_send",versionRead:"jobin_company_quote_version_read",versionList:"jobin_company_quote_version_list"
} as const;
export type CompanyQuoteEditorOperation=keyof typeof COMPANY_QUOTE_EDITOR_RPC;
export function companyQuoteEditorCommand(company:string,operation:CompanyQuoteEditorOperation,args:Record<string,unknown>){
 if(!Object.prototype.hasOwnProperty.call(COMPANY_QUOTE_EDITOR_RPC,operation)||!company||
 ["p_company","actor","owner","owner_id","company_id"].some(key=>Object.prototype.hasOwnProperty.call(args,key)))throw Error("Comando empresarial no válido.");
 return {name:COMPANY_QUOTE_EDITOR_RPC[operation],args:{...args,p_company:company}};
}
