import { describe, expect, it, vi } from "vitest";
import {
  EmbeddedSignupGate,
  parseEmbeddedSignupMessage,
} from "../../src/modules/whatsapp-onboarding/domain/embedded-signup-session";

const finish = {
  type: "WA_EMBEDDED_SIGNUP",
  event: "FINISH",
  data: { waba_id: "waba_1", phone_number_id: "pn_1", business_id: "biz_1" },
};

describe("Embedded Signup session gate", () => {
  it("exchanges when the FINISH message arrives before the login code", () => {
    const onReady = vi.fn();
    const gate = new EmbeddedSignupGate(onReady);
    const session = parseEmbeddedSignupMessage(finish);
    expect(session?.phoneNumberId).toBe("pn_1");
    gate.receiveSession(session!);
    expect(onReady).not.toHaveBeenCalled();
    gate.receiveCode("auth-code");
    expect(onReady).toHaveBeenCalledWith({ code: "auth-code", session });
  });

  it("exchanges when the login code arrives before the FINISH message", () => {
    const onReady = vi.fn();
    const gate = new EmbeddedSignupGate(onReady);
    gate.receiveCode("auth-code");
    expect(onReady).not.toHaveBeenCalled();
    gate.receiveSession(parseEmbeddedSignupMessage(JSON.parse(JSON.stringify(finish)))!);
    expect(onReady).toHaveBeenCalledOnce();
    expect(onReady.mock.calls[0]?.[0].code).toBe("auth-code");
  });

  it.each([
    ["FINISH_ONLY_WABA", { waba_id: "waba_2" }],
    ["FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING", { waba_id: "waba_3", phone_number_id: "pn_3" }],
  ])("accepts %s and still exchanges without a phone id when omitted", (event, data) => {
    const onReady = vi.fn();
    const gate = new EmbeddedSignupGate(onReady);
    const session = parseEmbeddedSignupMessage({ type: "WA_EMBEDDED_SIGNUP", event, data });
    expect(session?.wabaId).toBe(data.waba_id);
    gate.receiveCode("code");
    gate.receiveSession(session!);
    expect(onReady).toHaveBeenCalledOnce();
    expect(onReady.mock.calls[0]?.[0].session.event).toBe(event);
  });

  it("parses a v5 Coexistence session from messaging_account_ids and is_on_biz_app", () => {
    const session = parseEmbeddedSignupMessage({
      type: "WA_EMBEDDED_SIGNUP",
      event: "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING",
      data: {
        phone_number_id: "pn_v5",
        is_on_biz_app: true,
        messaging_account_ids: ["msg_acct_1"],
        primary_waac_ids: [],
        page_ids: [],
        catalog_ids: [],
        dataset_ids: [],
        business_id: "biz_v5",
        instagram_account_ids: [],
      },
    });
    expect(session).toEqual({
      wabaId: "msg_acct_1",
      phoneNumberId: "pn_v5",
      businessId: "biz_v5",
      isOnBizApp: true,
      event: "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING",
    });
  });

  it("parses a v5 Cloud API session from messaging_account_ids when is_on_biz_app is false", () => {
    const session = parseEmbeddedSignupMessage({
      type: "WA_EMBEDDED_SIGNUP",
      event: "FINISH",
      data: {
        phone_number_id: "pn_cloud",
        is_on_biz_app: false,
        messaging_account_ids: ["msg_acct_2"],
        business_id: "biz_cloud",
      },
    });
    expect(session?.wabaId).toBe("msg_acct_2");
    expect(session?.isOnBizApp).toBe(false);
    expect(session?.event).toBe("FINISH");
  });

  it("falls back to legacy waba_id when messaging_account_ids is absent", () => {
    const session = parseEmbeddedSignupMessage(finish);
    expect(session?.wabaId).toBe("waba_1");
    expect(session?.isOnBizApp).toBe(false);
  });

  it("ignores unrelated Facebook messages", () => {
    expect(parseEmbeddedSignupMessage({ type: "other", event: "FINISH" })).toBeNull();
    expect(parseEmbeddedSignupMessage({ type: "WA_EMBEDDED_SIGNUP", event: "CANCEL", data: {} })).toBeNull();
  });
});
