"""Exercise the packaged store against an isolated disposable server."""
from playwright.sync_api import sync_playwright, expect

url = "http://127.0.0.1:8080"
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    guest = pw.request.new_context(base_url=url)
    assert guest.get("/api/store").status == 401
    for width in (1366, 375):
        p = browser.new_page(base_url=url, viewport={"width": width, "height": 860})
        p.set_default_timeout(8000)
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on("dialog", lambda d: d.accept())

        def press(name):
            p.get_by_role("button", name=name, exact=True).click()

        def switch(account):
            press("Demo accounts")
            p.get_by_role("button", name=account, exact=False).click()

        def fits():
            assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")

        def buy():
            press("Add Sora Lounge Chair")
            press("Checkout")
            press("Place demo order")

        p.goto("/")
        expect(p.locator(".grid article")).to_have_count(9)
        fits()
        token = p.evaluate("sessionStorage.token")
        headers = {"Authorization": "Bearer " + token}
        assert guest.put("/api/admin/stock/0", headers=headers,
                         data={"units": 3, "price": 20, "version": 0}).status == 403
        press("Lighting")
        expect(p.locator(".grid article")).to_have_count(2)
        press("All")
        p.get_by_placeholder("Search pieces").fill("Sora")
        press("Save Sora Lounge Chair")
        press("Saved (1)")
        expect(p.locator(".grid article")).to_have_count(1)
        p.locator(".product").first.click()
        press("Add to bag")
        press("Increase quantity")
        press("Checkout")
        p.get_by_label("Payment outcome").select_option("Decline")
        press("Place demo order")
        expect(p.get_by_role("alert")).to_contain_text("declined")
        p.get_by_label("Payment outcome").select_option("Approve")
        press("Place demo order")
        expect(p.locator(".order")).to_contain_text("57,500")
        p.reload()
        press("Orders")
        press("Cancel order")
        expect(p.locator(".badge")).to_contain_text("Refunded")
        press("Shop")
        buy()
        expect(p.locator(".order")).to_have_count(2)
        switch("Admin · Rafi")
        units = p.get_by_label("Stock", exact=True).first
        expect(units).to_have_value("7")
        fits()
        units.fill("4")
        p.get_by_role("button", name="Save", exact=True).first.click()
        expect(p.get_by_role("status")).to_have_text("Inventory saved")
        press("Orders")
        for state in ["Packing", "Dispatched", "Completed"]:
            press("Mark "+state)
        expect(p.locator(".badge").first).to_have_text("Completed")
        switch("Customer · Nila")
        p.locator(".product").first.click()
        expect(p.get_by_text("4 in stock")).to_be_visible()
        press("Close")
        press("Orders")
        expect(p.locator(".badge").first).to_have_text("Completed")
        fits()
        assert not errors, errors
        print(f"{width}px checkout, inventory and fulfilment passed")
        p.close()
    browser.close()
