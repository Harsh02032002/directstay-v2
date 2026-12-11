import test from "node:test";
import assert from "node:assert/strict";
import { isBannerLive, sanitizeBanner } from "./platform.routes";
import { answerSupportQuestion } from "./supportBot";

test("needs a title or image and rejects unsafe links", () => {
    assert.ok(sanitizeBanner({}).error);
    assert.ok(sanitizeBanner({ title: "Offer", imageUrl: "javascript:alert(1)" }).error);
    assert.ok(sanitizeBanner({ title: "Offer", linkUrl: "javascript:alert(1)" }).error);
    const ok = sanitizeBanner({ title: "Diwali offer", linkUrl: "https://directstay.online", audience: "weird" });
    assert.equal(ok.banner.title, "Diwali offer");
    assert.equal(ok.banner.audience, "app");
  });

test("shows only enabled banners inside their date window", () => {
    const now = "2026-12-11T10:00:00.000Z";
    assert.equal(isBannerLive({ enabled: true }, now), true);
    assert.equal(isBannerLive({ enabled: false }, now), false);
    assert.equal(isBannerLive({ startAt: "2026-12-12" }, now), false);
    assert.equal(isBannerLive({ endAt: "2026-12-10" }, now), false);
  });
test("answers known questions and offers a live agent otherwise", () => {
    assert.match(answerSupportQuestion("how do I check in a guest").answer, /Walk-in/);
    assert.match(answerSupportQuestion("where to add GST number").answer, /Tax Setup/);
    const unknown = answerSupportQuestion("weather tomorrow");
    assert.equal(unknown.matched, false);
    assert.match(unknown.answer, /live agent/);
});

test("help bot knows every admin module, in English and Hinglish", () => {
    const cases: Array<[string, RegExp]> = [
        ["Advance booking kaise karoon?", /New Reservation/],
        ["checkout galat ho gaya edit kaise", /Edit Check-Out/],
        ["staff ko sirf front office dikhe", /Roles & RBAC/],
        ["kharcha kaise add kare", /Expense Register/],
        ["salary kaise de", /Payroll/],
        ["invoice whatsapp pe bhejna", /Invoices & Billing/],
        ["daily sales report email", /Master Setup/],
        ["naya hotel add karna", /Properties/],
        ["room block karna maintenance", /Blocked Rooms/],
        ["जीएसटी कहाँ डालें", /Tax Setup/],
    ];
    for (const [q, re] of cases) assert.match(answerSupportQuestion(q).answer, re, q);
    const chip = answerSupportQuestion("How to take a payment / Settle Now?");
    assert.match(chip.answer, /Settle Now/);
});

test("help bot understands common spelling mistakes", () => {
    assert.match(answerSupportQuestion("advacce booking kais hogii?").answer, /New Reservation/);
    assert.match(answerSupportQuestion("chekout kaise kare").answer, /Check-Out/);
    assert.match(answerSupportQuestion("resrvation cancle").answer, /Edit \/ cancel/);
    assert.match(answerSupportQuestion("salery").answer, /Payroll/);
    assert.equal(answerSupportQuestion("weather tomorrow").matched, false);
});
