import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
const KEY_LENGTH = 64;
const OPTIONS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve,reject)=>scrypt(password,salt,KEY_LENGTH,OPTIONS,(error,key)=>error?reject(error):resolve(key)));
}
export async function hashPassword(password: string): Promise<string> {
  const salt=randomBytes(16);
  const key=await derive(password,salt);
  return "scrypt-v1:"+salt.toString("hex")+":"+key.toString("hex");
}
// Fixed dummy salt/hash keeps missing-user checks on the same expensive path.
const DUMMY="scrypt-v1:"+"0".repeat(32)+":"+"0".repeat(128);
export async function verifyPassword(password: string, stored=DUMMY): Promise<boolean> {
  if(!/^scrypt-v1:[0-9a-f]{32}:[0-9a-f]{128}$/.test(stored)) return false;
  const [,salt,key]=stored.split(":");
  const actual=await derive(password,Buffer.from(salt,"hex"));
  return timingSafeEqual(actual,Buffer.from(key,"hex"));
}
