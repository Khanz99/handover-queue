import {createServer} from "../server.js";
import {reviewOutput} from "../organiser.js";
import fs from "node:fs/promises";
const fixtures=JSON.parse(await fs.readFile(new URL("../samples/notes.json",import.meta.url),"utf8"));
// Deliberate deterministic fixture for UI tests, never used by normal server.
const fixtureActions=[
  [{title:"Check filters",evidence:"Lebo will check the filters by 2027-01-06.",owner:"Lebo",dueDate:"2027-01-06"},{title:"Send link",evidence:"Send the review link; no owner or date agreed.",owner:null,dueDate:null}],
  [{title:"Check restore log",evidence:"We agreed to check the restore log next; no deadline.",owner:null,dueDate:null}],
  [{title:"Send worksheet",evidence:"Asha will send the worksheet on 2027-01-07, not on Tuesday.",owner:"Asha",dueDate:"2027-01-07"}]
];
const fixture=async note=>{
 const i=fixtures.findIndex(f=>f.note===note);
 if(i<0)throw Error("Fixture unavailable");
 return reviewOutput(note,{summary:"Synthetic sample "+(i+1)+": outstanding actions for review.",actions:fixtureActions[i]});
};
createServer({model:"test fixture",provider:"fixture"},fixture).listen(3011,"127.0.0.1");
