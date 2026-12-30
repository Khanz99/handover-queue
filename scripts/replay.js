import fs from "node:fs/promises";
import {reviewOutput} from "../organiser.js";
const original=JSON.parse(await fs.readFile(new URL("../samples/notes.json",import.meta.url),"utf8"));
const runs=JSON.parse(await fs.readFile(new URL("../samples/model-retest.json",import.meta.url),"utf8"));
const output=runs.map((r,i)=>({name:r.name,expected:r.expected,actual:reviewOutput(original[i].note,r.actual)}));
console.log(JSON.stringify(output,null,2));
