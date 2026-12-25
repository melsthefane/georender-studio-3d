import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
// Interactive viewer coverage now runs in tests/browser_smoke.py using a real DOM.
test("viewer HTML provides required static controls",()=>{
 const html=readFileSync(new URL("../web/index.html",import.meta.url),"utf8");
 for(const id of ["scene","demo","export","sceneStyle","product","profile","profileResult","layout","contours","interval","mapTitle","view2"]) assert.ok(html.includes('id="'+id+'"'),"Missing "+id);
});
