// LU01 | 16-byte PBKDF2 salt | (uint32 big-endian length | nonce | AES-GCM ciphertext+tag)*
// First frame: manifest. Remaining frames: shelf files in manifest order.
export const magic='LU01'
const enc=new TextEncoder()
export async function derive(password:string,salt:Uint8Array<ArrayBuffer>){
 const base=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits'])
 return crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},base,256)
}
export async function cipher(raw:ArrayBuffer){
 return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
}
export async function seal(key:CryptoKey,label:string,plain:ArrayBuffer){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(magic+label)},key,plain)
 const out=new Uint8Array(12+data.byteLength)
 out.set(iv);out.set(new Uint8Array(data),12)
 return out.buffer
}
export async function unseal(key:CryptoKey,label:string,bytes:ArrayBuffer){
 return crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:enc.encode(magic+label)},key,bytes.slice(12))
}
export type Book={id:string,at:number,archived:number,data:{actor:number,title:string,note:string,types:string[]}}
export type Plan={at:number,total:number,newCount:number,seeds:number,duplicates:number,conflicts:number,books:Book[],existing:string[],prefs:boolean,hasPrefs:boolean,stamp:string,events:number,notes:number}
