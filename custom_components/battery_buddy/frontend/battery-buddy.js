/* Battery Buddy 0.1.0 — local Home Assistant custom card */
const VERSION = "0.2.0";
const GROUPS = [["category","Device / sensor type"],["area","Room / area"],["zone","Floor / zone"],["battery_type","Battery type"],["platform","Integration"],["none","All devices"]];
const CATEGORIES = ["Climate","Motion","Contact sensors","Leak sensors","Locks","Smoke / CO","Security","Remotes / buttons","Rechargeable electronics","Other"];
const order = {critical:0,low:1,invalid:2,unavailable:3,unknown:4,normal:5,"no warning":6};
const needs = d => d.priority && (d.status==="critical" || d.status==="low" || d.offline || d.stale || d.invalid || d.missing);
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
class BatteryBuddyCard extends HTMLElement {
  constructor(){
    super();this.attachShadow({mode:"open"});
    this.group="category";this.sort="priority";this.filter="all";this.query="";this.edit=null;this.busy=false;
  }
  setConfig(config){this.config=config;this.mode=config.mode||"overview";if(this.mode==="maintenance")this.filter="attention";if(!["overview","manager","maintenance"].includes(this.mode))throw Error("Invalid Battery Buddy mode");this.render();}
  set hass(value){this._hass=value;if(this.isConnected&&!this.data&&!this.loading&&!this.attempted)this.refresh();}
  connectedCallback(){this.attempted=false;this.refresh();this.timer=setInterval(()=>{if(!this.edit&&!this.busy&&!this.shadowRoot.activeElement)this.refresh();},60000);}
  disconnectedCallback(){clearInterval(this.timer);}
  getCardSize(){return 8;}
  getGridOptions(){return {columns:"full",rows:"auto",min_columns:6};}
  async refresh(){
    if(!this._hass||this.loading||this.busy)return;
    this.loading=true;this.attempted=true;
    try{this.data=await this._hass.callWS({type:"battery_buddy/snapshot"});this.error="";}
    catch(e){this.error=e.message||String(e);}
    finally{this.loading=false;this.render();}
  }
  async save(payload){
    if(this.busy)return;
    this.busy=true;
    try{this.data=await this._hass.callWS({type:"battery_buddy/save",...payload});this.error="";this.edit=null;}
    catch(e){this.error=e.message||String(e);}
    finally{this.busy=false;this.render();}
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
    c.append(field("Group by",select(GROUPS,this.group,v=>{this.group=v;this.renderList();})),
      field("Sort",select([["priority","Priority / needs attention"],["level","Lowest battery first"],["high","Highest battery first"],["name","Name A–Z"],["type","Device type"]],this.sort,v=>{this.sort=v;this.renderList();})),
      field("Show",select([["all","All devices"],["attention","Needs attention"],["low","Low battery"],["critical","Critical"],["stale","Stale / unavailable"],["invalid","Invalid readings"],["favorite","Favorites"],...(this.mode==="manager"?[["hidden","Hidden from overview"]]:[])],this.filter,v=>{this.filter=v;this.renderList();})),
      field("Search",search));
    root.append(c);
  }
  selected(d){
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
    list.replaceChildren();
    const rows=this.sortRows(this.data.devices.filter(d=>this.selected(d)));
    if(!rows.length){list.append(el("p","muted","No matching devices."));return;}
    const groups=new Map();
    for(const d of rows){const k=groupKey(d,this.group);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(d);}
    for(const [name,ds] of groups){
      const section=el("section","group");
      section.append(el("h3","",name+" · "+ds.length));
      for(const d of ds)section.append(this.row(d));
      list.append(section);
    }
  }
  row(d){
    const item=el("article","device "+d.status.replace(/ /g,"-"));
    const head=el("div","device-head");
    const left=el("div","identity");
    const n=button((d.favorite?"★ ":"")+d.name,()=>this.more(d),"name");
    left.append(n,el("div","muted",[d.area,d.category,d.battery_type||"Battery type unknown"].join(" · ")));
    head.append(left,el("strong","level",stateText(d)));item.append(head);
    if(d.level!==null){const bar=el("div","bar");const fill=el("div","fill");fill.style.width=d.level+"%";bar.append(fill);item.append(bar);}
    const flags=el("div","flags");
    flags.append(el("span","flag",d.status));
    if(d.priority)flags.append(el("span","flag","Priority"));
    if(d.invalid)flags.append(el("span","flag bad","Invalid reading"));
    if(d.missing)flags.append(el("span","flag bad","Missing battery reading"));
    if(d.offline)flags.append(el("span","flag bad","No available state"));
    else if(d.stale)flags.append(el("span","flag bad","Stale HA report"));
    if(d.hidden)flags.append(el("span","flag","Hidden"));
    item.append(flags);
    if(this.mode!=="overview"){
      const detail=el("div","muted",[(d.manufacturer||"")+" "+(d.model||""),"Last HA report: "+date(d.last_report),"Last replaced: "+date(d.replacement),
        d.average_life_days===null?"Longevity: not enough replacements":"Average life: "+Math.round(d.average_life_days)+" days ("+d.completed_cycles+" completed cycles)"].filter(v=>v.trim()).join(" · "));
      item.append(detail);
      const actions=el("div","actions");
      if(this.mode==="manager"){
        actions.append(button(d.hidden?"Show on overview":"Hide from overview",()=>this.save({device:d.id,patch:{hidden:!d.hidden}})),
          button(d.favorite?"Unpin":"Favorite",()=>this.save({device:d.id,patch:{favorite:!d.favorite}})));
      }
      actions.append(button("Edit device",()=>{this.edit=d.id;this.renderList();}));
      if(this.mode==="maintenance"){
        actions.append(button("Record replacement",()=>{if(window.confirm("Record a battery replacement now for "+d.name+"?"))this.save({device:d.id,replace:true});}));
        if(d.replacement)actions.append(button("Undo last replacement",()=>{if(window.confirm("Remove the most recent replacement record?"))this.save({device:d.id,undo_replace:true});}));
      }
      item.append(actions);
      if(this.edit===d.id)item.append(this.editor(d));
    }
    return item;
  }
  editor(d){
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
      button("Cancel",()=>{this.edit=null;this.renderList();}));box.append(actions);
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
  catalog(root){
    const box=el("section","settings");box.append(el("h3","","Battery types used in your home"));
    const types=new Map();let unknown=0;
    for(const d of this.data.devices){
      if(!d.battery_type){unknown++;continue;}
      const r=types.get(d.battery_type)||{devices:0,cells:0,unknown:0};r.devices++;if(d.quantity)r.cells+=d.quantity;else r.unknown++;types.set(d.battery_type,r);
    }
    for(const [k,v] of [...types].sort((a,b)=>a[0].localeCompare(b[0])))box.append(el("p","",k+" — "+v.devices+" device(s), "+v.cells+" known cells"+(v.unknown?", "+v.unknown+" quantity unknown":"")));
    box.append(el("p","muted",unknown+" device(s) with an unverified battery type. Edit these manually in Device Manager."));root.append(box);
  }
  render(){
    if(!this.shadowRoot)return;
    const root=this.shadowRoot;root.replaceChildren();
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
      .groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));align-items:start;gap:12px;margin-top:12px}
      .group,.settings{border:1px solid var(--divider-color);border-radius:12px;padding:12px;min-width:0}.settings{margin:12px 0}
      .device{padding:10px 0;border-bottom:1px solid var(--divider-color);--meter:var(--success-color,#299764)}.device:last-child{border:0}
      .critical,.invalid{--meter:var(--error-color,#dc4444)}.low{--meter:var(--warning-color,#c78b12)}.unavailable,.unknown,.no-warning{--meter:var(--secondary-text-color)}
      .identity{flex:1;min-width:0}.name{border:0;padding:0;min-height:30px;max-width:100%;overflow-wrap:anywhere;text-align:left;font-weight:600;color:var(--primary-text-color)}
      .level{color:var(--meter);font-size:1.12rem;white-space:nowrap}.muted{color:var(--secondary-text-color);font-size:.82rem;overflow-wrap:anywhere}
      .bar{height:6px;background:var(--divider-color);border-radius:6px;margin-top:8px;overflow:hidden}.fill{height:100%;background:var(--meter)}
      .flags{display:flex;gap:5px;flex-wrap:wrap;margin:7px 0}.flag{font-size:.73rem;border:1px solid var(--divider-color);padding:2px 6px;border-radius:6px}.bad,.error{color:var(--error-color,#dc4444)}
      .actions{margin-top:8px}.actions button{font-size:.82rem}.editor{border-top:1px solid var(--divider-color);padding-top:8px}
      @media(max-width:480px){ha-card{padding:10px}.controls{grid-template-columns:1fr 1fr}.groups{grid-template-columns:1fr}.device-head{flex-wrap:nowrap}}
    `;root.append(css);
    const card=el("ha-card"),header=el("div","header");
    header.append(el("h2","",this.mode==="manager"?"Device Manager":this.mode==="maintenance"?"Maintenance":"Battery Buddy"),button("Refresh",()=>this.refresh()));card.append(header);root.append(card);
    if(this.error)card.append(el("p","error",this.error+" — verify integration setup and administrator access."));
    if(!this.data){card.append(el("p","muted","Connecting to Battery Buddy…"));return;}
    const rows=this.mode==="overview"?this.data.devices.filter(d=>!d.hidden):this.data.devices;
    const summary=el("div","summary");
    const stats=[["Devices",rows.length,"all"],["Critical",rows.filter(d=>d.status==="critical").length,"critical"],["Low",rows.filter(d=>d.status==="low").length,"low"],["Stale / missing",rows.filter(d=>d.stale||d.offline||d.missing).length,"stale"],["Invalid",rows.filter(d=>d.invalid).length,"invalid"]];
    for(const [label,num,filter] of stats){const b=button("",()=>{this.filter=filter;this.render();},"stat");b.append(el("strong","",num),el("span","",label));summary.append(b);}
    card.append(summary);
    if(this.mode==="manager")this.globalSettings(card);
    if(this.mode==="maintenance")this.catalog(card);
    if(this.mode==="overview")card.append(el("p","muted","Switch grouping here without leaving the overview. Hidden devices: "+this.data.devices.filter(d=>d.hidden).length+"."));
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
      .title{font-size:20px;font-weight:500;flex:1}.tabs{display:flex;gap:6px;flex-wrap:wrap;padding:12px 16px 0;max-width:1600px;margin:auto}
      button{font:inherit;color:var(--primary-text-color);background:var(--card-background-color);border:1px solid var(--divider-color);border-radius:8px;padding:10px 14px;cursor:pointer;min-height:44px}
      button[aria-selected=true]{border-color:var(--primary-color);color:var(--primary-color);font-weight:600}
      button:focus-visible{outline:2px solid var(--primary-color)}
      main{padding:12px 16px 24px;max-width:1600px;margin:auto;box-sizing:border-box}
      @media(max-width:600px){main{padding:8px}.tabs{padding:8px;gap:4px}.tabs button{padding:8px;flex:1}}
    `;
    const top=el("header","top");this.menu=document.createElement("ha-menu-button");
    top.append(this.menu,el("span","title","Battery Buddy"));
    this.tabs=el("nav","tabs");this.tabs.setAttribute("aria-label","Battery Buddy views");
    this.main=el("main");root.append(style,top,this.tabs,this.main);
    this.cards=new Map();
    for(const [mode,label] of [["overview","Overview"],["manager","Device Manager"],["maintenance","Maintenance"]]){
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
