import fs from "node:fs/promises";
import {extract} from "../organiser.js";
const samples=JSON.parse(await fs.readFile(new URL("../samples/notes.json",import.meta.url),"utf8"));
const config={provider:process.env.MODEL_PROVIDER||"ollama",url:process.env.MODEL_URL||"http://127.0.0.1:11434",model:process.env.MODEL_NAME||"qwen2.5:1.5b"};
for(const sample of samples){
  const result=await extract(sample.note,config);
  console.log(JSON.stringify({name:sample.name,expected:sample.expected,actual:result},null,2));
}
