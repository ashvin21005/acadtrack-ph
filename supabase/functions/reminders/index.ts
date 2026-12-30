import {createClient} from "npm:@supabase/supabase-js@2";
import {alerts,dateIn} from "../_shared/core.ts";

Deno.serve(async req=>{
  const status=(status:number)=>new Response(null,{status});
  const token=req.headers.get("x-cron-secret");
  if(req.method!=="POST" || !token || token.length!==72) return status(403);
  const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const {data:target,error}=await admin.rpc("acadtrack_mail_target",{token}).maybeSingle<{owner:string,address:string}>();
  if(error) return status(500);
  if(!target) return status(403);
  const key=Deno.env.get("BREVO_API_KEY");
  if(!key) return status(503);
  const {owner,address}=target;
  const {data:row,error:readError}=await admin.from("workspaces").select("payload").eq("owner",owner).single();
  if(readError) return status(500);
  const db=row.payload;
  if(db.profile.dailyMail!==true) return status(204);
  const now=dateIn(db.profile.tz);
  if(!alerts(db,now).length) return status(204);
  const slot=dateIn("Asia/Manila").slice(0,10);
  const claim=await admin.from("mail_dispatch").insert({owner,slot});
  if(claim.error) return status(claim.error.code==="23505"?204:500);
  // Never retry an ambiguous timeout. No student content is passed to Brevo.
  const response=await fetch("https://api.brevo.com/v3/smtp/email",{
    method:"POST",headers:{"api-key":key,"Content-Type":"application/json"},
    body:JSON.stringify({templateId:1,to:[{email:address}]}),signal:AbortSignal.timeout(15000)
  });
  if(!response.ok) return status(502);
  const {error:saveError}=await admin.from("mail_dispatch").update({sent:true}).eq("owner",owner).eq("slot",slot);
  return status(saveError?500:204);
});
