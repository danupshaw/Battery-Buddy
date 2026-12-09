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
                page.get_by_role("button",name="Settings",exact=True).click()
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
                page.get_by_role("button",name="Overview",exact=True).click()
                page.locator(".overview-summary").wait_for()
                assert not errors, errors
                print(f"PASS: {engine} real browser startup, populated Overview, theme settings and switching",flush=True)
            finally:
                browser.close()
