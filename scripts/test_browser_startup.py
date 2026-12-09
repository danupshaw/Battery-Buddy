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
                page.route("http://battery-buddy.test/",lambda route:route.fulfill(content_type="text/html",body="<html><body></body></html>"))
                page.goto("http://battery-buddy.test/")
                page.add_script_tag(content=source)
                page.evaluate("""snapshot => {
                    const panel=document.createElement("battery-buddy-panel");
                    if (!(panel instanceof customElements.get("battery-buddy-panel"))) throw Error("Panel construction failed");
                    if (panel.attributes.length) throw Error("Constructor mutated host attributes");
                    document.body.append(panel);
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
                nav.select_option("settings")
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
