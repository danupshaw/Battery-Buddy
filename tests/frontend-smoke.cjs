const fs=require("fs"),vm=require("vm"),assert=require("assert");
const source=fs.readFileSync("custom_components/battery_buddy/frontend/battery-buddy.js","utf8");
const memory=new Map();
const sandbox={HTMLElement:class{attachShadow(){this.shadowRoot={};}},customElements:{get(){},define(){}},localStorage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)},console};
vm.createContext(sandbox);
vm.runInContext(source+"\nthis.Card=BatteryBuddyCard;this.selectionStatus=selectionStatus;this.replacementDue=replacementDue;this.wsError=wsError;",sandbox);
const card=new sandbox.Card();card.mode="overview";card._hass={user:{id:"user"}};
assert.equal(card.display,"normal");
card.display="compact";card.group="area";card.savePreferences();
const restored=new sandbox.Card();restored.mode="overview";restored._hass=card._hass;restored.loadPreferences();
assert.equal(restored.display,"compact");assert.equal(restored.group,"area");
assert.equal(card.stableRow({id:"a",level:80,age_days:1}),card.stableRow({id:"a",level:80,age_days:2}));
assert.notEqual(card.stableRow({id:"a",level:80}),card.stableRow({id:"a",level:79}));
assert.equal(sandbox.selectionStatus({monitored:false}),"excluded");
assert.equal(sandbox.selectionStatus({hidden:true}),"hidden");
assert(sandbox.replacementDue({status:"critical",monitored:true}));
assert(!sandbox.replacementDue({status:"critical",category:"Rechargeable electronics"}));
console.log("Frontend smoke checks passed");

assert.equal(sandbox.wsError({code:"not_loaded",message:"Battery Buddy is not set up."}).text,"Battery Buddy is not set up. (not_loaded)");
assert.equal(sandbox.wsError({error:{code:"unauthorized",message:"Not permitted"}}).text,"Not permitted (unauthorized)");
assert.equal(sandbox.wsError({message:{nested:true}}).text,"Home Assistant did not complete the request.");
assert.equal(sandbox.wsError("Disconnected").text,"Disconnected");
assert.equal(sandbox.wsError(new Error("Connection lost")).text,"Connection lost");
assert(!sandbox.wsError({}).text.includes("[object Object]"));
console.log("Structured WebSocket error regression checks passed");

assert(!source.includes("this.tabs"));
assert(source.includes(".maintenance-summary{grid-template-columns:repeat(2,minmax(0,1fr))}"));
assert(source.includes('this.foldSection(section,"group:"+this.group+":"+name,true)'));
const foldCard=new sandbox.Card();foldCard.mode="overview";foldCard._hass={user:{id:"fold-test"}};foldCard.foldState.set("group:category:Climate",false);foldCard.savePreferences();
const foldReload=new sandbox.Card();foldReload.mode="overview";foldReload._hass=foldCard._hass;foldReload.loadPreferences();assert.equal(foldReload.foldState.get("group:category:Climate"),false);
console.log("Responsive layout and disclosure preference checks passed");

assert(source.includes('field("Full check interval (hours)",interval)'));
assert(source.includes('this.foldSection(box,"maintenance-catalog",true)'));
assert(source.includes('this.foldSection(section,"selection-status:"+status,true)'));
assert(source.includes('row-gap:10px!important'));
assert(source.includes('aria-label","Navigate to"'));
assert(source.includes('repeat(3,minmax(0,1fr))'));
assert(source.includes('min-height:36px;padding:3px 5px'));
assert(source.includes('this.updateGroupCounts(folded,ds)'));
assert(source.includes('this.updateGroupCounts(section,members.get(section.dataset.groupName)||[])'));
console.log("1.3.0 layout and interval controls present");

vm.runInContext("this.normalizeTheme=normalizeTheme;this.themeMode=themeMode;this.themeTokens=themeTokens;this.Panel=BatteryBuddyPanel;this.THEMES=THEMES;",sandbox);
const norm=sandbox.normalizeTheme, mode=sandbox.themeMode, tokens=sandbox.themeTokens;
assert.equal(norm().light,"sand");assert.equal(norm().dark,"sand");
for(const id of Object.keys(sandbox.THEMES)){
 for(const appearance of ["light","dark"]){
  const p={light:id,dark:id,primary:appearance,control:"primary"};
  assert.equal(tokens(p,{}).mode,appearance);
  assert.equal(tokens(p,{}).vars["--bb-palette-section"],sandbox.THEMES[id][appearance][1]);
 }
}
const mixed={light:"forest",dark:"indigo",primary:"dark",control:"ha"};
assert.equal(tokens(mixed,{themes:{darkMode:false}}).vars["--bb-palette-section"],"#DCEDE7");
assert.equal(tokens(mixed,{themes:{darkMode:true}}).vars["--bb-palette-section"],"#292D45");
assert.equal(mode({...mixed,control:"primary"},{themes:{darkMode:false}}),"dark");
assert.equal(mode(mixed,{}),"dark");
assert.equal(norm({light:"__proto__",dark:"unknown"}).light,"sand");
const panel=Object.create(sandbox.Panel.prototype);
panel._hass={user:{id:"appearance-user"},themes:{darkMode:false}};
const css=new Map();panel.style={setProperty:(k,v)=>css.set(k,v)};
panel.setThemePreferences(mixed);assert.equal(css.get("--bb-palette-section"),"#DCEDE7");
panel._hass.themes.darkMode=true;panel.applyTheme();assert.equal(css.get("--bb-palette-section"),"#292D45");
const other=Object.create(sandbox.Panel.prototype);other._hass=panel._hass;other.loadTheme();assert.equal(other.themePrefs.light,"forest");assert.equal(other.themePrefs.dark,"indigo");
other._hass={user:{id:"different"}};other.loadTheme();assert.equal(other.themePrefs.light,"sand");
console.log("All eight theme variants, independent choices, HA switching, override, storage and fallback checks passed");

vm.runInContext("this.binaryIndicator=binaryIndicator;this.stateText=stateText",sandbox);
const warningOnly={level:null,status:"no warning",warning:false};
assert.equal(sandbox.stateText(warningOnly),"OK");
assert.equal(sandbox.stateText({...warningOnly,stale:true}),"Unknown");
assert.equal(sandbox.stateText({...warningOnly,offline:true}),"Unknown");
assert.equal(sandbox.stateText({...warningOnly,missing:true}),"Unknown");
assert.equal(sandbox.stateText({...warningOnly,invalid:true}),"Unknown");
assert.equal(sandbox.stateText({...warningOnly,status:"critical",warning:true}),"Low battery");
assert.equal(sandbox.stateText({level:85,status:"normal"}),"85%");
console.log("Binary battery indicator checks passed");
