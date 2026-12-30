import test from "node:test";
import assert from "node:assert/strict";
import {reviewOutput,parseModelJSON,extract} from "../organiser.js";
import {createServer} from "../server.js";
const make=(title,evidence,owner=null,dueDate=null)=>({title,evidence,owner,dueDate});
const note="Lebo will check the filters by 2027-01-06. Send the review link; no owner or date agreed.";
test("supported owner and date survive, unknowns remain null",()=>{
  const r=reviewOutput(note,{summary:"Two actions",actions:[make("Check filters","Lebo will check the filters by 2027-01-06.","Lebo","2027-01-06"),make("Send link","Send the review link; no owner or date agreed.")]});
  assert.equal(r.actions.length,2);assert.equal(r.actions[0].owner,"Lebo");assert.equal(r.actions[0].dueDate,"2027-01-06");assert.equal(r.actions[1].owner,null);assert.equal(r.actions[1].dueDate,null);
});
test("an owner or date from another action is cleared",()=>{
  const r=reviewOutput(note,{summary:"Two actions",actions:[make("Send link","Send the review link; no owner or date agreed.","Lebo","2027-01-06")]});
  assert.equal(r.actions[0].owner,null);assert.equal(r.actions[0].dueDate,null);assert.equal(r.warnings.length,2);
});
test("fabricated source and exact duplicate do not survive",()=>{
 const a=make("Send link","Send the review link;");
 const r=reviewOutput(note,{summary:"One action",actions:[a,a,make("Email CEO","CEO requested an update")]});
 assert.equal(r.actions.length,1);assert.equal(r.warnings.length,1);
});
test("substring is not an owner",()=>{
 const r=reviewOutput(note,{summary:"One",actions:[make("Check filters","Lebo will check the filters by 2027-01-06.","Le","2027")]});
 assert.equal(r.actions[0].owner,"Lebo"); // invalid partial word cleared; exact name recovered
});
test("invalid JSON & shape rejected",()=>{
 assert.throws(()=>parseModelJSON("not JSON"));assert.throws(()=>reviewOutput(note,{"summary":"x"}));
 assert.equal(parseModelJSON("```json\n{\"actions\":[]}\n```").actions.length,0);
});
test("local model only; send schema and not third-party request",async()=>{
 await assert.rejects(extract(note,{url:"https://example.com",model:"test"}));
 const result=await extract(note,{url:"http://127.0.0.1:11434",model:"test"},async(url,init)=>{
   assert.equal(url.pathname,"/api/chat");assert.equal(JSON.parse(init.body).format.type,"object");
   return Response.json({message:{content:JSON.stringify({summary:"Two actions",actions:[make("Send link","Send the review link;")]})}});
 });
 assert.equal(result.actions.length,1);
});
test("HTTP boundary serves app, validates requests and returns model errors",async()=>{
 const server=createServer({model:"test",provider:"ollama"},async()=>{throw Error("model unavailable");});
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const base="http://127.0.0.1:"+server.address().port;
 try{
   assert.equal((await fetch(base)).status,200);
   const post=body=>fetch(base+"/api/extract",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
   assert.equal((await post({note:""})).status,400);
   assert.equal((await post({note})).status,502);
 }finally{server.close();}
});

test("misaligned AI title cannot overwrite the evidence-derived title",()=>{
 const out=reviewOutput(note,{summary:"x",actions:[make("Send review link","Lebo will check the filters by 2027-01-06",null,"2027-01-06")]});
 assert.equal(out.actions[0].title,"Lebo will check the filters by 2027-01-06");
});

test("vague sequence words are not deadlines",()=>{
 const n="We agreed to check the restore log next; no deadline.";
 const out=reviewOutput(n,{summary:"x",actions:[make("Check log","We agreed to check the restore log next",null,"next")]});
 assert.equal(out.actions[0].dueDate,null);assert.equal(out.warnings.length,1);
});

test("explicit named actor can be recovered without inventing an owner",()=>{
 const out=reviewOutput(note,{summary:"x",actions:[make("Check filters","Lebo will check the filters by 2027-01-06",null,"2027-01-06"),make("Send link","Send the review link;",null,null)]});
 assert.equal(out.actions[0].owner,"Lebo");assert.equal(out.actions[1].owner,null);
});

test("actual model false positives: completed or tentative note not promoted",()=>{
 const note="Reboot completed. Nandi might move the backup later. We agreed to check the restore log next; no deadline.";
 const r=reviewOutput(note,{summary:"x",actions:[make("Reboot completed","Reboot completed"),make("Move backup","Nandi might move the backup later"),make("Check restore log","We agreed to check the restore log next",null,"next")]});
 assert.equal(r.actions.length,1);assert.equal(r.actions[0].dueDate,null);
});
