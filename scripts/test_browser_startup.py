"""Use real browser custom-element construction, with a populated HA API snapshot."""
from playwright.sync_api import sync_playwright

def verify_browser_startup(source, snapshot):
    with sync_playwright() as p:
        for engine in ("chromium", "webkit"):
            browser=getattr(p,engine).launch()
            try:
                page=browser.new_page(viewport={"width":390,"height":844})
                errors=[]
                page.on("pageerror",lambda error: errors.append(str(error)))
                page.route("http://battery-buddy.test/",lambda route:route.fulfill(content_type="text/html",body="""<!doctype html><html style="height:100%"><body style="height:100%;margin:0"><div id="ha-scroll-host" style="height:100%;overflow:auto;--safe-area-inset-top:17px;--safe-area-inset-bottom:11px"><ha-panel-custom style="display:block;box-sizing:border-box;padding-top:17px;padding-bottom:11px"></ha-panel-custom></div></body></html>"""))
                page.goto("http://battery-buddy.test/")
                assert page.evaluate("document.compatMode")=="CSS1Compat"
                page.add_script_tag(content=source)
                page.evaluate("""snapshot => {
                    const panel=document.createElement("battery-buddy-panel");
                    if (!(panel instanceof customElements.get("battery-buddy-panel"))) throw Error("Panel construction failed");
                    if (panel.attributes.length) throw Error("Constructor mutated host attributes");
                    document.querySelector("ha-panel-custom").append(panel);
                    window.testPanel=panel;
                    window.testHass={user:{id:"test-user",is_admin:true},themes:{darkMode:false},callWS:async ()=>snapshot};
                    panel.hass=window.testHass;
                }""",snapshot)
                page.locator("battery-buddy-panel-content .overview-summary").wait_for()
                assert page.locator("battery-buddy-panel-content .overview-summary .stat").count()==6
                assert page.evaluate("testPanel.style.getPropertyValue('--bb-palette-page')")=="#F7F3EB"
                nav=page.get_by_label("Navigate to",exact=True)
                assert nav.input_value()=="overview"
                assert page.locator(".tabs").count()==0
                sizes=page.locator(".overview-summary").evaluate("""grid => {
                    const items=[...grid.querySelectorAll(".stat")].map(x=>x.getBoundingClientRect());
                    const bounds=grid.getBoundingClientRect();
                    return {width:bounds.width,span:items[2].right-items[0].left,height:Math.max(...items.map(x=>x.height))};
                }""")
                assert abs(sizes["span"]-sizes["width"])<2, sizes
                assert sizes["height"]<=40, sizes
                assert page.locator(".header-version").inner_text()=="v"+snapshot["version"]
                header=page.locator(".top").evaluate("""h => {
                    const a=h.querySelector(".title").getBoundingClientRect(), b=h.querySelector(".header-version").getBoundingClientRect(), box=h.getBoundingClientRect();
                    return {left:a.right,right:b.left,versionRight:b.right,headerRight:box.right,titleTop:a.top,titleBottom:a.bottom,versionTop:b.top,versionBottom:b.bottom};
                }""")
                assert header["right"]>=header["left"] and header["headerRight"]>=header["versionRight"], header
                assert header["versionTop"]<header["titleBottom"] and header["versionBottom"]>header["titleTop"], header
                assert page.locator(".view-overview .version-footer").evaluate("el=>parseFloat(getComputedStyle(el).marginTop)")>=12
                page.locator(".view-overview .group-counts").first.wait_for()
                page.evaluate("""() => {
                    const card=testPanel.cards.get("overview");
                    card.sort="name";card.renderList();
                    const old=card.data;
                    const next=JSON.parse(JSON.stringify(old));
                    const visible=old.devices.filter(d=>card.selected(d));
                    const check=(data)=>{
                        for(const group of card.shadowRoot.querySelectorAll(".group[data-group-name]")){
                            const members=data.devices.filter(d=>card.selected(d)&&(d[card.group]||"Unknown / unassigned")===group.dataset.groupName);
                            const labels=[...group.querySelector(".group-counts").children].map(n=>n.textContent);
                            const expected=[members.length+" devices",members.filter(d=>d.status==="low").length+" low",members.filter(d=>d.status==="critical").length+" critical"];
                            if(JSON.stringify(labels)!==JSON.stringify(expected))throw Error("Incorrect overview counts: "+labels+" expected "+expected);
                        }
                    };
                    if(visible.some(d=>d.hidden||d.monitored===false))throw Error("Hidden or excluded device in Overview");
                    check(old);
                    const changed=next.devices.find(d=>card.selected(d)&&d.status==="critical");
                    if(!changed)throw Error("Expected visible critical fixture");
                    const group=[...card.shadowRoot.querySelectorAll(".group[data-group-name]")].find(g=>g.dataset.groupName===(changed[card.group]||"Unknown / unassigned"));
                    group.open=false;
                    changed.status="low";card.data=next;
                    if(!card.patchRows(old,next))throw Error("Expected selective Overview update");
                    check(next);
                    if(group.open)throw Error("Collapsed group reopened");
                }""")
                # Verify warning-only readings without implying a battery percentage.
                page.evaluate("""() => {
                    const card=testPanel.cards.get("overview");
                    for(const display of ["normal","compact"]){
                        card.display=display;card.renderList();
                        for(const [id,text,cls] of [
                            ["binary_sensor.bb_warning_ok","OK","binary-ok"],
                            ["binary_sensor.bb_warning_low","Low battery","binary-warning"],
                            ["binary_sensor.bb_warning_missing","Unknown","binary-unknown"]
                        ]){
                            const row=[...card.shadowRoot.querySelectorAll("article")].find(r=>r.dataset.deviceId===id);
                            const reading=row?.querySelector(".reading");
                            if(!reading||!reading.classList.contains(cls)||reading.querySelector(".level").textContent!==text)
                                throw Error("Incorrect binary indicator "+id+" in "+display);
                            if(reading.textContent.includes("%")||row.querySelector(".bar"))throw Error("Invented percentage");
                            if(cls==="binary-ok"&&!reading.querySelector("svg path"))throw Error("Missing check mark");
                        }
                    }
                    card.display="normal";card.renderList();
                }""")
                # Reproduce HA's auto-height custom-panel wrapper with real wheel input.
                top_button=page.get_by_role("button",name="Back to top",exact=True)
                for width in (390,1024):
                    page.set_viewport_size({"width":width,"height":600})
                    for mode in ("overview","manager","maintenance","selection","analytics","diagnostics","settings","guide"):
                        nav.select_option(mode)
                        page.locator("battery-buddy-panel-content ha-card").wait_for()
                        target=page.evaluate("""mode => {
                            const p=testPanel,card=p.cards.get(mode);
                            const spacer=document.createElement("div");
                            spacer.id="test-scroll-spacer";spacer.style.height="1200px";
                            p.main.append(spacer);
                            p.scroller.scrollTop=0;
                            const target=[...card.shadowRoot.querySelectorAll("article.device, .selection-row, .catalog-device")].find(el=>el.getClientRects().length);
                            if(target){
                                const tr=target.getBoundingClientRect(),pr=p.scroller.getBoundingClientRect();
                                p.scroller.scrollTop=Math.max(0,tr.top-pr.top-40);
                            }
                            const pane=p.scroller.getBoundingClientRect(),nav=p.shadowRoot.querySelector(".nav-shell").getBoundingClientRect();
                            const r=target?.getBoundingClientRect();
                            const x=r?Math.min(r.left+30,pane.right-30):pane.left+30;
                            const y=r?Math.max(pane.top+5,Math.min(r.top+15,pane.bottom-15)):pane.top+Math.min(100,pane.height/2);
                            return {x,y,initial:p.scroller.scrollTop,navTop:nav.top,navBottom:nav.bottom,outer:document.querySelector("#ha-scroll-host").scrollTop,body:document.scrollingElement.scrollTop};
                        }""",mode)
                        assert target["outer"]==0 and target["body"]==0,target
                        page.mouse.move(target["x"],target["y"])
                        page.mouse.wheel(0,360)
                        page.wait_for_function("initial=>testPanel.scroller.scrollTop>initial+100",arg=target["initial"])
                        # Wheel again while the cursor remains over the scrolling content.
                        first=page.evaluate("testPanel.scroller.scrollTop")
                        page.mouse.wheel(0,220)
                        page.wait_for_function("initial=>testPanel.scroller.scrollTop>initial+80",arg=first)
                        top_button.wait_for(state="visible")
                        geometry=page.evaluate("""() => {
                            const panel=testPanel,nav=panel.shadowRoot.querySelector(".nav-shell").getBoundingClientRect(),pane=panel.scroller.getBoundingClientRect(),dock=panel.dock.getBoundingClientRect(),arrow=panel.topButton.getBoundingClientRect();
                            return {scroll:panel.scroller.scrollTop,navTop:nav.top,navBottom:nav.bottom,paneTop:pane.top,paneBottom:pane.bottom,dockTop:dock.top,dockBottom:dock.bottom,arrowTop:arrow.top,viewport:window.innerHeight,outer:document.querySelector("#ha-scroll-host").scrollTop,body:document.scrollingElement.scrollTop};
                        }""")
                        assert abs(geometry["navTop"]-target["navTop"])<1 and abs(geometry["navBottom"]-target["navBottom"])<1,geometry
                        assert geometry["navBottom"]<=geometry["paneTop"]+1 and geometry["paneBottom"]<=geometry["dockTop"]+1,geometry
                        assert geometry["arrowTop"]>=geometry["paneBottom"]-1 and geometry["dockBottom"]<=geometry["viewport"]+1,geometry
                        assert geometry["outer"]==0 and geometry["body"]==0,geometry
                        # Native wheel scrolling upward is also supported.
                        before=page.evaluate("testPanel.scroller.scrollTop")
                        page.mouse.wheel(0,-140)
                        page.wait_for_function("before=>testPanel.scroller.scrollTop<before-40",arg=before)
                        top_button.wait_for(state="visible")
                        top_button.click()
                        page.wait_for_function("testPanel.scroller.scrollTop===0")
                        top_button.wait_for(state="hidden")
                        page.evaluate('testPanel.main.querySelector("#test-scroll-spacer")?.remove()')
                print(f"PASS: {engine} native wheel scrolling over content, fixed navigation and bottom controls in an auto-height HA-style wrapper",flush=True)
                page.set_viewport_size({"width":390,"height":844})
                nav.select_option("manager")
                page.locator(".view-manager .group-counts").first.wait_for()
                assert nav.input_value()=="manager"
                group=page.locator(".view-manager .group").first
                heading=group.locator("summary")
                heading.click()
                assert not group.evaluate("el=>el.open")
                assert "devices" in heading.inner_text() and "low" in heading.inner_text() and "critical" in heading.inner_text()
                assert page.locator(".view-manager .group-low, .view-manager .group-critical").count()>0
                # Update a battery reading without changing the group or row order.
                page.evaluate("""() => {
                    const card=testPanel.cards.get("manager");
                    card.sort="name";card.renderList();
                    const old=card.data;
                    const next=JSON.parse(JSON.stringify(old));
                    const changed=next.devices.find(d=>d.monitored!==false&&d.status==="critical");
                    if (!changed) throw Error("Expected critical fixture");
                    changed.status="low";
                    card.data=next;
                    if (!card.patchRows(old,next)) throw Error("Expected selective row update");
                    const key=changed[card.group]||"Unknown / unassigned";
                    const group=[...card.shadowRoot.querySelectorAll(".group[data-group-name]")].find(g=>g.dataset.groupName===key);
                    const devices=next.devices.filter(d=>card.selected(d)&&(d[card.group]||"Unknown / unassigned")===key);
                    const counts=group.querySelector(".group-counts").textContent;
                    if(!counts.includes(devices.filter(d=>d.status==="low").length+" low")||
                       !counts.includes(devices.filter(d=>d.status==="critical").length+" critical")) throw Error("Stale group counts");
                }""")
                # Exercise the actual shared inline editor without writing to a live installation.
                fixture=page.evaluate("""() => {
                    const card=testPanel.cards.get("manager");
                    const d=card.data.devices.find(d=>card.selected(d)&&d.settings?.battery_type);
                    if(!d)throw Error("Expected saved battery override fixture");
                    const row=[...card.shadowRoot.querySelectorAll("article[data-device-id]")].find(r=>r.dataset.deviceId===d.id);
                    row.closest("details").open=true;
                    row.querySelector(".edit-toggle").click();
                    window.testSaved=[];
                    card.save=async payload=>window.testSaved.push(payload);
                    return {category:d.category,battery:d.settings.battery_type,override:d.settings.category||""};
                }""")
                category=page.get_by_label("Device category override",exact=True)
                battery=page.get_by_label("Battery type override",exact=True)
                category.wait_for()
                assert category.input_value()==("existing:"+fixture["override"] if fixture["override"] else "auto")
                assert battery.input_value()=="existing:"+fixture["battery"]
                assert category.locator("option").evaluate_all("opts=>opts.map(o=>o.value)").count("existing:"+fixture["category"])==1
                save_override=page.get_by_role("button",name="Save settings",exact=True)
                category.select_option("existing:"+fixture["category"])
                save_override.click()
                assert page.evaluate("testSaved.at(-1).patch.category")==fixture["category"]
                category.select_option("custom")
                new_category=page.get_by_label("New device category",exact=True)
                new_category.fill("  "+fixture["category"].lower()+"  ")
                battery.select_option("custom")
                new_battery=page.get_by_label("New battery type",exact=True)
                new_battery.fill("  "+fixture["battery"].lower()+"  ")
                save_override.click()
                assert page.evaluate("testSaved.at(-1).patch.category")==fixture["category"]
                assert page.evaluate("testSaved.at(-1).patch.battery_type")==fixture["battery"]
                new_category.fill("Test custom category")
                new_battery.fill("Test custom cell")
                save_override.click()
                assert page.evaluate("testSaved.at(-1).patch.category")=="Test custom category"
                assert page.evaluate("testSaved.at(-1).patch.battery_type")=="Test custom cell"
                count=page.evaluate("testSaved.length")
                new_category.fill("   ")
                save_override.click()
                assert page.evaluate("testSaved.length")==count
                category.select_option("auto")
                battery.select_option("auto")
                assert not new_category.is_visible() and not new_battery.is_visible()
                save_override.click()
                assert page.evaluate("testSaved.at(-1).patch.category")=="" and page.evaluate("testSaved.at(-1).patch.battery_type")==""
                page.get_by_role("button",name="Cancel",exact=True).click()
                nav.select_option("maintenance")
                page.locator(".catalog-edit-toggle").first.wait_for(state="attached")
                page.evaluate("""() => {
                    const card=testPanel.cards.get("maintenance");
                    const toggle=card.shadowRoot.querySelector(".catalog-edit-toggle");
                    for(let n=toggle.parentElement;n;n=n.parentElement)if(n.tagName==="DETAILS")n.open=true;
                    toggle.click();
                }""")
                page.get_by_label("Battery type override",exact=True).wait_for()
                page.get_by_label("Device category override",exact=True).wait_for()
                nav.select_option("selection")
                bulk=page.get_by_label("Bulk actions for matching devices",exact=True)
                bulk.wait_for()
                save=page.get_by_role("button",name="Save selection",exact=True)
                discard=page.get_by_role("button",name="Discard changes",exact=True)
                assert save.is_disabled() and discard.is_disabled()
                assert bulk.input_value()==""
                # Verify a deliberate two-column action row on narrow phones and desktop.
                for width in (320,390,1024):
                    page.set_viewport_size({"width":width,"height":844})
                    bounds=page.locator(".selection-commit").evaluate("""el=>{
                        const [a,b]=[...el.children].map(x=>x.getBoundingClientRect()),r=el.getBoundingClientRect();
                        return {topGap:Math.abs(a.top-b.top),left:a.left,right:b.right,width:r.width,span:b.right-a.left};
                    }""")
                    assert bounds["topGap"]<1 and abs(bounds["width"]-bounds["span"])<2, bounds
                page.set_viewport_size({"width":390,"height":844})
                search=page.get_by_label("Search",exact=True)
                search.fill("zz-no-matching-devices-zz")
                assert bulk.is_disabled()
                search.fill("")
                assert bulk.is_enabled()
                # Verify that bulk actions only stage changes, and discard restores the prior state.
                for action in ("excluded","hidden","visible"):
                    bulk.select_option(action)
                    assert bulk.input_value()==""
                    page.evaluate("""action=>{
                        const card=testPanel.cards.get("selection");
                        for(const d of card.selectionRows()){
                            if(card.selectionValue(d)!==action)throw Error("Bulk draft not applied");
                        }
                        if(!card.selectionDraft.size)throw Error("Expected pending changes");
                    }""",action)
                    assert save.is_enabled() and discard.is_enabled()
                    discard.click()
                    assert save.is_disabled() and discard.is_disabled()
                    assert "0 unsaved changes" in page.locator(".selection-count").inner_text()
                # Float the same save action after the primary save button passes above the scrolling pane.
                page.set_viewport_size({"width":390,"height":500})
                bulk.select_option("hidden")
                floating=page.get_by_role("button",name="Save selection (floating)",exact=True)
                assert not floating.is_visible()
                page.evaluate("""() => {
                    const panel=testPanel,card=panel.cards.get("selection"),save=card.shadowRoot.querySelector(".selection-save");
                    const spacer=document.createElement("div");spacer.id="test-selection-spacer";spacer.style.height="900px";panel.main.append(spacer);
                    panel.scroller.scrollTop+=save.getBoundingClientRect().bottom-panel.scroller.getBoundingClientRect().top+25;
                }""")
                floating.wait_for(state="visible")
                assert floating.is_enabled()
                assert "Save selection (" in floating.inner_text()
                page.evaluate("""() => {
                    const card=testPanel.cards.get("selection");
                    window.floatingSaved=null;
                    const original=card._hass;
                    card._hass={...original,callWS:async payload=>{
                        if(payload.type==="battery_buddy/selection"){window.floatingSaved=payload;return card.data;}
                        return original.callWS(payload);
                    }};
                }""")
                floating.click()
                page.wait_for_function("window.floatingSaved!==null")
                assert page.evaluate("Object.keys(floatingSaved.changes).length>0")
                assert page.evaluate("testPanel.cards.get('selection').selectionDraft.size===0")
                assert not floating.is_enabled() or not floating.is_visible()
                page.evaluate("""() => {const p=testPanel;p.main.querySelector("#test-selection-spacer")?.remove();p.scroller.scrollTop=0;}""")
                page.set_viewport_size({"width":390,"height":844})
                nav.select_option("settings")
                assert not floating.is_visible()
                assert nav.input_value()=="settings"
                assert nav.locator("option:checked").inner_text()=="Appearance"
                page.locator(".appearance-settings").wait_for()
                page.get_by_label("Light theme",exact=True).select_option("forest")
                assert page.evaluate("testPanel.style.getPropertyValue('--bb-palette-page')")=="#F4F8F6"
                page.get_by_label("Dark theme",exact=True).select_option("indigo")
                page.evaluate("testHass.themes.darkMode=true;testPanel.hass=testHass")
                assert page.evaluate("testPanel.style.getPropertyValue('--bb-palette-page')")=="#191B2D"
                page.get_by_label("Primary theme",exact=True).select_option("light")
                page.get_by_label("Appearance control",exact=True).select_option("primary")
                assert page.evaluate("testPanel.style.getPropertyValue('--bb-palette-page')")=="#F4F8F6"
                page.get_by_role("button",name="Restore default appearance").click()
                assert page.evaluate("testPanel.style.getPropertyValue('--bb-palette-page')")=="#141C2B"
                nav.select_option("overview")
                page.locator(".overview-summary").wait_for()
                assert not errors, errors
                print(f"PASS: {engine} real browser startup, populated Overview, theme settings and switching",flush=True)
            finally:
                browser.close()
