export type ApiResult=Record<string,unknown>;
export interface PraeClientOptions {apiKey?:string;baseUrl?:string;fetchImpl?:typeof fetch;timeoutMs?:number;}
export class PraeError extends Error {status:number;code:string;constructor(status:number,code:string,message:string);}
export class PraeClient {
 constructor(options?:PraeClientOptions);
 request(path:string,options?:{method?:'GET'|'POST'|'DELETE';body?:ApiResult;accountToken?:string}):Promise<ApiResult>;
 health():Promise<ApiResult>;
 text(text:string,operation?:string):Promise<ApiResult>;
 time(timeZone?:string):Promise<ApiResult>;
 currency(base:string,target:string,amount?:number):Promise<ApiResult>;
 ai(body:ApiResult):Promise<ApiResult>;
 accountUsage(firebaseIdToken:string):Promise<ApiResult>;
}
