/* Battery Buddy 1.3.7 — local Home Assistant sidebar panel */
const VERSION = "1.3.7";
// Battery Buddy palettes are scoped to this panel; never modify HA's global theme.
const THEMES=Object.freeze({
  coastal:{name:"Coastal Slate",light:["#F2F7F9","#E2EEF3","#FFFFFF","#087C9E","#183141","#B7CCD7"],dark:["#101B24","#1C303E","#263F4E","#66D4EB","#E9F3F8","#385464"]},
  forest:{name:"Forest Teal",light:["#F4F8F6","#DCEDE7","#FFFFFF","#087F7A","#18382F","#B6D0C6"],dark:["#101D1C","#203630","#29473E","#71D8C5","#E6F5ED","#406357"]},
  sand:{name:"Sand & Midnight",light:["#F7F3EB","#EDE4D4","#FFFCF6","#166E96","#283541","#D5C5AF"],dark:["#141C2B","#212F43","#30435B","#71CFEF","#EAF2F9","#445B76"]},
  indigo:{name:"Indigo Mist",light:["#F5F3FA","#E7E2F3","#FFFFFF","#276F95","#33304A","#CBC3DC"],dark:["#191B2D","#292D45","#373E59","#8ED8F0","#F0EEFC","#505975"]}
});
const THEME_DEFAULTS=Object.freeze({light:"sand",dark:"sand",primary:"light",control:"ha"});
function normalizeTheme(value){
  const v=value&&typeof value==="object"?value:{};
  return {light:Object.hasOwn(THEMES,v.light)?v.light:THEME_DEFAULTS.light,
    dark:Object.hasOwn(THEMES,v.dark)?v.dark:THEME_DEFAULTS.dark,
    primary:["light","dark"].includes(v.primary)?v.primary:THEME_DEFAULTS.primary,
    control:["ha","primary"].includes(v.control)?v.control:THEME_DEFAULTS.control};
}
function themeMode(value,hass){
  const t=normalizeTheme(value);
  return t.control==="ha"&&typeof hass?.themes?.darkMode==="boolean"?(hass.themes.darkMode?"dark":"light"):t.primary;
}
function themeTokens(value,hass){
  const t=normalizeTheme(value),mode=themeMode(t,hass),[page,section,card,accent,text,line]=THEMES[t[mode]][mode];
  const dark=mode==="dark";
  return {mode,name:THEMES[t[mode]].name,vars:{
    "--primary-background-color":page,"--lovelace-background":page,"--secondary-background-color":section,
    "--card-background-color":card,"--ha-card-background":card,"--primary-text-color":text,
    "--secondary-text-color":dark?"#C0CEDD":"#52606A","--primary-color":accent,"--accent-color":accent,
    "--divider-color":line,"--app-header-background-color":card,"--app-header-text-color":text,
    "--success-color":dark?"#75D78A":"#287F43","--warning-color":dark?"#FFBD57":"#996000",
    "--error-color":dark?"#FF8580":"#B93430","--bb-palette-section":section,
    "--bb-palette-raised":card,"--bb-palette-line":line,"--bb-palette-base":card,
    "--bb-palette-page":page,"--ha-card-border-color":line,"--mdc-theme-primary":accent,
    "--mdc-theme-surface":card,"--mdc-theme-on-surface":text,"--ha-color-text-primary":text,
    "--ha-color-text-secondary":dark?"#C0CEDD":"#52606A"
  }};
}
const FRONTEND_METRICS={renderMs:0,skippedRefreshes:0,changedRows:0};
const GROUPS = [["category","Device / sensor type"],["area","Room / area"],["zone","Floor / zone"],["battery_type","Battery type"],["platform","Integration"],["none","All devices"]];
const CATEGORIES = ["Climate","Motion","Contact sensors","Leak sensors","Locks","Smoke / CO","Security","Remotes / buttons","Rechargeable electronics","Other"];
const order = {critical:0,low:1,invalid:2,unavailable:3,unknown:4,normal:5,"no warning":6};
const needs = d => d.priority && (d.status==="critical" || d.status==="low" || d.offline || d.stale || d.invalid || d.missing);
const monitored = d => d.monitored !== false;
const selectionStatus = d => !monitored(d)?"excluded":d.hidden?"hidden":"visible";
const SELECTION_STATES = [["visible","Monitored · shown on Overview"],["hidden","Monitored · hidden from Overview"],["excluded","Not monitored"]];
const rechargeable = d => d.category==="Rechargeable electronics" || d.charging_capable===true;
const replacementDue = d => monitored(d) && !rechargeable(d) && (d.status==="critical" || d.status==="low");
const attention = d => !["normal","no warning"].includes(d.status) || d.stale || d.offline || d.invalid || d.missing;
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = String(text);
  return node;
}
function wsError(error){
  const e=error?.error??error;
  const code=typeof e?.code==="string"||typeof e?.code==="number"?String(e.code):"";
  const message=[e?.message,e?.reason,error?.message,typeof e==="string"?e:null].find(v=>typeof v==="string"&&v.trim()&&v!=="[object Object]")||"Home Assistant did not complete the request.";
  return {code,message,text:code?message+" ("+code+")":message};
}
function button(text, fn, cls="") {
  const b=el("button",cls,text); b.type="button"; b.addEventListener("click",fn); return b;
}
function chevron(expanded){
  const icon=el("span","edit-chevron");
  icon.setAttribute("aria-hidden","true");
  icon.classList.toggle("expanded",expanded);
  return icon;
}
function select(options,value,fn) {
  const s=el("select");
  for (const [key,label] of options) { const o=el("option","",label);o.value=key;s.append(o); }
  s.value=value;s.addEventListener("change",()=>fn(s.value));return s;
}
function field(label,control) { const l=el("label","field");control.setAttribute("aria-label",label);l.append(el("span","",label),control);return l; }
function input(value,type="text") {const x=el("input");x.type=type;x.value=value??"";return x;}
// Reuse exact existing labels; normalize only newly typed values, never silently rename existing groups.
function overrideKey(value){return value.trim().replace(/\s+/g," ").toLowerCase();}
function overridePicker(label,current,automatic,values){
  const existing=[...new Set([...values,current].filter(v=>typeof v==="string"&&v.trim()))].sort((a,b)=>a.localeCompare(b,undefined,{sensitivity:"base"}));
  const wrapper=el("div","override-picker");
  const custom=input("");custom.maxLength=80;custom.placeholder="Enter a new value";custom.required=true;
  const customField=field(label==="Device category override"?"New device category":"New battery type",custom);
  customField.hidden=true;
  const dropdown=select([["auto","Automatic"+(automatic?" ("+automatic+")":"")],...existing.map(v=>["existing:"+v,v]),["custom","Add new…"]],current?"existing:"+current:"auto",value=>{
    customField.hidden=value!=="custom";custom.disabled=value!=="custom";
    if(value==="custom")custom.focus();
  });
  custom.disabled=true;
  wrapper.append(field(label,dropdown),customField);
  return {element:wrapper,value(){
    if(dropdown.value==="auto")return "";
    if(dropdown.value.startsWith("existing:"))return dropdown.value.slice(9);
    const typed=custom.value.trim().replace(/\s+/g," ");
    custom.setCustomValidity(typed?"":"Enter a value or select Automatic.");
    if(!custom.reportValidity())return null;
    return existing.find(v=>overrideKey(v)===overrideKey(typed))??typed;
  }};
}
function date(value) {return value?new Date(value).toLocaleString():"Not recorded";}
function binaryIndicator(d){
  if(d.level!==null)return null;
  if(d.warning)return "warning";
  if(d.status==="no warning"&&!d.stale&&!d.offline&&!d.missing&&!d.invalid)return "ok";
  return "unknown";
}
function stateText(d) {const binary=binaryIndicator(d);return binary==="ok"?"OK":binary==="warning"?"Low battery":binary==="unknown"?"Unknown":Number(d.level.toFixed(1))+"%";}
function groupKey(d,key){return key==="none"?"All devices":d[key]||"Unknown / unassigned";}
function batteryIcon(d){
  const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");
  svg.setAttribute("viewBox","0 0 32 18");svg.setAttribute("class","battery-icon");
  svg.setAttribute("aria-hidden","true");svg.setAttribute("focusable","false");
  const shape=(tag,attrs)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));svg.append(n);};
  shape("rect",{x:1.5,y:2,width:26,height:14,rx:2.5,fill:"none",stroke:"currentColor","stroke-width":1.5});
  shape("rect",{x:29,y:6,width:2,height:6,rx:.8,fill:"currentColor"});
  if(d.level!==null&&Number.isFinite(d.level)){
    shape("rect",{x:4,y:4.5,width:21*Math.max(0,Math.min(100,d.level))/100,height:9,rx:1,fill:"currentColor"});
  }else if(binaryIndicator(d)==="ok"){
    shape("path",{d:"M8 9l4 4 8-8",fill:"none",stroke:"currentColor","stroke-width":1.8,"stroke-linecap":"round","stroke-linejoin":"round"});
  }else{
    const t=document.createElementNS(ns,"text");t.setAttribute("x","14.5");t.setAttribute("y","12.5");t.setAttribute("text-anchor","middle");t.setAttribute("font-size","10");t.setAttribute("fill","currentColor");t.textContent=d.warning?"!":"?";svg.append(t);
  }
  return svg;
}
function batteryReading(d){
  const binary=binaryIndicator(d),value=el("span","reading"+(binary?" binary-"+binary:""));
  if(binary==="ok")value.title="No reported low-battery warning; percentage not supplied.";
  else if(binary==="unknown")value.title="No current reliable battery status.";
  else if(binary==="warning")value.title="Device reports a low-battery warning; percentage not supplied.";
  value.append(batteryIcon(d),el("strong","level",stateText(d)));return value;
}
function replacementSummary(devices){
  const due=devices.filter(replacementDue);
  const cells=due.reduce((sum,d)=>sum+(Number.isInteger(d.quantity)&&d.quantity>0?d.quantity:0),0);
  const uncertain=due.filter(d=>!Number.isInteger(d.quantity)||d.quantity<1).length;
  return {devices:due.length,cells,uncertain};
}
function batteryDescription(d){
  if(!d.battery_type)return "Battery type unknown";
  return d.quantity?d.quantity+" × "+d.battery_type:d.battery_type+" · quantity unknown";
}
class BatteryBuddyCard extends HTMLElement {
  constructor(){
    super();this.attachShadow({mode:"open"});
    this.group="category";this.sort="priority";this.filter="all";this.query="";this.edit=null;this.busy=false;this.display="normal";this.catalogOpen=new Set();this.catalogEdit=null;this.selectionDraft=new Map();this.selectionQuery="";this.selectionFilter="all";this.selectionGroup="category";this.foldState=new Map();this.historyDevice=null;this.historyData=null;this.historyLoading=false;this.renderMs=0;this.skippedRefreshes=0;this.changedRows=0;
  }
  setConfig(config){this.config=config;this.mode=config.mode||"overview";if(!["overview","manager","maintenance","selection","analytics","diagnostics","settings","guide"].includes(this.mode))throw Error("Invalid Battery Buddy mode");this.render();}
  set hass(value){this._hass=value;this.loadPreferences();if(this.mode==="settings")return;if(this.isConnected&&!this.data&&!this.loading&&!this.attempted)this.refresh();}
  connectedCallback(){if(["guide","settings"].includes(this.mode))return;this.attempted=false;this.visibleHandler=()=>{if(!document.hidden)this.refresh();};document.addEventListener("visibilitychange",this.visibleHandler);this.refresh();this.timer=setInterval(()=>{if(!document.hidden&&!this.edit&&!this.catalogEdit&&!this.selectionDraft.size&&!this.busy&&!this.shadowRoot.activeElement)this.refresh();},60000);}
  disconnectedCallback(){clearInterval(this.timer);if(this.visibleHandler)document.removeEventListener("visibilitychange",this.visibleHandler);this.layoutObserver?.disconnect();if(this.layoutFrame)cancelAnimationFrame(this.layoutFrame);this.layoutFrame=null;}
  getCardSize(){return 8;}
  getGridOptions(){return {columns:"full",rows:"auto",min_columns:6};}
  prefKey(){return this._hass?.user?.id?"battery-buddy:prefs:"+this._hass.user.id+":"+this.mode:null;}
  loadPreferences(){const key=this.prefKey();if(!key||this.prefLoaded===key)return;this.prefLoaded=key;try{const p=JSON.parse(localStorage.getItem(key)||"{}");if(["normal","compact"].includes(p.display))this.display=p.display;if(GROUPS.some(x=>x[0]===p.group))this.group=p.group;if(["priority","level","high","name","type"].includes(p.sort))this.sort=p.sort;if(["all","attention","low","critical","stale","invalid","favorite"].includes(p.filter)||(this.mode==="manager"&&p.filter==="hidden"))this.filter=p.filter;if(["category","area","zone","none"].includes(p.selectionGroup))this.selectionGroup=p.selectionGroup;if(Array.isArray(p.folds))this.foldState=new Map(p.folds.filter(x=>Array.isArray(x)&&typeof x[0]==="string"&&typeof x[1]==="boolean").slice(-200));}catch(_e){}}
  savePreferences(){const key=this.prefKey();if(key)try{localStorage.setItem(key,JSON.stringify({display:this.display,group:this.group,sort:this.sort,filter:this.filter,selectionGroup:this.selectionGroup,folds:[...this.foldState].slice(-200)}));}catch(_e){}}
  resetPreferences(){this.display="normal";this.group="category";this.sort="priority";this.filter="all";this.selectionGroup="category";this.foldState.clear();const key=this.prefKey();if(key)try{localStorage.removeItem(key);}catch(_e){}this.render();}
  stableRow(row){const {report_age_hours,age_days,...rest}=row;return JSON.stringify(rest);}
  signature(data){return JSON.stringify({readonly:data.readonly,defaults:data.defaults,devices:data.devices.map(d=>this.stableRow(d))});}
  async refresh(){
    if(["guide","settings"].includes(this.mode)||!this.isConnected||document.hidden||!this._hass||this.loading||this.busy)return;
    if(this.edit||this.catalogEdit||this.selectionDraft.size)return;
    this.loading=true;this.attempted=true;
    let redraw=true;
    try{
      const old=this.data,next=await this._hass.callWS({type:"battery_buddy/snapshot"});
      if(this.edit||this.catalogEdit||this.selectionDraft.size||this.busy){redraw=false;return;}
      const same=old&&this.signature(old)===this.signature(next);
      this.data=next;const hadError=!!this.error;this.error="";
      if(!hadError&&same&&this.mode!=="diagnostics"){redraw=false;FRONTEND_METRICS.skippedRefreshes++;}
      else if(!hadError&&old&&["overview","manager"].includes(this.mode)&&this.patchRows(old,next)){redraw=false;}
    }catch(e){const failure=wsError(e);this.error=failure.text;this.data=null;this.edit=null;this.catalogEdit=null;}
    finally{this.loading=false;if(redraw&&this.isConnected)this.render();}
  }
  patchRows(old,next){
    if(old.readonly!==next.readonly||JSON.stringify(old.defaults)!==JSON.stringify(next.defaults))return false;
    const list=this.shadowRoot.querySelector(".groups");if(!list)return false;
    const grouped=data=>{const groups=new Map();for(const d of this.sortRows(data.devices.filter(d=>this.selected(d)))){const k=groupKey(d,this.group);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(d.id);}return JSON.stringify([...groups]);};
    if(grouped(old)!==grouped(next))return false;
    const prior=new Map(old.devices.map(d=>[d.id,this.stableRow(d)]));
    const current=new Map(next.devices.map(d=>[d.id,d]));
    const nodes=[...list.querySelectorAll("article[data-device-id]")];
    if(nodes.length!==next.devices.filter(d=>this.selected(d)).length)return false;
    for(const node of nodes){const d=current.get(node.dataset.deviceId);if(d&&prior.get(d.id)!==this.stableRow(d)){node.replaceWith(this.row(d));FRONTEND_METRICS.changedRows++;}}
    const rows=next.devices.filter(d=>monitored(d)&&(this.mode!=="overview"||!d.hidden));
    const counts={all:rows.length,critical:rows.filter(d=>d.status==="critical").length,low:rows.filter(d=>d.status==="low").length,stale:rows.filter(d=>d.stale||d.offline||d.missing).length,invalid:rows.filter(d=>d.invalid).length,favorite:rows.filter(d=>d.favorite).length};
    if(["overview","manager"].includes(this.mode)){const members=new Map();for(const d of next.devices.filter(d=>this.selected(d))){const key=groupKey(d,this.group);if(!members.has(key))members.set(key,[]);members.get(key).push(d);}for(const section of list.querySelectorAll(".group[data-group-name]"))this.updateGroupCounts(section,members.get(section.dataset.groupName)||[]);}
    for(const stat of this.shadowRoot.querySelectorAll(".stat")){const num=stat.querySelector("strong");if(num&&stat.dataset.filter in counts)num.textContent=counts[stat.dataset.filter];}
    return true;
  }
  scrollContainer(){const host=this.getRootNode()?.host;return host?.scroller||(host&&typeof host.scrollTop==="number"?host:document.scrollingElement);}
  preserveScroll(){const scroller=this.scrollContainer();return scroller?{scroller,top:scroller.scrollTop}:null;}
  restoreScroll(saved){if(saved&&this.isConnected){saved.scroller.scrollTop=saved.top;requestAnimationFrame(()=>{if(this.isConnected&&saved.scroller.scrollTop<saved.top)saved.scroller.scrollTop=saved.top;});}}
  async save(payload){
    if(this.busy||this.data?.readonly)return;
    const scroll=this.preserveScroll();
    this.busy=true;
    try{this.data=await this._hass.callWS({type:"battery_buddy/save",...payload});this.error="";this.edit=null;this.catalogEdit=null;}
    catch(e){this.error=wsError(e).text;}
    finally{this.busy=false;this.render();this.restoreScroll(scroll);}
  }
  async saveSelection(){
    if(this.busy||this.loading||this.data?.readonly||!this.selectionDraft.size)return;
    const scroll=this.preserveScroll();
    const changes=Object.fromEntries(this.selectionDraft);
    const priorityExcluded=this.data.devices.filter(d=>d.priority&&changes[d.id]==="excluded"&&monitored(d));
    if(priorityExcluded.length&&!window.confirm("Exclude "+priorityExcluded.length+" priority device(s) from Battery Buddy monitoring? You can restore them later."))return;
    this.busy=true;this.render();
    try{
      this.data=await this._hass.callWS({type:"battery_buddy/selection",changes});
      this.selectionDraft.clear();this.error="";
    }catch(e){this.error=wsError(e).text;}
    finally{this.busy=false;this.render();this.restoreScroll(scroll);}
  }
  selectionValue(d){return this.selectionDraft.has(d.id)?this.selectionDraft.get(d.id):selectionStatus(d);}
  setSelected(d,value){
    if(this.busy)return;
    if(value===selectionStatus(d))this.selectionDraft.delete(d.id);else this.selectionDraft.set(d.id,value);
  }
  selectionRows(){
    const q=this.selectionQuery.trim().toLowerCase();
    return this.data.devices.filter(d=>{
      if(this.selectionFilter!=="all"&&selectionStatus(d)!==this.selectionFilter)return false;
      return !q||[d.name,d.area,d.zone,d.category,d.model,d.entity_id,...(d.readings||[]).map(r=>r.entity_id)].some(v=>String(v||"").toLowerCase().includes(q));
    }).sort((a,b)=>a.name.localeCompare(b.name));
  }
  selectionRow(d){
    const row=el("div","selection-row");
    const details=el("div","identity");
    details.append(el("strong","",d.name),el("div","muted",[d.area,d.category,d.model,d.priority?"Priority":""].filter(Boolean).join(" · ")),el("div","muted",[(d.entity_id||""),...(d.readings||[]).map(r=>r.entity_id).filter(id=>id!==d.entity_id)].filter(Boolean).join(" · ")));
    const state=select(SELECTION_STATES,this.selectionValue(d),v=>{
      this.setSelected(d,v);
      state.dataset.status=this.selectionValue(d);
      this.updateSelectionSummary();
      pending.textContent=this.selectionDraft.has(d.id)?"Pending save":"";
    });
    state.className="monitor-state";
    state.dataset.status=this.selectionValue(d);
    for(const option of state.options)option.dataset.status=option.value;
    state.disabled=this.busy;state.setAttribute("aria-label","Monitoring and visibility for "+d.name);
    const pending=el("span","muted",this.selectionDraft.has(d.id)?"Pending save":"");
    row.append(details,state,pending);return row;
  }
  updateSelectionSummary(){
    const count=this.shadowRoot.querySelector(".selection-count"),save=this.shadowRoot.querySelector(".selection-save");
    const tally={visible:0,hidden:0,excluded:0};
    for(const d of this.data.devices)tally[this.selectionValue(d)]++;
    if(count)count.textContent=tally.visible+" shown · "+tally.hidden+" hidden · "+tally.excluded+" not monitored · "+this.selectionDraft.size+" unsaved changes";
    if(save)save.disabled=this.busy||!this.selectionDraft.size;
    const discard=this.shadowRoot.querySelector(".selection-discard"),bulk=this.shadowRoot.querySelector(".selection-bulk");
    if(discard)discard.disabled=this.busy||!this.selectionDraft.size;
    if(bulk)bulk.disabled=this.busy||!this.selectionRows().length;
    this.getRootNode()?.host?.syncFloatingControls?.();
  }
  renderSelectionRows(){
    const list=this.shadowRoot.querySelector(".selection-list");if(!list)return;
    list.replaceChildren();
    const rows=this.selectionRows();
    for(const [status,label] of SELECTION_STATES){
      if(this.selectionFilter!=="all"&&this.selectionFilter!==status)continue;
      const section=el("section","selection-section");
      const members=rows.filter(d=>selectionStatus(d)===status);
      section.append(el("h3","selection-section-heading",label+" · "+members.length));
      if(!members.length)section.append(el("p","muted","No matching devices."));
      const groups=new Map();
      for(const d of members){
        const key=this.selectionGroup==="none"?"All devices":groupKey(d,this.selectionGroup);
        if(!groups.has(key))groups.set(key,[]);groups.get(key).push(d);
      }
      for(const [name,devices] of [...groups].sort((a,b)=>a[0].localeCompare(b[0]))){
        const grid=el("div","selection-grid");
        for(const d of devices)grid.append(this.selectionRow(d));
        if(this.selectionGroup==="none")section.append(grid);
        else{const subgroup=el("section","selection-subgroup");subgroup.append(el("h4","selection-heading",name+" · "+devices.length),grid);section.append(this.foldSection(subgroup,"selection:"+status+":"+this.selectionGroup+":"+name,true));}
      }
      list.append(this.foldSection(section,"selection-status:"+status,true));
    }
    this.updateSelectionSummary();
  }
  selectionPanel(root){
    root.append(el("p","muted","Choose whether each device is shown on Overview, hidden but still monitored, or not monitored. All new devices are shown by default. Devices move to their saved section after you save. Exclusion never disables a Home Assistant entity or deletes history."));
    const tools=el("div","controls"),search=input(this.selectionQuery,"search");search.placeholder="Search names, rooms or entity IDs";search.addEventListener("input",()=>{this.selectionQuery=search.value;this.renderSelectionRows();});
    tools.append(field("Search",search),field("Group / sort by",select([["category","Device type"],["area","Room / area"],["zone","Floor / zone"],["none","Name A–Z"]],this.selectionGroup,v=>{this.selectionGroup=v;this.savePreferences();this.renderSelectionRows();})),field("Show",select([["all","All discovered"],...SELECTION_STATES],this.selectionFilter,v=>{this.selectionFilter=v;this.renderSelectionRows();})));
    const actions=el("div","selection-actions");
    const bulk=select([["","Choose an action…"],["visible","Show all matching"],["hidden","Hide all matching"],["excluded","Exclude all matching"]],"",value=>{
      if(!value||this.busy)return;
      for(const d of this.selectionRows())this.setSelected(d,value);
      bulk.value="";
      this.renderSelectionRows();
    });
    bulk.className="selection-bulk";
    const commit=el("div","selection-commit");
    commit.append(button("Discard changes",()=>{if(this.busy)return;this.selectionDraft.clear();this.renderSelectionRows();},"selection-discard"),button("Save selection",()=>this.saveSelection(),"selection-save"));
    actions.append(field("Bulk actions for matching devices",bulk),el("p","muted selection-action-help","Bulk actions prepare changes for matching devices. Nothing is saved until you select Save selection."),commit);
    root.append(tools,el("p","selection-count"),actions,el("div","selection-list"));this.renderSelectionRows();
  }
  setFilter(value){
    this.filter=value;this.savePreferences();
    const control=this.shadowRoot.querySelector(".filter-select");
    if(control)control.value=value;
    for(const b of this.shadowRoot.querySelectorAll(".stat"))b.setAttribute("aria-pressed",String(b.dataset.filter===value));
    this.renderList();
  }
  foldSection(section,key,defaultOpen=true){
    const heading=section.firstElementChild;if(!heading)return section;
    const details=el("details",section.className+" fold-section"),summary=el("summary","fold-heading");
    summary.append(el("span","fold-title",heading.textContent));
    const body=el("div","fold-body");heading.remove();while(section.firstChild)body.append(section.firstChild);
    details.append(summary,body);details.open=this.foldState.get(key)??defaultOpen;
    let previous=details.open;details.addEventListener("toggle",()=>{if(details.open===previous)return;previous=details.open;this.foldState.set(key,previous);this.savePreferences();});return details;
  }
  displayControls(root){
    const tools=el("div","display-tools");
    const options=el("div","display-options");
    options.setAttribute("role","group");options.setAttribute("aria-label","Overview display");
    for(const [value,label] of [["normal","Normal view"],["compact","Compact view"]]){
      const b=button(label,()=>{this.display=value;this.savePreferences();for(const other of options.children)other.setAttribute("aria-pressed",String(other.dataset.display===value));this.renderList();},"display-button");
      b.dataset.display=value;b.setAttribute("aria-pressed",String(this.display===value));options.append(b);
    }
    const reset=button("↺ Reset",()=>this.resetPreferences(),"quiet-button reset-display");reset.title="Reset display preferences";reset.setAttribute("aria-label","Reset display preferences");tools.append(options,reset);root.append(tools);
  }
  more(d){this.dispatchEvent(new CustomEvent("hass-more-info",{detail:{entityId:d.entity_id},bubbles:true,composed:true}));}
  sortRows(rows){
    const name=(a,b)=>a.name.localeCompare(b.name);
    return rows.sort((a,b)=>{
      if(this.sort==="name")return name(a,b);
      if(this.sort==="level")return (a.level??101)-(b.level??101)||name(a,b);
      if(this.sort==="high")return (b.level??-1)-(a.level??-1)||name(a,b);
      if(this.sort==="type")return a.category.localeCompare(b.category)||name(a,b);
      return Number(needs(b))-Number(needs(a))||Number(attention(b))-Number(attention(a))||
        Number(b.favorite)-Number(a.favorite)||(order[a.status]??9)-(order[b.status]??9)||(a.level??101)-(b.level??101)||name(a,b);
    });
  }
  controls(root){
    const c=el("div","controls");
    const search=input(this.query,"search");search.placeholder="Search name, room, model…";
    search.addEventListener("input",()=>{this.query=search.value;this.renderList();});
    const filterControl=select([["all","All devices"],["attention","Needs attention"],["low","Low battery"],["critical","Critical"],["stale","Stale / unavailable"],["invalid","Invalid readings"],["favorite","Favorites"],...(this.mode==="manager"?[["hidden","Hidden from overview"]]:[])],this.filter,v=>this.setFilter(v));
    filterControl.className="filter-select";
    c.append(field("Group by",select(GROUPS,this.group,v=>{this.group=v;this.savePreferences();this.renderList();})),
      field("Sort",select([["priority","Priority / needs attention"],["level","Lowest battery first"],["high","Highest battery first"],["name","Name A–Z"],["type","Device type"]],this.sort,v=>{this.sort=v;this.savePreferences();this.renderList();})),
      field("Show",filterControl),
      field("Search",search));
    root.append(c);
  }
  selected(d){
    if(!monitored(d))return false;
    const q=this.query.toLowerCase();
    if(q&&![d.name,d.category,d.area,d.zone,d.model,d.battery_type,d.platform].some(v=>String(v||"").toLowerCase().includes(q)))return false;
    if(this.mode==="overview"&&d.hidden)return false;
    if(this.filter==="attention")return attention(d);
    if(this.filter==="critical")return d.status==="critical";
    if(this.filter==="low")return d.status==="low";
    if(this.filter==="stale")return d.stale||d.offline||d.missing;
    if(this.filter==="invalid")return d.invalid;
    if(this.filter==="favorite")return d.favorite;
    if(this.filter==="hidden")return d.hidden;
    return true;
  }
  updateGroupCounts(section,devices){
    const target=section.querySelector(".group-counts");if(!target)return;
    const low=devices.filter(d=>d.status==="low").length,critical=devices.filter(d=>d.status==="critical").length;
    target.replaceChildren(el("span","group-total",devices.length+" devices"),el("span",low?"group-low":"group-zero",low+" low"),el("span",critical?"group-critical":"group-zero",critical+" critical"));
  }
  renderList(){
    const list=this.shadowRoot.querySelector(".groups");if(!list||!this.data)return;
    this.layoutObserver?.disconnect();if(this.layoutFrame)cancelAnimationFrame(this.layoutFrame);this.layoutFrame=null;
    list.replaceChildren();
    const rows=this.sortRows(this.data.devices.filter(d=>this.selected(d)));
    if(!rows.length){list.append(el("p","muted","No matching devices."));return;}
    const groups=new Map();
    for(const d of rows){const k=groupKey(d,this.group);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(d);}
    for(const [name,ds] of groups){
      const section=el("section","group");
      section.append(el("h3","group-heading",name+" · "+ds.length));
      for(const d of ds)section.append(this.row(d));
      const folded=this.foldSection(section,"group:"+this.group+":"+name,true);
      if(["overview","manager"].includes(this.mode)){folded.dataset.groupName=name;const title=folded.querySelector(".fold-title");title.textContent=name;const counts=el("span","group-counts");title.append(counts);this.updateGroupCounts(folded,ds);}
      list.append(folded);
    }
    this.packGroups(list);
  }
  packGroups(list){
    // Small measured row spans let each column fill independently instead
    // of waiting for the tallest group in an ordinary CSS grid row.
    const sections=Array.from(list.children);
    if(typeof matchMedia==="function"&&matchMedia("(max-width: 480px)").matches){for(const section of sections)section.style.gridRowEnd="auto";return;}
    const pending=new Set();
    const measureAll=()=>{for(const section of sections)pending.add(section);schedule();};
    const schedule=()=>{if(this.layoutFrame)cancelAnimationFrame(this.layoutFrame);this.layoutFrame=requestAnimationFrame(()=>{this.layoutFrame=null;const measurements=[...pending].filter(s=>s.isConnected).map(s=>[s,Math.max(1,Math.ceil((s.getBoundingClientRect().height+12)/8))]);pending.clear();for(const [s,span] of measurements){const value="span "+span;if(s.style.gridRowEnd!==value)s.style.gridRowEnd=value;}});};
    measureAll();
    if(typeof ResizeObserver==="function"){
      this.layoutObserver=new ResizeObserver(entries=>{
        for(const entry of entries){
          if(entry.target===list){
            const width=entry.contentRect.width;
            if(width!==this.layoutWidth){this.layoutWidth=width;measureAll();}
          }else{pending.add(entry.target);schedule();}
        }
      });
      this.layoutWidth=list.getBoundingClientRect().width;
      this.layoutObserver.observe(list);
      for(const section of sections)this.layoutObserver.observe(section);
    }
  }
  toggleEditor(d,kind,owner,toggle){
    if(this.busy||this.data?.readonly)return;
    const key=kind==="catalog"?"catalogEdit":"edit";
    const wasOpen=this[key]===d.id;
    const scroller=this.scrollContainer();const top=toggle.getBoundingClientRect().top;
    // Close the previous editor without removing its device card or rebuilding the list.
    const old=this.shadowRoot.querySelector(".editor[data-inline-editor]");
    if(old){const previous=old._toggle;old.remove();if(previous){previous.setAttribute("aria-expanded","false");previous.replaceChildren(document.createTextNode(previous._closedLabel),chevron(false));}}
    this[key]=wasOpen?null:d.id;
    if(!wasOpen){
      const cancel=()=>this.toggleEditor(d,kind,owner,toggle);
      const editor=this.editor(d,cancel);editor.dataset.inlineEditor=kind;editor._toggle=toggle;
      if(kind==="catalog")owner.after(editor);else owner.append(editor);
      toggle.setAttribute("aria-expanded","true");toggle.replaceChildren(document.createTextNode(kind==="catalog"?d.name:"Close editor"),chevron(true));
    }
    // A previously open editor above the clicked one can shift it. Keep the
    // clicked button at the same vertical position, without moving focus.
    if(scroller){const shift=toggle.getBoundingClientRect().top-top;if(Number.isFinite(shift)&&Math.abs(shift)>1)scroller.scrollTop+=shift;}
  }
  row(d){
    const compact=this.mode==="overview"&&this.display==="compact";
    const item=el("article","device "+d.status.replace(/ /g,"-")+(compact?" compact":""));
    item.dataset.deviceId=d.id;
    const head=el("div","device-head");
    const left=el("div","identity");
    const n=button((d.favorite?"★ ":"")+d.name,()=>this.more(d),"name");
    left.append(n);
    if(!compact)left.append(el("div","muted",[d.area,d.category,batteryDescription(d)].join(" · ")));
    head.append(left,(compact||d.level===null)?batteryReading(d):el("strong","level",stateText(d)));item.append(head);
    if(!compact&&d.level!==null){const bar=el("div","bar");const fill=el("div","fill");fill.style.width=d.level+"%";bar.append(fill);item.append(bar);}
    const flags=el("div","flags");
    if(!compact){
      const status=el("span","flag status-label "+d.status.replace(/ /g,"-"),d.status.charAt(0).toUpperCase()+d.status.slice(1));
      flags.append(status);
    }
    if(d.priority&&!compact){const tag=el("span","flag priority-label","Priority");tag.title="Important device; attention items are prioritized in the default sort.";flags.append(tag);}
    if(!compact){
      if(d.invalid)flags.append(el("span","flag bad","Invalid reading"));
      if(d.missing)flags.append(el("span","flag bad","Missing battery reading"));
      if(d.offline)flags.append(el("span","flag bad","No available state"));
      else if(d.stale)flags.append(el("span","flag bad","Stale HA report"));
      if(d.hidden)flags.append(el("span","flag","Hidden"));
    }else if(d.invalid||d.missing||d.offline||d.stale){
      item.title=[d.invalid?"Invalid reading":"",d.missing?"Missing battery reading":"",d.offline?"No available state":"",d.stale?"Stale HA report":""].filter(Boolean).join(" · ");
      const mark=el("span","compact-warning","!");mark.setAttribute("aria-label",item.title);mark.title=item.title;head.insertBefore(mark,head.lastChild);
    }
    if(flags.childElementCount)item.append(flags);
    if(this.mode!=="overview"&&!this.data?.readonly){
      const detail=el("div","muted",[(d.manufacturer||"")+" "+(d.model||""),"Last HA report: "+date(d.last_report),(d.replacement_events?.at(-1)?.estimated?"Last estimated replacement: ":"Last recorded replacement: ")+date(d.replacement),
        d.average_life_days===null?"Longevity: not enough replacements":"Average life: "+Math.round(d.average_life_days)+" days ("+d.completed_cycles+" completed cycles)"].filter(v=>v.trim()).join(" · "));
      item.append(detail);
      if(d.trend)item.append(el("p","muted","Estimated "+d.trend.days_to_critical+" days to critical"+(d.trend.fast_drain?" · faster than usual drain":"")));
      item.append(el("p","muted","Report source: "+(d.heartbeat_source||"HA report")+" · Battery type source: "+d.battery_source+(d.report_cadence_hours!=null?" · Observed battery report interval ~"+d.report_cadence_hours+" h":"")));
      const actions=el("div","actions");
      if(this.mode==="manager"){
        actions.append(button(d.hidden?"Show on overview":"Hide from overview",()=>this.save({device:d.id,patch:{hidden:!d.hidden}})),
          button(d.favorite?"★ Favorited":"☆ Favorite",()=>this.save({device:d.id,patch:{favorite:!d.favorite}})));
      }
      const expanded=this.edit===d.id;
      const editButton=button(expanded?"Close editor":"Edit device",()=>this.toggleEditor(d,"manager",item,editButton),"edit-toggle");
      editButton._closedLabel="Edit device";
      editButton.setAttribute("aria-expanded",String(expanded));
      editButton.append(chevron(expanded));
      actions.append(editButton);
      item.append(actions);
      if(this.edit===d.id){const editor=this.editor(d,()=>this.toggleEditor(d,"manager",item,editButton));editor.dataset.inlineEditor="manager";editor._toggle=editButton;item.append(editor);}
    }
    return item;
  }
  editor(d,cancel=()=>{this.edit=null;this.renderList();}){
    const box=el("div","editor"),s=d.settings||{};
    const devices=this.data.devices;
    const cat=overridePicker("Device category override",s.category||"",d.suggested_category,devices.flatMap(x=>[x.category,x.suggested_category,x.settings?.category]));

    const zone=input(s.zone||"");zone.placeholder=d.zone;
    const type=overridePicker("Battery type override",s.battery_type||"",s.battery_type?"":(d.battery_type||"Unknown"),devices.flatMap(x=>[x.battery_type,x.settings?.battery_type]));
    const qty=input(s.quantity??"","number");qty.min=1;qty.max=100;qty.placeholder=d.quantity||"Unknown";
    const low=input(s.low??"","number"),crit=input(s.critical??"","number"),stale=input(s.stale_hours??"","number");
    low.min=crit.min=stale.min=0;low.max=crit.max=100;stale.max=8760;
    low.placeholder=this.data.defaults.low;crit.placeholder=this.data.defaults.critical;stale.placeholder=this.data.defaults.stale_hours;
    const priority=input("","checkbox");priority.checked=d.priority;
    const snoozeHours=input("","number");snoozeHours.min=1;snoozeHours.max=8760;snoozeHours.placeholder="Hours";
    const snoozeLevel=input(s.snooze_level??"","number");snoozeLevel.min=0;snoozeLevel.max=100;
    const nullable=x=>x.value===""?null:Number(x.value);
    box.append(cat.element,field("Zone override",zone),type.element,field("Quantity",qty),
      field("Low % (blank = global)",low),field("Critical % (blank = global)",crit),field("Stale hours (0 = disabled)",stale),field("Priority device",priority));
    box.append(field("Snooze battery warnings for hours",snoozeHours),field("Or until battery reaches %",snoozeLevel),el("p","muted",s.snooze_until?"Snoozed until "+date(s.snooze_until):s.snooze_level!=null?"Snoozed above "+s.snooze_level+"%":"Warnings not snoozed"));
    const actions=el("div","actions");
    actions.append(button("Save settings",()=>{const category=cat.value(),battery_type=type.value();if(category===null||battery_type===null)return;this.save({device:d.id,patch:{category,zone:zone.value,battery_type,quantity:nullable(qty),low:nullable(low),critical:nullable(crit),stale_hours:nullable(stale),priority:priority.checked}});}),
      button("Snooze by time",()=>{const hours=Number(snoozeHours.value);if(Number.isInteger(hours)&&hours>=1&&hours<=8760)this.save({device:d.id,patch:{snooze_until:new Date(Date.now()+hours*3600000).toISOString(),snooze_level:null}});}),
      button("Snooze by battery level",()=>{const level=Number(snoozeLevel.value);if(snoozeLevel.value!==""&&Number.isInteger(level)&&level>=0&&level<=100)this.save({device:d.id,patch:{snooze_level:level,snooze_until:null}});}),
      button("Clear snooze",()=>this.save({device:d.id,patch:{snooze_until:null,snooze_level:null}})),button("Cancel",cancel));box.append(actions);
    return box;
  }
  appearanceSettings(root){
    const panel=this.getRootNode()?.host;
    const current=()=>normalizeTheme(panel?.themePrefs);
    const box=el("section","settings appearance-settings");box.append(el("h3","group-heading","Appearance"));
    const controls=el("div","controls"),choices=Object.entries(THEMES).map(([id,t])=>[id,t.name]);
    const status=el("p","muted"),previews=el("div","theme-preview-grid");
    const renderPreview=()=>{
      const t=current(),active=themeTokens(t,panel?._hass);
      status.textContent="Currently using "+active.name+" · "+active.mode+" mode";
      previews.replaceChildren();
      for(const mode of ["light","dark"]){
        const [page,section,card,accent,text,line]=THEMES[t[mode]][mode];
        const preview=el("div","theme-preview");preview.style.background=page;preview.style.color=text;preview.style.borderColor=line;
        const heading=el("strong","",mode==="light"?"Light preview":"Dark preview");preview.append(heading,el("p","",THEMES[t[mode]].name));
        const group=el("div","theme-preview-group");group.style.background=section;group.style.borderColor=line;
        const label=el("strong","","Leak sensors · 2");label.style.color=accent;group.append(label);
        for(const [name,level] of [["Kitchen","13%"],["Water heater","100%"]]){
          const row=el("div","theme-preview-row");row.style.background=card;row.style.borderColor=line;
          const reading=el("strong","",level);reading.style.color=level==="13%"?(mode==="dark"?"#FFBD57":"#996000"):(mode==="dark"?"#75D78A":"#287F43");
          row.append(el("span","",name),reading);group.append(row);
        }
        preview.append(group);previews.append(preview);
      }
    };
    const change=(key,value)=>{if(panel?.setThemePreferences)panel.setThemePreferences({...current(),[key]:value});renderPreview();};
    const t=current(),light=select(choices,t.light,v=>change("light",v)),dark=select(choices,t.dark,v=>change("dark",v)),
      primary=select([["light","Light theme"],["dark","Dark theme"]],t.primary,v=>change("primary",v)),
      control=select([["ha","Follow Home Assistant"],["primary","Always use primary theme"]],t.control,v=>change("control",v));
    controls.append(field("Light theme",light),field("Dark theme",dark),field("Primary theme",primary),field("Appearance control",control));
    box.append(el("p","muted","Choose independent light and dark palettes. Follow Home Assistant to switch automatically, or always use your selected primary theme. Primary is also the fallback if HA has not reported its mode."),controls,status,previews,
      button("Restore default appearance",()=>{panel?.setThemePreferences(THEME_DEFAULTS);const t=current();light.value=t.light;dark.value=t.dark;primary.value=t.primary;control.value=t.control;renderPreview();},"quiet-button"),
      el("p","muted","Changes apply immediately to Battery Buddy only. Preferences are saved for this HA account in this browser; other devices can use their own appearance. Sand & Midnight is the default for both modes."));
    root.append(box);renderPreview();this.updateAppearanceStatus=renderPreview;
    root.append(el("p","muted version-footer","Battery Buddy "+VERSION));
  }
  globalSettings(root){
    const d=this.data.defaults,box=el("section","settings");
    box.append(el("h3","","Global thresholds"));
    const controls=el("div","controls"),low=input(d.low,"number"),crit=input(d.critical,"number"),stale=input(d.stale_hours,"number"),interval=input(d.reconcile_hours??24,"number");
    interval.min=1;interval.max=8760;interval.step=1;interval.required=true;
    low.min=crit.min=stale.min=0;low.max=crit.max=100;stale.max=8760;
    controls.append(field("Low %",low),field("Critical %",crit),field("Stale report hours (0 disables)",stale),field("Full check interval (hours)",interval));
    controls.append(button("Save defaults",()=>{if(!interval.reportValidity())return;this.save({defaults:{low:Number(low.value),critical:Number(crit.value),stale_hours:Number(stale.value),reconcile_hours:Number(interval.value)}});}));
    box.append(el("p","muted","Full reconciliation defaults to 24 hours; use whole hours (1–8760). 168 hours is seven days. Battery events are still monitored immediately. Time-based stale checks and scheduled summaries are evaluated during reconciliation."));
    box.append(controls,el("p","muted","Hidden devices stay in the inventory. Global thresholds apply unless overridden. Stale HA reports are advisory, not proof of a dead battery."));root.append(this.foldSection(box,"global-thresholds",false));
  }
  advancedSettings(root){
    const d=this.data.defaults,box=el("section","settings");box.append(el("h3","group-heading","Notifications and access"));
    const grid=el("div","controls"),controls={};
    for(const [key,label] of [["notify_critical","Critical battery warnings"],["notify_low","Low battery warnings"],["notify_stale","Unresponsive device warnings"],["allow_viewers","Allow read-only non-admin Overview"],["battery_notes","Use Battery Notes metadata if installed"]]){const x=input("","checkbox");x.checked=!!d[key];controls[key]=x;grid.append(field(label,x));}
    const hours={};for(const [key,label,min] of [["notify_hours","Repeat warning hours",1],["priority_hours","Priority warning hours",1],["digest_hours","Maintenance summary hours (0 = off)",0],["stale_mqtt","MQTT stale hours (0 = global)",0],["stale_zha","ZHA stale hours (0 = global)",0],["stale_zwave_js","Z-Wave stale hours (0 = global)",0],["stale_hue","Hue stale hours (0 = global)",0],["stale_mobile_app","Mobile app stale hours (0 = global)",0]]){const x=input(d[key],"number");x.min=min;x.max=8760;hours[key]=x;grid.append(field(label,x));}
    box.append(grid,button("Save notification and access settings",()=>this.save({defaults:{...Object.fromEntries(Object.entries(controls).map(([k,x])=>[k,x.checked])),...Object.fromEntries(Object.entries(hours).map(([k,x])=>[k,Number(x.value)]))}})),el("p","muted","Notifications are opt-in Home Assistant persistent notifications and battery_buddy_alert events for your own automations. Hidden devices remain monitored; excluded devices do not alert. Read-only viewers see only permitted Overview devices."));root.append(this.foldSection(box,"notifications-access",false));
  }
  analytics(root){
    const rows=this.data.devices.filter(monitored),box=el("section","settings");box.append(el("h3","group-heading","Battery history and estimated remaining life"),el("p","muted","History begins after this update. Forecasts require at least five observed days over 14 days and a meaningful discharge trend. Days to critical are estimates, not guarantees."));
    const choices=rows.filter(d=>d.history_points>0).sort((a,b)=>a.name.localeCompare(b.name));
    if(!choices.length)box.append(el("p","muted","No history collected yet."));
    else{const selected=choices.some(d=>d.id===this.historyDevice)?this.historyDevice:choices[0].id;this.historyDevice=selected;box.append(field("Device",select(choices.map(d=>[d.id,d.name]),selected,v=>{this.historyDevice=v;this.historyData=null;this.loadHistory();})),button(this.historyLoading?"Loading…":"Load / refresh graph",()=>this.loadHistory()));
      const row=rows.find(d=>d.id===selected);if(row?.trend)box.append(el("p","","Estimated "+row.trend.days_to_critical+" days to critical · "+row.trend.rate+" percentage points/day · "+row.trend.observed_days+" days observed"+(row.trend.fast_drain?" · abnormal drain":"")));else box.append(el("p","muted","Insufficient reliable discharge data for a forecast."));
      if(this.historyData?.id===selected){const points=this.historyData.points;const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 640 220");svg.setAttribute("role","img");svg.setAttribute("aria-label","Historical battery level graph");svg.style.width="100%";const make=(tag,attrs,txt)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(txt)n.textContent=txt;svg.append(n);};for(const v of [0,25,50,75,100]){const y=190-v*1.6;make("line",{x1:40,x2:620,y1:y,y2:y,stroke:"currentColor",opacity:".18"});make("text",{x:4,y:y+4,fill:"currentColor","font-size":12},v+"%");}if(points.length){const first=Date.parse(points[0].last_at),span=Math.max(1,Date.parse(points.at(-1).last_at)-first);const xy=p=>[40+580*(Date.parse(p.last_at)-first)/span,190-p.last*1.6];make("polyline",{points:points.map(p=>xy(p).join(",")).join(" "),fill:"none",stroke:"#399c60","stroke-width":2});for(const p of points.slice(-168)){const [x,y]=xy(p);make("circle",{cx:x,cy:y,r:2,fill:"#399c60"});}make("text",{x:40,y:210,fill:"currentColor","font-size":12},new Date(first).toLocaleDateString());make("text",{x:620,y:210,fill:"currentColor","font-size":12,"text-anchor":"end"},new Date(points.at(-1).last_at).toLocaleDateString());}box.append(svg,el("p","muted",points.length+" stored points · older samples are consolidated; replacement events remain separate."));}}
    root.append(this.foldSection(box,"analytics-history",true));const drain=el("section","settings");drain.append(el("h3","group-heading","Unusually fast drain"));const fast=rows.filter(d=>d.trend?.fast_drain);if(!fast.length)drain.append(el("p","muted","No abnormal drain detected from sufficient history."));for(const d of fast)drain.append(el("p","",d.name+" · "+d.trend.rate+" points/day"));root.append(this.foldSection(drain,"analytics-drain",true));
    const peers=el("section","settings");peers.append(el("h3","group-heading","Compare similar devices"));const models=new Map();for(const d of rows.filter(d=>d.completed_cycles>0&&d.model)){const key=[d.manufacturer,d.model,d.battery_type].join(" · ");if(!models.has(key))models.set(key,[]);models.get(key).push(d);}let count=0;for(const [key,devices] of models){if(devices.length<2)continue;count++;const details=el("details","catalog-type");details.append(el("summary","",key));for(const d of devices)details.append(el("p","",d.name+" · "+Math.round(d.average_life_days)+" days average · "+d.completed_cycles+" intervals"));peers.append(details);}if(!count)peers.append(el("p","muted","At least two devices of the same model and battery type need completed replacement intervals."));root.append(this.foldSection(peers,"analytics-peers",false));
  }
  async loadHistory(){if(this.historyLoading||!this.historyDevice||this.data?.readonly)return;this.historyLoading=true;const id=this.historyDevice;try{const points=await this._hass.callWS({type:"battery_buddy/history",device:id});this.historyData={id,points};this.error="";}catch(e){this.error=wsError(e).text;}finally{this.historyLoading=false;if(this.isConnected)this.render();}}
  diagnosticsPanel(root){const d=this.data.diagnostics||{},box=el("section","settings");box.append(el("h3","group-heading","Performance diagnostics"));const grid=el("div","summary diagnostics-summary");for(const [label,value] of [["Discovered devices",d.devices],["Inventory cache hits",d.cache_hits],["Index rebuilds",d.index_rebuilds],["Last inventory build (ms)",d.index_ms],["Last row processing (ms)",d.last_snapshot_ms],["Last monitor pass (ms)",d.last_monitor_ms],["Stored history points",d.history_points],["Last saved telemetry (KiB)",Math.round((d.storage_bytes||0)/1024)],["Monitor passes",d.scans],["Background errors",d.monitor_errors||0],["Full check interval (h)",d.reconcile_hours??24],["Last full render (ms)",Math.round(FRONTEND_METRICS.renderMs)],["Unchanged refreshes skipped",FRONTEND_METRICS.skippedRefreshes],["Individual rows patched",FRONTEND_METRICS.changedRows]]){const stat=el("div","stat");stat.append(el("strong","",value??"—"),el("span","",label));grid.append(stat);}box.append(grid,el("p","muted","Monitoring: "+(d.monitoring||"unknown")+" · Metrics are local observations, not benchmark guarantees."),el("p","muted","Last full check: "+(d.last_reconciliation?date(d.last_reconciliation):"Not yet completed since startup")));root.append(this.foldSection(box,"diagnostics-metrics",true));}
  maintenance(root){
    const rows=this.data.devices.filter(monitored);
    const events=rows.flatMap(d=>(d.replacement_events||[]).map(event=>({...event,device:d}))).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
    const month=new Date();month.setDate(1);month.setHours(0,0,0,0);
    const recentCount=events.filter(e=>e.estimated&&Date.parse(e.at)>=month.getTime()).length;
    const types=new Set(rows.map(d=>d.battery_type).filter(Boolean));
    const due=rows.filter(replacementDue);
    const summary=el("div","summary maintenance-summary");
    for(const [label,value] of [["Devices needing attention",rows.filter(attention).length],["Known battery types",types.size],["Devices due for replacement",due.length],["Estimated replacements this month",recentCount]]){
      const stat=el("div","stat maintenance-stat");stat.dataset.metric=label==="Devices needing attention"?"attention":label==="Devices due for replacement"?"due":"info";stat.append(el("strong","",value),el("span","",label));summary.append(stat);
    }
    const overview=el("section","settings maintenance-metrics");overview.append(el("h3","","Maintenance summary"),summary);root.append(this.foldSection(overview,"maintenance-summary",true));
    this.catalog(root);
    const history=el("section","settings");history.append(el("h3","group-heading","Recently detected replacements"));
    history.append(el("p","muted","Automatic detection follows relevant battery reports and performs a configurable full reconciliation (24 hours by default), even when this panel is closed. Estimates are based on battery reports, not proof of a physical replacement."));
    history.append(el("p","muted",rows.filter(d=>d.auto_replacement_eligible).length+" of "+rows.length+" monitored devices are eligible for automatic detection. Known replaceable battery type and one numeric battery sensor are required. Rechargeable devices, ambiguous sensors and unknown types are skipped."));
    if(!events.length)history.append(el("p","muted","No replacements recorded yet. Battery Buddy will add estimates after it observes and confirms a qualifying increase."));
    for(const event of events.slice(0,20)){
      const row=el("div","history-row"),identity=el("div","identity");
      identity.append(el("strong","",event.device.name),el("div","muted",[event.estimated?"Estimated replacement":"Previously recorded replacement",date(event.at),event.estimated?event.before+"% → "+event.after+"%":"",event.device.battery_type||"Unknown type"].filter(Boolean).join(" · ")));
      row.append(identity);
      if(event.estimated){
        const dismiss=button("Dismiss estimate",()=>{if(window.confirm("Remove this estimated replacement for "+event.device.name+"?"))this.save({device:event.device.id,dismiss_estimate:event.at});});
        dismiss.disabled=this.busy;row.append(dismiss);
      }
      history.append(row);
    }
    if(events.length>20)history.append(el("p","muted","Showing the most recent 20 of "+events.length+" recorded events. Earlier events are retained for longevity calculations."));
    root.append(this.foldSection(history,"maintenance-history",events.length>0));
    const longevity=el("section","settings");longevity.append(el("h3","group-heading","Battery longevity"));
    longevity.append(el("p","muted","Average observed time between recorded replacements. At least two events per device are needed. Estimates and older manual records are included; not a prediction of remaining life."));
    const completed=rows.filter(d=>d.completed_cycles>0&&Number.isFinite(d.average_life_days));
    if(!completed.length)longevity.append(el("p","muted","Not enough replacement history yet. The first complete interval becomes available after two recorded events for the same device."));
    else{
      const byType=new Map();
      for(const d of completed){
        const key=d.battery_type||"Unknown type";
        const type=byType.get(key)||{days:0,cycles:0,devices:[]};
        type.days+=d.average_life_days*d.completed_cycles;type.cycles+=d.completed_cycles;type.devices.push(d);byType.set(key,type);
      }
      for(const [type,entry] of [...byType].sort((a,b)=>a[0].localeCompare(b[0]))){
        const details=el("details","catalog-type"),heading=el("summary");
        heading.append(el("strong","",type),el("span","muted",Math.round(entry.days/entry.cycles)+" days average · "+entry.cycles+" completed intervals · "+entry.devices.length+" devices"));
        details.append(heading);
        for(const d of entry.devices.sort((a,b)=>a.name.localeCompare(b.name))){
          const row=el("div","history-row");row.append(el("strong","",d.name),el("span","muted",Math.round(d.average_life_days)+" days · "+d.completed_cycles+" intervals"));details.append(row);
        }
        longevity.append(details);
      }
      longevity.append(el("p","muted","Grouped by the device's current battery type; historical battery chemistry is not inferred."));
    }
    root.append(this.foldSection(longevity,"maintenance-longevity",completed.length>0));
  }
  catalog(root){
    const box=el("section","settings catalog");box.append(el("h3","","Battery types used in your home"));
    const types=new Map();
    // Includes all monitored devices, independently of filters/overview visibility.
    for(const d of this.data.devices.filter(monitored)){
      const key=d.battery_type||"Unknown battery type";
      if(!types.has(key))types.set(key,[]);
      types.get(key).push(d);
    }
    const actions=el("div","actions catalog-actions");
    const entries=[];
    actions.append(button("Expand all devices",()=>{for(const entry of entries){entry.open=true;this.catalogOpen.add(entry.dataset.type);}}),
      button("Collapse all",()=>{for(const entry of entries){entry.open=false;this.catalogOpen.delete(entry.dataset.type);}}));
    box.append(el("p","muted","Complete reference for monitored devices, including hidden and healthy ones. Replacement totals use configured low/critical thresholds; missing or invalid readings alone do not count. Identified rechargeable devices are excluded from replacement totals; recharge them as needed."),actions);
    for(const [type,devices] of [...types].sort((a,b)=>a[0]==="Unknown battery type"?1:b[0]==="Unknown battery type"?-1:a[0].localeCompare(b[0]))){
      const known=devices.reduce((sum,d)=>sum+(d.quantity||0),0),unknown=devices.filter(d=>!d.quantity).length;
      const due=replacementSummary(devices);
      const dueLabel=type==="Unknown battery type"?due.devices+" devices due · battery type unknown":due.cells+" cells to replace"+(due.uncertain?" + "+due.uncertain+" devices with unknown quantity":"")+" · "+due.devices+" devices due";
      const details=el("details","catalog-type");details.dataset.type=type;details.open=this.catalogOpen.has(type);
      const summary=el("summary");
      summary.append(el("strong","",type),el("span","muted",devices.length+" devices"+(type==="Unknown battery type"?"": " · "+known+" known cells"+(unknown?" · "+unknown+" quantity unknown":""))));
      summary.append(el("span","replacement-count"+(due.devices?" replacement-due":""),dueLabel));
      details.append(summary);
      for(const d of devices.slice().sort((a,b)=>a.name.localeCompare(b.name))){
        const row=el("div","catalog-device"),identity=el("div","identity");
        const expanded=this.catalogEdit===d.id;
        const editName=button(d.name,()=>{this.catalogOpen.add(type);this.toggleEditor(d,"catalog",row,editName);},"name catalog-edit-toggle");
        editName._closedLabel=d.name;
        editName.setAttribute("aria-expanded",String(expanded));editName.append(chevron(expanded));
        identity.append(editName,el("div","muted",[d.area,[d.manufacturer,d.model].filter(Boolean).join(" "),d.hidden?"Hidden from overview":""].filter(Boolean).join(" · ")));
        const right=el("div","catalog-reading");right.append(el("strong","",batteryDescription(d)),batteryReading(d));
        row.classList.add(d.status.replace(/ /g,"-"));row.append(identity,right);details.append(row);
        if(this.catalogEdit===d.id){const editor=this.editor(d,()=>this.toggleEditor(d,"catalog",row,editName));editor.dataset.inlineEditor="catalog";editor._toggle=editName;details.append(editor);}
      }
      details.addEventListener("toggle",()=>{if(details.open)this.catalogOpen.add(type);else this.catalogOpen.delete(type);});
      entries.push(details);box.append(details);
    }
    box.append(el("p","muted","Click any device name to edit its battery type and quantity directly. Unknown types are never guessed."));root.append(this.foldSection(box,"maintenance-catalog",true));
  }
  userGuide(root){
    const intro=el("section","guide-intro");
    intro.append(el("h3","","Your battery management handbook"),el("p","","Find batteries that need attention, keep your device list tidy, and track estimated replacements without changing Home Assistant devices."));
    root.append(intro);
    const grid=el("div","guide-grid");
    const block=(title,items)=>{
      const section=el("section","guide-section");
      section.append(el("h3","group-heading",title));
      const list=el("dl","guide-list");
      for(const [label,description] of items){list.append(el("dt","",label),el("dd","",description));}
      section.append(list);grid.append(section);
    };
    block("1 · Overview",[
      ["Normal / Compact","Normal shows the battery bar, details and status tags. Compact shows the name, battery icon and percentage in a tighter row."],
      ["Summary buttons","Click Devices, Critical, Low, Stale / missing, Invalid or Favorites to filter the list. The selected button uses the theme accent. Show provides additional filters."],
      ["Group, sort and search","Group by device type, room, floor/zone, battery type, integration or all devices. Sort by attention, battery level, name or device type. Search narrows the current list."],
      ["★ Favorites","Mark a device as a favorite in Device Manager. Its name gains a star. Click Favorites at the top or choose Show → Favorites to see just those devices. Favorites also move ahead of other devices of the same attention/priority class in the default sort. They remain in their original groups."],
      ["Device details","Click a device name in the Overview or Device Manager to open its Home Assistant entity details."]
    ]);
    block("2 · Understand battery labels",[
      ["Critical","At or below the configured critical threshold (default 10%), or a binary low-battery warning is on. Red outline and tint indicate urgent attention; replace or recharge as appropriate."],
      ["Low","Above critical but at or below the configured low threshold (default 25%). Plan replacement or charging."],
      ["Normal","Valid numeric reading above the low threshold, with no higher-priority battery status. Check separate stale or other warning labels too."],
      ["Priority","An important device, such as a lock, leak sensor or smoke/CO detector. This is independent of battery health: Normal + Priority is healthy but important; Low + Priority needs attention sooner. Priority devices needing attention are sorted first by default. Edit this designation in Device Manager."],
      ["OK / No warning","A current binary low-battery sensor is off. The green check mark means no reported low-battery warning; it does not establish a battery percentage, guarantee a full battery, or verify that the device itself works. A reported low-battery warning remains critical. Stale or unavailable warning-only readings are not shown as OK."],
      ["Invalid / unavailable / unknown","Invalid means a malformed or out-of-range reading; unavailable/unknown means battery data is missing or cannot be interpreted. Inspect the device before assuming the battery is dead."],
      ["Missing / stale / no available state","Missing means at least one battery reading is unknown/unavailable. Stale means HA has not reported an available state within the configured interval (default 168 hours). No available state means no usable report was found. These are diagnostic clues, not proof of a dead battery."]
    ]);
    block("3 · Device Manager",[
      ["Edit device / Close editor","Click once to open the inline settings, and again to close. The chevron indicates the state. Save settings applies changes; Cancel or closing discards unsaved edits."],
      ["Device category and zone","Choose Automatic, an existing category, or Add new… to enter a custom category. Matching existing names ignores capitalization and extra spaces when adding a new value. Override zone grouping if needed."],
      ["Battery type and quantity","Choose Automatic, a battery type already used by a discovered device, or Add new… to enter a confirmed type. Set the number of cells separately. Unknown types remain unknown until confirmed."],
      ["Thresholds and priority","Global defaults apply unless overridden for a device. Critical cannot exceed low. A stale interval of zero disables that age check."],
      ["Favorite / Hide from Overview","Favorite adds the star and Favorites filter. Hide from Overview removes the device from Overview while retaining it in Maintenance and Device Manager."]
    ]);
    block("4 · Maintenance",[
      ["Battery catalog","Expand each battery type, or expand all, to see monitored devices, known cell quantities, and the number due for replacement. Hidden devices are included; unmonitored ones are excluded."],
      ["Edit directly","Click a device name in the catalog to open its editor; click again or Cancel to close. Assign confirmed types and quantities under Unknown battery type."],
      ["Replacement totals","Low and critical monitored devices count toward totals, except identified rechargeable devices. Known quantities are summed; unknown quantities are identified separately. Missing or invalid readings alone do not count. Recharge rechargeable devices as appropriate."],
      ["Automatic replacement estimates","A valid reading of 25% or less followed by a reading of at least 90% and a rise of at least 50 points is a candidate. A separate high report at least one minute later must confirm it within 14 days. Detection runs on relevant HA battery reports plus periodic reconciliation; no manual logging is needed."],
      ["Detection eligibility","Monitored devices with known replaceable cell types and exactly one numeric battery sensor are eligible. Rechargeable devices, unknown types and binary-only devices are skipped. Invalid or unavailable samples reset the baseline. Valid low baselines persist across restarts; only fresh post-start reports can establish or confirm a candidate. Brief or offline transitions may be missed."],
      ["Recent estimates","View the recent history, including legacy manual records. Use Dismiss estimate only if an automatic estimate was incorrect; it removes that estimate from history and averages."],
      ["Longevity","Average observed life is based on recorded or estimated replacement intervals, not a prediction. Two events establish the first completed interval. The summary groups completed intervals by the current battery type."],
      ["Needs attention","Use the Overview or Device Manager filters to investigate individual device problems. Maintenance is focused on the battery catalog, recent estimates and longevity, without repeating the device listing."]
    ]);
    block("5 · Device Selection",[
      ["Green · Monitored / shown","Included in Overview, Device Manager and Maintenance."],
      ["Amber · Monitored / hidden","Omitted from Overview but still included in Device Manager and Maintenance."],
      ["Red · Not monitored","Omitted from all active monitoring lists and maintenance totals. Settings and replacement history are retained."],
      ["Search and group","Find names or entity IDs and group by device type, room, floor/zone or name. Bulk actions affect matching rows."],
      ["Save selection","Changes are staged until saved, then devices move to the appropriate section. Discard changes cancels pending edits. Excluding priority devices asks for confirmation."],
      ["Automatic discovery","New devices default to monitored and shown. No selection action disables a Home Assistant entity or automation."]
    ]);
    block("6 · Updates and troubleshooting",[
      ["Refresh","Battery Buddy refreshes about once a minute while visible and idle. Background monitoring reacts to reports and also reconciles at the interval set in Global thresholds (24 hours by default). Refresh manually when not editing. Open editors and unsaved selection changes pause automatic refresh."],
      ["Discovery and readings","Battery Buddy uses HA battery-class entities grouped by device ID. Separate registry devices or unusual reporting may need manual classification or exclusion."],
      ["Updates","Use Marketplace → Battery Buddy → Update; restart Home Assistant Core if prompted. Regular releases do not require enabling Pre-release. Refresh repository information if necessary. Stored device preferences and replacement history are kept."],
      ["Access","Administrators can opt into read-only Overview for non-admin users and enable persistent notifications, reminder intervals and maintenance summaries in Device Manager. Battery alerts can be snoozed by time or battery level; unresponsive alerts remain independent. No device-control commands are sent."]
    ]);
    block("7 · Analytics and performance",[["History","Select a device and load its discharge graph. Recent meaningful changes are retained and older readings consolidated."],["Forecast","Estimated time to critical requires sufficient discharge history. Fast drain flags compare recent and earlier rates."],["Similar devices","Compare completed replacement intervals by manufacturer, model and battery type."],["Preferences","Normal/Compact, grouping, sort and filter preferences persist for your account on this browser; reset them from Overview."],["Diagnostics","Review real cache, processing and storage metrics. Background monitoring continues while the page is hidden, but browser refresh pauses."]]);
    block("8 · Navigation and layout",[["Navigation","Use the pinned Navigate to dropdown to switch directly between available pages. The Back to top arrow appears after scrolling stops. Device Selection offers a floating Save selection button after the main save control scrolls out of view. Appearance contains the theme engine."],["Collapsible sections","Tap a group or section heading to expand or collapse it, including battery status, Device Selection groups and the Maintenance catalog. Overview groups start open; less frequently used settings can start closed. Your choices are retained per account and browser."],["Display","Normal and Compact modes are unchanged. The small Reset control restores display and section preferences. Choose separate light and dark palettes in Appearance; follow Home Assistant or always use your primary theme. Preferences are per account and browser."]]);
    root.append(grid,el("p","muted version-footer","Battery Buddy "+VERSION+" · User Guide"));
  }
  render(){
    if(!this.shadowRoot)return;
    const renderStarted=performance.now();
    const root=this.shadowRoot;this.layoutObserver?.disconnect();if(this.layoutFrame)cancelAnimationFrame(this.layoutFrame);this.layoutFrame=null;root.replaceChildren();
    const css=el("style");css.textContent=`
      :host{display:block;color:var(--primary-text-color)}
      ha-card{display:block;padding:16px;box-sizing:border-box}
      h2,h3,p{margin:0 0 10px} h2{font-size:1.35rem}h3{font-size:1rem}
      .header,.device-head,.actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
      .header{justify-content:space-between;margin-bottom:12px}
      .controls,.editor{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,155px),1fr));gap:10px;margin:12px 0;align-items:end}
      .field{display:grid;gap:5px;min-width:0;font-size:.83rem;color:var(--secondary-text-color)}.override-picker{display:grid;gap:8px;min-width:0;align-self:start}.override-picker .field[hidden]{display:none}.override-picker select,.override-picker input{width:100%;min-width:0;box-sizing:border-box}
      input,select,button{font:inherit;color:var(--primary-text-color);background:var(--card-background-color,var(--ha-card-background));border:1px solid var(--divider-color);border-radius:8px;padding:9px;min-height:40px;box-sizing:border-box}
      button{cursor:pointer;color:var(--primary-color);font-weight:500}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--primary-color)}
      input,select{width:100%;min-width:0}input[type=checkbox]{width:20px;min-height:20px}
      .summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(95px,1fr));gap:8px;margin:10px 0}
      .stat{padding:10px;border-radius:10px;border:1px solid var(--divider-color);display:grid;gap:4px;text-align:center}.stat strong{font-size:1.4rem}
      .maintenance-stat{color:var(--primary-text-color)}.maintenance-stat span{font-size:.85rem;color:var(--secondary-text-color)}.history-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;border-top:1px solid var(--divider-color);padding:10px 0}.history-row button{font-size:.8rem;min-height:34px}.history-row .identity{min-width:180px}
      .stat[aria-pressed=true],.display-button[aria-pressed=true]{border-color:var(--primary-color);color:var(--primary-color);font-weight:600;background:color-mix(in srgb,var(--primary-color) 9%,var(--card-background-color,var(--ha-card-background)));box-shadow:inset 0 0 0 1px var(--primary-color)}
      .display-tools{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:8px 0 12px}.display-options{display:flex;gap:6px;flex-wrap:wrap}.display-button{min-height:40px;padding:8px 14px}
      .groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));grid-auto-rows:8px;grid-auto-flow:row dense;align-items:start;column-gap:12px;row-gap:0;margin-top:12px}
      .groups>.muted{grid-column:1/-1;grid-row:span 5}
      .group{align-self:start;box-sizing:border-box}
      .reading.binary-ok{color:var(--success-color,#299764)}.reading.binary-warning{color:var(--error-color,#dc4444)}.reading.binary-unknown{color:var(--secondary-text-color)}.reading[class*="binary-"] .level{color:inherit}
      .reading{display:inline-flex;align-items:center;justify-content:flex-end;gap:5px;color:var(--meter,var(--secondary-text-color));flex:0 0 auto;max-width:50%;white-space:nowrap}
      .battery-icon{width:28px;height:16px;flex:none}
      .compact .name{font-size:.86rem;min-height:26px;line-height:1.25}.compact .level{font-size:.86rem}.compact .battery-icon{width:22px;height:13px}.compact .device-head{flex-wrap:nowrap;gap:5px}.compact-warning{color:var(--warning-color,#c78b12);font-weight:700;font-size:.8rem}.compact .reading{gap:3px}
      .device.critical,.catalog-device.critical{border:1px solid var(--error-color,#dc4444);border-radius:9px;padding:8px;margin:5px 0;background:rgba(220,68,68,.09);background:color-mix(in srgb,var(--error-color,#dc4444) 10%,transparent)}
      .device.critical:last-child{border:1px solid var(--error-color,#dc4444)}
      .critical .level{font-weight:750}
      .catalog-actions{margin-bottom:12px}.catalog-type{border:1px solid var(--divider-color);border-radius:8px;margin:6px 0;padding:8px 10px}
      .catalog-type summary{cursor:pointer;padding:4px 0;line-height:1.6}.catalog-type summary .muted{margin-inline-start:12px}
      .catalog-device{display:flex;gap:12px;align-items:center;justify-content:space-between;padding:8px 0;border-top:1px solid var(--divider-color);--meter:var(--success-color,#299764)}
      .catalog-reading{display:flex;flex-direction:column;align-items:flex-end;gap:4px;font-size:.83rem;text-align:right;min-width:0;max-width:48%;overflow-wrap:anywhere}
      .replacement-count{display:inline-block;margin-inline-start:12px;font-size:.83rem;color:var(--secondary-text-color)}.replacement-due{font-weight:600;color:var(--warning-color,#c78b12)}
      .selection-list{display:grid;gap:16px;margin:16px 0}.selection-section{border:1px solid var(--divider-color);border-radius:10px;padding:12px;min-width:0}.selection-heading,.group-heading{font-size:1.15rem;font-weight:750;color:var(--primary-color);line-height:1.35;margin:18px 0 10px;padding:0 0 6px;border-bottom:1px solid var(--divider-color)}.group>.group-heading{margin:0 0 8px}.selection-section-heading{font-size:1.25rem;font-weight:750;line-height:1.4;margin:0 0 12px}.selection-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:8px}.selection-row{display:grid;gap:8px;padding:10px;border:1px solid var(--divider-color);border-radius:8px;min-width:0}.selection-row strong{overflow-wrap:anywhere}.selection-row select{font-size:.85rem}
      .monitor-state[data-status=visible],.monitor-state option[data-status=visible]{--monitor-color:var(--success-color,#299764)}
      .monitor-state[data-status=hidden],.monitor-state option[data-status=hidden]{--monitor-color:var(--warning-color,#c78b12)}
      .monitor-state[data-status=excluded],.monitor-state option[data-status=excluded]{--monitor-color:var(--error-color,#dc4444)}
      .selection-row .monitor-state{color:var(--monitor-color);border-color:var(--monitor-color);font-weight:600;background:color-mix(in srgb,var(--monitor-color) 8%,var(--card-background-color,var(--ha-card-background)))}
      .monitor-state option{color:var(--monitor-color);background:var(--card-background-color,var(--ha-card-background))}.selection-row>span:empty{display:none}.selection-count{margin:8px 0}.selection-save:disabled,.selection-discard:disabled,.selection-bulk:disabled{opacity:.5;cursor:default}.selection-actions{display:grid;gap:8px;margin:10px 0 16px;padding:10px;border:1px solid var(--bb-line);border-radius:10px;background:var(--bb-section)}.selection-actions .field{min-width:0}.selection-bulk{width:100%;box-sizing:border-box}.selection-action-help{margin:0;font-size:.8rem;line-height:1.35}.selection-commit{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.selection-commit button{min-width:0;min-height:40px;white-space:normal;overflow-wrap:anywhere}.selection-commit .selection-save:not(:disabled){background:var(--primary-color);color:var(--bb-palette-base,var(--card-background-color));border-color:var(--primary-color)}
      .catalog-reading .reading{max-width:none}.catalog-reading .level{font-size:.9rem}
      .group,.settings{border:1px solid var(--divider-color);border-radius:12px;padding:12px;min-width:0}.settings{margin:12px 0}
      .device{padding:10px 0;border-bottom:1px solid var(--divider-color);--meter:var(--success-color,#299764)}.device:last-child{border:0}.device.compact{padding:2px 0}.device.compact.critical{padding:2px 5px;margin:2px 0}
      .critical,.invalid{--meter:var(--error-color,#dc4444)}.low{--meter:var(--warning-color,#c78b12)}.unavailable,.unknown,.no-warning{--meter:var(--secondary-text-color)}
      .identity{flex:1;min-width:0}.name{border:0;background:transparent;box-shadow:none;border-radius:0;padding:0;min-height:30px;max-width:100%;overflow-wrap:anywhere;text-align:left;font-weight:600;color:var(--primary-text-color)}
      .level{color:var(--meter);font-size:1.12rem;white-space:nowrap}.muted{color:var(--secondary-text-color);font-size:.82rem;overflow-wrap:anywhere}
      .bar{height:6px;background:var(--divider-color);border-radius:6px;margin-top:8px;overflow:hidden}.fill{height:100%;background:var(--meter)}
      .flags{display:flex;gap:5px;flex-wrap:wrap;margin:7px 0}.flag{font-size:.73rem;border:1px solid var(--divider-color);padding:2px 6px;border-radius:6px}.bad,.error{color:var(--error-color,#dc4444)}
      .edit-toggle,.catalog-edit-toggle{display:inline-flex;align-items:center;gap:8px}.edit-chevron{width:8px;height:8px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);margin:0 3px 4px;flex:none}.edit-chevron.expanded{transform:rotate(225deg);margin-bottom:-3px}
      .status-label.critical,.status-label.invalid{color:var(--error-color,#dc4444)}.status-label.low{color:var(--warning-color,#c78b12)}.status-label.normal{color:var(--success-color,#299764)}.priority-label{color:var(--primary-color)}
      .guide-intro{margin-bottom:18px;max-width:900px}.guide-intro h3{font-size:1.3rem}.guide-intro p{line-height:1.6;color:var(--secondary-text-color)}.guide-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:14px;align-items:start;margin-bottom:18px}.guide-section{border:1px solid var(--divider-color);border-radius:12px;padding:16px;min-width:0}.guide-section .group-heading{margin-top:0}.guide-list{margin:0}.guide-list dt{font-weight:700;margin:12px 0 4px;line-height:1.4}.guide-list dd{margin:0 0 12px;color:var(--secondary-text-color);line-height:1.55;font-size:.95rem}.guide-list dd:last-child{margin-bottom:0}
      .actions{margin-top:8px}.actions button{font-size:.82rem}.editor{border-top:1px solid var(--divider-color);padding-top:8px}
      /* Theme-aware layered surfaces and responsive controls. */
      :host{--bb-base:var(--bb-palette-base,var(--card-background-color,var(--ha-card-background,#20252a)));--bb-section:var(--bb-palette-section,color-mix(in srgb,var(--bb-base) 93%,var(--primary-text-color) 7%));--bb-raised:var(--bb-palette-raised,color-mix(in srgb,var(--bb-base) 95%,var(--primary-text-color) 5%));--bb-line:var(--bb-palette-line,color-mix(in srgb,var(--primary-text-color) 17%,transparent))}
      ha-card{background:var(--bb-palette-page,var(--bb-base));border-color:var(--bb-line);--bb-accent:var(--primary-color);padding:12px}
      .view-maintenance,.view-analytics,.view-diagnostics{--bb-accent:var(--primary-color)}
      .group,.settings,.selection-section,.guide-section{background:var(--bb-section);border-color:var(--bb-line);padding:10px;box-shadow:0 1px 2px #00000012}
      .stat,.selection-row,.catalog-type{background:var(--bb-base);border-color:var(--bb-line)}
      .stat{padding:8px 6px;gap:3px;min-width:0;overflow-wrap:anywhere;line-height:1.25}.stat strong{font-size:1.3rem}.stat span{font-size:.78rem}
      .summary{gap:6px;margin:8px 0}.overview-summary{grid-template-columns:repeat(6,minmax(0,1fr))}.maintenance-summary{grid-template-columns:repeat(4,minmax(0,1fr))}.diagnostics-summary{grid-template-columns:repeat(auto-fit,minmax(min(100%,130px),1fr))}
      .maintenance-stat[data-metric=due] strong,.maintenance-stat[data-metric=attention] strong{color:var(--warning-color,#c78b12)}.maintenance-metrics .summary{margin:0}
      .group-heading,.selection-heading,.fold-heading{color:var(--bb-accent)}
      button{min-height:36px;padding:6px 10px;border-color:var(--bb-line);background:var(--bb-raised);color:var(--primary-text-color);font-size:.87rem}input,select{background:var(--bb-base);border-color:var(--bb-line);min-height:38px;padding:7px 8px}.quiet-button{background:transparent;color:var(--secondary-text-color);border-color:transparent}.selection-save,.actions button:first-child,.display-button[aria-pressed=true]{color:var(--primary-color)}
      .stat[aria-pressed=true],.display-button[aria-pressed=true]{color:var(--primary-color);border-color:var(--primary-color)}.stat:not([aria-pressed=true]){color:var(--primary-text-color)}
      .display-tools{display:flex;flex-wrap:nowrap;justify-content:space-between;gap:6px;margin:4px 0 10px}.display-options{display:flex;flex-wrap:nowrap;gap:4px;min-width:0}.display-button{min-height:36px;padding:6px 10px;white-space:nowrap}.reset-display{white-space:nowrap;font-size:.78rem;padding:4px 6px}.header{margin-bottom:8px;gap:6px}.header h2{margin:0;font-size:1.2rem}.actions{gap:6px}.actions button{min-height:36px;padding:6px 9px}
      .fold-section>.fold-heading{display:flex;align-items:center;gap:8px;cursor:pointer;list-style:none;font-weight:700;font-size:1.04rem;line-height:1.35;min-height:30px;overflow-wrap:anywhere}.fold-heading::-webkit-details-marker{display:none}.fold-heading:before{content:"";width:7px;height:7px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(-45deg);flex:none;margin:0 4px 0 2px}.fold-section[open]>.fold-heading:before{transform:rotate(45deg);margin-top:-4px}.fold-section[open]>.fold-heading{border-bottom:1px solid var(--bb-line);padding-bottom:6px;margin-bottom:8px}.fold-heading:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}.fold-body{min-width:0}.fold-body>.controls:first-child{margin-top:0}
      .device.critical,.catalog-device.critical{background:color-mix(in srgb,var(--error-color,#dc4444) 10%,var(--bb-base));border-color:var(--error-color,#dc4444)}.name{background:transparent;padding:0}.monitor-state{font-size:.85rem}
      @media(max-width:800px){.overview-summary{grid-template-columns:repeat(3,minmax(0,1fr))}.maintenance-summary{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:480px){.display-options{flex:1}.display-button{flex:1;font-size:.82rem;padding:6px 7px}.reset-display{flex:none}.stat strong{font-size:1.18rem}.stat span{font-size:.74rem}.fold-heading{min-height:36px}.actions button:not(.name),.display-button,.reset-display,.header button{min-height:40px}.controls{gap:8px}.history-row .identity{min-width:0}.catalog-type summary{overflow-wrap:anywhere}}
      .group .device:not(.critical){background:var(--bb-base);border:1px solid var(--bb-line);border-radius:7px;padding:8px;margin:5px 0}.group .device.compact:not(.critical){padding:3px 5px;margin:3px 0}.group .device:last-child{margin-bottom:0}
      .theme-preview-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:12px;margin:12px 0}.theme-preview{border:1px solid;border-radius:10px;padding:10px;min-width:0}.theme-preview p{font-size:.85rem;margin:4px 0 10px}.theme-preview-group{border:1px solid;border-radius:8px;padding:8px}.theme-preview-row{display:flex;justify-content:space-between;gap:6px;border:1px solid;border-radius:6px;padding:6px;margin-top:6px;font-size:.82rem}
      .version-footer{margin:16px 0 4px;line-height:1.5}.status-summary{margin:8px 0 12px}.status-summary .fold-heading{font-size:.92rem}.status-summary .summary{margin:4px 0}.overview-summary .stat{display:flex;align-items:center;justify-content:center;gap:5px;min-height:36px;padding:3px 5px;box-sizing:border-box}.overview-summary .stat strong{font-size:1.02rem;flex:none}.overview-summary .stat span{font-size:.7rem;line-height:1.1;text-align:left;min-width:0}.appearance-settings>.group-heading{margin-top:0}.group .fold-title{min-width:0}.group-counts{display:flex;flex-wrap:wrap;gap:3px 9px;font-size:.72rem;font-weight:600;line-height:1.3;margin-top:3px}.group-total,.group-zero{color:var(--secondary-text-color)}.group-low{color:var(--warning-color)}.group-critical{color:var(--error-color)}.selection-subgroup{margin-top:12px;padding:8px 0;border-top:1px solid var(--bb-line)}.selection-subgroup>.fold-heading{font-size:.95rem}.selection-section>.fold-heading{font-size:1.05rem}.selection-section .fold-body{display:grid;gap:8px}.settings,.status-summary{margin-block:12px}.groups>.group{min-width:0}.group:not([open]){padding-block:8px}
      @media(max-width:480px){.groups{row-gap:10px!important}.overview-summary{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.overview-summary .stat{min-height:36px}.selection-list{gap:12px}}
      @media(max-width:480px){ha-card{padding:10px}.controls{grid-template-columns:1fr 1fr}.groups{grid-template-columns:1fr;grid-auto-rows:auto;grid-auto-flow:row}.groups>.group,.groups>.muted{grid-row-end:auto!important}.device-head{flex-wrap:nowrap}.catalog-device{gap:6px}.reading{gap:3px}.battery-icon{width:24px}.catalog-type summary .muted{margin-inline-start:6px}}
    `;root.append(css);
    const card=el("ha-card","view-"+this.mode),header=el("div","header");
    header.append(el("h2","",this.mode==="manager"?"Device Manager":this.mode==="maintenance"?"Maintenance":this.mode==="selection"?"Device Selection":this.mode==="guide"?"User Guide":this.mode==="analytics"?"Analytics":this.mode==="diagnostics"?"Diagnostics":this.mode==="settings"?"Appearance":"Battery Buddy"),...(["guide","settings"].includes(this.mode)?[]:[button("Refresh",()=>this.refresh(),"quiet-button")]));card.append(header);root.append(card);
    if(this.mode==="guide"){this.userGuide(card);return;}
    if(this.mode==="settings"){this.appearanceSettings(card);return;}
    if(this.error){const warning=el("p","error",this.error+" — use Refresh to retry. If it recurs, report the exact message.");warning.setAttribute("role","alert");card.append(warning);}
    if(!this.data){card.append(el("p","muted",this.error?"No current battery snapshot available.":"Connecting to Battery Buddy…"));return;}
    if(this.data.readonly&&this.mode!=="overview"){card.append(el("p","muted","This view requires an administrator."));return;}
    if(this.mode==="analytics"){this.analytics(card);return;}
    if(this.mode==="diagnostics"){this.diagnosticsPanel(card);return;}
    if(this.mode==="selection"){this.selectionPanel(card);card.append(el("p","muted version-footer","Battery Buddy "+VERSION));return;}
    if(this.mode==="maintenance"){this.maintenance(card);card.append(el("p","muted version-footer","Battery Buddy "+VERSION+" · Screen refresh: 1 minute while visible and idle"));return;}
    const rows=this.data.devices.filter(d=>monitored(d)&&(this.mode!=="overview"||!d.hidden));
    const summary=el("div","summary");
    const stats=[["Devices",rows.length,"all"],["Critical",rows.filter(d=>d.status==="critical").length,"critical"],["Low",rows.filter(d=>d.status==="low").length,"low"],["Stale / missing",rows.filter(d=>d.stale||d.offline||d.missing).length,"stale"],["Invalid",rows.filter(d=>d.invalid).length,"invalid"],["Favorites",rows.filter(d=>d.favorite).length,"favorite"]];
    for(const [label,num,filter] of stats){const b=button("",()=>this.setFilter(filter),"stat");b.dataset.filter=filter;b.setAttribute("aria-pressed",String(this.filter===filter));b.append(el("strong","",num),el("span","",label));summary.append(b);}
    if(this.mode==="overview")this.displayControls(card);
    summary.classList.add("overview-summary");const statusSection=el("section","status-summary");statusSection.append(el("h3","","Battery status"),summary);card.append(this.foldSection(statusSection,"status-summary",true));
    if(this.mode==="manager"){this.globalSettings(card);this.advancedSettings(card);}
    if(this.mode==="overview")card.append(el("p","muted","Switch grouping here without leaving the overview. Hidden devices: "+this.data.devices.filter(d=>monitored(d)&&d.hidden).length+". Excluded from monitoring: "+this.data.devices.filter(d=>!monitored(d)).length+"."));
    this.controls(card);card.append(el("div","groups"));this.renderList();
    card.append(el("p","muted version-footer","Battery Buddy "+VERSION+" · Screen refresh: 1 minute while visible and idle"));
    FRONTEND_METRICS.renderMs=performance.now()-renderStarted;
  }
}
if(!customElements.get("battery-buddy-panel-content"))customElements.define("battery-buddy-panel-content",BatteryBuddyCard);

class BatteryBuddyPanel extends HTMLElement {
  constructor(){
    super();
    const root=this.attachShadow({mode:"open"});
    const style=el("style");
    style.textContent=`
      :host{display:block;box-sizing:border-box;min-height:0;min-width:0;overflow:hidden;color:var(--primary-text-color);background:var(--lovelace-background,var(--primary-background-color))}
      /* HA custom-panel wrappers may have auto height and external host display rules.
         Bound our own internal grid to the available viewport rather than relying on
         flex layout on the custom-element host or percentage-only ancestor heights. */
      .panel-layout{display:grid;grid-template-rows:auto minmax(0,1fr) auto;box-sizing:border-box;width:100%;height:calc(100vh - var(--safe-area-inset-top,0px) - var(--safe-area-inset-bottom,0px));height:calc(100dvh - var(--safe-area-inset-top,0px) - var(--safe-area-inset-bottom,0px));max-height:100%;min-height:0;overflow:hidden}
      .pinned-header{flex:0 0 auto;z-index:2;background:var(--lovelace-background,var(--primary-background-color))}
      .scroll-pane{min-height:0;min-width:0;overflow:auto;overscroll-behavior-y:contain;scrollbar-gutter:stable;scroll-padding-block:8px;-webkit-overflow-scrolling:touch}
      .floating-dock{flex:0 0 auto;display:flex;justify-content:flex-end;align-items:center;gap:8px;min-height:48px;box-sizing:border-box;padding:4px 16px calc(4px + env(safe-area-inset-bottom,0px));background:var(--lovelace-background,var(--primary-background-color))}
      .floating-dock .float-save{background:var(--primary-color);color:var(--bb-palette-base,var(--card-background-color));font-weight:650;border:1px solid var(--primary-color);min-height:36px}
      .floating-dock .float-save:disabled{opacity:.48;cursor:default}
      .floating-dock .scroll-top{display:grid;place-items:center;width:36px;height:36px;padding:6px;border:1px solid var(--divider-color);border-radius:50%;background:var(--card-background-color);color:var(--primary-color);font-size:1.25rem;line-height:1;box-shadow:0 1px 4px #0002}
      .floating-dock .scroll-top[hidden]{display:none!important}
      .top{display:flex;align-items:center;gap:12px;padding:0 16px;min-height:56px;background:var(--app-header-background-color,var(--card-background-color));color:var(--app-header-text-color,var(--primary-text-color));box-shadow:0 1px 4px #0002}
      .nav-shell{max-width:1600px;margin:auto;border-bottom:1px solid var(--divider-color);box-sizing:border-box;padding:6px 16px}.jump-wrap{display:flex;align-items:center;gap:10px;font-size:.9rem;color:var(--secondary-text-color)}.jump-wrap>span{flex:none}.jump-wrap select{flex:1;min-width:0;max-width:360px;font:inherit;min-height:38px;padding:6px 10px;border:1px solid var(--divider-color);border-radius:7px;background:var(--card-background-color);color:var(--primary-text-color)}.jump-wrap select:focus-visible{outline:2px solid var(--primary-color)}
      .brand-icon{width:34px;height:34px;border-radius:7px;object-fit:contain}.title{font-size:20px;font-weight:500;flex:1;min-width:0}.header-version{font-size:.78rem;color:var(--secondary-text-color);font-weight:500;white-space:nowrap;flex:none;margin-inline-start:auto}
      button{font:inherit;color:var(--secondary-text-color);background:transparent;border:1px solid transparent;border-radius:7px;padding:7px 12px;cursor:pointer;min-height:36px;white-space:nowrap;font-size:.88rem;flex:none}
      button[aria-selected=true]{border-color:var(--primary-color);background:color-mix(in srgb,var(--primary-color) 10%,var(--card-background-color));color:var(--primary-color);font-weight:600}button[hidden]{display:none!important}
      button:focus-visible{outline:2px solid var(--primary-color)}
      main{padding:12px 16px 24px;max-width:1600px;margin:auto;box-sizing:border-box}
      @media(max-width:600px){main{padding:8px}.nav-shell{padding:6px 8px}.top{gap:9px;padding:0 12px}.title{font-size:18px}}
    `;
    const top=el("header","top");this.menu=document.createElement("ha-menu-button");
    const logo=el("img","brand-icon");logo.src="data:image/png;base64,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";logo.alt="";top.append(this.menu,logo,el("span","title","Battery Buddy"),el("span","header-version","v"+VERSION));
    const nav=el("nav","nav-shell");nav.setAttribute("aria-label","Battery Buddy navigation");const jump=el("label","jump-wrap");this.jump=el("select");this.jump.setAttribute("aria-label","Navigate to");this.jump.addEventListener("change",()=>this.switchMode(this.jump.value));jump.append(el("span","","Navigate to"),this.jump);nav.append(jump);
    const pinned=el("div","pinned-header");pinned.append(top,nav);
    this.scroller=el("div","scroll-pane");this.scroller.tabIndex=0;this.scroller.setAttribute("role","region");this.scroller.setAttribute("aria-label","Battery Buddy page content");this.main=el("main");this.scroller.append(this.main);
    this.dock=el("div","floating-dock");
    this.floatSave=button("Save selection",()=>this.cards.get("selection")?.saveSelection(),"float-save");
    this.floatSave.setAttribute("aria-label","Save selection (floating)");this.floatSave.hidden=true;this.floatSave.disabled=true;
    this.topButton=button("↑",()=>this.scroller.scrollTo({top:0,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"}),"scroll-top");
    this.topButton.setAttribute("aria-label","Back to top");this.topButton.title="Back to top";this.topButton.hidden=true;
    this.dock.append(this.floatSave,this.topButton);
    this.layout=el("div","panel-layout");this.layout.append(pinned,this.scroller,this.dock);root.append(style,this.layout);
    this.onPanelScroll=()=>{this.scrolling=true;this.syncFloatingControls();clearTimeout(this.scrollStop);this.scrollStop=setTimeout(()=>{this.scrolling=false;this.syncFloatingControls();},180);};
    this.cards=new Map();this.themePrefs=normalizeTheme();this.themeKey=null;
    for(const [mode,label] of [["overview","Overview"],["manager","Device Manager"],["maintenance","Maintenance"],["selection","Device Selection"],["analytics","Analytics"],["diagnostics","Diagnostics"],["settings","Appearance"],["guide","User Guide"]]){
      const option=el("option","",label);option.value=mode;this.jump.append(option);
    }
    this.switchMode("overview");
  }
  connectedCallback(){
    this.loadTheme();this.applyTheme();
    this.scroller.addEventListener("scroll",this.onPanelScroll,{passive:true});
    this.panelResize=new ResizeObserver(()=>this.syncFloatingControls());
    this.panelResize.observe(this.main);this.panelResize.observe(this.scroller);this.panelResize.observe(this.layout);
    this.syncFloatingControls();
  }
  disconnectedCallback(){
    this.scroller.removeEventListener("scroll",this.onPanelScroll);
    this.panelResize?.disconnect();clearTimeout(this.scrollStop);this.scrolling=false;
  }
  syncFloatingControls(){
    if(!this.scroller||!this.isConnected)return;
    const card=this.cards?.get(this.mode),save=this.mode==="selection"?card?.shadowRoot.querySelector(".selection-save"):null;
    const pastSave=!!save&&save.getBoundingClientRect().bottom<=this.scroller.getBoundingClientRect().top;
    this.floatSave.hidden=!pastSave;
    this.floatSave.disabled=!pastSave||!!save?.disabled||!!card?.loading||!!card?.data?.readonly;
    const count=card?.selectionDraft?.size||0;
    this.floatSave.textContent=count?"Save selection ("+count+")":"Save selection";
    this.topButton.hidden=this.scroller.scrollTop<100||!!this.scrolling;
  }
  themeStorageKey(){return this._hass?.user?.id?"battery-buddy:appearance:"+this._hass.user.id:null;}
  loadTheme(){const key=this.themeStorageKey();if(!key||key===this.themeKey)return;this.themeKey=key;try{this.themePrefs=normalizeTheme(JSON.parse(localStorage.getItem(key)||"{}"));}catch(_e){this.themePrefs=normalizeTheme();}}
  setThemePreferences(value){this.themePrefs=normalizeTheme(value);const key=this.themeStorageKey();if(key)try{localStorage.setItem(key,JSON.stringify(this.themePrefs));}catch(_e){}this.applyTheme();}
  applyTheme(){const t=themeTokens(this.themePrefs,this._hass),signature=t.mode+":"+t.name;if(this.appliedTheme===signature)return;this.appliedTheme=signature;for(const [key,value] of Object.entries(t.vars))this.style.setProperty(key,value);this.style.colorScheme=t.mode;this.cards?.get("settings")?.updateAppearanceStatus?.();}
  set hass(value){this._hass=value;this.menu.hass=value;this.loadTheme();this.applyTheme();const admin=value.user?.is_admin===true;for(const o of this.jump.options){o.hidden=!!o.value&&!admin&&!["overview","settings","guide"].includes(o.value);o.disabled=o.hidden;}if(!admin&&!["overview","settings","guide"].includes(this.mode))this.switchMode("overview");const current=this.cards.get(this.mode);if(current)current.hass=value;}
  set narrow(value){this.menu.narrow=value;}
  switchMode(mode){
    if(this.mode===mode)return;
    if(this._hass?.user&&!this._hass.user.is_admin&&!["overview","settings","guide"].includes(mode))return;
    this.mode=mode;
    let card=this.cards.get(mode);
    if(!card){
      card=document.createElement("battery-buddy-panel-content");
      card.setConfig({mode});this.cards.set(mode,card);
    }
    if(this._hass)card.hass=this._hass;
    this.main.replaceChildren(card);
    if(mode==="settings")card.render();
    this.jump.value=mode;
    this.scroller.scrollTop=0;clearTimeout(this.scrollStop);this.scrolling=false;this.syncFloatingControls();
    card.refresh();
  }
}
if(!customElements.get("battery-buddy-panel"))customElements.define("battery-buddy-panel",BatteryBuddyPanel);
