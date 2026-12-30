import { createClient } from "@supabase/supabase-js";
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
  import.meta.env;
export const cloud = url && key ? createClient(url, key) : null;
export const local = import.meta.env.DEV || import.meta.env.MODE === "demo";
export const bucket = "student-files";
export const link = (s: string) => (/^https?:\/\//i.test(s) ? s : undefined);
export async function upload(file: File, user: string) {
  if (file.size > 5 * 1024 * 1024) throw Error("Maximum upload size is 5 MB.");
  if (!cloud)
    throw Error("Private uploads require Supabase. Use a link in the demo.");
  const path = user + "/" + crypto.randomUUID();
  const { error } = await cloud.storage
    .from(bucket)
    .upload(path, file, { contentType: file.type });
  if (error) throw error;
  return { path, fileName: file.name, size: file.size };
}
export async function download(path: string, name: string) {
  if (!cloud)
    throw Error("Connect to your original Supabase account to download.");
  const { data, error } = await cloud.storage.from(bucket).download(path);
  if (error) throw error;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
