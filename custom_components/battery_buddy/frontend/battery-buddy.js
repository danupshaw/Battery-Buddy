/* Battery Buddy 1.0.0 — local Home Assistant sidebar panel */
const VERSION = "1.0.0";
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
function field(label,control) { const l=el("label","field");l.append(el("span","",label),control);return l; }
function input(value,type="text") {const x=el("input");x.type=type;x.value=value??"";return x;}
function date(value) {return value?new Date(value).toLocaleString():"Not recorded";}
function stateText(d) {return d.level===null?(d.warning?"Low warning":d.status==="no warning"?"No warning":"—"):Number(d.level.toFixed(1))+"%";}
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
  }else{
    const t=document.createElementNS(ns,"text");t.setAttribute("x","14.5");t.setAttribute("y","12.5");t.setAttribute("text-anchor","middle");t.setAttribute("font-size","10");t.setAttribute("fill","currentColor");t.textContent=d.warning?"!":"?";svg.append(t);
  }
  return svg;
}
function batteryReading(d){
  const value=el("span","reading");value.append(batteryIcon(d),el("strong","level",stateText(d)));return value;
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
    this.group="category";this.sort="priority";this.filter="all";this.query="";this.edit=null;this.busy=false;this.display="normal";this.catalogOpen=new Set();this.catalogEdit=null;this.selectionDraft=new Map();this.selectionQuery="";this.selectionFilter="all";this.selectionGroup="category";
  }
  setConfig(config){this.config=config;this.mode=config.mode||"overview";if(!["overview","manager","maintenance","selection","guide"].includes(this.mode))throw Error("Invalid Battery Buddy mode");this.render();}
  set hass(value){this._hass=value;if(this.isConnected&&!this.data&&!this.loading&&!this.attempted)this.refresh();}
  connectedCallback(){if(this.mode==="guide")return;this.attempted=false;this.refresh();this.timer=setInterval(()=>{if(!this.edit&&!this.catalogEdit&&!this.selectionDraft.size&&!this.busy&&!this.shadowRoot.activeElement)this.refresh();},60000);}
  disconnectedCallback(){clearInterval(this.timer);this.layoutObserver?.disconnect();}
  getCardSize(){return 8;}
  getGridOptions(){return {columns:"full",rows:"auto",min_columns:6};}
  async refresh(){
    if(this.mode==="guide"||!this._hass||this.loading||this.busy)return;
    if(this.edit||this.catalogEdit||this.selectionDraft.size)return;
    this.loading=true;this.attempted=true;
    try{this.data=await this._hass.callWS({type:"battery_buddy/snapshot"});this.error="";}
    catch(e){this.error=e.message||String(e);}
    finally{this.loading=false;this.render();}
  }
  async save(payload){
    if(this.busy)return;
    this.busy=true;
    try{this.data=await this._hass.callWS({type:"battery_buddy/save",...payload});this.error="";this.edit=null;this.catalogEdit=null;}
    catch(e){this.error=e.message||String(e);}
    finally{this.busy=false;this.render();}
  }
  async saveSelection(){
    if(this.busy||this.loading||!this.selectionDraft.size)return;
    const changes=Object.fromEntries(this.selectionDraft);
    const priorityExcluded=this.data.devices.filter(d=>d.priority&&changes[d.id]==="excluded"&&monitored(d));
    if(priorityExcluded.length&&!window.confirm("Exclude "+priorityExcluded.length+" priority device(s) from Battery Buddy monitoring? You can restore them later."))return;
    this.busy=true;this.render();
    try{
      this.data=await this._hass.callWS({type:"battery_buddy/selection",changes});
      this.selectionDraft.clear();this.error="";
    }catch(e){this.error=e.message||String(e);}
    finally{this.busy=false;this.render();}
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
        if(this.selectionGroup!=="none")section.append(el("h4","selection-heading",name+" · "+devices.length));
        const grid=el("div","selection-grid");
        for(const d of devices)grid.append(this.selectionRow(d));
        section.append(grid);
      }
      list.append(section);
    }
    this.updateSelectionSummary();
  }
  selectionPanel(root){
    root.append(el("p","muted","Choose whether each device is shown on Overview, hidden but still monitored, or not monitored. All new devices are shown by default. Devices move to their saved section after you save. Exclusion never disables a Home Assistant entity or deletes history."));
    const tools=el("div","controls"),search=input(this.selectionQuery,"search");search.placeholder="Search names, rooms or entity IDs";search.addEventListener("input",()=>{this.selectionQuery=search.value;this.renderSelectionRows();});
    tools.append(field("Search",search),field("Group / sort by",select([["category","Device type"],["area","Room / area"],["zone","Floor / zone"],["none","Name A–Z"]],this.selectionGroup,v=>{this.selectionGroup=v;this.renderSelectionRows();})),field("Show",select([["all","All discovered"],...SELECTION_STATES],this.selectionFilter,v=>{this.selectionFilter=v;this.renderSelectionRows();})));
    const actions=el("div","actions");
    const bulk=value=>{if(this.busy)return;for(const d of this.selectionRows())this.setSelected(d,value);this.renderSelectionRows();};
    actions.append(button("Show all matching",()=>bulk("visible")),button("Hide all matching",()=>bulk("hidden")),button("Exclude all matching",()=>bulk("excluded")),button("Discard changes",()=>{if(this.busy)return;this.selectionDraft.clear();this.renderSelectionRows();}),button("Save selection",()=>this.saveSelection(),"selection-save"));
    root.append(tools,el("p","selection-count"),actions,el("div","selection-list"));this.renderSelectionRows();
  }
  setFilter(value){
    this.filter=value;
    const control=this.shadowRoot.querySelector(".filter-select");
    if(control)control.value=value;
    for(const b of this.shadowRoot.querySelectorAll(".stat"))b.setAttribute("aria-pressed",String(b.dataset.filter===value));
    this.renderList();
  }
  displayControls(root){
    const tools=el("div","display-tools");
    tools.append(el("span","muted","Display:"));
    const options=el("div","display-options");
    options.setAttribute("role","group");options.setAttribute("aria-label","Overview display");
    for(const [value,label] of [["normal","Normal view"],["compact","Compact view"]]){
      const b=button(label,()=>{this.display=value;for(const other of options.children)other.setAttribute("aria-pressed",String(other.dataset.display===value));this.renderList();},"display-button");
      b.dataset.display=value;b.setAttribute("aria-pressed",String(this.display===value));options.append(b);
    }
    tools.append(options);root.append(tools);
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
    c.append(field("Group by",select(GROUPS,this.group,v=>{this.group=v;this.renderList();})),
      field("Sort",select([["priority","Priority / needs attention"],["level","Lowest battery first"],["high","Highest battery first"],["name","Name A–Z"],["type","Device type"]],this.sort,v=>{this.sort=v;this.renderList();})),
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
  renderList(){
    const list=this.shadowRoot.querySelector(".groups");if(!list||!this.data)return;
    this.layoutObserver?.disconnect();
    list.replaceChildren();
    const rows=this.sortRows(this.data.devices.filter(d=>this.selected(d)));
    if(!rows.length){list.append(el("p","muted","No matching devices."));return;}
    const groups=new Map();
    for(const d of rows){const k=groupKey(d,this.group);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(d);}
    for(const [name,ds] of groups){
      const section=el("section","group");
      section.append(el("h3","group-heading",name+" · "+ds.length));
      for(const d of ds)section.append(this.row(d));
      list.append(section);
    }
    this.packGroups(list);
  }
  packGroups(list){
    // Small measured row spans let each column fill independently instead
    // of waiting for the tallest group in an ordinary CSS grid row.
    const sections=Array.from(list.children);
    const measure=section=>{
      const span=Math.max(1,Math.ceil((section.getBoundingClientRect().height+12)/8));
      const value="span "+span;
      if(section.style.gridRowEnd!==value)section.style.gridRowEnd=value;
    };
    const measureAll=()=>{for(const section of sections)measure(section);};
    measureAll();
    if(typeof ResizeObserver==="function"){
      this.layoutObserver=new ResizeObserver(entries=>{
        for(const entry of entries){
          if(entry.target===list){
            const width=entry.contentRect.width;
            if(width!==this.layoutWidth){this.layoutWidth=width;measureAll();}
          }else measure(entry.target);
        }
      });
      this.layoutWidth=list.getBoundingClientRect().width;
      this.layoutObserver.observe(list);
      for(const section of sections)this.layoutObserver.observe(section);
    }
  }
  row(d){
    const compact=this.mode==="overview"&&this.display==="compact";
    const item=el("article","device "+d.status.replace(/ /g,"-")+(compact?" compact":""));
    const head=el("div","device-head");
    const left=el("div","identity");
    const n=button((d.favorite?"★ ":"")+d.name,()=>this.more(d),"name");
    left.append(n);
    if(!compact)left.append(el("div","muted",[d.area,d.category,batteryDescription(d)].join(" · ")));
    head.append(left,compact?batteryReading(d):el("strong","level",stateText(d)));item.append(head);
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
    if(this.mode!=="overview"){
      const detail=el("div","muted",[(d.manufacturer||"")+" "+(d.model||""),"Last HA report: "+date(d.last_report),(d.replacement_events?.at(-1)?.estimated?"Last estimated replacement: ":"Last recorded replacement: ")+date(d.replacement),
        d.average_life_days===null?"Longevity: not enough replacements":"Average life: "+Math.round(d.average_life_days)+" days ("+d.completed_cycles+" completed cycles)"].filter(v=>v.trim()).join(" · "));
      item.append(detail);
      const actions=el("div","actions");
      if(this.mode==="manager"){
        actions.append(button(d.hidden?"Show on overview":"Hide from overview",()=>this.save({device:d.id,patch:{hidden:!d.hidden}})),
          button(d.favorite?"★ Favorited":"☆ Favorite",()=>this.save({device:d.id,patch:{favorite:!d.favorite}})));
      }
      const expanded=this.edit===d.id;
      const editButton=button(expanded?"Close editor":"Edit device",()=>{this.edit=expanded?null:d.id;this.renderList();},"edit-toggle");
      editButton.setAttribute("aria-expanded",String(expanded));
      editButton.append(chevron(expanded));
      actions.append(editButton);
      item.append(actions);
      if(this.edit===d.id)item.append(this.editor(d));
    }
    return item;
  }
  editor(d,cancel=()=>{this.edit=null;this.renderList();}){
    const box=el("div","editor"),s=d.settings||{};
    const cat=input(s.category||"");cat.placeholder=d.suggested_category;
    const zone=input(s.zone||"");zone.placeholder=d.zone;
    const type=input(s.battery_type||"");type.placeholder=d.battery_type||"Unknown";
    const qty=input(s.quantity??"","number");qty.min=1;qty.max=100;qty.placeholder=d.quantity||"Unknown";
    const low=input(s.low??"","number"),crit=input(s.critical??"","number"),stale=input(s.stale_hours??"","number");
    low.min=crit.min=stale.min=0;low.max=crit.max=100;stale.max=8760;
    low.placeholder=this.data.defaults.low;crit.placeholder=this.data.defaults.critical;stale.placeholder=this.data.defaults.stale_hours;
    const priority=input("","checkbox");priority.checked=d.priority;
    const nullable=x=>x.value===""?null:Number(x.value);
    box.append(field("Device category override",cat),field("Zone override",zone),field("Physical battery type",type),field("Quantity",qty),
      field("Low % (blank = global)",low),field("Critical % (blank = global)",crit),field("Stale hours (0 = disabled)",stale),field("Priority device",priority));
    const actions=el("div","actions");
    actions.append(button("Save settings",()=>this.save({device:d.id,patch:{category:cat.value,zone:zone.value,battery_type:type.value,quantity:nullable(qty),low:nullable(low),critical:nullable(crit),stale_hours:nullable(stale),priority:priority.checked}})),
      button("Cancel",cancel));box.append(actions);
    return box;
  }
  globalSettings(root){
    const d=this.data.defaults,box=el("section","settings");
    box.append(el("h3","","Global thresholds"));
    const controls=el("div","controls"),low=input(d.low,"number"),crit=input(d.critical,"number"),stale=input(d.stale_hours,"number");
    low.min=crit.min=stale.min=0;low.max=crit.max=100;stale.max=8760;
    controls.append(field("Low %",low),field("Critical %",crit),field("Stale report hours (0 disables)",stale));
    controls.append(button("Save defaults",()=>this.save({defaults:{low:Number(low.value),critical:Number(crit.value),stale_hours:Number(stale.value)}})));
    box.append(controls,el("p","muted","Hidden devices stay in the inventory. Global thresholds apply unless overridden. Stale HA reports are advisory, not proof of a dead battery."));root.append(box);
  }
  maintenance(root){
    const rows=this.data.devices.filter(monitored);
    const events=rows.flatMap(d=>(d.replacement_events||[]).map(event=>({...event,device:d}))).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
    const month=new Date();month.setDate(1);month.setHours(0,0,0,0);
    const recentCount=events.filter(e=>e.estimated&&Date.parse(e.at)>=month.getTime()).length;
    const types=new Set(rows.map(d=>d.battery_type).filter(Boolean));
    const due=rows.filter(replacementDue);
    const summary=el("div","summary maintenance-summary");
    for(const [label,value] of [["Devices needing attention",rows.filter(attention).length],["Known battery types",types.size],["Devices due for replacement",due.length],["Estimated replacements this month",recentCount]]){
      const stat=el("div","stat maintenance-stat");stat.append(el("strong","",value),el("span","",label));summary.append(stat);
    }
    root.append(summary);
    this.catalog(root);
    const history=el("section","settings");history.append(el("h3","group-heading","Recently detected replacements"));
    history.append(el("p","muted","Automatic detection runs every five minutes in Home Assistant, even when this panel is closed. Estimates are based on battery reports, not proof of a physical replacement."));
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
    root.append(history);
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
    root.append(longevity);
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
        const editName=button(d.name,()=>{this.catalogEdit=expanded?null:d.id;this.catalogOpen.add(type);this.render();},"name catalog-edit-toggle");
        editName.setAttribute("aria-expanded",String(expanded));editName.append(chevron(expanded));
        identity.append(editName,el("div","muted",[d.area,[d.manufacturer,d.model].filter(Boolean).join(" "),d.hidden?"Hidden from overview":""].filter(Boolean).join(" · ")));
        const right=el("div","catalog-reading");right.append(el("strong","",batteryDescription(d)),batteryReading(d));
        row.classList.add(d.status.replace(/ /g,"-"));row.append(identity,right);details.append(row);
        if(this.catalogEdit===d.id)details.append(this.editor(d,()=>{this.catalogEdit=null;this.render();}));
      }
      details.addEventListener("toggle",()=>{if(details.open)this.catalogOpen.add(type);else this.catalogOpen.delete(type);});
      entries.push(details);box.append(details);
    }
    box.append(el("p","muted","Click any device name to edit its battery type and quantity directly. Unknown types are never guessed."));root.append(box);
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
      ["No warning","A binary low-battery sensor is off. This does not establish a battery percentage or guarantee a full battery."],
      ["Invalid / unavailable / unknown","Invalid means a malformed or out-of-range reading; unavailable/unknown means battery data is missing or cannot be interpreted. Inspect the device before assuming the battery is dead."],
      ["Missing / stale / no available state","Missing means at least one battery reading is unknown/unavailable. Stale means HA has not reported an available state within the configured interval (default 168 hours). No available state means no usable report was found. These are diagnostic clues, not proof of a dead battery."]
    ]);
    block("3 · Device Manager",[
      ["Edit device / Close editor","Click once to open the inline settings, and again to close. The chevron indicates the state. Save settings applies changes; Cancel or closing discards unsaved edits."],
      ["Device category and zone","Override automatic classification or zone grouping if needed."],
      ["Battery type and quantity","Set the physical cell type and number of cells. Unknown types remain unknown until confirmed."],
      ["Thresholds and priority","Global defaults apply unless overridden for a device. Critical cannot exceed low. A stale interval of zero disables that age check."],
      ["Favorite / Hide from Overview","Favorite adds the star and Favorites filter. Hide from Overview removes the device from Overview while retaining it in Maintenance and Device Manager."]
    ]);
    block("4 · Maintenance",[
      ["Battery catalog","Expand each battery type, or expand all, to see monitored devices, known cell quantities, and the number due for replacement. Hidden devices are included; unmonitored ones are excluded."],
      ["Edit directly","Click a device name in the catalog to open its editor; click again or Cancel to close. Assign confirmed types and quantities under Unknown battery type."],
      ["Replacement totals","Low and critical monitored devices count toward totals, except identified rechargeable devices. Known quantities are summed; unknown quantities are identified separately. Missing or invalid readings alone do not count. Recharge rechargeable devices as appropriate."],
      ["Automatic replacement estimates","A valid reading of 25% or less followed by a reading of at least 90% and a rise of at least 50 points is a candidate. A separate high report at least one minute later must confirm it within 14 days. Detection runs in Home Assistant every five minutes; no manual logging is needed."],
      ["Detection eligibility","Monitored devices with known replaceable cell types and exactly one numeric battery sensor are eligible. Rechargeable devices, unknown types and binary-only devices are skipped. Invalid or unavailable samples reset the baseline. Detection begins with a fresh baseline after each restart; brief or offline transitions may be missed."],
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
      ["Refresh","Battery Buddy refreshes about once a minute while idle. Refresh manually when not editing. Open editors and unsaved selection changes pause automatic refresh."],
      ["Discovery and readings","Battery Buddy uses HA battery-class entities grouped by device ID. Separate registry devices or unusual reporting may need manual classification or exclusion."],
      ["Updates","Use Marketplace → Battery Buddy → Update; restart Home Assistant Core if prompted. Stored device preferences and replacement history are kept."],
      ["Access","The panel requires a Home Assistant administrator. No automatic battery notifications or device-control commands are sent."]
    ]);
    root.append(grid,el("p","muted","Battery Buddy "+VERSION+" · User Guide"));
  }
  render(){
    if(!this.shadowRoot)return;
    const root=this.shadowRoot;this.layoutObserver?.disconnect();root.replaceChildren();
    const css=el("style");css.textContent=`
      :host{display:block;color:var(--primary-text-color)}
      ha-card{display:block;padding:16px;box-sizing:border-box}
      h2,h3,p{margin:0 0 10px} h2{font-size:1.35rem}h3{font-size:1rem}
      .header,.device-head,.actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
      .header{justify-content:space-between;margin-bottom:12px}
      .controls,.editor{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,155px),1fr));gap:10px;margin:12px 0;align-items:end}
      .field{display:grid;gap:5px;min-width:0;font-size:.83rem;color:var(--secondary-text-color)}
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
      .monitor-state option{color:var(--monitor-color);background:var(--card-background-color,var(--ha-card-background))}.selection-row>span:empty{display:none}.selection-count{margin:8px 0}.selection-save:disabled{opacity:.45;cursor:default}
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
      @media(max-width:480px){ha-card{padding:10px}.controls{grid-template-columns:1fr 1fr}.groups{grid-template-columns:1fr}.device-head{flex-wrap:nowrap}.catalog-device{gap:6px}.reading{gap:3px}.battery-icon{width:24px}.catalog-type summary .muted{margin-inline-start:6px}}
    `;root.append(css);
    const card=el("ha-card"),header=el("div","header");
    header.append(el("h2","",this.mode==="manager"?"Device Manager":this.mode==="maintenance"?"Maintenance":this.mode==="selection"?"Device Selection":this.mode==="guide"?"User Guide":"Battery Buddy"),...(this.mode==="guide"?[]:[button("Refresh",()=>this.refresh())]));card.append(header);root.append(card);
    if(this.mode==="guide"){this.userGuide(card);return;}
    if(this.error)card.append(el("p","error",this.error+" — verify integration setup and administrator access."));
    if(!this.data){card.append(el("p","muted","Connecting to Battery Buddy…"));return;}
    if(this.mode==="selection"){this.selectionPanel(card);card.append(el("p","muted","Battery Buddy "+VERSION));return;}
    if(this.mode==="maintenance"){this.maintenance(card);card.append(el("p","muted","Battery Buddy "+VERSION+" · automatic refresh every minute while idle"));return;}
    const rows=this.data.devices.filter(d=>monitored(d)&&(this.mode!=="overview"||!d.hidden));
    const summary=el("div","summary");
    const stats=[["Devices",rows.length,"all"],["Critical",rows.filter(d=>d.status==="critical").length,"critical"],["Low",rows.filter(d=>d.status==="low").length,"low"],["Stale / missing",rows.filter(d=>d.stale||d.offline||d.missing).length,"stale"],["Invalid",rows.filter(d=>d.invalid).length,"invalid"],["Favorites",rows.filter(d=>d.favorite).length,"favorite"]];
    for(const [label,num,filter] of stats){const b=button("",()=>this.setFilter(filter),"stat");b.dataset.filter=filter;b.setAttribute("aria-pressed",String(this.filter===filter));b.append(el("strong","",num),el("span","",label));summary.append(b);}
    if(this.mode==="overview")this.displayControls(card);
    card.append(summary);
    if(this.mode==="manager")this.globalSettings(card);
    if(this.mode==="overview")card.append(el("p","muted","Switch grouping here without leaving the overview. Hidden devices: "+this.data.devices.filter(d=>monitored(d)&&d.hidden).length+". Excluded from monitoring: "+this.data.devices.filter(d=>!monitored(d)).length+"."));
    this.controls(card);card.append(el("div","groups"));this.renderList();
    card.append(el("p","muted","Battery Buddy "+VERSION+" · automatic refresh every minute while idle"));
  }
}
if(!customElements.get("battery-buddy-panel-content"))customElements.define("battery-buddy-panel-content",BatteryBuddyCard);

class BatteryBuddyPanel extends HTMLElement {
  constructor(){
    super();
    const root=this.attachShadow({mode:"open"});
    const style=el("style");
    style.textContent=`
      :host{display:block;height:100%;overflow:auto;color:var(--primary-text-color);background:var(--lovelace-background,var(--primary-background-color))}
      .top{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:12px;padding:0 16px;min-height:56px;background:var(--app-header-background-color,var(--card-background-color));color:var(--app-header-text-color,var(--primary-text-color));box-shadow:0 1px 4px #0002}
      .brand-icon{width:34px;height:34px;border-radius:7px;object-fit:contain}.title{font-size:20px;font-weight:500;flex:1}.tabs{display:flex;gap:6px;flex-wrap:wrap;padding:12px 16px 0;max-width:1600px;margin:auto}
      button{font:inherit;color:var(--primary-text-color);background:var(--card-background-color);border:1px solid var(--divider-color);border-radius:8px;padding:10px 14px;cursor:pointer;min-height:44px}
      button[aria-selected=true]{border-color:var(--primary-color);color:var(--primary-color);font-weight:600}
      button:focus-visible{outline:2px solid var(--primary-color)}
      main{padding:12px 16px 24px;max-width:1600px;margin:auto;box-sizing:border-box}
      @media(max-width:600px){main{padding:8px}.tabs{padding:8px;gap:4px}.tabs button{padding:8px;flex:1}}
    `;
    const top=el("header","top");this.menu=document.createElement("ha-menu-button");
    const logo=el("img","brand-icon");logo.src="/battery_buddy_static/"+VERSION+"/icon.png";logo.alt="";top.append(this.menu,logo,el("span","title","Battery Buddy"));
    this.tabs=el("nav","tabs");this.tabs.setAttribute("aria-label","Battery Buddy views");
    this.main=el("main");root.append(style,top,this.tabs,this.main);
    this.cards=new Map();
    for(const [mode,label] of [["overview","Overview"],["manager","Device Manager"],["maintenance","Maintenance"],["selection","Device Selection"],["guide","User Guide"]]){
      const b=button(label,()=>this.switchMode(mode));
      b.dataset.mode=mode;this.tabs.append(b);
    }
    this.switchMode("overview");
  }
  set hass(value){this._hass=value;this.menu.hass=value;const current=this.cards.get(this.mode);if(current)current.hass=value;}
  set narrow(value){this.menu.narrow=value;}
  switchMode(mode){
    if(this.mode===mode)return;
    this.mode=mode;
    let card=this.cards.get(mode);
    if(!card){
      card=document.createElement("battery-buddy-panel-content");
      card.setConfig({mode});this.cards.set(mode,card);
    }
    if(this._hass)card.hass=this._hass;
    this.main.replaceChildren(card);
    for(const b of this.tabs.children)b.setAttribute("aria-selected",String(b.dataset.mode===mode));
    card.refresh();
  }
}
if(!customElements.get("battery-buddy-panel"))customElements.define("battery-buddy-panel",BatteryBuddyPanel);
